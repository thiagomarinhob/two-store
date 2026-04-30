import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

export const TenantId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const tenantId = (request as unknown as Record<string, unknown>)['tenantId'] as string | undefined;
    if (!tenantId) {
      throw new Error('tenantId não encontrado na request. Verifique o TenantMiddleware e TenantGuard.');
    }
    return tenantId;
  },
);
