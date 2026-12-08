# Emissão direta com certificado próprio — v0.10.0

O salão pode selecionar **Conexão fiscal → Direta — certificado do salão**, sem conta, token ou mensalidade Focus. O conector anterior permanece somente para compatibilidade com configurações/documentos existentes; cada documento grava o canal utilizado e continua sendo consultado nesse canal.

## Cobertura e ativação

- NFS-e pelo Emissor Público Nacional: XML DPS 1.01 assinado, JSON com gzip/base64, mTLS, emissão, consulta por DPS/chave, consulta de evento e solicitação de cancelamento.
- NF-e modelo 55: XML 4.00 assinado, chave e número reservados no rascunho, SOAP 1.2 para autorização síncrona, consulta de protocolo e evento de cancelamento. Endereços oficiais por UF/ambiente estão versionados em `fiscal-endpoints.json`.
- MEI, Simples Nacional, lucro presumido e lucro real são opções separadas. Presumido e real utilizam CRT 3; MEI CRT 4; Simples CRT 1/2. A opção pelo Simples na DPS é verificada contra o regime. A tributação permanece configurável por empresa e item; não se presume alíquota a partir do regime.

**Não há autorização real homologada nesta entrega.** Os testes utilizam certificado gerado localmente e respostas simuladas, sem acessar emissores governamentais. Produção continua bloqueada até configuração, certificado válido e teste autorizado de cada CNPJ/modelo/canal.

NFS-e de prefeitura com emissor próprio não tem um protocolo único. O modo municipal direto é bloqueado com mensagem explícita até implementar e homologar o adaptador da cidade. Informar cidade/UF do primeiro salão é necessário para concluir essa cobertura específica. A opção nacional só deve ser usada quando o contribuinte estiver habilitado nesse emissor.

Esta versão não emite NFC-e, não opera contingência, inutilização de faixa, devoluções ou substituições, e não implementa apuração contábil dos regimes. Lacunas da numeração NF-e precisam ser conciliadas com a contabilidade e o órgão fiscal. Não há PDF/DANFE/DANFSe local: o XML autorizado e o XML do cancelamento são arquivados automaticamente e podem ser baixados pelo administrador.

## Certificado e cofre

1. Configure no servidor `FISCAL_CERTIFICATE_KEY`: chave aleatória de 32 bytes em hexadecimal, fora do Git. Reinicie apenas o serviço próprio do salão.
2. Cadastre emitente/CNPJ em Notas fiscais → Dados fiscais e cidade.
3. Em **Certificado digital A1**, o administrador seleciona `.pfx`/`.p12` de até 128 KB e informa a senha através da sessão HTTPS autenticada. Não enviar arquivo ou senha pelo chat.
4. O sistema verifica a senha, presença da chave privada, correspondência entre chave e certificado, validade e CNPJ exato no SAN ICP-Brasil OID `2.16.76.1.3.3`. Certificados de procuração, CNPJ raiz diferente de filial, A3 e CNPJ alfanumérico não são aceitos nesta versão direta.

O PFX e a senha ficam cifrados com AES-256-GCM, nonce aleatório e dados autenticados vinculados a salão/CNPJ. São abertos somente em memória. A API retorna apenas metadados públicos e validade, nunca PFX, senha ou chave privada. A identidade definitiva e a confiança ICP-Brasil são verificadas pelo órgão fiscal; a validação local não é uma certificação da cadeia ICP-Brasil.

Guarde a chave do cofre em backup privado separado do banco. Sem ela, os certificados não podem ser recuperados do backup SQLite. Rotação exige procedimento de recifragem; não substitua a chave simplesmente. Renovação de A1 usa o mesmo formulário, com substituição pelo novo certificado do mesmo emitente. Nenhum certificado real é incluído no código ou nos testes.

## Configuração tributária direta

Os parâmetros do conector anterior são diferentes dos grupos XML oficiais. A conexão direta exige o grupo `direct` nos parâmetros complementares. A ordem dos grupos segue o leiaute XML e a validação XSD rejeita estruturas incorretas antes da emissão. Parâmetros devem ser definidos/revisados pela contabilidade e homologados com o autorizador, inclusive IBS/CBS, retenções e exigências de cada atividade/regime.

Na configuração NFS-e, `serviceExtra.direct` recebe:

- `regTrib`: `regEspTrib` e, para Simples ME/EPP, `regApTribSN`; `opSimpNac` deriva do regime e não pode contrariá-lo.
- `tribMun`, `tribFed` quando aplicável e `totTrib`: grupos oficiais dos impostos.
- `cTribMun`, `cNBS`, `IBSCBS` quando aplicáveis.

A classificação do serviço pode complementar/substituir esse grupo com `extra.direct`. O valor do serviço vem da venda e não é editável por esses parâmetros.

Nos produtos, a classificação usa `extra.direct.imposto`, com os grupos XML `ICMS`, `PIS`, `COFINS` e os demais aplicáveis (incluindo `IBSCBS`). Os códigos precisam corresponder ao cadastro fiscal do produto. NCM, CFOP, unidade e valores vêm do cadastro/venda. `extra.direct` também permite `cEAN`, `cEANTrib`, `CEST` e `vItem`.

Valores tributários aceitam números/textos explícitos, `"$total"` para a base total do item e `{ "percent": 18, "basePercent": 100, "decimals": 2 }` para cálculo percentual. **18 é apenas exemplo de sintaxe, não orientação de alíquota.** O cálculo usa aritmética inteira e arredondamento de metade para cima. As alíquotas declaradas em campos `pICMS` etc. devem coincidir com as fórmulas; não há motor de regras contábeis que as escolha automaticamente.

Os ICMSTot são somados dos tributos dos itens e os valores comerciais ficam presos à venda. Os totais adicionais vigentes podem ser definidos em `productExtra.direct.total`, com `{ "sum": "IBSCBS.gIBSCBS.vIBS" }`, por exemplo, para somar o caminho de cada item. Campos exigidos pelo órgão que não estejam no gerador devem ser implementados antes de habilitar a operação, nunca contornados com dados fictícios.

## Integridade e limitações de operação

Referência e chave são preservadas em falhas de comunicação. Um aceite de lote ou uma duplicidade não é autorização. Resultado incerto bloqueia reenvio/descarte e exige consulta/conciliação; cancelamento só é confirmado com resposta correspondente à chave. Notas de produção ativas continuam bloqueando o estorno comercial. Cancelar fiscalmente não muda caixa, estoque ou comissões.

Sem webhook nem consulta automática: operador deve consultar documentos em processamento. A numeração interna não conhece documentos emitidos por outros programas; combine séries exclusivas ou concilie o próximo número antes de usar. Não é seguro compartilhar a mesma série/numerador entre diferentes emissores independentes.

## Fontes

- [Manual oficial NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/)
- [APIs oficiais nacional por ambiente](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao)
- [Portal Nacional NF-e — serviços](https://www.nfe.fazenda.gov.br/portal/webServices.aspx?tipoConteudo=OUC%2FYVNWZfo%3D)
- [Origem e hashes dos XSD](../schemas/README.md)
