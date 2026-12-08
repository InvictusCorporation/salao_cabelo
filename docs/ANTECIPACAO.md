# Antecipação automática pelo WhatsApp — v0.14.0

## Configuração por salão

Em Notificações, habilitar o WhatsApp e “Oferecer antecipação após cancelamentos”. Definir prazo de resposta (1–60 minutos, padrão 10) e antecedência mínima para a vaga (15–1440 minutos, padrão 60). Cada cliente precisa autorizar especificamente ofertas de antecipação no cadastro/preferências ou na reserva por link. A autorização de lembretes não autoriza antecipação. SAIR também revoga essa preferência.

Conectar o WhatsApp do próprio salão e cadastrar/aprovar o modelo proposto `invictus_antecipacao` em sua conta Meta. O modelo tem sete parâmetros: cliente, serviço, profissional, data da vaga, horário da vaga, horário original e prazo da resposta; botões “Aceitar antecipação” e “Manter meu horário”. Nas opções avançadas da conexão, informar o nome aprovado se diferente. O ambiente legado aceita WHATSAPP_TEMPLATE_ADVANCE. Nenhuma aprovação ou envio real é feito pelo simples salvamento da configuração. A ausência desse modelo não bloqueia os outros modelos existentes.

## Seleção e mudança de horário

- Somente cancelamentos futuros registrados enquanto a opção está ativa criam vagas. Cancelamentos antigos não são importados ao ativar.
- Seleciona reservas posteriores do mesmo dia e profissional; o serviço e seu intervalo devem caber na vaga. Respeita expediente, almoço, bloqueios, atividade do profissional, serviços habilitados e outros atendimentos do cliente. Reservas já recebidas no caixa não participam.
- Prioriza interessados da fila que já tenham uma reserva compatível do mesmo serviço; depois, a reserva posterior mais próxima. Pessoas sem reserva continuam como interessadas, sem receber uma mudança automática.
- Oferece a uma pessoa por vez e mantém no máximo uma oferta ativa por cliente. O horário original continua ocupado; a vaga oferecida não é bloqueada. Recusa ou expiração permitem outro candidato no próximo ciclo do worker (30 segundos).
- Só o botão de aceite com assinatura, remetente, conexão, prazo e contexto válidos pode alterar a reserva. A transação revalida disponibilidade, preço/duração da reserva, autorização e pagamento. Se algo mudou ou a vaga foi ocupada, preserva a reserva original.
- Na aceitação, mantém profissional, serviço, preço, duração, intervalo e situação de presença; atualiza o horário, encerra a vaga, retira o interesse atendido da fila e registra auditoria. O horário liberado pela antecipação não dispara uma cadeia de ofertas.
- Webhooks repetidos não repetem a mudança. Troca/desconexão do WhatsApp, desativação ou alteração dos prazos invalidam ofertas anteriores. Um salão não pode responder ou encerrar ofertas de outro.

## Operação e acompanhamento

Notificações e Fila de espera mostram horário original, vaga oferecida, prazo, estado e entrega. “Aceita pela API” significa apenas que o provedor recebeu a mensagem; “Antecipação aceita” indica a mudança efetiva da reserva. O administrador pode encerrar as ofertas de uma vaga ainda não preenchida, sem confirmar em nome do cliente.

Após o aceite, usa a confirmação normal do agendamento quando disponível; caso contrário, registra uma resposta de atendimento dentro da janela aberta pela mensagem do cliente. Recusa e indisponibilidade também recebem respostas nessa janela. Falhas incertas não causam reenvio automático: conferir a conversa antes de qualquer ação manual. Recusa de credenciais/modelo ou limite da API pode bloquear a vaga para revisão; não há botão de reenvio cego.

Persistência aditiva no schema 10: advancement_vacancies, advancement_offers e advancement_replies. APIs de acompanhamento e encerramento são administrativas e protegidas por sessão, origem e CSRF. Testes utilizam transporte Meta e dados fictícios; não substituem homologação da conta real. A instalação publicada permanece sem número conectado e sem envios reais.
