# Situação — 8 de dezembro de 2026 — v0.18.0

## Atendimento OpenAI e link de agendamento — v0.11.0

Conector Responses com ferramentas de catálogo, disponibilidade, link e atendimento humano; fila persistente do webhook Meta, limites de uso e bloqueio de reenvio ambíguo. Link pessoal de uso único (20 min), sessão restrita de reserva (30 min), preço/duração do servidor e confirmação pelo cliente. Uso interno bloqueia links antigos e novos. SAIR revoga acessos; VOLTAR precisa vir do cliente. Schema 7 aditivo.

134 testes aprovados. Chave OpenAI criada com fluxo seguro e salva somente no .env local aprovado, fora do Git. Chamadas reais de texto e função de catálogo passaram com gpt-6-luna, sem dados de clientes. UI e confirmação de reserva conferidas em 390 px no banco de demonstração, sem mensagem Meta. A chave também foi provisionada no ambiente privado da VPS após autorização específica. Número e conexão WhatsApp continuam pendentes. Guia: [ATENDIMENTO-IA.md](ATENDIMENTO-IA.md).

## Emissão direta — v0.10.0

Conexão direta com SEFIN nacional (NFS-e) e SEFAZ (NF-e 55), assinatura XML, mTLS, validação XSD e certificado A1 por salão em cofre AES-256-GCM. MEI, Simples Nacional, lucro presumido e lucro real configuráveis, com tributação dos itens definida pela contabilidade. Schema 6 aditivo; documentos antigos mantêm o conector original.

126 testes aprovados, incluindo 11 novos cenários com certificados locais e respostas simuladas. Nenhum certificado de cliente nem emissão real usados. Interface de conexão, quatro regimes e formulário A1 conferidos no ambiente local. Homologação real ainda pendente; adaptadores municipais dependem da cidade. Não há NFC-e, PDF fiscal local, contingência ou inutilização. Guia: [FISCAL-DIRETO.md](FISCAL-DIRETO.md).

## Módulo fiscal — v0.9.0

NFS-e nacional/municipal e NF-e modelo 55 por venda recebida, com configuração fiscal e cidade por salão, classificação dos itens, referência estável, homologação/produção, consulta, cancelamento e arquivos. Migração aditiva schema 5. Emissão desativada por padrão, sem credenciais ou notas reais emitidas. Ativação depende de conta Focus NFe, credenciamento/certificado do emitente e parâmetros conferidos com a contabilidade.

115 testes aprovados; 11 cenários fiscais novos com transporte simulado, sem emissão externa. Revisão visual desktop e 390 px, salvamento/persistência de município no banco local de teste. Guia e limites em [FISCAL.md](FISCAL.md).

## Modo de uso — v0.8.0

Configuração administrativa para uso interno ou autoatendimento dos clientes, mantendo o tema atual. Uso interno bloqueia cadastro/login e todas as APIs do cliente, encerra suas sessões e mantém o acesso de administrador/profissional. Cadastros de clientes, contas, senhas, históricos, reservas e controles financeiros permanecem. Reativação exige novo login do cliente, sem restaurar sessões antigas. WhatsApp é independente.

Instalações sem opção explícita mantêm autoatendimento até o administrador escolher mudar. Configuração no JSON existente, sem migração e sem alteração de esquema v4. Validação no servidor, proteção contra formulários antigos e requisições iniciadas antes da troca de modo. Detalhes em MODO-DE-USO.md.

104 testes aprovados, incluindo 11 novos. Conferidos visualmente: escolha e persistência, login administrativo em uso interno, retirada e retorno do cadastro público e interface em 390 px. Testes usam banco local separado; nenhum dado fictício é publicado.

## Relatórios por período — v0.7.0

Módulo administrativo com intervalo inclusivo, atalhos de período, faturamento bruto/estornos/líquido, ticket médio, gráfico diário ou mensal e composição por forma de pagamento. Produtos mostram quantidades e receitas, incluindo devoluções. Comissões mostram geração, anulação, pagamentos e saldo reconstruído na data final. CSV exporta os dados do período aplicado, com proteção contra fórmulas e formato brasileiro. Guia em RELATORIOS.md.

