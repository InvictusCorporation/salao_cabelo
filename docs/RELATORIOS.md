# Relatórios por período — v0.7.0

Em **Relatórios**, o administrador escolhe data inicial e final e clica em **Aplicar período**. Atalhos: Hoje, Últimos 7 dias (incluindo hoje), Este mês, Mês passado e Este ano (até hoje). O intervalo é inclusivo e usa o fuso America/Fortaleza. São aceitos até 3.660 dias; o gráfico agrupa por dia até 62 dias e por mês em períodos maiores. Meses incompletos consideram somente as datas filtradas.

## Faturamento

- **Recebimentos brutos:** valores das vendas de serviços e produtos registrados no caixa no período, incluindo vendas estornadas posteriormente.
- **Estornos:** valores devolvidos na data em que o estorno foi registrado, mesmo quando a venda original é de outro período.
- **Faturamento líquido:** recebimentos brutos menos estornos do período. Pode ser negativo quando há devoluções de vendas anteriores.
- **Ticket médio bruto:** recebimentos brutos divididos pela quantidade de vendas recebidas; uma venda pode conter serviço e produtos. Sem vendas, o ticket é zero.
- **Composição:** serviços e produtos líquidos; tabela por forma de pagamento (dinheiro, Pix, débito, crédito).

Outras entradas, suprimentos, sangrias, despesas e pagamentos de comissões não alteram esse faturamento. O relatório não apura lucro, imposto ou conciliação com operadoras; reflete os recebimentos registrados manualmente no aplicativo.

## Produtos

A tabela reúne unidades vendidas, devolvidas e líquidas, receita bruta, estornos e receita líquida por produto. Valores e quantidades vêm dos itens fotografados na venda. Uma devolução no período entra mesmo se a venda ocorreu antes. Nome e SKU exibidos são os atuais do cadastro, inclusive quando inativo; a alteração do preço atual não recalcula as vendas anteriores.

## Comissões

- **Geradas:** comissões criadas nos recebimentos dentro do período, com o percentual original da venda.
- **Anuladas:** comissões das vendas estornadas no período, inclusive de vendas anteriores.
- **Geração líquida:** geradas menos anuladas; pode ser negativa.
- **Pagas no período:** pagamentos registrados neste intervalo, inclusive quando quitam comissões geradas antes.
- **A pagar no fim:** saldo histórico reconstruído na data final. Inclui comissões anteriores ainda devidas nessa data e ignora pagamentos ou anulações posteriores. Não é necessariamente igual ao saldo atual da tela Comissões.

Datas de geração e pagamento são interpretadas em Fortaleza, inclusive junto da meia-noite UTC. A consulta não usa apenas o estado atual pending/paid/void para reconstruir o passado.

## Exportação

Cada seção tem **Exportar CSV**. O arquivo corresponde ao último período aplicado e aos valores exibidos, mesmo que o formulário tenha sido editado sem aplicar. CSV em UTF-8 com BOM, separador `;`, números em reais com vírgula decimal e proteção contra fórmulas em nomes/códigos cadastrados. Pode ser aberto em Excel ou outro aplicativo de planilhas.

Faturamento exporta resumo, evolução e formas de pagamento. Produtos e comissões exportam seus agrupamentos e totais. Não há limite de 100 vendas ou 200 comissões: a consulta usa todos os registros do período. Não são incluídos nomes de clientes ou outros dados pessoais desnecessários.

## Permissões e integridade

API `GET /api/reports?from=AAAA-MM-DD&to=AAAA-MM-DD` exclusiva do administrador. Clientes e profissionais recebem 403; sem sessão, 401. Relatórios são consultas em transação de leitura SQLite e exportações no navegador: não alteram reservas, estoque, caixa, pagamentos ou auditoria. Sem novas tabelas ou migração; esquema permanece v4. Datas e ordem do intervalo são validadas no servidor; consultas usam parâmetros.

Os testes cobrem saldo histórico, recebimentos e devoluções em meses diferentes, separação de estabelecimentos, fuso de Fortaleza, intervalos vazios, gráfico mensal/diário, consulta além dos limites de listas recentes, somente leitura e CSV.
