# Conectar meu WhatsApp — v0.13.0

Cada salão mantém seu próprio número, conta WhatsApp e token empresarial. As conversas, contatos, configurações e filas são vinculados ao `business_id`. O aplicativo conector da Invictus abre a autorização oficial da Meta; ele não compartilha a conta de um salão com outro.

## Experiência do salão

Em **Configurações → WhatsApp deste salão**, o botão **Conectar meu WhatsApp** abre o Embedded Signup v4, com Coexistência. O titular autoriza a própria conta e confirma no WhatsApp Business do celular pelo QR Code ou código disponibilizado pela Meta. A disponibilidade depende da elegibilidade da conta e da experiência oferecida pela Meta. A plataforma não gera um QR próprio, não emula WhatsApp Web e não solicita tokens, Phone Number ID ou WABA ID ao salão nesse fluxo.

Depois da confirmação, o servidor recebe o código de autorização, obtém e protege o token empresarial, confirma que o número pertence à conta autorizada e que já está registrado em Coexistência. Não há registro de número novo, escolha de PIN ou migração automática de WhatsApp pessoal. Assina a conta no aplicativo, inicia a sincronização exigida pela Meta e consulta número e modelos. Os envios e a IA continuam desativados até escolha administrativa posterior. Modelos de aniversário e confirmação ainda precisam de aprovação da Meta.

A alternativa manual anterior continua recolhida em **Configuração avançada (opcional)**. Uma etapa recusada de forma confirmada pode ser retomada em **Concluir conexão simplificada**, sem repetir sincronizações já aceitas. Resultado de rede incerto fica aguardando conferência pela Invictus, para não repetir solicitações de execução única. Não há exclusão automática da conta na Meta ou offboarding forçado.

## Preparação da Invictus, uma vez por instalação

O código não substitui o cadastro, verificação e aprovação do aplicativo na Meta. Antes de liberar aos salões:

1. Preparar aplicativo conector próprio da Invictus como Tech Provider ou Solution Partner, com os acessos avançados e verificações exigidos pela Meta. Criar configuração **Facebook Login for Business / WhatsApp Embedded Signup v4** com as permissões necessárias para gerenciar e enviar mensagens nas contas autorizadas. Conferir termos, política de privacidade, canais de exclusão de dados e condições comerciais aplicáveis na Meta. Não presumir aprovação a partir de campos preenchidos.
2. Autorizar o endereço HTTPS da plataforma nos domínios e URIs de OAuth da configuração Meta, com JavaScript SDK e modo de produção apropriados. Validar o endereço efetivamente aceito pela Meta; o acesso atual por IP e certificado válido não comprova aprovação de domínio/OAuth.
3. Definir no ambiente privado `META_WHATSAPP_APP_ID`, `META_WHATSAPP_APP_SECRET`, `META_WHATSAPP_CONFIG_ID`, `META_WHATSAPP_GRAPH_VERSION` e um `META_WHATSAPP_VERIFY_TOKEN` aleatório. Reutilizar o cofre `WHATSAPP_CREDENTIAL_KEY` já preparado. São dados do conector; cada salão receberá um token empresarial próprio, criptografado separadamente.
4. Na Meta, configurar callback `PUBLIC_ORIGIN/webhooks/whatsapp/embedded`, usando o token de verificação privado. Assinar `messages`, `account_update`, `history`, `smb_app_state_sync` e `smb_message_echoes`. A verificação GET grava uma impressão da configuração, invalidada por troca do aplicativo, segredo, origem ou token de verificação. Não modificar o callback global a cada salão. Não configurar callbacks alternativos por número/WABA para esse fluxo; o provisionamento recusa overrides incompatíveis.
5. Somente após a preparação, definir `META_WHATSAPP_EMBEDDED_ENABLED=1` e reiniciar o serviço próprio. O botão fica pendente se faltar qualquer requisito local ou a verificação do webhook. A conferência local não substitui a aprovação de permissões e a validação ponta a ponta na Meta.
6. Validar primeiro com um salão e destinatários de teste autorizados, incluindo cancelamento, negação de histórico, retomada, mensagem recebida, resposta manual no celular, opt-out e remoção da autorização. Não houve conexão real nem teste de QR/código da Meta nesta entrega.

O segredo do aplicativo não vai ao frontend nem às respostas administrativas. Não enviar credenciais pelo chat ou Git. Backups privados devem incluir banco e ambiente protegido. Rotação de segredo do aplicativo exige conferir e atualizar/reautorizar as conexões correspondentes; não substituir a chave do cofre sem migração.

## Proteções implementadas

- Tentativa com validade de dez minutos, nonce aleatório de uso único e vínculo com administrador, salão e sessão autenticada. Escritas exigem origem, CSRF e limite de tentativas. Códigos OAuth são trocados imediatamente, sem aguardar o evento de sessão do SDK, pois têm validade curta na Meta.
- Código OAuth e token não são registrados em logs nem enviados por URL. Troca servidor a servidor por POST; token temporário fica criptografado no cofre com autenticação associada ao salão e à tentativa. A resposta ao navegador não contém o token. Tokens temporários são eliminados na conclusão/cancelamento e após expiração; manutenção a cada minuto quando os workers estão ativos.
- O frontend aceita somente origens HTTPS exatas da Meta, formato conhecido e IDs numéricos. O backend não confia nos IDs do navegador: consulta a pertença do número à conta usando o token empresarial e confirma `is_on_biz_app` e `platform_type`. Identificadores de outras contas não são aceitos. Trocas de conexão concorrentes não substituem a configuração nova.
- Callback compartilhado com HMAC-SHA256 do corpo original e roteamento por Phone Number ID, WABA e aplicativo. Só encaminha ao fluxo do salão correspondente. A remoção da parceria na Meta desconecta e pausa apenas a conta afetada. Conta existente e autorização de outro salão não são usadas como fallback.
- Sincronizações de contatos e histórico são controladas por etapa/versão. Reautorizar o mesmo número preserva as etapas de execução única já aceitas. Depois de falha incerta ou interrupção durante uma etapa, requer conferência do operador; não repete silenciosamente.

## Contatos e histórico da Coexistência

O compartilhamento é escolhido pelo titular dentro da Meta. A sincronização não cadastra automaticamente consentimento de marketing, não cria reservas e não encaminha mensagens históricas para a IA. Histórico recente aparece em uma seção recolhida na tela de conexão. Resposta manual do salão pelo aplicativo coloca a conversa em atendimento humano e impede uma resposta de IA em andamento de sair em seguida.

São conservados somente texto ou indicação do tipo de mídia, sem download de arquivos. Há limite de mil mensagens recentes por salão e retenção de sete dias a partir do recebimento, com limpeza periódica. Há limite de dois mil registros de contatos, incluindo remoções para evitar reaplicar atualizações antigas. Eventos sem telefone disponível não são associados por suposição; não há atendimento por BSUID nesta versão. A visão não é um arquivo integral de seis meses nem uma caixa de entrada completa. O recebimento do histórico depende da autorização e dos eventos realmente fornecidos pela Meta.

Schema 9 adiciona cinco tabelas, sem modificar dados comerciais existentes. Testes locais usam conta e transporte fictícios; a simulação de interface é marcada explicitamente e fica em `data/`, fora da publicação e do Git.

## Referências

- [Meta — implementação do Embedded Signup v4](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/implementation).
- [Meta — Coexistência, confirmação no aplicativo e sincronizações](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users).
- [Meta — subscrições da conta](https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-account/subscribed-apps-api).
- [Meta — eventos de conta e remoção de parceria](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/account_update).
