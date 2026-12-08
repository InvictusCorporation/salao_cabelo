# VPS — publicação em 11 de novembro de 2026

## Atendimento OpenAI e agendamento por link — 7 de dezembro de 2026 — v0.11.0

Publicados a central Atendimento IA, ferramentas de catálogo/disponibilidade/link/humano, fila do webhook Meta e portal /agendar. Modelo gpt-6-luna validado com texto e function calling reais sem dados de clientes. Chave criada no fluxo seguro OpenAI, ignorada pelo Git e, após autorização específica do usuário, instalada no EnvironmentFile privado da VPS; a cópia temporária foi removida. Chamada curta à OpenAI na VPS retornou 200/completed.

134 testes passaram no runtime exclusivo do salão. Migração aditiva v6 → v7 ensaiada em cópia consistente e conferida após ativação: hash das tabelas/colunas existentes preservado. Banco salvo pelo serviço de backup com success; código anterior em `/var/backups/invictus-beauty/code-before-reception-20261207.tar.gz`. Somente serviços do salão reiniciados; os PIDs dos demais serviços permaneceram iguais.

Pacote de código SHA-256 `973b3f48b21bab64b69960272a9493c952b34de9fd883b18abd08c63d1737038`, sem .env, banco local ou credenciais. Portal e confirmação conferidos em 390 px com dados fictícios apenas no banco local; nenhuma mensagem real enviada à Meta. Atendimento permanece desativado, aguardando número e credenciais oficiais Meta. Guia e limites em [ATENDIMENTO-IA.md](ATENDIMENTO-IA.md).

## Emissão direta — 7 de dezembro de 2026 — v0.10.0

Publicados os conectores diretos SEFIN nacional e SEFAZ, com certificado por salão em cofre criptografado e regimes MEI/Simples/presumido/real configuráveis. Nenhum certificado de cliente cadastrado e nenhuma emissão real. 126 testes aprovados no runtime exclusivo, dependências instaladas somente na pasta do salão pelo lockfile, sem scripts de instalação, auditoria sem vulnerabilidades.

Migração aditiva v5 → v6 ensaiada em cópia consistente do banco e conferida após ativação por hash dos dados/colunas preexistentes: registros preservados. Backup do banco executado com sucesso; código anterior em `/var/backups/invictus-beauty/code-before-direct-20261207.tar.gz`. Cofre configurado por chave aleatória privada no EnvironmentFile do serviço próprio e cópia root-only separada do SQLite. Nunca copiar essa chave ao Git. PIDs dos demais serviços permaneceram iguais.

Pacote de código SHA-256 `82e04e1d3d4a257f45ee35d9e20cf0845b819953a6cd3a0b8751b90795cff648`. Revisão visual local do formulário A1 e persistência da conexão direta/lucro real. Produção continua bloqueada até homologação do emitente. Limites e ativação em [FISCAL-DIRETO.md](FISCAL-DIRETO.md).

## Notas fiscais — 7 de dezembro de 2026 — v0.9.0

Módulo administrativo de NFS-e nacional/municipal e NF-e modelo 55, inicialmente desativado em homologação. 115 testes passaram no runtime exclusivo da VPS. A migração aditiva v4 → v5 foi conferida primeiro em cópia consistente do banco de produção; o hash agregado das tabelas existentes foi preservado tanto na cópia quanto após a ativação. Nenhuma configuração fiscal ou documento real foi criado.

Backup consistente executado com resultado success e código anterior salvo em `/var/backups/invictus-beauty/code-before-fiscal-20261207.tar.gz`. Pacote SHA-256: `60895a445fdbac1878bb7edbdc1fbd99af11537d69cc6e0c0f4f49ac9451e990`. Somente os serviços próprios do salão foram reiniciados e conferidos individualmente; PIDs dos demais serviços permaneceram iguais. Interface local conferida em desktop e 390 px, com persistência da cidade. Guia de ativação e limites em [FISCAL.md](FISCAL.md).

## Modo de uso — 7 de dezembro de 2026 — v0.8.0

