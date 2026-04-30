import { RbacController } from './rbac.controller';
import { RbacService } from './rbac.service';

const rbacService = {
  listRoles: jest.fn(),
  getRole: jest.fn(),
  createRole: jest.fn(),
  updateRole: jest.fn(),
  deleteRole: jest.fn(),
  assignUserPermissions: jest.fn(),
  removeUserPermission: jest.fn(),
};

describe('RbacController', () => {
  let controller: RbacController;

  beforeEach(() => {
    controller = new RbacController(rbacService as unknown as RbacService);
    jest.clearAllMocks();
  });

  it('lista perfis do tenant atual', async () => {
    rbacService.listRoles.mockResolvedValue({ data: [], meta: null });

    const result = await controller.listRoles('tenant-1');

    expect(rbacService.listRoles).toHaveBeenCalledWith('tenant-1');
    expect(result).toEqual({ data: [], meta: null });
  });

  it('cria perfil usando tenantId da request', async () => {
    const dto = {
      name: 'Operador',
      slug: 'operador',
      permissionKeys: ['pdv:vender'],
    };
    rbacService.createRole.mockResolvedValue({
      data: { id: 'role-1', ...dto },
      meta: null,
    });

    const result = await controller.createRole('tenant-1', dto);

    expect(rbacService.createRole).toHaveBeenCalledWith('tenant-1', dto);
    expect(result.data.slug).toBe('operador');
  });

  it('atribui permissões individuais sem receber tenantId pelo body', async () => {
    const dto = { permissionKeys: ['financeiro:exportar'] };
    rbacService.assignUserPermissions.mockResolvedValue({ data: null, meta: null });

    await controller.assignUserPermissions('tenant-1', 'user-1', dto);

    expect(rbacService.assignUserPermissions).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      dto.permissionKeys,
    );
  });
});
