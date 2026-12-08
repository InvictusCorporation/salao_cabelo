# WhatsApp, atendimento OpenAI e agendamento por link — v0.11.0

O menu **Atendimento IA** é administrativo e mantém o tema escuro/dourado. O cliente inicia conversa pelo WhatsApp, o agente consulta catálogo/horários e envia um link pessoal para concluir no navegador. Não é necessário instalar aplicativo, criar e-mail ou senha para esse fluxo.

## O que foi implementado

- OpenAI Responses API com ferramentas limitadas a catálogo, consulta de horários, geração de link e encaminhamento humano. Modelo configurável por `OPENAI_RECEPTION_MODEL`; padrão `gpt-6-luna`, verificado com chamada real de texto e function calling, sem dados de clientes.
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

O worker consulta a fila a cada cinco segundos e processa até cinco mensagens por rodada, de forma serial e com reivindicação transacional. Limite padrão de 100 atendimentos/dia por salão (configurável de 1 a 1000), até 20 por número/dia e até quatro rodadas de ferramentas por mensagem. As ferramentas não acessam caixa, notas fiscais, segredos, dados sensíveis internos ou agenda nominal de outras pessoas. Catálogo e disponibilidade são consultados no servidor. Perguntas fora do escopo devem seguir para a equipe.

As respostas de texto livre só são enviadas na janela de atendimento de 24 horas aberta pela mensagem do cliente. Fora da janela, não há envio automático alternativo. Não se iniciam campanhas por IA. Um ID retornado pela Meta indica aceitação, não prova entrega/leitura; esses novos textos não têm painel individual de recibos. A confirmação e os lembretes existentes continuam usando sua fila e templates.

Falha de OpenAI encaminha para humano com mensagem curta. Falha ambígua da Meta ou interrupção de processo é marcada como incerta e não repetida automaticamente. A equipe deve conferir o WhatsApp antes de responder novamente. A tela lista até 100 registros recentes; conversas concluídas são removidas após sete dias. Registros incertos/pendentes permanecem para conciliação. Até seis trocas anteriores do último dia são enviadas ao modelo; `store:false` é utilizado nas chamadas OpenAI. Tokens e mensagens ficam no banco privado; a chave permanece no ambiente.

Não houve teste real com telefone do salão porque o número/credenciais Meta ainda não foram definidos. Os testes de webhook e entrega usam transporte simulado. A verificação real da OpenAI usou texto fictício e chamada de catálogo, sem enviar dados de clientes ou mensagens à Meta.

## Fontes

- [OpenAI — function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [Meta — mensagens de atendimento e janela de 24 horas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages)
