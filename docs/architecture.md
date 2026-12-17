# Arquitetura técnica

## Visão

O DataBridge é um monólito modular no MVP. A API é a única camada autorizada a ler segredos e acessar bancos. O navegador nunca recebe credenciais de conectores.

## Componentes

- Web React/Vite: experiência de titular, organização e administração.
- API Node/Express: autenticação, autorização, catálogo de conectores, transferências, auditoria e faturamento.
- PostgreSQL Neon: dados transacionais.
- Worker futuro: execução assíncrona de transferências, retentativas e sincronizações.
- Adaptadores: módulos independentes por sistema de origem/destino.
- Armazenamento temporário: arquivos cifrados, com URL assinada e expiração, quando a origem não oferecer API.

## Fluxo online preferencial

1. Titular autentica-se no DataBridge.
2. Origem e destino são identificados.
3. A autorização é registrada com finalidade, categorias, prazo e evidência.
4. Adaptadores obtêm tokens via OAuth/API oficial.
5. O worker lê em páginas, normaliza e valida.
6. O destino recebe dados em lotes idempotentes.
7. O DataBridge registra contagens, falhas e recibo de conclusão.

## Regras

- Nunca solicitar senha da conta externa.
- Nunca contornar bloqueios, captchas ou controles de acesso.
- Nunca afirmar que uma transferência ocorreu se o conector não a confirmou.
- Segredos criptografados no backend com chave externa ao banco.
- Limitar escopos OAuth ao mínimo necessário.
- Isolar todas as consultas por organização.
