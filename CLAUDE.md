# CLAUDE.md — Sistema de Gestão · SaaS Multi-Tenant para Lojas de Vestuário

> **Este arquivo é lido automaticamente pelo Claude Code ao iniciar uma sessão na raiz do projeto.**
> Mantenha-o sempre atualizado. **Versão 2.0 — arquitetura multi-tenant SaaS.**

---

## 1. Visão geral

Sistema SaaS **multi-tenant**, modular e multi-usuário para gestão de lojas de vestuário.
Cada cliente (tenant) é uma empresa independente — dados, usuários, estoque e financeiro
completamente isolados entre tenants.

**Modelo de negócio:** plataforma vendida como serviço para diferentes empresas de varejo
de vestuário. Um tenant pode ter uma ou várias lojas físicas.

**Módulos em ordem de implementação:**

1. 🏗️ Tenant — onboarding, planos, resolução por subdomínio
2. 🔐 Auth + RBAC — JWT com tenantId, guards escopados
3. 👥 Usuários + Lojas — multi-loja dentro do tenant
4. 📦 Estoque — produtos, grades, SKUs
5. 🔄 Movimentações de estoque
6. 🛒 PDV — Ponto de Venda (com modo offline)
7. 💰 Financeiro
8. 🌐 Catálogo Online (fases 1, 2, 3)
9. 💳 Billing — cobrança de planos SaaS

---

## 2. Arquitetura Multi-Tenant

### 2.1 Estratégia: Row-Level Tenancy

Todos os tenants compartilham o mesmo banco PostgreSQL e as mesmas tabelas.
O isolamento é garantido pela coluna `tenant_id` (UUID) em **todas as tabelas de negócio**, sem exceção.

| Estratégia | Vantagem | Desvantagem | Decisão |
|---|---|---|---|
| Row-level (escolhida) | Simples de operar, migrations únicas, custo baixo | Exige disciplina no código | ✅ Adotada |
| Schema-per-tenant | Isolamento forte | Migrations complexas, N schemas | ❌ |
| Database-per-tenant | Isolamento máximo | Custo alto, operação complexa | ❌ |

### 2.2 Resolução de tenant por subdomínio

```
loja-abc.moda.app   →  tenant slug "loja-abc"
loja-xyz.moda.app   →  tenant slug "loja-xyz"
app.moda.app        →  painel superadmin (sem tenant)
```

O `TenantMiddleware` extrai o subdomínio, busca o tenant no Redis (cache 5min) ou no banco,
e injeta `tenantId` no objeto `Request`. Todo o restante da aplicação consome `req.tenantId`.

### 2.3 Hierarquia de entidades

```
Tenant  (empresa cliente do SaaS)
  ├── Plan            (plano de assinatura)
  ├── Store           (loja física — 1 tenant pode ter N lojas)
  │     ├── Warehouse     (depósito vinculado à loja)
  │     └── CashRegister  (caixa PDV)
  ├── User            (pertence ao tenant, opera em N lojas com perfis diferentes)
  ├── Product / SKU   (visível em todas as lojas do tenant)
  └── Sale / Order / FinancialEntry  (todos escopados por tenant)
```

### 2.4 Regra de ouro — NUNCA vazar dados entre tenants

```typescript
// ✅ SEMPRE inclua tenantId em toda query de negócio
await prisma.product.findMany({ where: { tenantId, deletedAt: null } });

// ❌ JAMAIS faça query sem tenantId em tabela de negócio
await prisma.product.findMany({ where: { deletedAt: null } });
```

### 2.5 TenantMiddleware — implementação de referência

```typescript
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const slug = req.hostname.split('.')[0];
    if (slug === 'app') return next(); // superadmin — sem tenant

    const cacheKey = `tenant:slug:${slug}`;
    let tenant = await this.redis.get(cacheKey);

    if (!tenant) {
      tenant = await this.prisma.tenant.findUnique({
        where: { slug, deletedAt: null },
        select: { id: true, slug: true, planStatus: true, settings: true },
      });
      if (!tenant) throw new NotFoundException('Tenant não encontrado');
      await this.redis.set(cacheKey, tenant, 300); // TTL 5min
    }

    if (tenant.planStatus === 'SUSPENDED')
      throw new ForbiddenException('Conta suspensa. Entre em contato com o suporte.');

    req['tenantId'] = tenant.id;
    req['tenant'] = tenant;
    next();
  }
}
```

---

## 3. Stack tecnológica