Consultas usam todo o histórico do intervalo, sem o limite das listas recentes. Estornos seguem sua própria data sem apagar receitas de períodos anteriores. Comissões pagas ou anuladas depois não alteram o saldo histórico anterior. Acesso e isolamento são verificados na API; consultas não escrevem dados. Esquema SQLite permanece v4.

93 testes aprovados (13 novos). Verificação visual em computador e celular de 390 px, filtros mensal/anual, intervalo sem movimento, datas inválidas e download CSV conferidos em banco local separado. Nenhum dado de teste é enviado à produção.

## Produtos, caixa e comissões — v0.6.0

Módulos administrativos com SQLite v4 aditivo: catálogo e estoque auditável; venda de produtos e recebimento de atendimento com preços do servidor; caixa único aberto, dinheiro/Pix/cartões, entradas/despesas, suprimento/sangria, fechamento com diferença justificada; comissões por profissional para produtos/serviços, percentuais fotografados na venda e pagamento registrado no caixa. Vendas têm estorno integral com retorno do estoque e anulação da comissão pendente. Venda com comissão já paga exige conciliação e tem estorno bloqueado.

Operações atômicas e idempotentes, proteção contra estoque negativo, recebimento repetido e pagamento repetido. Atendimento recebido não é cancelado nem remarcado antes de estorno. Painel atualizado para recebimentos reais e vendas de produtos. Nenhuma integração de cobrança, Pix, adquirente ou nota fiscal; os módulos registram operações realizadas pelo salão. Percentuais inicialmente 0%, configuráveis pelo administrador. Guia em COMERCIO.md.

Verificação: 80 testes automatizados, sendo 20 novos, incluindo migração de banco v3 com sessão e senha preservadas; conferência visual do fluxo completo em banco local separado e caixa em viewport de 390 px. Dados de teste excluídos da publicação.

## Nova interface — v0.5.0

Interface inspirada na referência enviada pelo proprietário: carvão, dourado, navegação superior e lateral, fotografia de barbearia e cartões do painel. A marca Invictus Beauty foi preservada. O administrador entra pela Visão geral; profissional e cliente mantêm seus acessos próprios.

O painel calcula os agendamentos e confirmações do dia, receita prevista por dia e nos últimos sete dias, participação dos serviços por quantidade de reservas, profissionais ativos e clientes. Cancelamentos são excluídos dos indicadores. Valores são estimativas de agendamentos; não há controle de recebimentos, produtos, vendas, caixa ou comissões. Ações rápidas usam os cadastros e reservas existentes. Histórico, aniversários, WhatsApp, configurações e autenticação recebem o mesmo tema.

Verificações: 60 testes aprovados, checagem de sintaxe, revisão visual em computador e viewport de 390 px e reserva pelo painel gravada em banco de teste separado. Nenhuma alteração de esquema ou dados de produção é necessária. A fotografia foi criada com ImageGen; arquivo e prompt em assets/README.md.

## Senha administrativa — v0.4.1

Fluxo privado para redefinir a senha do administrador existente: emissão por console autorizado, uso único, validade de 30 minutos, senha definida pelo proprietário, revogação de sessões antigas e proteção contra reutilização. Não há senha universal nem criação pública de administradores. O esquema v3 é aditivo; 60 testes passaram.

## Publicação na VPS — 11 de novembro de 2026

Aplicativo publicado em https://76.13.113.108:8445/ com HTTPS válido, serviços próprios, banco migrado preservando a conta existente, backup diário e sincronização horária do certificado já gerenciado na VPS. Os 52 testes passaram no runtime Node.js v24.19.0 do servidor. Os demais projetos não foram alterados ou reiniciados; a comparação dos processos antes/depois permaneceu igual. Detalhes em DEPLOYMENT.md.

## Preparação do WhatsApp — v0.4

