import { PrismaClient, PlanStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEFAULT_PERMISSIONS = [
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
];

const ALL_KEYS = DEFAULT_PERMISSIONS.map((p) => p.key);

const DEFAULT_ROLES = [
  { name: 'Admin', slug: 'admin', permissionKeys: ALL_KEYS },
  {
    name: 'Gerente',
    slug: 'gerente',
    permissionKeys: ALL_KEYS.filter((k) => !['usuarios:deletar', 'configuracoes:editar'].includes(k)),
  },
  {
    name: 'Vendedor',
    slug: 'vendedor',
    permissionKeys: ['produtos:visualizar', 'estoque:visualizar', 'pdv:vender', 'pdv:abrir_caixa', 'pdv:fechar_caixa'],
  },
  {
    name: 'Caixa',
    slug: 'caixa',
    permissionKeys: ['pdv:vender', 'pdv:abrir_caixa', 'pdv:fechar_caixa', 'pdv:sangria', 'estoque:visualizar'],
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
];

async function seedPermissions() {
  for (const perm of DEFAULT_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { resource: perm.resource, action: perm.action },
      create: perm,
    });
  }
  console.log('✅ Permissions criadas:', DEFAULT_PERMISSIONS.length);
}

async function seedDefaultRolesForTenant(tenantId: string) {
  const allPermissions = await prisma.permission.findMany({ where: { key: { in: ALL_KEYS } } });
  const permMap = new Map(allPermissions.map((p) => [p.key, p.id]));

  for (const roleTemplate of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: { tenantId_slug: { tenantId, slug: roleTemplate.slug } },
      update: { name: roleTemplate.name, isSystem: true },
      create: { tenantId, name: roleTemplate.name, slug: roleTemplate.slug, isSystem: true },
    });

    const data = roleTemplate.permissionKeys
      .filter((k) => permMap.has(k))
      .map((k) => ({ roleId: role.id, permissionId: permMap.get(k)! }));

    await prisma.rolePermission.createMany({ data, skipDuplicates: true });
  }
}

async function main() {
  console.log('🌱 Iniciando seed...');

  // 1. Planos
  const starterPlan = await prisma.plan.upsert({
    where: { id: 'plan-starter-id' },
    update: { maxStores: 1, maxUsers: 5, hasCatalog: false, priceMonthly: 99 },
    create: { id: 'plan-starter-id', name: 'Starter', maxStores: 1, maxUsers: 5, hasCatalog: false, priceMonthly: 99 },
  });

  const proPlan = await prisma.plan.upsert({
    where: { id: 'plan-pro-id' },
    update: { maxStores: 3, maxUsers: 20, hasCatalog: true, priceMonthly: 249 },
    create: { id: 'plan-pro-id', name: 'Pro', maxStores: 3, maxUsers: 20, hasCatalog: true, priceMonthly: 249 },
  });

  const enterprisePlan = await prisma.plan.upsert({
    where: { id: 'plan-enterprise-id' },
    update: { maxStores: -1, maxUsers: -1, hasCatalog: true, priceMonthly: 599 },
    create: { id: 'plan-enterprise-id', name: 'Enterprise', maxStores: -1, maxUsers: -1, hasCatalog: true, priceMonthly: 599 },
  });

  console.log('✅ Planos criados:', starterPlan.name, proPlan.name, enterprisePlan.name);

  // 2. Permissions globais
  await seedPermissions();

  // 3. Tenant demo
  const demoTenant = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: {},
    create: { slug: 'demo', name: 'Loja Demo', planId: proPlan.id, planStatus: PlanStatus.ACTIVE, settings: { maxDiscountPercent: 20 } },
  });

  console.log('✅ Tenant demo criado:', demoTenant.slug);

  // 4. Roles padrão para o tenant demo
  await seedDefaultRolesForTenant(demoTenant.id);
  console.log('✅ Roles RBAC criadas para tenant demo');

  // 5. Usuário admin
  const passwordHash = await bcrypt.hash('Admin@123', 12);
  const adminUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: demoTenant.id, email: 'admin@demo.com' } },
    update: {},
    create: { tenantId: demoTenant.id, email: 'admin@demo.com', passwordHash, name: 'Admin Demo' },
  });

  // 6. Atribuir role admin ao usuário
  const adminRole = await prisma.role.findFirst({ where: { tenantId: demoTenant.id, slug: 'admin' } });
  if (adminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
      update: {},
      create: { userId: adminUser.id, roleId: adminRole.id },
    });
  }

  console.log('✅ Admin criado:', adminUser.email);

  // 7. Loja e depósito padrão
  const defaultStore = await prisma.store.upsert({
    where: { id: 'store-demo-id' },
    update: {},
    create: { id: 'store-demo-id', tenantId: demoTenant.id, name: 'Loja Principal', address: 'Rua Demo, 100' },
  });

  await prisma.warehouse.upsert({
    where: { id: 'warehouse-demo-id' },
    update: {},
    create: { id: 'warehouse-demo-id', tenantId: demoTenant.id, storeId: defaultStore.id, name: 'Depósito Principal' },
  });

  console.log('✅ Loja e depósito criados');
  console.log('\n🎉 Seed concluído!');
  console.log('   Tenant:  demo.localhost:3000');
  console.log('   Email:   admin@demo.com');
  console.log('   Senha:   Admin@123');
  console.log('\n   Adicione ao /etc/hosts: 127.0.0.1 demo.localhost');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