Publicada a opção administrativa entre uso interno e autoatendimento. Os 104 testes passaram no runtime exclusivo da VPS, incluindo 11 novos testes de acesso, revogação, isolamento e concorrência. O modo de produção foi conferido como autoatendimento e preservado; a escolha passa a ser feita pelo administrador em Configurações. Não houve migração ou mudança de esquema v4.

Backup consistente executado e código anterior salvo em `/var/backups/invictus-beauty/code-before-access-20261207.tar.gz`. Pacote conferido por SHA-256. O hash agregado de todas as tabelas permaneceu igual antes/depois da atualização, assim como o modo de uso. Aplicação e proxy próprios foram conferidos individualmente como ativos. PIDs dos demais serviços permaneceram iguais.

HTTPS público: página 200, status com autoatendimento disponível, JavaScript com a nova opção, helper privado 404 e estado sem sessão 401. Os testes visuais de alternância, persistência, acesso administrativo e retirada/retorno do cadastro público ocorreram somente no banco local de teste, sem alterar contas ou configuração de produção. Guia em [MODO-DE-USO.md](MODO-DE-USO.md).

## Relatórios por período — 28 de novembro de 2026 — v0.7.0

Publicado no mesmo endereço e serviços do salão. Os 93 testes passaram no runtime Node.js exclusivo da VPS, incluindo 13 novos testes de relatórios. A consulta também foi validada no banco de produção por conexão SQLite somente leitura, sem gravar dados. Não há migração: esquema permanece v4.

Backup consistente executado pelo serviço próprio e código anterior salvo em `/var/backups/invictus-beauty/code-before-reports-20261128.tar.gz`. Pacote conferido por SHA-256. O hash agregado de todas as tabelas da aplicação permaneceu igual antes/depois da ativação. Somente aplicação e proxy do salão foram iniciados; ambos foram verificados individualmente. Os PIDs dos demais serviços permaneceram iguais.

Página, JavaScript, CSS e módulo CSV retornaram HTTP 200 pelo HTTPS público; a API de relatórios sem sessão retornou 401. Arquivos servidos conferidos contra a release. Filtros, visual em computador/celular e download CSV foram validados em banco local separado, sem transferência de dados de teste. Regras em [RELATORIOS.md](RELATORIOS.md).

## Produtos, caixa e comissões — 28 de novembro de 2026 — v0.6.0

Módulos publicados no mesmo endereço, com API administrativa e SQLite v4 aditivo. Os 80 testes passaram no Node.js exclusivo da VPS antes da ativação. Também foi criada uma cópia SQLite consistente do banco de produção no diretório privado da release; a migração dessa cópia preservou o hash agregado de estabelecimentos, clientes, profissionais, serviços, contas, sessões, reservas e fila, sem criar registros financeiros demonstrativos.

Executado backup consistente pelo serviço próprio e backup do código em `/var/backups/invictus-beauty/code-before-commerce-20261128.tar.gz`. O pacote foi conferido por SHA-256. Somente o serviço do salão foi parado para substituir seus arquivos; na ativação, o banco foi migrado no local. O hash agregado dos registros existentes permaneceu igual antes/depois. O banco local de testes não foi transferido. Os módulos começam vazios e percentuais de comissão não configurados equivalem a 0%.

O proxy `invictus-beauty-web` tem dependência `Requires=invictus-beauty.service`: parar explicitamente a aplicação também para o proxy. Após iniciar a aplicação, foi iniciado novamente apenas o proxy do salão. Ambos foram conferidos individualmente como ativos. Em próximas publicações que usem stop/start, iniciar ambos e verificar cada serviço separadamente; `systemctl is-active` com múltiplos serviços pode retornar sucesso se apenas um estiver ativo.

Página, JavaScript e CSS dos módulos responderam HTTP 200 pelo HTTPS público; `/api/commerce` sem sessão respondeu 401. Os arquivos servidos coincidem com a release. Os PIDs dos serviços dos outros projetos permaneceram iguais. A cópia de migração fica em diretório de release com permissão 700, não publicado por HTTP. Regras de operação e limites em [COMERCIO.md](COMERCIO.md).