| Camada | Tecnologia | Versão |
|---|---|---|
| Runtime | Node.js | 20 LTS |
| Backend | NestJS + TypeScript | v10 |
| ORM | Prisma | v5 |
| Banco | PostgreSQL | v16 |
| Cache/Filas | Redis + Bull | v7 |
| Frontend | Next.js + React + TypeScript | Next 14 App Router |
| UI Components | shadcn/ui | base-nova (CSS vars + oklch) |
| Estilização | Tailwind CSS + tw-animate-css | v3 |
| Validação | Zod + class-validator | — |
| Testes | Jest + Supertest + Playwright | — |
| Monorepo | Turborepo | — |
| Infra | Docker + Docker Compose | — |
| Billing | Stripe | — |

---

## 4. Estrutura de pastas

```
moda-system/
├── apps/
│   ├── api/src/
│   │   ├── modules/
│   │   │   ├── tenant/         ← ⭐ NOVO: onboarding, planos, settings
│   │   │   ├── auth/           ← JWT inclui tenantId
│   │   │   ├── users/
│   │   │   ├── rbac/
│   │   │   ├── products/
│   │   │   ├── stock/
│   │   │   ├── movements/
│   │   │   ├── pdv/
│   │   │   ├── financial/
│   │   │   ├── catalog/
│   │   │   └── billing/        ← ⭐ NOVO: planos SaaS + Stripe recorrente
│   │   ├── common/
│   │   │   ├── decorators/
│   │   │   │   ├── requires-permission.decorator.ts
│   │   │   │   ├── current-user.decorator.ts
│   │   │   │   └── tenant-id.decorator.ts      ← ⭐ NOVO: @TenantId()
│   │   │   ├── guards/
│   │   │   │   ├── tenant.guard.ts             ← ⭐ NOVO
│   │   │   │   ├── jwt-auth.guard.ts           ← atualizado: valida tenantId
│   │   │   │   └── permission.guard.ts
│   │   │   ├── middleware/
│   │   │   │   └── tenant.middleware.ts        ← ⭐ NOVO
│   │   │   ├── filters/
│   │   │   ├── interceptors/                   ← AuditInterceptor: inclui tenantId
│   │   │   └── pipes/
│   │   ├── config/
│   │   └── main.ts
│   └── web/app/
│       ├── (admin)/            ← painel do tenant (autenticado)
│       ├── (catalog)/          ← vitrine pública do tenant
│       └── (superadmin)/       ← ⭐ NOVO: gestão da plataforma SaaS
│           ├── tenants/
│           ├── planos/
│           └── relatorios/
├── packages/
│   ├── shared-types/
│   ├── ui/
│   └── validators/
├── prisma/
│   ├── schema.prisma           ← Tenant e Plan adicionados; tenant_id em todas as tabelas
│   ├── migrations/
│   └── seed.ts                 ← cria planos + tenant demo + admin demo
├── docs/
│   ├── ARCHITECTURE.md
│   ├── MULTI-TENANT.md         ← ⭐ NOVO: guia detalhado de tenancy
│   ├── DEVELOPMENT.md
│   └── modules/
├── docker-compose.yml
├── CLAUDE.md                   ← este arquivo
└── package.json
```

---

## 5. Schema Prisma — Multi-Tenant

### 5.1 Novas entidades: Tenant e Plan

```prisma
model Plan {
  id           String   @id @default(uuid())
  name         String   // "Starter" | "Pro" | "Enterprise"
  maxStores    Int      @map("max_stores")
  maxUsers     Int      @map("max_users")
  hasCatalog   Boolean  @map("has_catalog")
  priceMonthly Decimal  @map("price_monthly")
  tenants      Tenant[]
  @@map("plans")
}

model Tenant {
  id          String     @id @default(uuid())
  slug        String     @unique           // subdomínio: "loja-abc"
  name        String
  planId      String     @map("plan_id")
  planStatus  PlanStatus @default(TRIAL)
  trialEndsAt DateTime?  @map("trial_ends_at")
  settings    Json       @default("{}")    // ex: { maxDiscountPercent: 10 }
  createdAt   DateTime   @default(now())  @map("created_at")
  updatedAt   DateTime   @updatedAt       @map("updated_at")
  deletedAt   DateTime?  @map("deleted_at")
  plan        Plan       @relation(fields: [planId], references: [id])
  users       User[]
  stores      Store[]
  @@map("tenants")
}

enum PlanStatus { TRIAL ACTIVE SUSPENDED CANCELLED }
```

