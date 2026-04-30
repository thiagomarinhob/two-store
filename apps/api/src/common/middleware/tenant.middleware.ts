import {
  Injectable,
  NestMiddleware,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

interface TenantCache {
  id: string;
  slug: string;
  planStatus: string;
  settings: unknown;
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const hostname = req.hostname;
    const slug = hostname.split('.')[0] ?? '';

    const superadminSubdomain = process.env['SUPERADMIN_SUBDOMAIN'] ?? 'app';
    if (!slug || slug === superadminSubdomain || slug === 'localhost') {
      return next();
    }

    const cacheKey = `tenant:slug:${slug}`;
    let tenant = await this.redis.get<TenantCache>(cacheKey);

    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({
        where: { slug, deletedAt: null },
        select: { id: true, slug: true, planStatus: true, settings: true },
      });

      if (!tenant) throw new NotFoundException('Tenant não encontrado');

      await this.redis.set(cacheKey, tenant, 300);
    }

    if (tenant.planStatus === 'SUSPENDED') {
      throw new ForbiddenException('Conta suspensa. Entre em contato com o suporte.');
    }

    (req as unknown as Record<string, unknown>)['tenantId'] = tenant.id;
    (req as unknown as Record<string, unknown>)['tenant'] = tenant;
    next();
  }
}