## Atualização da interface — 28 de novembro de 2026 — v0.5.0

Nova interface escura e dourada publicada no mesmo endereço e serviço. A aplicação anterior foi conferida por SHA-256 antes da atualização. O pacote transferido foi validado por SHA-256 e os 60 testes passaram no runtime exclusivo da VPS, em bancos temporários.

Backup do banco executado pelo serviço próprio antes da substituição e backup de código em `/var/backups/invictus-beauty/code-before-interface-20261128.tar.gz`. Somente arquivos da aplicação e assets foram substituídos em `/opt/invictus-beauty/app`; o banco de produção não foi copiado nem substituído. Contagens de usuários e agendamentos antes/depois permaneceram iguais. Reiniciado apenas `invictus-beauty.service`; os PIDs dos demais serviços permaneceram iguais. As respostas HTTP do novo tema e da fotografia coincidem com os arquivos publicados. Página e tema retornaram HTTP 200 pelo HTTPS público.

O painel usa exclusivamente dados reais da instalação; dados fictícios da revisão visual ficaram no banco local de teste, excluído do Git e da publicação. Produtos, caixa e comissões da referência visual não foram implementados nesta alteração de interface.

Acesso: https://76.13.113.108:8445/

O aplicativo está disponível por IP com certificado HTTPS válido. A conta local foi preservada por uma cópia consistente do SQLite, transferida por SSH; a senha de acesso ao aplicativo não foi alterada. Nenhuma credencial SSH, banco ou chave privada foi enviada ao Git.

## Isolamento

| Recurso | Exclusivo do salão |
| --- | --- |
| Código | /opt/invictus-beauty/app |
| Runtime Node.js | /opt/invictus-beauty/runtime/node — v24.19.0, cópia independente do runtime disponível na VPS |
| Usuário sem login | invictus-beauty |
| Banco persistente | /var/lib/invictus-beauty/invictus.sqlite |
| Configuração de ambiente | /etc/invictus-beauty/env, acessível apenas a root |
| API interna | 127.0.0.1:18475 |
| HTTPS público | porta 8445 |
| Nginx separado | /opt/invictus-beauty/nginx.conf |
| Temporários e cache | /var/cache/invictus-beauty |
| Logs | /var/log/invictus-beauty |
| Backups | /var/backups/invictus-beauty |
| Certificado do projeto | /opt/invictus-beauty/tls |

Não foram alterados sites existentes do Nginx, nem reiniciados serviços dos outros projetos. O Nginx do salão usa processo, PID, configurações, logs, porta e todos os diretórios temporários próprios. Foi acrescentada somente a regra de firewall referente à porta 8445. A comparação de serviços existentes antes/depois não mostrou mudança nos processos ativos.

O certificado do IP já era gerenciado na VPS. A instalação copia certificado e chave para uma pasta exclusiva, sem modificar os originais, e verifica periodicamente se há uma versão renovada. Os caminhos de origem ficam em /etc/invictus-beauty/tls-source.env, fora do Git e legíveis apenas por root. A sincronização recarrega apenas o Nginx do salão. A emissão/renovação do certificado original continua sob o gerenciamento já existente no servidor.

## Serviços e manutenção

```bash
systemctl status invictus-beauty invictus-beauty-web
systemctl restart invictus-beauty
systemctl reload invictus-beauty-web
journalctl -u invictus-beauty --since today
```

Os dois serviços estão habilitados para iniciar com a VPS. A aplicação roda sem root, com acesso de escrita limitado ao próprio banco, teto de memória e limite de CPU. O proxy também tem diretórios e limite de memória próprios.

### Backup consistente

```bash
systemctl start invictus-beauty-backup.service
systemctl list-timers invictus-beauty-backup.timer
```

Backup diário, no calendário do servidor, com atraso aleatório de até 15 minutos. Os arquivos ficam em /var/backups/invictus-beauty. A execução manual foi conferida com sucesso. A retenção desses backups deve ser administrada nessa pasta exclusiva; o instalador não apaga backups.

### Certificado

```bash
systemctl start invictus-beauty-tls.service
systemctl status invictus-beauty-tls.timer
```