### 5.2 Regra obrigatória em toda tabela de negócio

```prisma
model Product {
  id        String    @id @default(uuid())
  tenantId  String    @map("tenant_id")    // ← OBRIGATÓRIO
  // ...demais campos
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")
  tenant    Tenant    @relation(fields: [tenantId], references: [id])

  @@index([tenantId])
  @@index([tenantId, deletedAt])
  @@map("products")
}
```

### 5.3 Tabelas SEM tenant_id (globais do sistema)

- `tenants` — é a própria entidade tenant
- `plans` — planos SaaS globais
- `audit_logs` — possui tenant_id mas sem FK (log imutável)

---

## 6. Guards e Decorators de Tenant

### Ordem obrigatória em toda rota protegida

```typescript
@UseGuards(TenantGuard, JwtAuthGuard, PermissionGuard)
```

- **TenantGuard** — valida que `req.tenantId` existe e plano está ativo
- **JwtAuthGuard** — valida token e confirma `jwt.tenantId === req.tenantId`
- **PermissionGuard** — verifica permissão no contexto do tenant

### Uso no controller

```typescript
@Get('/products')
@UseGuards(TenantGuard, JwtAuthGuard, PermissionGuard)
@RequiresPermission('estoque:visualizar')
async list(@TenantId() tenantId: string, @Query() query: ListProductsDto) {
  return this.productsService.list(tenantId, query);
}
```

**Regra:** `tenantId` vem SEMPRE de `req.tenantId` via `@TenantId()`.
**Nunca** do body, query param ou path param.

---

## 7. JWT com contexto de tenant

```typescript
interface JwtPayload {
  sub: string;       // userId
  tenantId: string;  // ← sempre presente (null apenas para superadmin)
  email: string;
  iat: number;
  exp: number;
}
```

O `JwtAuthGuard` valida `jwt.tenantId === req.tenantId`.
Tokens de um tenant **não podem acessar** outro tenant.

---

## 8. Comandos essenciais

```bash
# Infra local
docker compose up -d

# Dev (API + Web)
npm run dev
npm run dev --filter=api
npm run dev --filter=web

# Banco
npx prisma migrate dev
npx prisma db seed          # cria planos + tenant demo + admin demo
npx prisma studio

# Teste local com tenant
# Adicione ao /etc/hosts: 127.0.0.1 demo.localhost
# Acesse: http://demo.localhost:3000

# Testes
npm run test
npm run test:cov
npm run test:e2e

# Build + qualidade
npm run build
npm run lint && npm run typecheck
```

---

## 9. Variáveis de ambiente

```bash
# Banco
DATABASE_URL=postgresql://moda:moda@localhost:5432/moda_system

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=<256-bits>
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<256-bits>
JWT_REFRESH_EXPIRES_IN=7d

# App / Multi-tenant
APP_PORT=3001
APP_ENV=development
APP_DOMAIN=moda.app
SUPERADMIN_SUBDOMAIN=app
ALLOWED_ORIGINS=http://localhost:3000

# Storage
S3_BUCKET=moda-system-media
S3_REGION=sa-east-1
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_ENDPOINT=

# Gateway de pagamento (catálogo dos tenants)
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# Billing SaaS (cobrança dos tenants)
STRIPE_BILLING_SECRET_KEY=
STRIPE_BILLING_WEBHOOK_SECRET=

# E-mail
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@moda.app
```

---

## 10. Convenções de código

| Contexto | Padrão | Exemplo |
|---|---|---|
| Variáveis/funções | camelCase | `getStockBalance()` |
| Classes/tipos | PascalCase | `StockMovement` |
| Constantes | UPPER_SNAKE_CASE | `MAX_DISCOUNT_PERCENT` |
| Arquivos | kebab-case | `tenant.middleware.ts` |
| Rotas | kebab-case | `/api/v1/stock-movements` |
| Colunas banco | snake_case | `tenant_id`, `cost_price` |
| Enums Prisma | PascalCase | `MovementType.PURCHASE_ENTRY` |

### Padrão de resposta de API

```typescript
// Sucesso — item único
{ "data": { ...objeto }, "meta": null }

// Lista paginada
{ "data": [...], "meta": { "total": 120, "page": 1, "limit": 20, "totalPages": 6 } }

// Erro
{ "error": { "code": "STOCK_INSUFFICIENT", "message": "...", "details": {} } }
```

