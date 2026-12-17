# Padrão de conectores

Cada conector implementa um contrato comum:

- `discoverCapabilities()`: informa quais categorias e operações são suportadas.
- `beginAuthorization()`: inicia OAuth ou mecanismo oficial.
- `refreshAuthorization()`: renova credenciais sem expor tokens ao navegador.
- `exportPage(cursor, categories)`: lê dados autorizados de forma paginada.
- `transform(record, mapping)`: converte o modelo de origem para o modelo canônico.
- `validate(record)`: valida formato e regras.
- `importBatch(records, idempotencyKey)`: grava no destino e retorna recibos.
- `revokeAuthorization()`: revoga tokens e permissões quando suportado.

Conectores só podem ser marcados como ativos após testes de contrato, segurança, paginação, limites de API, erros, revogação e confirmação do parceiro.
