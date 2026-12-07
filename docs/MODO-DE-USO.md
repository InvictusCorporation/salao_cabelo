# Uso interno e autoatendimento — v0.8.0

O administrador escolhe em **Configurações → Modo de uso da plataforma → Acesso dos clientes** e clica em **Salvar configurações**.

## Uso interno (somente a equipe)

- Administrador e profissionais mantêm seus acessos e permissões anteriores.
- O cadastro público, o login de clientes e a criação administrativa de acessos de cliente ficam bloqueados no servidor.
- As sessões de clientes do estabelecimento são revogadas ao salvar. Clientes já conectados deixam de acessar as APIs imediatamente; a tela é atualizada na próxima ação ou consulta periódica.
- A tela pública passa a mostrar **Acesso da equipe**, sem o botão de cadastro de cliente.
- O salão continua cadastrando clientes, consultando histórico e aniversários, criando agendamentos, recebendo vendas, gerindo caixa, comissões e relatórios.

Contas, senhas, cadastros, reservas e histórico dos clientes não são apagados nem cancelados. Não é necessário criar contas de acesso para manter o cadastro de um cliente no ERP.

## Autoatendimento dos clientes

Permite cadastro público e login de cliente com as permissões já existentes, inclusive agendar, consultar, confirmar, remarcar ou cancelar os próprios atendimentos, respeitando as regras da agenda e dos recebimentos. Reativar esse modo não restaura sessões revogadas: os clientes entram novamente usando suas contas e senhas anteriores.

Instalações antigas sem configuração explícita continuam em autoatendimento. A atualização disponibiliza a escolha, sem trocar o modo de produção automaticamente. Formulários antigos que omitam a opção preservam o modo atual; não reativam clientes por acidente.

## WhatsApp

O modo de uso não altera conexão, preferências ou consentimentos do WhatsApp. Se o canal estiver configurado e ativado, lembretes, aniversários e respostas de botões continuam seguindo as regras próprias. Para interromper essas mensagens, use Notificações. O modo interno bloqueia o portal de clientes, não o canal de comunicação independente do salão.

## Segurança e persistência

Opção `business.clientAccess` com valores `internal` ou `self-service`, armazenada no JSON do estabelecimento no SQLite existente, sem nova tabela ou migração (esquema v4). A API valida a escolha, o perfil administrativo, a revisão do formulário, a origem e o CSRF.

O login verifica o modo depois da validação de senha. Cadastro público e operações de cliente revalidam o modo após processamento assíncrono e antes da gravação. Isso impede que uma requisição iniciada antes da alteração conclua um cadastro ou reserva depois do bloqueio. A proteção central também recusa sessões antigas e sessões de primeiro acesso que exigiriam troca de senha.

A revogação afeta somente sessões de clientes do estabelecimento alterado; não remove sessões de administrador, profissional ou de outro estabelecimento. A troca do modo é auditada. A consulta pública de status expõe somente se há configuração inicial, se a sessão pode acessar e se o autoatendimento está disponível, sem informar contas ou dados dos clientes.

Validação: 11 testes novos para compatibilidade, permissões, revogação, isolamento, APIs diretas, cadastro interno, persistência após reinício, reativação e requisições concorrentes. Fluxo visual conferido em banco local separado, com a interface escura e dourada e viewport de 390 px.