Nunca retornar entidade Prisma diretamente — sempre mapear para DTO de resposta.

### Códigos HTTP

```
400 — Validação de entrada        404 — Não encontrado
401 — Não autenticado             409 — Conflito
403 — Sem permissão               422 — Regra de negócio violada
                                  429 — Rate limit / 500 — Erro interno
```

---

## 11. Banco de dados — regras obrigatórias

### Toda tabela de negócio deve ter

```prisma
model ExemploModel {
  id        String    @id @default(uuid())
  tenantId  String    @map("tenant_id")    // ← OBRIGATÓRIO
  createdAt DateTime  @default(now())      @map("created_at")
  updatedAt DateTime  @updatedAt           @map("updated_at")
  deletedAt DateTime?                      @map("deleted_at")
  tenant    Tenant    @relation(fields: [tenantId], references: [id])

  @@index([tenantId])
  @@index([tenantId, deletedAt])
  @@map("exemplo_model")
}
```

### Soft delete — sempre filtrar deletedAt

```typescript
// ✅ Correto
await prisma.product.findMany({ where: { tenantId, deletedAt: null } });

// ❌ Errado — vaza dados entre tenants
await prisma.product.findMany();
```

### Transações obrigatórias em operações multi-tabela

```typescript
await prisma.$transaction(async (tx) => {
  const sale = await tx.sale.create({ data: { ...saleData, tenantId } });
  await tx.saleItem.createMany({ data: itemsData });
  await tx.stockMovement.createMany({ data: movementsData });
  await tx.financialEntry.create({ data: { ...entryData, tenantId } });
  return sale;
});
```

Nunca alterar banco em produção manualmente — sempre via `npx prisma migrate deploy`.

---

## 12. Onboarding de novo tenant

```
POST /public/tenants/register
{ name, slug, email, password, planId }

Sistema cria automaticamente em 1 transação:
  → Tenant (status: TRIAL, trialEndsAt: now + 14d)
  → User admin do tenant
  → Store padrão
  → Perfis RBAC padrão (seed por tenant)
  → Warehouse padrão

E-mail de boas-vindas enviado
Redirect → https://{slug}.moda.app/setup
```

Validações: slug único `[a-z0-9-]` min. 3 chars, email único global, plano ativo.

---

## 13. Módulo Super-Admin

- Acesso via `app.moda.app` — JWT com `tenantId: null` e role `SUPERADMIN`
- Rotas com prefixo separado: `/admin/v1/...` — **nunca misturar com `/api/v1/...`**
- Funcionalidades: listar/suspender/reativar tenants, trocar plano, métricas globais, impersonar tenant

```typescript
// Impersonation
POST /admin/v1/tenants/:id/impersonate
// Gera JWT temporário (1h) com tenantId do tenant alvo
// Registra no audit_log: quem, qual tenant, quando
```

---

## 14. Auditoria

```typescript
{
  tenantId: string;       // ← sempre presente
  userId: string;
  userEmail: string;
  action: string;         // ex: 'pdv:cancelar_venda'
  resourceType: string;
  resourceId: string;
  before: object | null;
  after: object | null;
  ipAddress: string;
  userAgent: string;
  storeId: string;
  createdAt: DateTime;
}
```

Eventos obrigatórios: cancelamento de venda, desconto, ajuste de estoque, criação/edição/exclusão
de usuário, alteração de permissões, exportação financeira, alteração de preço,
mudança de plano, impersonation de superadmin.

---

## 15. shadcn/ui — Biblioteca de Componentes

O projeto usa **shadcn/ui** como biblioteca de componentes base do frontend.

### Configuração

- **Estilo:** `base-nova` (variáveis CSS oklch, design tokens semânticos)
- **Config:** `apps/web/components.json`
- **Componentes gerados em:** `apps/web/src/components/ui/`
- **Utilitários:** `apps/web/src/lib/utils.ts` — função `cn()` (clsx + tailwind-merge)
- **Ícones:** `lucide-react`

### Adicionar novos componentes

```bash
cd apps/web
npx shadcn@latest add <componente>
# Exemplos:
npx shadcn@latest add card
npx shadcn@latest add input
npx shadcn@latest add dialog
npx shadcn@latest add table
npx shadcn@latest add select
```

### Convenções de uso

```typescript
// Importar sempre de @/components/ui/<componente>
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Compor com cn() para variantes condicionais
<Button variant="outline" className={cn('w-full', isLoading && 'opacity-50')}>
  Salvar
</Button>
```

