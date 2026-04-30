import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TenantService } from './tenant.service';
import { RegisterTenantDto } from './dto/register-tenant.dto';

@ApiTags('tenants')
@Controller()
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post('public/tenants/register')
  @ApiOperation({ summary: 'Registrar novo tenant (onboarding)' })
  @ApiResponse({ status: 201, description: 'Tenant criado com sucesso' })
  @ApiResponse({ status: 409, description: 'Slug ou email já em uso' })
  async register(@Body() dto: RegisterTenantDto) {
    return this.tenantService.register(dto);
  }

  @Post('public/tenants/check-slug')
  @ApiOperation({ summary: 'Verificar disponibilidade de slug' })
  async checkSlug(@Body('slug') slug: string) {
    return this.tenantService.checkSlug(slug);
  }
}
