import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TenantId } from '../../common/decorators/tenant-id.decorator';
import { RequiresPermission } from '../../common/decorators/requires-permission.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { RbacService } from './rbac.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignUserPermissionsDto } from './dto/assign-user-permissions.dto';

@ApiTags('rbac')
@ApiBearerAuth()
@Controller('rbac')
@UseGuards(TenantGuard, JwtAuthGuard, PermissionGuard)
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  @Get('roles')
  @RequiresPermission('configuracoes:visualizar')
  @ApiOperation({ summary: 'Listar perfis do tenant' })
  @ApiResponse({ status: 200, description: 'Perfis listados com sucesso' })
  listRoles(@TenantId() tenantId: string) {
    return this.rbacService.listRoles(tenantId);
  }

  @Get('roles/:roleId')
  @RequiresPermission('configuracoes:visualizar')
  @ApiOperation({ summary: 'Buscar perfil por ID' })
  @ApiResponse({ status: 200, description: 'Perfil encontrado' })
  @ApiResponse({ status: 404, description: 'Perfil não encontrado' })
  getRole(@TenantId() tenantId: string, @Param('roleId') roleId: string) {
    return this.rbacService.getRole(tenantId, roleId);
  }

  @Post('roles')
  @RequiresPermission('configuracoes:editar')
  @ApiOperation({ summary: 'Criar perfil do tenant' })
  @ApiResponse({ status: 201, description: 'Perfil criado com sucesso' })
  @ApiResponse({ status: 409, description: 'Slug já está em uso' })
  createRole(@TenantId() tenantId: string, @Body() dto: CreateRoleDto) {
    return this.rbacService.createRole(tenantId, dto);
  }

  @Patch('roles/:roleId')
  @RequiresPermission('configuracoes:editar')
  @ApiOperation({ summary: 'Atualizar perfil do tenant' })
  @ApiResponse({ status: 200, description: 'Perfil atualizado com sucesso' })
  @ApiResponse({ status: 404, description: 'Perfil não encontrado' })
  updateRole(
    @TenantId() tenantId: string,
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rbacService.updateRole(tenantId, roleId, dto);
  }

  @Delete('roles/:roleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiresPermission('configuracoes:editar')
  @ApiOperation({ summary: 'Excluir perfil customizado do tenant' })
  @ApiResponse({ status: 204, description: 'Perfil excluído com sucesso' })
  @ApiResponse({ status: 409, description: 'Perfil padrão não pode ser excluído' })
  async deleteRole(
    @TenantId() tenantId: string,
    @Param('roleId') roleId: string,
  ): Promise<void> {
    await this.rbacService.deleteRole(tenantId, roleId);
  }

  @Post('users/:userId/permissions')
  @RequiresPermission('usuarios:editar')
  @ApiOperation({ summary: 'Adicionar permissões individuais a um usuário' })
  @ApiResponse({ status: 201, description: 'Permissões atribuídas com sucesso' })
  assignUserPermissions(
    @TenantId() tenantId: string,
    @Param('userId') userId: string,
    @Body() dto: AssignUserPermissionsDto,
  ) {
    return this.rbacService.assignUserPermissions(
      tenantId,
      userId,
      dto.permissionKeys,
    );
  }

  @Delete('users/:userId/permissions/:permissionKey')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiresPermission('usuarios:editar')
  @ApiOperation({ summary: 'Remover permissão individual de um usuário' })
  @ApiResponse({ status: 204, description: 'Permissão removida com sucesso' })
  async removeUserPermission(
    @TenantId() tenantId: string,
    @Param('userId') userId: string,
    @Param('permissionKey') permissionKey: string,
  ): Promise<void> {
    await this.rbacService.removeUserPermission(
      tenantId,
      userId,
      permissionKey,
    );
  }
}
