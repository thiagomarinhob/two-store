import { ConflictException, NotFoundException } from '@nestjs/common';
import { RbacService } from './rbac.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';

const prisma = {
  userRole: { findMany: jest.fn(), upsert: jest.fn() },
  userPermission: { findMany: jest.fn(), createMany: jest.fn(), deleteMany: jest.fn() },
  role: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findFirstOrThrow: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  permission: { findMany: jest.fn() },
  rolePermission: { createMany: jest.fn(), deleteMany: jest.fn() },
  $transaction: jest.fn(),
};

const redis = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
};

describe('RbacService', () => {
  let service: RbacService;

  beforeEach(() => {
    service = new RbacService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    );
    jest.clearAllMocks();
    redis.get.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
      fn(prisma),
    );
  });

  it('calcula permissões por roles e permissões individuais filtrando pelo tenant', async () => {
    prisma.userRole.findMany.mockResolvedValue([
      {
        role: {
          rolePermissions: [
            { permission: { key: 'pdv:vender' } },
            { permission: { key: 'estoque:visualizar' } },
          ],
        },
      },
    ]);
    prisma.userPermission.findMany.mockResolvedValue([
      { permission: { key: 'financeiro:exportar' } },
      { permission: { key: 'pdv:vender' } },
    ]);

    const result = await service.getUserPermissions('user-1', 'tenant-1');

    expect(prisma.userRole.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          role: { tenantId: 'tenant-1' },
        },
      }),
    );
    expect(prisma.userPermission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', tenantId: 'tenant-1' },
      }),
    );
    expect(result).toEqual([
      'pdv:vender',
      'estoque:visualizar',
      'financeiro:exportar',
    ]);
  });

  it('cria perfil com slug único por tenant e vincula permissões válidas', async () => {
    prisma.role.findFirst.mockResolvedValue(null);
    prisma.permission.findMany.mockResolvedValue([
      { id: 'perm-1', key: 'pdv:vender' },
      { id: 'perm-2', key: 'estoque:visualizar' },
    ]);
    prisma.role.create.mockResolvedValue({
      id: 'role-1',
      tenantId: 'tenant-1',
      name: 'Operador',
      slug: 'operador',
      description: null,
      isSystem: false,
      rolePermissions: [],
      _count: { userRoles: 0 },
    });

    const result = await service.createRole('tenant-1', {
      name: 'Operador',
      slug: 'operador',
      permissionKeys: ['pdv:vender', 'estoque:visualizar'],
    });

    expect(prisma.role.findFirst).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-1', slug: 'operador' },
      select: { id: true },
    });
    expect(prisma.role.create).toHaveBeenCalledWith({
      data: {
        tenantId: 'tenant-1',
        name: 'Operador',
        slug: 'operador',
        description: undefined,
        isSystem: false,
      },
      include: expect.any(Object),
    });
    expect(prisma.rolePermission.createMany).toHaveBeenCalledWith({
      data: [
        { roleId: 'role-1', permissionId: 'perm-1' },
        { roleId: 'role-1', permissionId: 'perm-2' },
      ],
      skipDuplicates: true,
    });
    expect(result.data.slug).toBe('operador');
  });

  it('recusa criar perfil com slug duplicado no mesmo tenant', async () => {
    prisma.role.findFirst.mockResolvedValue({ id: 'role-1' });

    await expect(
      service.createRole('tenant-1', {
        name: 'Operador',
        slug: 'operador',
        permissionKeys: [],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('não permite editar permissões de perfil de outro tenant', async () => {
    prisma.role.findFirst.mockResolvedValue(null);

    await expect(
      service.updateRole('tenant-1', 'role-other-tenant', {
        permissionKeys: ['pdv:vender'],
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.rolePermission.deleteMany).not.toHaveBeenCalled();
  });
});
