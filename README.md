# DataBridge Brasil

Plataforma de portabilidade e integração de dados para pessoas e empresas.

## Produto

O DataBridge prioriza transferências online entre APIs oficiais, com autorização e acompanhamento. CSV/JSON é alternativa quando um sistema não oferece integração direta.

## Monorepo

- `apps/api`: API Node.js/TypeScript com PostgreSQL, autenticação, organizações, autorizações, pedidos LGPD, API keys, auditoria e rate limiting.
- `apps/web`: aplicação React/Vite com cadastro, login e painel inicial.
- `database/schema.sql`: schema completo e versionado.
- `docs/`: arquitetura, conectores, privacidade, roadmap e implantação.

## Banco de dados

Projeto Neon dedicado `databridge-brasil`, PostgreSQL 17, região `aws-sa-east-1`, banco `databridge`. O schema já foi aplicado e conferido: 24 tabelas no schema público.

## Desenvolvimento

Node.js 20+ e npm:

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run dev
```

API: `http://localhost:4000` · Web: `http://localhost:5173`.

## Variáveis de ambiente da API

- `DATABASE_URL`
- `JWT_SECRET`
- `PLATFORM_ADMIN_EMAIL`
- `WEB_ORIGIN`
- `NODE_ENV`

Nunca comite segredos.

## Endpoints

- `GET /health`
- `GET /api/v1/connectors`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `GET/POST /api/v1/privacy/requests`
- `GET /api/v1/organizations/:id/authorizations`
- `POST /api/v1/organizations/:id/authorizations`
- `POST /api/v1/organizations/:id/authorizations/:authorizationId/revoke`
- `GET /api/v1/organizations/:id/transfers`
- `POST /api/v1/organizations/:id/transfers`
- `POST /api/v1/organizations/:id/api-keys`
- `GET /api/v1/admin/overview`

## Estado real

O banco foi provisionado e o schema aplicado. Cadastro, login, organizações, registros de autorização, pedidos de direitos dos titulares, auditoria e base de API keys estão implementados no código. O catálogo inicial está cadastrado.

Ainda não estão ativos: conectores de plataformas externas, worker que execute transferências reais, envio de e-mail para verificação/recuperação de senha, cobrança, MFA e implantação pública. A API não declara uma transferência como concluída sem confirmação de um conector real.

## Princípios

- Senhas com bcrypt.
- Hash de tokens de sessão e API keys.
- Autorização por organização e papel.
- Rate limiting em rotas da API.
- Auditoria sem registrar payloads sensíveis.
- Integrações somente por mecanismos oficiais e autorizados.
