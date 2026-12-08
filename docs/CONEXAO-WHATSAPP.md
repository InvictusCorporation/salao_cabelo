# Conexão do WhatsApp por salão — alternativa manual

A partir da v0.13.0, a opção principal é Conectar meu WhatsApp, com autorização da Meta e confirmação no celular. Consulte [WHATSAPP-SIMPLIFICADO.md](WHATSAPP-SIMPLIFICADO.md). Este guia descreve a alternativa manual, mantida em Configuração avançada; a exigência de aplicativo Meta próprio por salão abaixo aplica-se a essa alternativa. No fluxo simplificado, cada salão possui sua conta e número, e a Invictus fornece o aplicativo conector.

O administrador encontra **Configurações → WhatsApp deste salão**. Pode conectar sua conta depois, sem editar código, reiniciar a aplicação ou solicitar que o operador coloque suas credenciais em variáveis do servidor. O sistema continua funcionando sem WhatsApp. Nenhuma conta real foi conectada nesta entrega.

## Passos do responsável pelo salão

1. Preparar seu número e conta WhatsApp Business Platform / Cloud API, com aplicativo próprio na Meta for Developers. Este fluxo usa credenciais oficiais, não QR Code, WhatsApp Web ou conexão de WhatsApp pessoal. Conta, permissões, registro do número e aprovação de modelos continuam sendo procedimentos da Meta; o sistema não os cria automaticamente.
2. Preencher Phone Number ID, WABA ID, token de acesso e App Secret. Idioma e nomes dos modelos podem ser definidos no painel. A versão inicial é v25.0, suportada segundo a documentação consultada em 07/12/2026; a versão pode ser ajustada no mesmo formulário. Campos de senha vazios conservam credenciais já armazenadas, quando existirem.
3. Salvar a conexão e copiar o callback exclusivo e o token de verificação. O token aparece protegido apenas nessa resposta e tem botão para copiar. Não é devolvido em consultas posteriores. Salvar novamente gera outro token e exige atualizar a configuração do webhook na Meta.
4. Configurar callback e token no aplicativo Meta, verificar o webhook e assinar o campo `messages`, com a assinatura/subscrição da conta WhatsApp. O callback deve estar disponível na internet em HTTPS com certificado aceito pela Meta. Se a infraestrutura não atender aos requisitos da Meta, o operador precisa resolvê-la; informar credenciais no formulário não substitui esses requisitos.
5. Clicar em **Verificar conexão**. O servidor consulta o número pertencente à WABA e os modelos. Não envia mensagem de teste, não registra número, não altera a conta Meta e não habilita automações. A consulta não comprova a permissão de envio, entrega ou leitura. Modelos incompatíveis, não aprovados ou de outro idioma ficam pendentes.
6. Ativar somente o que desejar em **Notificações** e **Atendimento IA**. Cada modalidade automática selecionada precisa do modelo aprovado e compatível. A IA pode ser habilitada com conexão verificada e OpenAI configurada mesmo quando os modelos de envio automático estão pendentes. O número público do agendamento por link passa a vir do número consultado na Meta.
7. Em outra etapa, testar envio e recebimento com destinatário autorizado, incluindo confirmação, remarcação, cancelamento, opt-out e aniversário. Nenhum teste real foi feito nesta entrega.

O guia dos modelos, com textos completos e ordem dos botões, fica na própria tela. As quatro propostas estão também em [whatsapp-templates.json](whatsapp-templates.json). A verificação exige texto do corpo, categoria, idioma, variáveis e botões compatíveis com as propostas, para que o significado dos parâmetros e das ações permaneça correto. O texto promocional e o benefício do aniversário são editados em Notificações.

## Isolamento e troca de conexão

- Credenciais de cada salão ficam em `whatsapp_connections`, criptografadas com AES-256-GCM e autenticação associada ao salão, ID da conexão e versão. Consultas administrativas retornam apenas campos públicos e indicadores de credenciais presentes. Tokens e segredos não são retornados, auditados ou registrados em logs.
- Phone Number ID é exclusivo na plataforma. O webhook identifica a conexão pelo caminho, valida HMAC-SHA256 do corpo original e confere WABA e número. Recibos, opt-out, ações de reserva e entrada da IA têm escopo pelo salão. Nenhuma conta usa as credenciais de outra como fallback.
- Salvar ou desconectar pausa notificações e IA, invalida a fila anterior e revoga links e sessões pessoais de agendamento do salão. Mensagens já em trânsito ou aceitas pela Meta não podem ser desfeitas. Uma resposta de IA em andamento não pode sair pela conexão nova, mesmo que seja reativada rapidamente.
- Desconectar apaga o envelope de credenciais, preserva histórico e dados comerciais e mantém um registro desativado. Isso impede reativação silenciosa por variáveis legadas. Não revoga token nem exclui o número na Meta; para isso o titular usa sua conta Meta.
- Controle de versão impede salvar ou validar uma conexão obsoleta. API exclusiva de administradores, com origem e CSRF nas escritas e limite de consultas/alterações. URLs da Graph API são montadas somente para `graph.facebook.com`; credenciais vão no cabeçalho, nunca em query string.

## Preparação única pelo operador

Definir uma chave aleatória de 32 bytes, codificada em 64 caracteres hexadecimais, em `WHATSAPP_CREDENTIAL_KEY` no ambiente privado. A chave protege todas as conexões desta instalação; não é uma credencial Meta e não é informada pelo salão. Não reutilizar senha, token ou chave OpenAI. Guardar junto ao backup privado de configuração: perder ou substituir a chave sem migração impede abrir as conexões armazenadas. Nunca publicar no Git, navegador ou chat. A preparação do cofre não conecta conta alguma.

`PUBLIC_ORIGIN` continua sendo a origem HTTPS da instalação. O schema 8 adiciona tabela de conexões e colunas de escopo, preservando dados anteriores. Variáveis `WHATSAPP_*` antigas continuam funcionando somente para `main` enquanto nenhum registro gerenciado, inclusive desativado, tiver sido criado para ele.

## Referências consultadas

- [Meta — verificação de webhook e assinatura](https://developers.facebook.com/docs/graph-api/webhooks/getting-started).
- [Meta — coleção oficial Cloud API, números e subscrições](https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api).
- [Meta — versões Graph API e suporte da v25.0](https://developers.facebook.com/docs/graph-api/changelog/versions/).