- **Não copie** código de componentes shadcn manualmente — use sempre `npx shadcn@latest add`
- Customize via CSS variables em `app/globals.css`, não sobrescrevendo os arquivos de `src/components/ui/`
- Tokens de cor do sistema (`--primary`, `--destructive`, etc.) já estão mapeados em `globals.css`

---

## 16. Regras de negócio críticas por módulo

### 📦 Estoque

- Grade dinâmica (tamanho × cor) — cada combinação = SKU único com código de barras
- Saldo em `StockBalance (tenant_id, sku_id, warehouse_id, quantity, reserved_quantity, min_quantity)`
- **Nunca calcule saldo somando movimentações** — use sempre StockBalance
- `reserved_quantity`: reservado por pedidos aguardando pagamento. Real = `quantity - reserved_quantity`

### 🔄 Movimentações

- Nunca deletar — apenas estornar (movimentação inversa com referência à original)
- Campos obrigatórios: `tenantId`, `type`, `sku_id`, `quantity`, `warehouse_id`, `reference_id`, `userId`
- Ajuste manual: campo `motivo` obrigatório + auditoria com before/after
- Atualizar `StockBalance` na mesma transação

### 🛒 PDV

- Modo offline: IndexedDB + sync ao reconectar
- Venda: 1 transação Prisma cria `SaleItems + Payments + StockMovements + FinancialEntry` (todos com tenantId)
- Cancelamento estorna estoque e financeiro. Requer `pdv:cancelar_venda`
- Desconto acima de `Tenant.settings.maxDiscountPercent` exige `pdv:aprovar_desconto`

### 💰 Financeiro

- Lançamentos automáticos por vendas, devoluções e compras — nunca lançamentos manuais sem motivo
- Nunca deletar `FinancialEntry` — estornar com lançamento inverso vinculado
- DRE: Receita Bruta − Devoluções = Receita Líquida − CMV = Lucro Bruto − Despesas = EBITDA

### 🌐 Catálogo Online

- Reservar ao criar pedido (`reserved_quantity++`), deduzir ao confirmar pagamento
- PIX: janela de 30min → cancelamento automático via job Bull
- Catálogo em `{slug}.moda.app/loja`

---

## 17. Padrões de API

```
# Rotas de tenant
GET|POST|PATCH|DELETE  /api/v1/<recurso>
GET /api/v1/products?page=1&limit=20&category=camisetas&sort=name&order=asc

# Rotas públicas (sem tenant)
POST /public/tenants/register
POST /public/tenants/check-slug

# Rotas de superadmin
GET   /admin/v1/tenants
PATCH /admin/v1/tenants/:id/suspend
POST  /admin/v1/tenants/:id/impersonate
```

Swagger em `http://localhost:3001/api/docs`. Sempre adicionar `@ApiOperation`, `@ApiResponse`, `@ApiBearerAuth`.

---

## 18. Testes

### Cobertura mínima

- Services de negócio: **80%**
- Regras críticas e isolamento de tenant: **100%**

### Testes de isolamento — obrigatórios em todo módulo de negócio

```typescript
describe('Isolamento de tenant', () => {
  it('não deve retornar dados de outro tenant', async () => {
    const tenantA = await createTestTenant('tenant-a');
    const tenantB = await createTestTenant('tenant-b');
    await createProduct(tenantA.id, { name: 'Produto A' });

    const result = await productsService.list(tenantB.id, {});
    expect(result.data).toHaveLength(0); // tenant B não vê dados do A
  });
});
```

Banco de teste: `moda_system_test` — nunca testar contra banco de desenvolvimento.

---

## 19. Segurança — checklist obrigatório por PR

- [ ] `TenantMiddleware` aplicado na rota
- [ ] `tenantId` extraído de `req.tenantId` via `@TenantId()` — **nunca** do body ou query param
- [ ] Toda query Prisma inclui `tenantId` no `where`
- [ ] Guards na ordem: `TenantGuard → JwtAuthGuard → PermissionGuard`
- [ ] JWT `tenantId` validado contra `req.tenantId`
- [ ] DTOs validados com `class-validator`
- [ ] Nenhum campo sensível (senha, token) no response
- [ ] Rate limiting em endpoints de auth e registro de tenant
- [ ] Ação sensível gera log de auditoria com `tenantId`
- [ ] Webhook de pagamento valida `tenantId` via metadata do Stripe

---

## 20. Como criar um novo módulo