A sincronização verifica o IP do certificado, a validade e a correspondência entre certificado e chave. A consulta é horária. Falhas são registradas no journal; não há parada de outros serviços nem tentativa de substituir o gerenciamento de certificados existente.

### Atualização de código

Antes de atualizar, faça um backup e registre o commit em execução. Revise as alterações e rode os testes com o runtime exclusivo; então reinicie somente invictus-beauty.service. Não execute o instalador inicial novamente em uma instalação existente. O script deploy/install-vps.sh recusa banco ou portas já ocupados para evitar substituição acidental.

O banco de produção é independente do banco no computador local depois da migração; não há sincronização automática entre eles. Não copie o banco local novamente sobre o de produção.

## Verificações realizadas

- 52 testes passaram usando Node.js v24.19.0 na própria VPS, com bancos temporários.
- API e Nginx exclusivos ativos; backup e sincronização TLS concluídos com sucesso.
- Acesso HTTPS externo retornou HTTP 200, com verificação de certificado aprovada.
- Tela de login conferida no navegador, sem erros de console observados.
- API protegida retornou 401 sem sessão; tentativa de acessar o banco por HTTP retornou 404.
- Os processos dos serviços dos outros projetos foram comparados antes/depois e permaneceram iguais.

O login em produção deve usar a conta que o proprietário já criou. Não foi alterada senha nem criada conta padrão. O WhatsApp continua desativado, aguardando número, credenciais, modelos e verificação pela Meta.

## Definir novamente a senha do administrador

A versão 0.4.1 permite ao operador autorizado emitir pelo console um acesso privado de uso único, válido por 30 minutos, para a conta administradora existente:

```bash
cd /opt/invictus-beauty/app
DB_PATH=/var/lib/invictus-beauty/invictus.sqlite PUBLIC_ORIGIN=https://76.13.113.108:8445 /opt/invictus-beauty/runtime/node scripts/recover-admin.mjs
```

Se houver mais de um administrador, informe o e-mail da conta como argumento. A saída contém um link privado: não publique, não versionar e entregue somente ao proprietário. O segredo fica no fragmento da URL e é removido da barra ao abrir a tela; não entra em logs de acesso do servidor nem em armazenamento persistente do navegador. Recarregar a página depois dessa remoção exige reabrir o link original enquanto ele for válido.

O operador não define ou visualiza a nova senha. O proprietário a digita e confirma na tela privada. Ao concluir, o link é inutilizado e todas as sessões antigas daquela conta são revogadas. O banco guarda apenas o hash do segredo de recuperação. Emitir o acesso, por si só, não muda a senha ou as sessões. O fluxo não cria administradores, não promove clientes e não oferece uma senha universal. Uma mudança normal de senha também invalida convites pendentes. O esquema SQLite v3 adiciona somente a tabela de recuperação, preservando os dados existentes.

## Atualização v0.11.1 — 7 de dezembro de 2026

Mensagens e benefícios de aniversário por salão publicados na aplicação própria. 137 testes aprovados na VPS; backup do banco concluído e cópia do código anterior preservada. As 38 tabelas mantiveram conteúdo idêntico na atualização, sem alteração de esquema. Somente os serviços invictus-beauty e invictus-beauty-web foram reiniciados; demais serviços conservaram os mesmos processos. Envios reais continuam desativados, aguardando número, conexão Meta e modelo personalizado aprovado (WHATSAPP_TEMPLATE_BIRTHDAY_CUSTOM). Sem mudanças em credenciais OpenAI ou demais projetos.

## Atualização v0.12.0 — 7 de dezembro de 2026

