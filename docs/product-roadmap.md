# Roadmap de produto

## MVP técnico
- Registro/login, organizações e funções.
- Catálogo de conectores e estado de disponibilidade.
- Registro de autorização e trilha de auditoria.
- API de transferências com idempotência e estados.
- CSV/JSON para importação/exportação alternativa.
- Painel de acompanhamento e recibo de operação.

## Próxima entrega
- Worker assíncrono e fila durável.
- OAuth 2.0 Authorization Code + PKCE.
- Cofre de credenciais cifrado.
- Primeiro par de conectores reais, escolhido após validação com clientes e disponibilidade de API oficial.
- Webhooks de eventos e retentativas.

## Produção comercial
- Pagamentos e faturamento recorrente.
- Limites e medição de uso por plano.
- MFA, verificação de e-mail, recuperação de senha.
- Termos, privacidade, DPA e processos LGPD.
- Testes automatizados, observabilidade, backups e pentest.
- SLA e suporte.

## Critério de lançamento
Não anunciar portabilidade automática universal. Cada integração deve listar origem, destino, categorias, escopos, limitações e confirmação de testes.
