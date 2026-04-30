export interface JwtPayload {
  sub: string;
  tenantId: string | null;
  email: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  tenantId: string | null;
  permissions: string[];
}

export type UserRole = 'SUPERADMIN' | 'ADMIN' | 'MANAGER' | 'SELLER' | 'VIEWER';
