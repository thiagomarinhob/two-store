export enum Status {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  PENDING = 'PENDING',
  SUSPENDED = 'SUSPENDED',
  CANCELLED = 'CANCELLED',
}

export enum PlanStatus {
  TRIAL = 'TRIAL',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  CANCELLED = 'CANCELLED',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  AWAITING_PAYMENT = 'AWAITING_PAYMENT',
  PAID = 'PAID',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export enum MovementType {
  PURCHASE_ENTRY = 'PURCHASE_ENTRY',
  SALE_EXIT = 'SALE_EXIT',
  MANUAL_ADJUSTMENT = 'MANUAL_ADJUSTMENT',
  TRANSFER_IN = 'TRANSFER_IN',
  TRANSFER_OUT = 'TRANSFER_OUT',
  RETURN_ENTRY = 'RETURN_ENTRY',
  RETURN_EXIT = 'RETURN_EXIT',
}

export enum Module {
  PRODUCTS = 'produtos',
  STOCK = 'estoque',
  MOVEMENTS = 'movimentacoes',
  POS = 'pdv',
  FINANCIAL = 'financeiro',
  USERS = 'usuarios',
  REPORTS = 'relatorios',
  SETTINGS = 'configuracoes',
  CATALOG = 'catalogo',
}

export enum Permission {
  PRODUCTS_VIEW = 'produtos:visualizar',
  PRODUCTS_CREATE = 'produtos:criar',
  PRODUCTS_EDIT = 'produtos:editar',
  PRODUCTS_DELETE = 'produtos:deletar',
  STOCK_VIEW = 'estoque:visualizar',
  STOCK_CREATE = 'estoque:criar',
  STOCK_EDIT = 'estoque:editar',
  MOVEMENTS_VIEW = 'movimentacoes:visualizar',
  MOVEMENTS_CREATE = 'movimentacoes:criar',
  MOVEMENTS_MANUAL_ADJUSTMENT = 'movimentacoes:ajuste_manual',
  POS_SELL = 'pdv:vender',
  POS_CANCEL_SALE = 'pdv:cancelar_venda',
  POS_APPROVE_DISCOUNT = 'pdv:aprovar_desconto',
  POS_OPEN_CASH = 'pdv:abrir_caixa',
  POS_CLOSE_CASH = 'pdv:fechar_caixa',
  POS_WITHDRAWAL = 'pdv:sangria',
  FINANCIAL_VIEW = 'financeiro:visualizar',
  FINANCIAL_EXPORT = 'financeiro:exportar',
  FINANCIAL_EDIT = 'financeiro:editar',
  USERS_VIEW = 'usuarios:visualizar',
  USERS_CREATE = 'usuarios:criar',
  USERS_EDIT = 'usuarios:editar',
  USERS_DELETE = 'usuarios:deletar',
  REPORTS_VIEW = 'relatorios:visualizar',
  REPORTS_EXPORT = 'relatorios:exportar',
  SETTINGS_VIEW = 'configuracoes:visualizar',
  SETTINGS_EDIT = 'configuracoes:editar',
  CATALOG_VIEW = 'catalogo:visualizar',
  CATALOG_EDIT = 'catalogo:editar',
}

export type PermissionKey = `${Module}:${string}`;

export interface Role {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: RolePermission[];
  usersCount: number;
}

export interface RolePermission {
  id: string;
  key: Permission;
  resource: Module;
  action: string;
  description: string | null;
}

export interface UserPermission {
  tenantId: string;
  userId: string;
  permissionKey: PermissionKey;
}
