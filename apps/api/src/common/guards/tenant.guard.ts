import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const tenantId = (request as unknown as Record<string, unknown>)['tenantId'] as string | undefined;

    if (!tenantId) {
      throw new UnauthorizedException('Tenant não identificado na requisição.');
    }

    const planStatus = (request as unknown as Record<string, unknown>)['tenant'] as
      | { planStatus: string }
      | undefined;

    if (planStatus?.planStatus === 'SUSPENDED') {
      throw new ForbiddenException('Conta suspensa. Entre em contato com o suporte.');
    }

    return true;
  }
}