Conexão individual do WhatsApp publicada em Configurações. Cofre WHATSAPP_CREDENTIAL_KEY preparado no ambiente privado, root:root 0600, com cópia privada do ambiente junto aos backups. Nenhuma credencial Meta cadastrada e nenhum envio real. 147 testes aprovados na VPS; migração schema 8 ensaiada em cópia consistente antes da atualização. Após a inicialização, os campos antigos das 38 tabelas conservaram conteúdo idêntico; a tabela nova de conexões está vazia. A primeira checagem após systemctl start antecedeu a conclusão da inicialização e foi repetida com sucesso. Backend e proxy próprios estão ativos. Nenhum serviço de outro projeto foi reiniciado: os 44 serviços previamente ativos comparáveis mantiveram seus processos; a sessão SSH do operador mudou e o serviço de sistema fwupd iniciou independentemente. Certificado público do IP conferido, sem mudanças no TLS ou na rede. Página e módulos públicos 200, API sem sessão 401, módulos privados e ambiente 404, callback inexistente 403. Interface administrativa publicada conferida com conexão desativada e formulário liberado para o titular.

## Atualização v0.13.0 — 8 de dezembro de 2026

Fluxo Embedded Signup v4 / Coexistência publicado com botão Conectar meu WhatsApp, credenciais recebidas no servidor e dados isolados por salão. 160 testes aprovados na VPS; migração schema 9 ensaiada em cópia consistente e aplicada preservando os campos anteriores das 39 tabelas. Não há conexão real cadastrada. Backend e proxy próprios ativos, demais serviços comparados mantiveram os processos. Backup consistente, código anterior, ambiente privado e configuração própria de proxy preservados. Somente o proxy Invictus recebeu rotas específicas: callback com limite de 4 MB e API de autorização com tempo de espera apropriado; logs continuam sem parâmetros de URL. Os outros projetos, certificados e portas não foram alterados.

Na VPS, faltam META_WHATSAPP_APP_ID, META_WHATSAPP_APP_SECRET e META_WHATSAPP_CONFIG_ID. Token de verificação do conector preparado privadamente e liberação mantida em zero. A tela publicada mostra o botão desativado aguardando liberação do aplicativo Invictus na Meta, com campos manuais recolhidos. Não se afirmou aprovação ou teste de QR real. Interface e confirmação foram testadas somente em simulação local explícita, inclusive em 390 px; o simulador não foi publicado. Página e script público retornaram 200; API sem sessão 401; módulo privado e ambiente 404; callback sem verificação 403.

## Atualização v0.14.0 — 8 de dezembro de 2026

Antecipação automática publicada no aplicativo próprio. 175 testes aprovados localmente e na VPS; migração schema 10 ensaiada em cópia consistente antes da atualização. Backup do banco concluído e código anterior preservado. Os campos das 44 tabelas anteriores conservaram conteúdo idêntico. As três novas tabelas estão vazias: nenhuma oferta, resposta ou mensagem real foi criada. Sem conta WhatsApp conectada; ativação permanece pendente da conexão individual, aprovação do modelo e autorização específica do cliente. Backend e proxy próprios ativos; comparação dos serviços dos outros projetos sem diferenças de processos. HTTPS validado externamente: página e módulo público 200, API administrativa sem sessão 401, módulo privado e ambiente 404. Interface e aceite conferidos com simulação local explícita, inclusive em 390 px; simulador não publicado.

## Atualização v0.15.0 — 8 de dezembro de 2026

Área Campanhas publicada, com propaganda em texto ou imagem, autorização própria do cliente, rascunho, revisão, confirmação e histórico por destinatário. 188 testes aprovados localmente e na VPS. Migração schema 11 ensaiada em cópia consistente e aplicada preservando os campos das 47 tabelas anteriores; as duas tabelas novas estão vazias. Backup consistente e código anterior preservados. Somente backend e proxy Invictus reiniciados; comparação de processos dos demais serviços sem diferenças. HTTPS externo validado: página e script público 200, API administrativa sem sessão 401, módulo privado e ambiente 404. Interface publicada acessada na sessão administrativa existente, lista vazia e conexão pendente; não foi salvo rascunho de teste em produção. Interface e revisão conferidas localmente em desktop/390 px com dados fictícios. Sem conta WhatsApp conectada, sem envio real e sem aprovação de modelos Marketing.

## Atualização v0.15.1 — 8 de dezembro de 2026

