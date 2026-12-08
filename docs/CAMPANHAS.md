# Campanhas de propaganda — v0.15.0

Menu administrativo **Campanhas** → **Nova campanha**. Anexar arte opcional JPG/PNG, preencher nome interno, novidade, oferta e condições, escolher todos os clientes autorizados ou selecionar os nomes. A prévia usa nome fictício. Salvar rascunho não envia mensagens. **Salvar e revisar envio** congela os campos e mostra destinatários aptos e exclusões; **Confirmar envio** é a única ação que coloca a campanha na fila. Para alterar o post, voltar a editar e revisar novamente.

Cada cliente tem a preferência independente **Autoriza receber posts, novidades e propaganda** em Clientes/Editar e nas próprias preferências de WhatsApp. Não é inferida de aniversário, lembretes, antecipação ou cadastro. Registre apenas autorização concedida. SAIR/PARAR/STOP/CANCELAR MENSAGENS no webhook revoga também propaganda, sem cancelar reservas. No envio, a autorização e o número são conferidos novamente.

O sistema deduplica números e exclui destinatários já incluídos em propaganda nas últimas 24 horas. Até 500 clientes por campanha; se o conjunto for maior, selecionar um grupo menor. A revisão só enfileira se a versão do rascunho e o conjunto de destinatários continuarem iguais. O worker processa até cinco mensagens por ciclo de 30 segundos, com validade de 24 horas. Não há agendamento de campanhas futuras, publicação em Status ou grupos.

Imagem original de até 10 MB é decodificada e otimizada no navegador, com limite de 40 megapixels e saída de até 1080 px / 150 KB em JPEG. Arquivo pode precisar ser reduzido pelo operador se a otimização não couber. O servidor aceita apenas JPG/PNG com assinatura e tamanho válidos, sem SVG ou HTML. A arte fica persistida no banco e, para a Meta buscá-la, acessível por URL com identificador e token aleatório de 192 bits. O endereço serve apenas a imagem; não expõe credenciais nem lista de clientes. Não anexar documentos ou dados pessoais. O endereço não deve ser tratado como armazenamento privado de documentos; pode ser compartilhado por quem recebe a arte.

## Ativação por salão

Conectar o WhatsApp próprio em Configurações, verificar o webhook e ativar os envios em Notificações. Aprovar os modelos opcionais Marketing propostos no JSON:

- `invictus_propaganda`: texto, sem cabeçalho.
- `invictus_propaganda_imagem`: cabeçalho IMAGE e texto.

Ambos têm cinco parâmetros de corpo: cliente, salão, novidade, oferta e condições, e rodapé fixo “Para parar mensagens, responda SAIR.” Sem botões. Modelo com imagem exige enviar amostra à Meta e substituir o handle ilustrativo do JSON. Os nomes aprovados podem ser definidos na conexão avançada; conexões Embedded novas recebem os nomes propostos. Instalação legada aceita WHATSAPP_TEMPLATE_MARKETING e WHATSAPP_TEMPLATE_MARKETING_IMAGE. Aprovação real depende da Meta; não é obtida ao salvar a campanha. Modelo de aniversário não é reaproveitado para propaganda.

## Histórico e falhas

Abrir a campanha mostra arte, texto e situação por cliente: na fila, enviando, aceita pela API, enviada, entregue, lida, falha, envio incerto ou não enviada. Aceitação pela API não comprova entrega. Recibos são vinculados ao salão, destinatário e identificador do provedor. Envio com resultado incerto não é repetido automaticamente. Recusa da Meta bloqueia a campanha para revisão. Encerrar interrompe somente mensagens ainda não iniciadas; não recolhe mensagens já enviadas. Trocar/desconectar o WhatsApp, retirar autorização, alterar número, desligar envios ou vencer o prazo impede as pendências.

Schema 11 aditivo: marketing_campaigns e marketing_recipients. APIs administrativas com sessão, origem e CSRF; rascunhos e filas isolados por business_id. Nenhum dado de clientes é compartilhado entre contas. Os testes usam transporte Meta fictício; homologação real e aprovação dos modelos continuam pendentes, como solicitado pelo proprietário.

Referências: [coleção oficial Meta — template com mídia](https://www.postman.com/meta/whatsapp-business-platform/request/2qbotrb/send-message-template-media) e [modelos e categoria Marketing](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-hsm).
