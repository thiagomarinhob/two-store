import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { CurrentUserPayload } from '../decorators/current-user.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest<T extends CurrentUserPayload>(
    err: Error | null,
    user: T | false,
    _info: unknown,
    context: ExecutionContext,
  ): T {
    if (err || !user) {
      throw err ?? new UnauthorizedException('Token inválido ou expirado.');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const tenantId = (request as unknown as Record<string, unknown>)['tenantId'] as string | undefined;

    // Superadmin pode acessar sem tenant
    if (user.tenantId === null) {
      return user;
    }

    if (tenantId && user.tenantId !== tenantId) {
      throw new UnauthorizedException('Token não pertence a este tenant.');
    }

    return user;
  }
}
