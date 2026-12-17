# Implantação

## Banco Neon

O projeto dedicado `databridge-brasil` foi provisionado na região AWS São Paulo (`aws-sa-east-1`), PostgreSQL 17, banco `databridge`. O schema e os índices foram aplicados diretamente no banco.

## API Render

Configuração prevista:
- Repositório: `Alexandrexicara/databridge-brasil`
- Branch: `main`
- Build: `npm install && npm run build -w @databridge/api`
- Start: `npm run start -w @databridge/api`
- Health check: `/health`
- Root directory: raiz do monorepo

Variáveis obrigatórias:
- `DATABASE_URL`: conexão Neon com SSL.
- `JWT_SECRET`: segredo aleatório forte, único e com pelo menos 32 bytes.
- `PLATFORM_ADMIN_EMAIL`: e-mail da conta proprietária que receberá a função de administrador principal no cadastro.
- `WEB_ORIGIN`: origem exata do site Netlify.
- `NODE_ENV=production`.

**Bloqueio atual:** a criação do serviço Render foi recusada pela API do workspace com `402 billing_suspended`. Nenhum serviço Render foi criado e nenhuma cobrança foi habilitada. A implantação deve ser retomada somente quando o workspace permitir criar serviços sem ativar plano pago ou cobrança não autorizada.

## Frontend Netlify

Site reservado: `databridge-brasil` no time Primary. O site ainda não possui deploy nem vínculo Git confirmado.

Configuração de build:
- Base: `apps/web` (ou raiz com o `netlify.toml` versionado).
- Build: `npm install && npm run build`.
- Publish directory: `dist`.
- Variável: `VITE_API_URL=https://databridge-brasil-api.onrender.com`.

O domínio `databridge-brasil.netlify.app` só deve ser divulgado depois de um deploy bem-sucedido e de a API responder no health check.
