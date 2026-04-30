import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

const PERMISSIONS_TTL = 300; // 5 minutes

export const DEFAULT_PERMISSIONS = [
  { key: 'produtos:visualizar', resource: 'produtos', action: 'visualizar' },
  { key: 'produtos:criar', resource: 'produtos', action: 'criar' },
  { key: 'produtos:editar', resource: 'produtos', action: 'editar' },
  { key: 'produtos:deletar', resource: 'produtos', action: 'deletar' },
  { key: 'estoque:visualizar', resource: 'estoque', action: 'visualizar' },
  { key: 'estoque:criar', resource: 'estoque', action: 'criar' },
  { key: 'estoque:editar', resource: 'estoque', action: 'editar' },
  { key: 'movimentacoes:visualizar', resource: 'movimentacoes', action: 'visualizar' },
  { key: 'movimentacoes:criar', resource: 'movimentacoes', action: 'criar' },
  { key: 'movimentacoes:ajuste_manual', resource: 'movimentacoes', action: 'ajuste_manual' },
  { key: 'pdv:vender', resource: 'pdv', action: 'vender' },
  { key: 'pdv:cancelar_venda', resource: 'pdv', action: 'cancelar_venda' },
  { key: 'pdv:aprovar_desconto', resource: 'pdv', action: 'aprovar_desconto' },
  { key: 'pdv:abrir_caixa', resource: 'pdv', action: 'abrir_caixa' },
  { key: 'pdv:fechar_caixa', resource: 'pdv', action: 'fechar_caixa' },
  { key: 'pdv:sangria', resource: 'pdv', action: 'sangria' },
  { key: 'financeiro:visualizar', resource: 'financeiro', action: 'visualizar' },
  { key: 'financeiro:exportar', resource: 'financeiro', action: 'exportar' },
  { key: 'financeiro:editar', resource: 'financeiro', action: 'editar' },
  { key: 'usuarios:visualizar', resource: 'usuarios', action: 'visualizar' },
  { key: 'usuarios:criar', resource: 'usuarios', action: 'criar' },
  { key: 'usuarios:editar', resource: 'usuarios', action: 'editar' },
  { key: 'usuarios:deletar', resource: 'usuarios', action: 'deletar' },
  { key: 'relatorios:visualizar', resource: 'relatorios', action: 'visualizar' },
  { key: 'relatorios:exportar', resource: 'relatorios', action: 'exportar' },
  { key: 'configuracoes:visualizar', resource: 'configuracoes', action: 'visualizar' },
  { key: 'configuracoes:editar', resource: 'configuracoes', action: 'editar' },
  { key: 'catalogo:visualizar', resource: 'catalogo', action: 'visualizar' },
  { key: 'catalogo:editar', resource: 'catalogo', action: 'editar' },
] as const;

const ALL_PERMISSION_KEYS = DEFAULT_PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLES = [
  { name: 'Admin', slug: 'admin', permissionKeys: ALL_PERMISSION_KEYS },
  {
    name: 'Gerente',
    slug: 'gerente',
    permissionKeys: ALL_PERMISSION_KEYS.filter(
      (k) => !['usuarios:deletar', 'configuracoes:editar'].includes(k),
    ),
  },
  {
    name: 'Vendedor',
    slug: 'vendedor',
    permissionKeys: [
      'produtos:visualizar',
      'estoque:visualizar',
      'pdv:vender',
      'pdv:abrir_caixa',
      'pdv:fechar_caixa',
    ],
  },
  {
    name: 'Caixa',
    slug: 'caixa',
    permissionKeys: [
      'pdv:vender',
      'pdv:abrir_caixa',
      'pdv:fechar_caixa',
      'pdv:sangria',
      'estoque:visualizar',
    ],
  },
  {
    name: 'Estoquista',
    slug: 'estoquista',
    permissionKeys: [
      'produtos:visualizar',
      'estoque:visualizar',
      'estoque:criar',
      'estoque:editar',
      'movimentacoes:visualizar',
      'movimentacoes:criar',
      'movimentacoes:ajuste_manual',
    ],
  },
] as const;

