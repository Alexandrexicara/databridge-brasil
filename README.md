# DataBridge Brasil

Plataforma de portabilidade e integração de dados para pessoas e empresas.

## Objetivo

Conectar sistemas por integrações autorizadas (APIs), permitindo que titulares e organizações solicitem, acompanhem e auditem transferências de dados. Exportação por arquivo será um mecanismo alternativo, não o fluxo principal.

## Estrutura inicial

- `apps/api`: API Node.js/TypeScript.
- `apps/web`: aplicação web React/Vite.
- `database`: schema PostgreSQL inicial.

## Estado do projeto

Fundação técnica em desenvolvimento. Nenhuma integração com plataformas externas está ativa ainda. Transferências reais dependem de conectores oficiais, credenciais, autorização e validação de cada origem e destino.

## Desenvolvimento

Requisitos: Node.js 20+ e npm.

```bash
npm install
npm run dev
```

API: `http://localhost:4000`
Web: `http://localhost:5173`

Configure `DATABASE_URL` para habilitar PostgreSQL. Nunca comite segredos ou credenciais.

## Princípios

- Consentimento específico e revogável quando aplicável.
- Minimização de dados e retenção limitada.
- Isolamento entre organizações.
- Logs de auditoria sem conteúdo sensível.
- Integrações somente por meios autorizados.