- Conector HTTP para a API oficial, sem dependências externas.
- Fila persistente e worker para confirmações, lembretes e aniversários.
- Consentimentos independentes e retirada por conta do cliente ou SAIR.
- Webhook autenticado, recibos de entrega/leitura e botões de confirmação, cancelamento e solicitação de remarcação.
- Controle conservador de envios incertos para evitar repetição automática.
- Central administrativa e configuração local de credenciais.
- Migração aditiva SQLite v2, preservando contas e cadastros.
- 52 testes aprovados, incluindo 17 testes do conector com transporte simulado.
- Teste visual em banco separado: configuração desativada, gravação e persistência da autorização do cliente.

**Ativação real pendente:** o proprietário ainda não definiu o número do salão. Não houve conexão real à Meta nem envio a telefone. A hospedagem HTTPS por IP já foi concluída. Faltam conta/número, credenciais, modelos aprovados, configuração e verificação do callback na Meta e teste ponta a ponta.

## Histórico e aniversários — v0.3

- Histórico por cliente com agendamentos, valores previstos e cancelamentos.
- Data de nascimento opcional no cadastro administrativo e no cadastro público.
- Aniversariantes por mês, destaque para o dia e lembrete no painel administrativo.
- Benefício individual no cadastro incluído na mensagem de aniversário; desconto e entrega do brinde continuam sob controle da equipe.
- Validação e persistência sem alteração do esquema ou exclusão de registros antigos.
- Verificação visual em banco temporário: histórico, edição, persistência e filtro mensal.

## Base implementada na v0.2

- Banco SQLite persistente, esquema v1 e inicialização sem contas ou reservas demonstrativas.
- Primeiro administrador criado na tela de configuração inicial.
- Login dos três perfis e permissões verificadas no servidor.
- Cadastro público exclusivamente de clientes, sem possibilidade de escolher privilégios.
- Criação administrativa de acessos vinculados a cadastros de profissional ou cliente.
- Senha temporária com troca obrigatória, alteração da própria senha e revogação de sessões.
- Sessões com validade de 12 horas, logout, limite de tentativas, proteção de origem e CSRF.
- API para leitura conforme perfil e atualização administrativa de cadastros com revisão otimista.
- Reservas, confirmação, atraso, cancelamento e remarcação gravados no banco.
- Disponibilidade consultada no servidor, transação e gatilhos contra sobreposição.
- Profissional pode marcar ausência e retorno sem cancelar atendimentos existentes.
- Histórico de auditoria das alterações.
- Backup SQLite consistente por comando.
- Interface atualizada, sem gravação de negócio em localStorage.

## Validação

104 testes passaram. Os testes cobrem domínio, autenticação, permissões, isolamento, segurança das requisições, transações, concorrência por vaga e estoque, remarcação, logout, expiração, migração, persistência e módulos financeiros. As validações de navegador utilizam contas fictícias em banco temporário, incluindo reserva, produto, venda, recebimento, comissão e fechamento. Nenhum registro de teste é publicado em produção.

Na entrega v0.2, o banco principal foi inicializado sem usuários para o primeiro acesso do proprietário. A atualização v0.3 preserva contas, sessões e cadastros existentes. As contas de teste não estão no banco principal.

## O que permanece pendente

| Área | Pendências |
| --- | --- |
| Hospedagem | Publicada por IP com HTTPS na porta 8445, disco persistente e backup diário. Domínio não solicitado. |
| Contas | Verificação de e-mail, recuperação de senha, desativação de contas e administração de múltiplos administradores. |
| Negócio | Um estabelecimento por instalação; não há onboarding de múltiplos estabelecimentos na mesma instância. |
| Configuração | Logotipo personalizado, horários por dia do profissional e sinalização completa de mudanças gerais de disponibilidade. |
| Notificações | Ativar a conexão Meta preparada, definir número, aprovar modelos, publicar webhook HTTPS e testar entrega real. Avisos de atraso do profissional seguem pendentes. |
| Antecipação | Implementada; ativação real depende da conexão individual, autorização do cliente e modelo aprovado. |
| Retorno | Lembretes periódicos, sem criação automática de reservas. |
| Pagamento | Provedor, transferência em remarcação e regras de devolução. |
| Migração | Importação dos antigos exemplos do navegador não executada. |
| Git | Repositório definido: https://github.com/InvictusCorporation/salao_cabelo. Banco, backups e credenciais excluídos do versionamento. |