type RoleWithRelations = {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  rolePermissions?: Array<{
    permission: {
      id: string;
      key: string;
      resource: string;
      action: string;
      description?: string | null;
    };
  }>;
  _count?: { userRoles: number };
};

const ROLE_INCLUDE = {
  rolePermissions: { include: { permission: true } },
  _count: { select: { userRoles: true } },
};

@Injectable()
export class RbacService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getUserPermissions(userId: string, tenantId: string): Promise<string[]> {
    const cacheKey = `permissions:${tenantId}:${userId}`;
    const cached = await this.redis.get<string[]>(cacheKey);
    if (cached) return cached;

    const userRoles = await this.prisma.userRole.findMany({
      where: { userId, role: { tenantId } },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    const userPermissions = await this.prisma.userPermission.findMany({
      where: { userId, tenantId },
      include: { permission: true },
    });

    const permissions = [
      ...new Set(
        [
          ...userRoles.flatMap((ur) =>
            ur.role.rolePermissions.map((rp) => rp.permission.key),
          ),
          ...userPermissions.map((up) => up.permission.key),
        ],
      ),
    ];

    await this.redis.set(cacheKey, permissions, PERMISSIONS_TTL);
    return permissions;
  }

  async invalidateUserPermissionsCache(userId: string, tenantId: string): Promise<void> {
    await this.redis.del(`permissions:${tenantId}:${userId}`);
  }

  async assignRoleToUser(
    userId: string,
    roleId: string,
    tenantId: string,
    storeId?: string,
  ): Promise<void> {
    const role = await this.prisma.role.findFirstOrThrow({
      where: { id: roleId, tenantId },
    });

    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      update: { storeId: storeId ?? null },
      create: { userId, roleId: role.id, storeId: storeId ?? null },
    });

