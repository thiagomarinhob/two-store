# Arquitetura — Moda System

## Visão Geral

Sistema SaaS multi-tenant para gestão de lojas de vestuário. Row-level tenancy via `tenant_id` em todas as tabelas de negócio.

## Componentes

| Componente | Tecnologia | Porta |
|---|---|---|
| API REST | NestJS + TypeScript | 3001 |
| Frontend | Next.js 14 App Router | 3000 |
| Banco | PostgreSQL 16 | 5432 |
| Cache/Filas | Redis 7 + Bull | 6379 |

## Fluxo de Requisição

```
Request → TenantMiddleware (resolve slug → tenantId)
        → TenantGuard (valida planStatus)
        → JwtAuthGuard (valida token + tenantId match)
        → PermissionGuard (verifica permissão RBAC)
        → Controller → Service (tenantId como 1º parâmetro)
        → Prisma (sempre com where: { tenantId })
```

## Resolução de Tenant

- `demo.moda.app` → slug `demo` → lookup Redis → lookup Postgres → `req.tenantId`
- `app.moda.app` → superadmin, sem tenant
- Cache no Redis com TTL de 5 minutos

## Multi-tenant

Ver [MULTI-TENANT.md](./MULTI-TENANT.md) para guia detalhado.
