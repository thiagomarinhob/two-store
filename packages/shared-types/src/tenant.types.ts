import { PlanStatus } from './rbac.types';

export interface Plan {
  id: string;
  name: string;
  maxStores: number;
  maxUsers: number;
  hasCatalog: boolean;
  priceMonthly: number;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  planId: string;
  planStatus: PlanStatus;
  trialEndsAt: Date | null;
  settings: TenantSettings;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface TenantSettings {
  maxDiscountPercent?: number;
  allowOnlineCatalog?: boolean;
  customDomain?: string | null;
}

export interface TenantContext {
  id: string;
  slug: string;
  planStatus: PlanStatus;
  settings: TenantSettings;
}