O escopo original em ESCOPO.md contém a situação histórica da entrega inicial. Este arquivo registra a situação atual.

## Aniversário personalizado — v0.11.1

Mensagem da equipe, brinde/serviço, desconto em reais ou percentual e condições por salão, com prévia e persistência. 137 testes aprovados, incluindo isolamento, validação, consentimento, deduplicação e preservação do texto enfileirado. Salvamento de brinde e desconto conferido no banco local; interface conferida em 390 px. Sem alteração de esquema, sem envio Meta real. Número e modelo personalizado aprovado ainda pendentes.

## Conexão WhatsApp por salão — v0.12.0

Configurações inclui conta Cloud API, credenciais em cofre AES-256-GCM, callback exclusivo, token de verificação de uso visual único, consulta do número e modelos aprovados, e desconexão. Schema 8 aditivo; conexões, envios, recibos, mensagens recebidas e atendimento IA têm escopo por salão. Trocar a conexão pausa automações e invalida filas e links anteriores apenas do titular. Interface desktop e 390 px conferida com dados e transporte fictícios, sem conexão Meta real. Testes de isolamento, permissões, migração e corridas de troca de credenciais incluídos.

Validação da v0.12.0: 147 testes aprovados localmente e na VPS. Cofre instalado no ambiente privado; migração preservou os dados anteriores. A configuração publicada permanece sem conta WhatsApp conectada.

## Conexão simplificada — v0.13.0

Embedded Signup v4 / Coexistência com botão na interface, troca imediata de código por token no servidor, validação do titular do número, webhook central com roteamento por salão, sincronização controlada e pausa da IA após resposta manual no celular. Schema 9 aditivo. 160 testes aprovados, incluindo duas contas isoladas, replay, sessão, origem, expiração, cancelamento, retomada e falhas incertas. Interface e confirmação simulada conferidas em desktop e 390 px, sem comunicação real com Meta. Aplicativo e configuração de produção da Invictus ainda precisam ser informados/liberados; nenhum número real conectado.

Publicação da v0.13.0 conferida na VPS: schema 9, dados anteriores preservados, serviços próprios ativos e demais serviços sem mudanças. Nenhum número conectado. O botão aguarda aplicativo/configuração Meta da Invictus, ausentes no ambiente privado, com liberação desativada.

## Antecipação automática — v0.14.0

Cancelamentos oferecem a vaga a clientes com reserva posterior compatível no mesmo dia/profissional, mediante autorização específica. Prioridade à fila com reserva existente; uma pessoa por vez, prazo padrão de 10 minutos e antecedência de 60 minutos, configuráveis em Notificações. Só o aceite válido muda a reserva, preservando serviço, valor e duração; transação revalida conflitos e alterações. Recusa ou expiração passam ao próximo. Histórico em Notificações e Fila de espera. Schema 10 aditivo. 175 testes aprovados localmente; interface e aceite simulados em desktop e 390 px. Sem mensagem real. Guia: [ANTECIPACAO.md](ANTECIPACAO.md).

Publicação v0.14.0 conferida: 175 testes na VPS, schema 10, dados das 44 tabelas anteriores preservados, três tabelas novas vazias e serviços próprios ativos. Outros serviços mantiveram processos. Sem WhatsApp conectado, automação real desativada.

## Campanhas de propaganda — v0.15.0

Menu Campanhas: rascunho com imagem opcional, novidade, oferta, condições, prévia, seleção de clientes autorizados, revisão e confirmação explícita do envio. Consentimento de propaganda independente no cadastro/preferências; SAIR revoga também propaganda. Fila persistente de até 500 destinatários, deduplicação de números, limite por número em 24h, entrega/leitura por webhook e encerramento das pendências. Modelos Marketing opcionais e conexão individuais por salão; sem publicação em Status/grupos. Schema 11 adiciona duas tabelas. Interface local conferida em desktop/390 px com dados fictícios; nenhum envio real. Guia: [CAMPANHAS.md](CAMPANHAS.md).

