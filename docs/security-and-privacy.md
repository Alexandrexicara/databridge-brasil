# Segurança, privacidade e LGPD

Este documento é um baseline técnico, não um parecer jurídico ou certificação.

## Controles obrigatórios antes de produção

- Definir controlador, operador e suboperadores por fluxo.
- Documentar finalidade, base legal e retenção por categoria de dado.
- Aviso de privacidade e canal para direitos dos titulares.
- Consentimento granular quando essa for a base legal, com revogação e prova.
- OAuth com state, PKCE e redirect URI allowlist.
- Criptografia TLS em trânsito e cifragem de credenciais em repouso.
- Segredos em secret manager; nunca no GitHub ou frontend.
- Hash de senhas com bcrypt/Argon2 e tokens de sessão não reversíveis.
- MFA para administradores e ações sensíveis.
- Rate limiting, proteção contra brute force, CSRF quando cookies forem usados e validação de entrada.
- Proteção SSRF: bloquear IPs privados, localhost, metadata endpoints e redirecionamentos não confiáveis em conectores configuráveis.
- Logs sem payloads pessoais, tokens, senhas ou documentos.
- Política de retenção, descarte e resposta a incidentes.
- Backup e teste de restauração.
- Pentest e revisão de dependências antes de produção.

## Princípio de produto

O DataBridge não vende dados pessoais. Cobrança por infraestrutura, processamento e serviços empresariais não pode condicionar o exercício gratuito de direitos legais quando aplicável.
