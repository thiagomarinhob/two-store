import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RegisterTenantDto } from './dto/register-tenant.dto';

@Injectable()
export class TenantService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterTenantDto) {
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Slug já está em uso.');
    }

    // TODO: criar em 1 transação: Tenant + User admin + Store + RBAC + Warehouse
    // TODO: enviar e-mail de boas-vindas
    return { data: { slug: dto.slug, message: 'Tenant criado. Verifique seu e-mail.' }, meta: null };
  }

  async checkSlug(slug: string) {
    const slugRegex = /^[a-z0-9-]{3,}$/;
    if (!slugRegex.test(slug)) {
      throw new ConflictException('Slug inválido. Use apenas letras minúsculas, números e hífens (mín. 3 chars).');
    }

    const existing = await this.prisma.tenant.findUnique({
      where: { slug },
      select: { id: true },
    });

    return { data: { available: !existing, slug }, meta: null };
  }
}