Publicação v0.15.0 conferida: 188 testes aprovados na VPS, schema 11, dados das 47 tabelas anteriores preservados e tabelas de campanhas vazias. Menu publicado conferido; serviços próprios ativos e demais processos inalterados. Envios continuam desativados.

## Cadastro com contato único — v0.15.1

O cadastro administrativo e o cadastro público de clientes exibem apenas WhatsApp com DDI, sem o rótulo opcional. O campo separado de telefone foi retirado da interface. Listagem, aniversariantes, histórico e busca priorizam WhatsApp; os valores antigos de telefone continuam preservados e disponíveis como fallback de consulta. Nenhuma migração de contatos ou consentimento foi executada. Sem mudança de schema.

## Benefício individual de aniversário — v0.16.0

A mensagem automática usa o benefício definido em Clientes → Editar, com prioridade sobre a oferta padrão do salão. Campo vazio mantém a oferta padrão; sem campanha personalizada e sem benefício, conserva o modelo simples legado. Benefício individual exige o modelo personalizado de quatro variáveis, sem substituição silenciosa pelo simples. O texto antes usado como planejamento passa a ser conteúdo enviado ao cliente, incluindo condições. Prévia no cadastro e indicação nos aniversariantes. Conteúdo congelado ao enfileirar, deduplicação anual e autorização conferida no envio; nenhum desconto automático no caixa. Schema 11 inalterado. 194 testes aprovados localmente, incluindo benefícios diferentes por cliente, fallback, isolamento, falta de modelo e autorização.

Publicação v0.16.0 conferida: 194 testes na VPS, schema 11, dados das 49 tabelas preservados, serviços próprios ativos e demais processos inalterados. Prévia individual publicada conferida; conexão WhatsApp e envio real permanecem pendentes.

## Agente e benefício de aniversário — v0.17.0

O atendimento IA consulta o benefício exclusivo do remetente identificado pelo webhook Meta, reconhece respostas à mensagem de aniversário recente, informa condições e auxilia por catálogo/disponibilidade/link pessoal. Oferta individual tem prioridade; sem ela, usa a padrão do salão. Divergência entre oferta enviada e cadastro atual, identificação ambígua/inativa ou alteração durante a consulta encaminha à equipe. Não confirma elegibilidade, não resgata brinde, não aplica desconto e não cria reserva pela conversa. Uso interno continua bloqueando links. Sem schema novo, chave e modelo existentes mantidos.

Publicação v0.17.0 conferida: 205 testes na VPS, dados das 49 tabelas preservados, schema 11, serviços próprios ativos e demais processos inalterados. Tela Atendimento IA confirma chave/modelo existentes, WhatsApp pendente e automação desativada. Sem mensagens reais.

## Atendimento manual — v0.18.0

Atendimento IA → Conversas dos clientes → Abrir conversa permite assumir, responder pelo WhatsApp e retomar explicitamente a IA. Novas mensagens continuam registradas durante a pausa e com IA global desligada. Requisições repetidas usam envio persistente idempotente; falhas incertas não repetem mensagens. A transição cancela respostas automáticas pendentes, inclusive as em processamento; mensagem já em envio não pode ser recolhida e bloqueia outra resposta até conciliação. SAIR bloqueia envio e retomada; VOLTAR não desfaz a pausa manual do operador. Janela de 24h e conexão do próprio salão validadas no servidor. Schema 12 adiciona tabela de mensagens manuais e manual_hold em reception_conversations. 219 testes aprovados localmente; fluxo visual desktop/390 px conferido com dados/WhatsApp fictícios.

Publicação v0.18.0 conferida: 219 testes na VPS, schema 12 aditivo, campos das 49 tabelas anteriores preservados e nova tabela manual vazia. Serviços próprios ativos e demais processos inalterados. Painel publicado conferido sem conversas reais; WhatsApp e IA continuam desativados.
