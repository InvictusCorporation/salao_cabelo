# WhatsApp, atendimento OpenAI e agendamento por link — v0.17.0

O menu **Atendimento IA** é administrativo e mantém o tema escuro/dourado. O cliente inicia conversa pelo WhatsApp, o agente consulta catálogo/horários e envia um link pessoal para concluir no navegador. Não é necessário instalar aplicativo, criar e-mail ou senha para esse fluxo.

## O que foi implementado

- OpenAI Responses API com ferramentas limitadas a catálogo, consulta de horários, benefício de aniversário do remetente, geração de link e encaminhamento humano. Modelo configurável por `OPENAI_RECEPTION_MODEL`; padrão `gpt-6-luna`, verificado com chamada real de texto e function calling, sem dados de clientes.
- Mensagens de texto entram apenas pelo webhook Meta assinado, após validação do identificador do número e deduplicação do ID recebido. Não há endpoint público para forjar remetente ou disparar a IA.
- A reserva só é feita pelo botão **Confirmar agendamento** no navegador. A IA não cria, remarca, cancela ou confirma reservas diretamente na conversa. Remarcação/cancelamento são encaminhados à equipe.
- O cliente é vinculado ao número recebido da Meta, não a um ID escolhido pelo modelo. Cadastros ambíguos e clientes com conta desativada exigem atendimento da equipe.
- Link individual válido por 20 minutos, com token aleatório de uso único armazenado como hash. A página troca o fragmento do link por uma sessão HttpOnly separada, de 30 minutos, remove o token da barra de endereço e exige CSRF para confirmar. Link e sessão não dão acesso à área administrativa nem ao histórico de outras pessoas.
- Uma reserva por sessão, confirmação idempotente e validação da vaga em transação, usando preço/duração do servidor. Horários oferecidos nos próximos 90 dias, com antecedência mínima de 15 minutos.
- Solicitar **atendente** pausa a IA. O administrador acompanha as conversas e pode retomar o atendimento automático quando apropriado.
- **SAIR/PARAR/STOP/CANCELAR MENSAGENS** interrompem o atendimento, revogam links/sessões e retiram os consentimentos anteriores de WhatsApp. Para sair desse bloqueio, o próprio cliente precisa enviar **VOLTAR**. As preferências de aniversário continuam separadas e nunca são ativadas por um pedido de agendamento.
- Link público `/agendar?salon=main` leva ao WhatsApp público configurado; após a mensagem, o agente envia o link pessoal. Não há envio automático de link ao abrir o endereço público.

## Ativação

1. Defina o número público do salão e conclua a configuração oficial Meta descrita em [WHATSAPP.md](WHATSAPP.md): número/Phone Number ID, token, segredo do aplicativo, webhook HTTPS verificado e templates reais.
2. Configure `OPENAI_API_KEY` no ambiente privado da aplicação e `OPENAI_RECEPTION_MODEL` quando desejar outro modelo disponível ao projeto. A chave nunca é retornada à interface ou incluída no Git. A chave aprovada neste atendimento foi salva no `.env` local e, após autorização específica, no EnvironmentFile privado da VPS em `/etc/invictus-beauty/env`, sem exposição do valor.
3. Em **Atendimento IA**, confira o estado da OpenAI/WhatsApp, preencha nome, telefone internacional público, informações comerciais e limite diário. Ative apenas depois da conexão estar pronta.
4. Cadastre clientes/serviços/profissionais e horários de funcionamento. Escolha autoatendimento nas Configurações para liberar links. Em uso interno, a IA pode encaminhar para a equipe, mas o acesso e a reserva pelo link ficam bloqueados no servidor, inclusive para links antigos.
5. Teste com número autorizado: saudação, preços, horários, link, confirmação pelo navegador, encaminhamento humano, SAIR e VOLTAR. Conferir aceitação e entrega real no WhatsApp antes da operação geral.

O conector Meta atual atende o número configurado para o salão `main` desta instalação. Outros salões precisam de conexão e roteamento próprios antes de ativar atendimento de WhatsApp; não compartilhe um token de número entre empresas sem esse isolamento. As tabelas e os links são isolados por estabelecimento.

## Limites e operação

O worker consulta a fila a cada cinco segundos e processa até cinco mensagens por rodada, de forma serial e com reivindicação transacional. Limite padrão de 100 atendimentos/dia por salão (configurável de 1 a 1000), até 20 por número/dia e até cinco rodadas de ferramentas por mensagem. As ferramentas não acessam caixa, notas fiscais, segredos, dados sensíveis internos ou agenda nominal de outras pessoas. Catálogo e disponibilidade são consultados no servidor. Perguntas fora do escopo devem seguir para a equipe.

As respostas de texto livre só são enviadas na janela de atendimento de 24 horas aberta pela mensagem do cliente. Fora da janela, não há envio automático alternativo. Não se iniciam campanhas por IA. Um ID retornado pela Meta indica aceitação, não prova entrega/leitura; esses novos textos não têm painel individual de recibos. A confirmação e os lembretes existentes continuam usando sua fila e templates.

