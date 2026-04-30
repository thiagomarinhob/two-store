import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PERMISSION_KEY } from '../decorators/requires-permission.decorator';
import { CurrentUserPayload } from '../decorators/current-user.decorator';
import { RbacService } from '../../modules/rbac/rbac.service';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<string | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as unknown as Record<string, unknown>)['user'] as
      | CurrentUserPayload
      | undefined;

    if (!user) {
      throw new ForbiddenException('Usuário não autenticado.');
    }

    // Superadmin bypasses permission checks
    if (user.tenantId === null) return true;

    const tenantId = (request as unknown as Record<string, unknown>)['tenantId'] as
      | string
      | undefined;

    const permissions = await this.rbacService.getUserPermissions(
      user.sub,
      tenantId ?? user.tenantId,
    );

    if (!permissions.includes(requiredPermission)) {
      throw new ForbiddenException(`Permissão '${requiredPermission}' necessária.`);
    }

    return true;
  }
}
