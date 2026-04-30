import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../decorators/current-user.decorator';

export const AUDIT_ACTION_KEY = 'audit_action';

/** Decorates a controller method with an explicit audit action label. */
export const AuditAction = (action: string) =>
  Reflect.metadata(AUDIT_ACTION_KEY, action);

const SENSITIVE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const EDIT_METHODS = new Set(['PUT', 'PATCH', 'DELETE']);
const AFTER_METHODS = new Set(['PUT', 'PATCH']);
const MAX_PAYLOAD_BYTES = 16 * 1024;

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Audit');

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();

    if (!SENSITIVE_METHODS.has(method)) {
      return next.handle();
    }

    const req = request as unknown as Record<string, unknown>;
    const tenantId = req['tenantId'] as string | undefined;
    const user = req['user'] as CurrentUserPayload | undefined;
    const storeId = this.extractStoreId(request);

    const explicitAction = this.reflector.getAllAndOverride<string | undefined>(
      AUDIT_ACTION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action =
      explicitAction ?? `${method.toLowerCase()}:${request.path.replace(/\/api\/v1/, '')}`;
    const resourceType = this.extractResource(request.path);
    const resourceId = this.extractResourceId(request);
    const beforeSnapshotPromise = this.captureBeforeSnapshot(
      request,
      tenantId,
      method,
      resourceType,
      resourceId,
    );

    return next.handle().pipe(
      tap((responseBody) => {
        if (!tenantId || !user) return;

        this.writeAuditLog({
          tenantId,
          user,
          action,
          method,
          request,
          resourceType,
          resourceId,
          storeId,
          beforeSnapshotPromise,
          responseBody,
        }).catch((err: unknown) => this.logger.error('Failed to write audit log', err));
      }),
      catchError((err: unknown) => {
        // Still log failed sensitive operations (e.g. 403, 422)
        if (tenantId && user) {
          this.writeAuditLog({
            tenantId,
            user,
            action: `${action}:FAILED`,
            method,
            request,
            resourceType,
            resourceId,
            storeId,
            beforeSnapshotPromise,
            responseBody: null,
          }).catch((e: unknown) => this.logger.error('Failed to write audit log', e));
        }
        return throwError(() => err);
      }),
    );
  }

  private async writeAuditLog(params: {
    tenantId: string;
    user: CurrentUserPayload;
    action: string;
    method: string;
    request: Request;
    resourceType: string;
    resourceId: string;
    storeId: string | null;
    beforeSnapshotPromise: Promise<unknown>;
    responseBody: unknown;
  }): Promise<void> {
    const beforeRaw = await params.beforeSnapshotPromise;
    const afterRaw = AFTER_METHODS.has(params.method) ? params.responseBody : null;

    await this.prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        userId: params.user.sub,
        userEmail: params.user.email,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        storeId: params.storeId,
        before:
          this.safeJson(
            this.buildBeforePayload(params.method, params.request, beforeRaw),
          ) ?? Prisma.JsonNull,
        after: this.safeJson(afterRaw) ?? Prisma.JsonNull,
        ipAddress: params.request.ip ?? null,
        userAgent:
          (params.request.headers['user-agent'] as string | undefined) ?? null,
        createdAt: new Date(),
      },
    });
  }

  private extractResource(path: string): string {
    const parts = path.replace(/\/api\/v1\//, '').split('/');
    return parts[0] ?? path;
  }

  private extractResourceId(request: Request): string {
    if (typeof request.params['id'] === 'string' && request.params['id'].length > 0) {
      return request.params['id'];
    }

    const firstParam = Object.values(request.params).find(
      (value) => typeof value === 'string' && value.length > 0,
    );
    return (firstParam as string | undefined) ?? '';
  }

  private extractStoreId(request: Request): string | null {
    const body = request.body as Record<string, unknown> | undefined;
    const query = request.query as Record<string, unknown>;

    const candidate =
      (request.params['storeId'] as string | undefined) ??
      (body?.['storeId'] as string | undefined) ??
      (query['storeId'] as string | undefined);

    return typeof candidate === 'string' && candidate.length > 0 ? candidate : null;
  }

  private buildBeforePayload(method: string, request: Request, beforeRaw: unknown): unknown {
    if (!EDIT_METHODS.has(method)) return null;

    return {
      before: beforeRaw,
      requestBody: request.body ?? null,
    };
  }

  private async captureBeforeSnapshot(
    request: Request,
    tenantId: string | undefined,
    method: string,
    resourceType: string,
    resourceId: string,
  ): Promise<unknown> {
    if (!tenantId || !EDIT_METHODS.has(method) || !resourceId) return null;

    const model = this.resolveModelFromResource(resourceType);
    if (!model) return null;

    const delegate = (this.prisma as unknown as Record<string, any>)[model];
    if (!delegate || typeof delegate.findFirst !== 'function') return null;

    try {
      return await delegate.findFirst({
        where: {
          tenantId,
          id: resourceId,
        },
      });
    } catch {
      return null;
    }
  }

  private resolveModelFromResource(resourceType: string): string | null {
    const normalized = resourceType.split('/')[0]?.toLowerCase() ?? '';
    const map: Record<string, string> = {
      users: 'user',
      stores: 'store',
      products: 'product',
      stock: 'stockBalance',
      movements: 'stockMovement',
      pdv: 'sale',
      financial: 'financialEntry',
      catalog: 'catalogProduct',
      billing: 'billingSubscription',
      roles: 'role',
      permissions: 'permission',
      tenants: 'tenant',
      warehouses: 'warehouse',
      skus: 'sku',
    };

    return map[normalized] ?? null;
  }

  private safeJson(payload: unknown): Prisma.InputJsonValue | null {
    if (payload === undefined || payload === null) return null;

    let serialized = '';
    try {
      serialized = JSON.stringify(payload);
    } catch {
      return {
        truncated: true,
        reason: 'non-serializable-payload',
      };
    }

    const size = Buffer.byteLength(serialized, 'utf8');
    if (size <= MAX_PAYLOAD_BYTES) {
      return JSON.parse(serialized) as Prisma.InputJsonValue;
    }

    return {
      truncated: true,
      originalSizeBytes: size,
      maxSizeBytes: MAX_PAYLOAD_BYTES,
      preview: serialized.slice(0, MAX_PAYLOAD_BYTES),
    };
  }
}
