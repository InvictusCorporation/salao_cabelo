# Esquemas oficiais utilizados pela emissão direta

Arquivos XSD preservados como publicados pelos órgãos fiscais. Não são servidos pelo servidor HTTP.

- `nfse/`: pacote nacional versão 1.01, de 09/02/2026, disponível na documentação de produção: https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/esquemas-xsd-v1.01-20260209.zip
  SHA-256 do ZIP: `e7935cbd9470527c6cc32984c1b2263e614183bf0139ce2733eaaed2de9a8072`.
- `nfe/`: pacote de liberação 010i v1.02 (NT 2025.002 v1.60 e NT 2026.011 v1.00), publicado em 07/12/2026: https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?conteudo=DPdtd5rxWgs=
  SHA-256 do ZIP: `47816c411efac8b585e98d2f7526e9ccf30c96aa4824599f3684270adaf5f25b`.

O pacote nacional tem padrões com âncoras `^`/`$` de sintaxe .NET. O validador libxml2 segue XSD 1.0; somente essas âncoras externas são removidas em memória durante a leitura dos esquemas. Os arquivos oficiais permanecem intactos. Testes cobrem a assinatura e a validação de DPS dos quatro regimes.

Os esquemas têm de acompanhar as novas notas técnicas e o calendário de implantação de cada ambiente. Passar no XSD não substitui as regras de negócio do autorizador nem a homologação real de cada empresa. A consulta de protocolos e os envelopes de eventos SEFAZ são interpretados por namespace, tipo, ambiente e chave; os pacotes acima não incluem o XSD completo de eventos de cancelamento NF-e.

`fiscal-endpoints.json` foi extraído das tabelas de produção e homologação do Portal Nacional em 07/12/2026:

- https://www.nfe.fazenda.gov.br/portal/webServices.aspx?tipoConteudo=OUC%2FYVNWZfo%3D
- https://hom.nfe.fazenda.gov.br/portal/webServices.aspx?tipoConteudo=OUC%2FYVNWZfo%3D

A seleção usa os autorizadores de operação normal, sem contingência automática. Ceará e as outras UFs listadas pelo portal são atendidos pela SVRS; Maranhão pela SVAN. Não se aceitam endereços de API fornecidos por formulário.
