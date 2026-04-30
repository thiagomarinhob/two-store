# Guia de Desenvolvimento — Moda System

## Pré-requisitos

- Node.js 20 LTS
- npm 10+
- Docker + Docker Compose

## Setup Inicial

```bash
# 1. Clonar e instalar dependências
git clone <repo>
cd moda-system
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Edite .env com suas configurações locais

# 3. Subir infraestrutura
docker compose up -d

# 4. Rodar migrations e seed
npm run db:migrate
npm run db:seed

# 5. Adicionar ao /etc/hosts (para testar multi-tenant local)
echo "127.0.0.1 demo.localhost" | sudo tee -a /etc/hosts

# 6. Iniciar em modo dev
npm run dev
```

## Acessos Locais

| URL | Descrição |
|---|---|
| http://localhost:3000 | Frontend |
| http://demo.localhost:3000 | Frontend do tenant "demo" |
| http://localhost:3001/api/docs | Swagger |
| http://localhost:5555 | Prisma Studio |

## Comandos

```bash
npm run dev                # API + Web em modo watch
npm run dev --filter=api   # Apenas API
npm run dev --filter=web   # Apenas Web
npm run build              # Build de todos os apps
npm run test               # Todos os testes
npm run lint               # ESLint em todos os pacotes
npm run typecheck          # TypeScript check em todos os pacotes
```

## Criar novo módulo NestJS

```bash
cd apps/api
nest generate module modules/nome-do-modulo
nest generate controller modules/nome-do-modulo
nest generate service modules/nome-do-modulo
mkdir src/modules/nome-do-modulo/dto
mkdir src/modules/nome-do-modulo/entities
```

Ver [CLAUDE.md](../CLAUDE.md) seção 19 para o processo completo.
