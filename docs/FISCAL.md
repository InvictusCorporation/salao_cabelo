# Notas fiscais — versão 0.9.0

> A versão 0.10.0 acrescenta a conexão direta com certificado próprio, sem Focus. Este documento descreve o conector anterior, preservado para histórico. Consulte [FISCAL-DIRETO.md](FISCAL-DIRETO.md) para a nova opção.

O menu **Notas fiscais** mantém o tema escuro e dourado e é exclusivo do administrador. **Configurações → Cidade, emitente e notas fiscais** leva ao mesmo módulo.

## O que está disponível

- NFS-e para serviços, com escolha do padrão nacional (DPS) ou integração municipal; NF-e modelo 55 para produtos. Não emite NFC-e.
- CNPJ, razão social, inscrições, CNAE, regime, endereço, cidade, código IBGE, séries e parâmetros tributários configuráveis por estabelecimento.
- Classificação fiscal individual: serviço nacional/municipal, NCM, CFOP, unidade, origem, ICMS, PIS e COFINS. Nenhuma alíquota é presumida. Parâmetros JSON complementares permitem requisitos municipais e tributários específicos; devem ser definidos pela contabilidade.
- Rascunho gerado a partir de venda recebida no Caixa, com destinatário identificado e endereço completo. Venda mista gera um documento de serviços e outro de produtos, preservando itens e valores recebidos.
- Transmissão, consulta manual da situação, justificativa de cancelamento, histórico e arquivamento de XML/PDF fornecidos pelo provedor. Downloads passam pela sessão administrativa; não há links públicos para dados fiscais.
- Referência estável, deduplicação por venda/tipo/ambiente, trava concorrente e controle de sequência DPS por CNPJ/ambiente/série. Numeração reservada não é reutilizada. Alinhe série e sequência com outros emissores antes da ativação.
- Produção exige confirmação a cada transmissão e homologação autorizada do mesmo CNPJ e modelo. Aceite HTTP não equivale a autorização fiscal. Em falha ambígua, consulte o mesmo documento; não crie nova emissão.
- Documento de produção ativo ou incerto bloqueia estorno comercial. Cancelar a nota não altera estoque, caixa ou comissões: o estorno comercial continua sendo uma operação separada.

## Ativação por salão

Por padrão, a integração fica **desativada e em homologação**. Nenhuma nota é enviada ao instalar esta versão. Não há emissão real validada sem o cadastro fiscal e as credenciais do salão.

1. Contratar/configurar uma conta Focus NFe, cadastrar o emitente e seu certificado/credenciamento conforme orientação do provedor e da contabilidade. Confirmar se o município usa NFS-e nacional ou municipal e se há homologação disponível para o modelo escolhido.
2. Preencher dados do emitente, cidade/IBGE, parâmetros tributários vigentes e classificação dos itens. Requisitos como opção pelo Simples, regime especial, retenções, IBS/CBS e campos específicos da prefeitura devem ser configurados nos parâmetros complementares, quando aplicáveis. A aceitação final é do provedor e do órgão fiscal.
3. Provisionar tokens separados no ambiente privado do servidor, nunca no formulário, banco, chat ou Git. Para o salão `main`: `FISCAL_FOCUS_MAIN_HOMOLOGATION` e `FISCAL_FOCUS_MAIN_PRODUCTION`. O módulo mostra o nome da variável esperado para outros estabelecimentos, derivado do identificador interno, sem mostrar o valor. Reiniciar apenas o serviço próprio da aplicação após alteração do ambiente.
4. Habilitar em homologação, criar um rascunho e conferir os dados antes de transmitir. Consultar até obter autorização. Configuração alterada após a criação exige descartar o rascunho ainda não transmitido e criar outro.
5. Somente após conferir o teste, autorizar produção nas configurações. A aplicação exige confirmação explícita na transmissão e usa o token específico desse ambiente.

Não há emissão automática ao receber venda, polling em segundo plano ou migração de notas de outro emissor. Os documentos são consultados pelo operador. Prazos e disponibilidade de cancelamento dependem do órgão emissor. Um timeout de cancelamento permanece pendente até consulta conclusiva.

XML/PDF ficam no SQLite e entram no backup existente após arquivamento. Somente arquivos hospedados na origem HTTPS fixa da Focus são baixados, sem redirecionamento nem envio de credenciais. Arquivos hospedados diretamente em domínio de prefeitura devem ser obtidos pelo portal do provedor. PDF é documento auxiliar, não substitui o XML fiscal.

## Dados e segurança

Migração aditiva para schema 5: configurações, classificações, sequências, documentos, eventos, deduplicação e arquivos fiscais em tabelas separadas. Os dados não aparecem em `/api/state` de clientes/profissionais. Rotas exigem administrador, sessão e CSRF nas mutações. Configurações usam controle de versão.

Os testes locais usam respostas simuladas do provedor e não emitem documentos. Foram cobertos fluxo de venda mista, deduplicação, autorização, timeout, concorrência, homologação/produção, cancelamento, estorno, autenticação, isolamento, arquivos e proteção contra SSRF.

## Referências do conector

- [Focus — introdução](https://doc.focusnfe.com.br/reference/introducao)
- [NF-e: emissão](https://doc.focusnfe.com.br/reference/emitir_nfe), [consulta](https://doc.focusnfe.com.br/reference/consultar_nfe), [cancelamento](https://doc.focusnfe.com.br/reference/cancelar_nfe)
- [NFS-e municipal](https://doc.focusnfe.com.br/reference/emitir_nfse)
- [NFS-e nacional / DPS](https://doc.focusnfe.com.br/reference/emitir_dps_nacional), [campos](https://campos.focusnfe.com.br/nfse_nacional/EmissaoDPSXml.html)
- [Ambientes e autenticação](https://doc.focusnfe.com.br/docs/nfse-arquitetura-de-processamento-e-ambientes)
- [Documentação técnica oficial NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/)
