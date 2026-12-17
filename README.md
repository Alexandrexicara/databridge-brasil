# DataBridge Brasil

Plataforma de portabilidade e integração de dados para pessoas e empresas.

## Objetivo

Conectar sistemas por integrações autorizadas (APIs), permitindo que titulares e organizações solicitem, acompanhem e auditem transferências. O fluxo prioritário é online; importação/exportação de arquivos é alternativa quando uma origem ou destino não oferece API compatível.

## Monorepo

- `apps/api`: API Node.js/TypeScript, autenticação, organizações, autorizações, auditoria e endpoints de transferência.
- `apps/web`: aplicação web React/Vite.
- `database/schema.sql`: schema PostgreSQL versionado.
- `render.yaml`: configuração de serviço Render.
- `netlify.toml`: configuração Netlify.

## Desenvolvimento

Requisitos: Node.js 20+ e npm.

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run dev
```

API: `http://localhost:4000` · Web: `http://localhost:5173`.

## Variáveis

Configure `DATABASE_URL`, `JWT_SECRET` e `WEB_ORIGIN` no ambiente do backend. Nunca comite segredos.

## Endpoints iniciais

- `GET /health`
- `GET /api/v1/connectors`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `POST /api/v1/organizations/:organizationId/authorizations`
- `POST /api/v1/organizations/:organizationId/transfers`
- `GET /api/v1/organizations/:organizationId/transfers`
- `POST /api/v1/organizations/:organizationId/api-keys`
- `GET /api/v1/admin/overview`

## Estado real

A fundação de autenticação, banco e gestão de autorizações está em desenvolvimento. O schema inicial já foi aplicado no projeto Neon dedicado. Os conectores externos ainda não estão ativos e o executor de transferência não está implantado. A API informa explicitamente quando uma operação ainda não pode mover dados.

## Segurança e princípios

- Senhas armazenadas com hash bcrypt.
- Tokens de sessão armazenados como hash.
- Chaves de API exibidas somente na criação e armazenadas como hash.
- Autorização por organização e função.
- Auditoria de ações relevantes.
- Conectores somente por mecanismos autorizados.
- Minimização e retenção limitada de dados.