    await this.invalidateUserPermissionsCache(userId, tenantId);
  }

  async seedDefaultRoles(tenantId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const allPermissions = await tx.permission.findMany({
        where: { key: { in: ALL_PERMISSION_KEYS } },
      });

      const permMap = new Map(allPermissions.map((p) => [p.key, p.id]));

      for (const roleTemplate of DEFAULT_ROLES) {
        const existing = await tx.role.findFirst({
          where: { tenantId, slug: roleTemplate.slug },
        });

        const role =
          existing ??
          (await tx.role.create({
            data: {
              tenantId,
              name: roleTemplate.name,
              slug: roleTemplate.slug,
              isSystem: true,
            },
          }));

        const rolePermissionsData = roleTemplate.permissionKeys
          .filter((k) => permMap.has(k))
          .map((k) => ({ roleId: role.id, permissionId: permMap.get(k)! }));

        await tx.rolePermission.createMany({
          data: rolePermissionsData,
          skipDuplicates: true,
        });
      }
    });
  }

  async listRoles(tenantId: string) {
    const roles = await this.prisma.role.findMany({
      where: { tenantId },
      include: ROLE_INCLUDE,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });

    return { data: roles.map((role) => this.mapRole(role)), meta: null };
  }

  async getRole(tenantId: string, roleId: string) {
    const role = await this.findRoleOrThrow(tenantId, roleId);
    return { data: this.mapRole(role), meta: null };
  }

  async createRole(tenantId: string, dto: CreateRoleDto) {
    await this.ensureUniqueSlug(tenantId, dto.slug);
    const permissions = await this.resolvePermissions(dto.permissionKeys);
    const data = {
      tenantId,
      name: dto.name,
      slug: dto.slug,
      isSystem: false,
      ...(dto.description !== undefined ? { description: dto.description } : {}),
    };

    const role = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data,
        include: ROLE_INCLUDE,
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            roleId: created.id,
            permissionId: permission.id,
          })),
          skipDuplicates: true,
        });
      }

      return created;
    });

    return { data: this.mapRole(role), meta: null };
  }

  async updateRole(tenantId: string, roleId: string, dto: UpdateRoleDto) {
    const current = await this.findRoleOrThrow(tenantId, roleId);
    if (dto.slug && dto.slug !== current.slug) {
      await this.ensureUniqueSlug(tenantId, dto.slug, roleId);
    }

    const permissions = dto.permissionKeys
      ? await this.resolvePermissions(dto.permissionKeys)
      : null;
    const data = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
    };

    const role = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
        where: { id: roleId },
        data,
        include: ROLE_INCLUDE,
      });

      if (permissions) {
        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (permissions.length > 0) {
          await tx.rolePermission.createMany({
            data: permissions.map((permission) => ({
              roleId,
              permissionId: permission.id,
            })),
            skipDuplicates: true,
          });
        }
      }

      return updated;
    });

    return { data: this.mapRole(role), meta: null };
  }

  async deleteRole(tenantId: string, roleId: string): Promise<void> {
    const role = await this.findRoleOrThrow(tenantId, roleId);
    if (role.isSystem) {
      throw new ConflictException('Perfis padrão do sistema não podem ser excluídos.');
    }

    await this.prisma.role.delete({ where: { id: roleId } });
  }

  async assignUserPermissions(
    tenantId: string,
    userId: string,
    permissionKeys: string[],
  ) {
    await this.ensureUserInTenant(tenantId, userId);
    const permissions = await this.resolvePermissions(permissionKeys);

    if (permissions.length > 0) {
      await this.prisma.userPermission.createMany({
        data: permissions.map((permission) => ({
          tenantId,
          userId,
          permissionId: permission.id,
        })),
        skipDuplicates: true,
      });
    }

    await this.invalidateUserPermissionsCache(userId, tenantId);
    return { data: null, meta: null };
  }

  async removeUserPermission(
    tenantId: string,
    userId: string,
    permissionKey: string,
  ): Promise<void> {
    await this.ensureUserInTenant(tenantId, userId);
    const permissions = await this.resolvePermissions([permissionKey]);
    const permission = permissions[0];
    if (!permission) {
      throw new BadRequestException(`Permissões inválidas: ${permissionKey}`);
    }

    await this.prisma.userPermission.deleteMany({
      where: { tenantId, userId, permissionId: permission.id },
    });
    await this.invalidateUserPermissionsCache(userId, tenantId);
  }

  private async findRoleOrThrow(
    tenantId: string,
    roleId: string,
  ): Promise<RoleWithRelations> {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
      include: ROLE_INCLUDE,
    });

    if (!role) {
      throw new NotFoundException('Perfil não encontrado.');
    }

    return role;
  }

  private async ensureUniqueSlug(
    tenantId: string,
    slug: string,
    ignoreRoleId?: string,
  ): Promise<void> {
    const existing = await this.prisma.role.findFirst({
      where: { tenantId, slug },
      select: { id: true },
    });

    if (existing && existing.id !== ignoreRoleId) {
      throw new ConflictException('Slug do perfil já está em uso neste tenant.');
    }
  }

  private async resolvePermissions(permissionKeys: string[]) {
    const permissions = await this.prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
    });

    if (permissions.length !== permissionKeys.length) {
      const found = new Set(permissions.map((permission) => permission.key));
      const missing = permissionKeys.filter((key) => !found.has(key));
      throw new BadRequestException(
        `Permissões inválidas: ${missing.join(', ')}`,
      );
    }

    return permissions;
  }

  private async ensureUserInTenant(tenantId: string, userId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado neste tenant.');
    }
  }

  private mapRole(role: RoleWithRelations) {
    return {
      id: role.id,
      name: role.name,
      slug: role.slug,
      description: role.description,
      isSystem: role.isSystem,
      permissions:
        role.rolePermissions?.map((rp) => ({
          id: rp.permission.id,
          key: rp.permission.key,
          resource: rp.permission.resource,
          action: rp.permission.action,
          description: rp.permission.description ?? null,
        })) ?? [],
      usersCount: role._count?.userRoles ?? 0,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }
}