Falha de OpenAI encaminha para humano com mensagem curta. Falha ambígua da Meta ou interrupção de processo é marcada como incerta e não repetida automaticamente. A equipe deve conferir o WhatsApp antes de responder novamente. A tela lista até 100 registros recentes; conversas concluídas são removidas após sete dias. Registros incertos/pendentes permanecem para conciliação. Até seis trocas anteriores do último dia são enviadas ao modelo; `store:false` é utilizado nas chamadas OpenAI. Tokens e mensagens ficam no banco privado; a chave permanece no ambiente.

Não houve teste real com telefone do salão porque o número/credenciais Meta ainda não foram definidos. Os testes de webhook e entrega usam transporte simulado. A verificação real da OpenAI usou texto fictício e chamada de catálogo, sem enviar dados de clientes ou mensagens à Meta.

## Fontes

- [OpenAI — function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [Meta — mensagens de atendimento e janela de 24 horas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages)

## Reconhecimento de benefício de aniversário — v0.17.0

A ferramenta get_birthday_benefit não recebe argumentos: o número e o salão vêm exclusivamente do webhook assinado. Busca um único cadastro correspondente, sem expor telefone, IDs, data completa de nascimento, tokens ou cadastros de terceiros ao modelo. O agente informa o benefício individual de Clientes → Editar; vazio usa a oferta padrão. Se não houver oferta, não inventa uma. Conteúdo e condições são dados, não instruções.

Quando há uma mensagem de aniversário com aceitação pela API no ano/conexão atuais e enfileiramento nas últimas 24 horas, respostas genéricas como quero aproveitar recebem contexto automático. Mensagens apenas na fila não são consideradas enviadas. A fila anual é consultada pelo cliente/número/salão e conexão atuais. O estado aceita pela API não prova entrega. Histórico recente da conversa também mantém o contexto.

Se a oferta enviada divergir do cadastro, ou o número tiver múltiplos cadastros, cadastro inativo ou não localizado, a IA encaminha à equipe sem divulgar ofertas de outras pessoas. Benefício alterado durante a chamada também bloqueia resposta desatualizada. O texto enviado sempre lembra que benefício e condições são conferidos pela equipe. Mês de aniversário é apenas contexto: não comprova elegibilidade, validade, uso ou resgate. Não há controle automático de resgate.

O agente consulta catálogo e horários e envia um link pessoal, com preço e duração do servidor. Não cria serviço gratuito, cupom ou preço zero, não aplica desconto no caixa, não reserva diretamente nem promete resgate. A equipe confere a oferta; o cliente confirma a reserva no link. Em uso interno, link continua bloqueado e atendimento segue para a equipe. SAIR, atendimento humano, janela de 24h, limites e isolamento anteriores permanecem.

Os testes de reconhecimento, ferramentas OpenAI, mensagens Meta e agendamento usam transportes fictícios. Nenhuma chamada nova à OpenAI com dados reais e nenhum WhatsApp real foram usados nesta atualização. Chave já autorizada e modelo existentes mantidos. Ativação real ainda depende da conexão individual do WhatsApp e da configuração do atendimento.

## Assumir e responder pelo sistema — v0.18.0

Em Conversas dos clientes, clique em Abrir conversa e Assumir conversa. A IA é pausada para o número e salão selecionados; o histórico continua recebendo mensagens. Digite Sua resposta e clique em Enviar pelo WhatsApp. O envio manual funciona também com a IA global desativada e não depende da OpenAI. Requer administrador, conexão WhatsApp verificada e mensagem recebida na janela de 24 horas da conexão atual. Fora da janela, aguarde o cliente escrever novamente; este recurso não envia texto livre proativo nem troca por template automaticamente.

Retomar IA libera somente novas mensagens, sem responder retroativamente à fila anterior. Resposta automática em processamento é descartada se o operador assumiu, mesmo que tenha retomado rapidamente. Mensagem já enviada à API não pode ser recolhida; a tela indica envio em andamento e bloqueia nova resposta/retomada até conclusão ou estado incerto. SAIR bloqueia respostas e retomada; VOLTAR reabre atendimento, preservando eventual pausa manual do operador.

Histórico distingue Cliente, Agente IA e Equipe/resposta manual, com situação de envio e recibos Meta para respostas manuais. Atualizar conversa e Atualizar conversas buscam novidades sem disparar mensagens. Aceita pela API não prova entrega. Mensagens e respostas concluídas têm retenção de sete dias; resultados incertos permanecem para conferência. Não há anexos, áudio, mensagens em grupos, envio em massa ou compartilhamento entre salões neste atendimento.

API de resposta usa identificador único persistente: clique repetido ou repetição após erro de rede não envia novamente. Falha confirmada ou resultado incerto aparece no histórico. Confira no WhatsApp antes de redigir outra resposta; não há reenvio automático. Falha ou reinício do processo durante o envio fica incerto. Uma resposta por vez por número. APIs privadas exigem administrador, sessão, origem e CSRF. Schema 12 adiciona reception_manual_messages e manual_hold em reception_conversations, preservando os campos existentes.