Cadastro administrativo e público simplificados para um único campo WhatsApp com DDI, sem o rótulo opcional. Listagem, histórico, aniversariantes e busca priorizam WhatsApp; números antigos de telefone preservados. 188 testes aprovados localmente e verificação de sintaxe na VPS. Backup consistente concluído; atualização somente de arquivos de interface/versão/documentação, sem reinício de serviços. Conteúdo das 49 tabelas preservado, schema 11. Processos dos demais serviços inalterados. Formulário publicado conferido na sessão administrativa: sem Telefone e com WhatsApp com DDI; nenhum cadastro de teste salvo.

## Atualização v0.16.0 — 8 de dezembro de 2026

Benefício individual de aniversário publicado: o texto definido no cadastro do cliente substitui a oferta padrão na quarta variável do modelo personalizado, mantendo a mensagem da equipe. Campo vazio usa a oferta padrão; modo simples legado preservado para clientes sem benefício e sem campanha personalizada. Prévia no cadastro e indicação nos aniversariantes. 194 testes aprovados localmente e na VPS, incluindo prioridade, ofertas diferentes, falta de modelo, consentimento, número, data, isolamento e preservação do conteúdo enfileirado. Backup consistente e código anterior preservados. Sem alteração de schema: dados das 49 tabelas mantidos idênticos, schema 11. Backend e proxy próprios ativos; processos dos demais serviços comparados sem diferenças. HTTPS externo validado: página e módulo público 200, API privada sem sessão 401, módulo privado e ambiente 404. Formulário publicado conferido com prévia e aviso de modelo pendente, sem cadastrar cliente fictício em produção. Prévia com benefício fictício conferida localmente em desktop/390 px. Não há WhatsApp conectado nem envio real; desconto/brinde não é aplicado automaticamente no caixa.

## Atualização v0.17.0 — 8 de dezembro de 2026

Agente preparado para consultar benefício de aniversário do próprio remetente, reconhecer respostas à mensagem recente e ajudar por catálogo, disponibilidade e link pessoal. Não concede ou resgata benefícios nem aplica desconto. Divergências de oferta, cadastro ambíguo/inativo/inexistente e alteração durante a consulta encaminham à equipe. 205 testes aprovados localmente e na VPS com transportes fictícios, sem nova chamada real à OpenAI ou envio Meta. Chave e modelo existentes mantidos. Backup consistente e código anterior preservados. Schema 11 inalterado, dados das 49 tabelas preservados. Backend e proxy próprios ativos; processos dos demais serviços comparados sem diferenças. HTTPS validado: página e script público 200, API privada sem sessão 401, módulo privado novo e ambiente 404. Tela Atendimento IA publicada conferida: chave configurada, gpt-6-luna, conexão WhatsApp pendente, atendimento automático desativado, sem conversas. Nenhuma conta WhatsApp foi conectada e nenhuma configuração de outro projeto foi alterada.

## Atualização v0.18.0 — 8 de dezembro de 2026

Atendimento manual publicado em Atendimento IA → Conversas dos clientes → Abrir conversa: assumir, responder pelo próprio WhatsApp e retomar explicitamente a IA. Mensagens recebidas continuam no histórico durante a pausa. Pausa preservada após SAIR/VOLTAR; retomada não responde retroativamente à fila antiga. Envios idempotentes, uma mensagem em envio por número, sem repetição automática de falhas incertas. 219 testes aprovados localmente e na VPS; fluxo visual de assumir, enviar e retomar conferido em simulação local explícita, desktop/390 px. Proteções de conta e rascunhos conferidas por revisão e sintaxe. Migração schema 12 ensaiada em cópia consistente antes da aplicação; campos anteriores das 49 tabelas preservados. Nova tabela de mensagens manuais vazia e coluna manual_hold instalada. Backup consistente e código anterior preservados. Backend e proxy Invictus ativos; demais serviços comparados mantiveram processos. HTTPS validado: página e script público 200, API privada sem sessão 401, módulo privado e ambiente 404. Tela publicada conferida na sessão administrativa existente, sem conversas e com WhatsApp pendente. Nenhum envio real, conexão Meta, alteração de chave OpenAI ou cadastro de teste em produção.
