# Produtos, caixa e comissões — v0.6.0

Os três módulos são exclusivos do administrador. A autenticação, proteção de origem e CSRF são verificadas na API. Profissionais e clientes mantêm seus acessos anteriores, sem catálogo interno, custos, estoque, vendas ou comissões expostos. Nenhuma conta de teste, produto, saldo ou percentual demonstrativo é criado em produção.

## Começar a usar

1. Em **Produtos**, cadastre nome, SKU único, preço, custo unitário, estoque inicial e mínimo. Produtos podem ser inativados sem perder seu histórico. Ajustes posteriores pedem quantidade positiva/negativa e motivo; não substituem o saldo silenciosamente.
2. Em **Comissões**, abra **Percentuais** em cada profissional. Defina separadamente serviços e produtos, de 0% a 100%, com duas casas decimais. Sem configuração a taxa é 0%; não há comissão retroativa.
3. Em **Caixa**, escolha **Abrir caixa** e informe o fundo físico de abertura. Só pode existir um caixa aberto no estabelecimento.
4. Em **Nova venda**, selecione produtos e quantidades. Pode vincular cliente e vendedor. Sem vendedor, produtos não geram comissão. Para receber serviço, escolha um atendimento de hoje ou anterior, ou use **Receber atendimento** nos detalhes da agenda. Cliente, profissional e preço vêm da reserva. Uma venda pode combinar o atendimento e produtos.
5. Confira total e forma (dinheiro, Pix, débito ou crédito) e registre após efetivamente receber. O sistema não cobra o cliente nem consulta uma operadora. A transação grava venda e itens, baixa estoque, lança recebimento e gera comissões pendentes.
6. Em **Comissões**, **Registrar pagamento** quita as pendências do profissional, em lotes de até 500, e registra a saída no caixa em dinheiro ou Pix. Informe a observação/comprovante depois de realizar o pagamento. Não há transferência automática.
7. No caixa, registre outras entradas/despesas, suprimento e sangria. Suprimento e sangria são apenas dinheiro e não contam como faturamento. Despesas e comissões em Pix não alteram a gaveta.
8. Em **Fechar caixa**, conte e digite o dinheiro físico. O sistema confere com o esperado; qualquer diferença exige motivo. Fechamentos ficam preservados, com detalhamento por forma e movimentos.

## Cálculos e histórico

Valores são inteiros em centavos e percentuais em centésimos de ponto percentual. Cada comissão arredonda o valor do item para o centavo mais próximo. Produtos agrupam quantidade numa linha. Uma venda guarda nome, preço, custo, quantidade, cliente/profissional e percentual daquele momento; edições posteriores não recalculam o histórico.

Dinheiro esperado = fundo de abertura + movimentos em dinheiro. Pix e cartões são separados. O painel mostra recebimentos líquidos de vendas, inclusive serviços e produtos, menos estornos na data em que foram registrados (Fortaleza). Não inclui suprimentos, outras entradas ou despesas. O mix de serviços permanece por quantidade de agendamentos, com legenda própria.

As listas mostram 100 vendas, 100 movimentos de estoque, 30 caixas, 200 comissões e 100 pagamentos recentes. Totais de comissões incluem todo o histórico e os pagamentos buscam pendências além da lista recente. O caixa atual lista todos os seus movimentos; o detalhamento permite consultar os 30 caixas mais recentes. Itens e identificadores preservam o vínculo das operações.

## Estornos e correções

Em **Caixa → Detalhes da venda → Estornar venda**, o estorno integral exige motivo, caixa aberto e devolução já efetuada ao cliente. Registra saída na forma original, devolve os produtos ao estoque e anula comissões pendentes. Pode ocorrer num caixa posterior; o caixa antigo permanece fechado e intacto. Dinheiro não pode ficar negativo.

**Venda com comissão já paga tem estorno bloqueado:** precisa de conciliação com o profissional; não há recuperação automática de comissão paga nesta versão. Não há estorno parcial, devolução sem retorno ao estoque, edição retroativa de venda, reabertura de caixa ou anulação de pagamento de comissão. Os movimentos financeiros não podem ser editados ou apagados. Para um lançamento manual incorreto, registre a contrapartida com descrição, preservando a trilha.

Atendimento recebido não pode ser cancelado ou remarcado até estornar a venda. A regra vale na API e por gatilho SQLite. Pedido de cancelamento pelo WhatsApp, se aplicável, é registrado para tratamento administrativo sem alterar a reserva recebida.

## Integridade

Todas as gravações de negócio usam transações SQLite `BEGIN IMMEDIATE`. Preços, estoque e comissões são calculados no servidor. Cada formulário gera uma chave de operação: reenvios idênticos devolvem o resultado anterior; reutilização com conteúdo diferente é recusada. Isso impede baixas, recebimentos, comissões e pagamentos duplicados em reenvio. Uma restrição única impede dois recebimentos ativos do mesmo atendimento.

Estoque e regras têm versões para detectar edições concorrentes. Fechamento confere novamente caixa e saldo. Sem saldo físico, saídas em dinheiro são recusadas e todos os efeitos da operação sofrem rollback. A migração SQLite v4 é aditiva e transacional; preserva usuários, sessões, agenda e demais cadastros.

## Limites

Controle gerencial interno, sem emissão de nota fiscal, cobrança ou transferência bancária, conciliação com adquirentes, parcelamento, pagamento dividido, descontos, fornecedores, pedidos de compra, lotes/validade ou contabilidade fiscal. O custo do produto é uma fotografia unitária, sem custo médio. Ajustar estoque não lança despesa automaticamente: registre compras pagas como despesa no caixa quando aplicável.
