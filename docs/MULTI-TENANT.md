# Guia de Multi-Tenancy — Moda System

## Estratégia: Row-Level Tenancy

Todos os tenants compartilham o mesmo banco PostgreSQL. O isolamento é garantido pela coluna `tenant_id` (UUID) em **todas as tabelas de negócio**.

## Regras Obrigatórias

### 1. Toda query de negócio deve incluir tenantId

```typescript
// ✅ CORRETO
await prisma.product.findMany({ where: { tenantId, deletedAt: null } });

// ❌ ERRADO — vaza dados entre tenants
await prisma.product.findMany({ where: { deletedAt: null } });
```

### 2. tenantId vem sempre de req.tenantId

```typescript
// ✅ Via decorator
@Get('/products')
@UseGuards(TenantGuard, JwtAuthGuard, PermissionGuard)
async list(@TenantId() tenantId: string) {
  return this.service.list(tenantId);
}

// ❌ NUNCA do body, query param ou path param
```

### 3. Services recebem tenantId como 1º parâmetro

```typescript
async list(tenantId: string, query: ListDto): Promise<PaginatedResponse<ProductDto>> {
  // tenantId sempre como primeiro argumento
}
```

### 4. Ordem obrigatória dos guards

```typescript
@UseGuards(TenantGuard, JwtAuthGuard, PermissionGuard)
```

## Checklist de Revisão

- [ ] TenantMiddleware aplicado na rota
- [ ] tenantId extraído de `req.tenantId` via `@TenantId()`
- [ ] Toda query Prisma inclui `tenantId` no `where`
- [ ] Guards na ordem correta
- [ ] JWT `tenantId` validado contra `req.tenantId`
- [ ] Teste de isolamento de tenant implementado