```bash
cd apps/api
nest generate module modules/nome-do-modulo
nest generate controller modules/nome-do-modulo
nest generate service modules/nome-do-modulo
mkdir src/modules/nome-do-modulo/dto
mkdir src/modules/nome-do-modulo/entities

# Schema Prisma com tenant_id obrigatório → migrar
npx prisma migrate dev --name add_nome_do_modulo

# Implementar: service (tenantId como 1º param) → controller (guards) → testes de isolamento
# Registrar no AppModule → atualizar docs/modules/nome-do-modulo.md
```

---

## 21. Fluxo de trabalho com Claude Code

### Template de prompt

```
[MÓDULO]: <nome>
[TAREFA]: <o que implementar>
[CONTEXTO]: <notas da task do Notion>
[REFERÊNCIA]: <módulo já implementado para seguir>
[RESTRIÇÕES]: <o que NÃO fazer>
[MULTI-TENANT]: Toda query Prisma deve incluir tenantId no where.
Services recebem tenantId como 1º parâmetro.
tenantId vem sempre de req.tenantId via @TenantId() — nunca do body.
Guards na ordem: TenantGuard → JwtAuthGuard → PermissionGuard.
```

### Delegar ao Claude Code

- ✅ Boilerplate NestJS (controller, service, dto, spec)
- ✅ DTOs com class-validator
- ✅ Testes unitários, integração e isolamento de tenant
- ✅ Queries Prisma com tenantId
- ✅ Swagger nos controllers
- ✅ Migrações Prisma
- ✅ Componentes React do admin usando shadcn/ui

### Revisar manualmente

- ⚠️ Toda query Prisma — verificar tenantId no where
- ⚠️ Transações com múltiplas tabelas
- ⚠️ Ordem dos guards em todo controller novo
- ⚠️ Webhooks de pagamento — tenantId via metadata Stripe
- ⚠️ Migrações antes de produção
- ⚠️ Impersonation — log de auditoria

---

## 22. Decisões de arquitetura (ADR)

| Decisão | Escolha | Motivo |
|---|---|---|
| Multi-tenancy | Row-level (tenant_id) | Simplicidade, custo baixo, migrations únicas |
| Resolução de tenant | Subdomínio | UX limpa, suporta domínio próprio no futuro |
| Cache de tenant | Redis (TTL 5min) | Evita hit no banco em toda requisição |
| Monorepo | Turborepo | Tipos e UI compartilhados |
| ORM | Prisma | Type-safety, migrations declarativas |
| Auth | JWT com tenantId + Redis blacklist | Stateless, escalável |
| Soft delete | deletedAt em todas as tabelas | Auditoria e recuperação de dados |
| Estoque | StockBalance dedicada | Performance |
| Fila | Bull (Redis) | Alertas, PIX expirado, e-mails |
| PDV offline | IndexedDB + sync | Vendas não param por falta de internet |
| Billing | Stripe | Cobrança recorrente de planos SaaS |

---

## 23. Glossário

| Termo | Significado |
|---|---|
| **Tenant** | Empresa cliente do SaaS |
| **Slug** | Identificador único do tenant no subdomínio (ex: "loja-abc") |
| **Plano** | Pacote de funcionalidades e limites contratado pelo tenant |
| **Store** | Loja física dentro de um tenant |
| **Grade** | Atributos de variação do produto (tamanho, cor) |
| **SKU** | Combinação específica de atributos — unidade mínima de estoque |
| **Warehouse** | Depósito físico vinculado a uma Store |
| **Movimentação** | Operação que altera saldo de estoque |
| **Saldo reservado** | Quantidade bloqueada por pedido aguardando pagamento |
| **Sangria / Suprimento** | Retirada / adição de dinheiro no caixa PDV |
| **CMV** | Custo das Mercadorias Vendidas |
| **DRE** | Demonstração do Resultado do Exercício |
| **Perfil (Role)** | Conjunto de permissões de um usuário dentro do tenant |
| **Superadmin** | Usuário da plataforma — gerencia todos os tenants |
| **Impersonation** | Superadmin acessando como um tenant (para suporte) |

---

> **Versão 2.0 — Abril 2026.** Migração de multi-loja para multi-tenant SaaS completo.
> Ao tomar decisões de arquitetura, atualize a seção 22 (ADR).
> Ao alterar regras de negócio, atualize a seção 16.
> Ao adicionar componentes shadcn/ui, siga a seção 15.