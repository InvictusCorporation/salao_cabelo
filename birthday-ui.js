import {defaultBirthdayCampaign,birthdayPreview} from './birthday-campaign.mjs';

export function birthdayCampaignFields(saved,salon,ready,esc){
 const cfg=saved||defaultBirthdayCampaign;
 return '<div class="field wide"><h3>Mensagem de aniversário</h3><p class="form-hint">Cada salão pode preparar sua própria mensagem e oferta. Escreva em um único parágrafo. O nome do cliente e do salão são acrescentados automaticamente. O benefício do cadastro individual tem prioridade; esta oferta será usada quando o cliente não tiver benefício próprio.</p></div><label class="field wide">Mensagem da equipe<textarea name="birthdayMessage" maxlength="300" rows="3" required>'+esc(cfg.message)+'</textarea></label><label class="field">Benefício oferecido<select name="birthdayOfferType">'+[['none','Sem benefício'],['gift','Brinde ou serviço de presente'],['percent','Desconto em porcentagem'],['amount','Desconto em reais']].map(([value,label])=>'<option value="'+value+'" '+(cfg.offerType===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="field" data-birthday-gift>Brinde ou serviço<input name="birthdayGift" maxlength="120" value="'+esc(cfg.gift)+'" placeholder="Ex.: hidratação de presente"></label><label class="field" data-birthday-discount><span data-birthday-discount-label>Valor do desconto</span><input name="birthdayDiscount" type="number" min="0.01" max="10000" step="0.01" value="'+(cfg.discount||'')+'"></label><label class="field wide" data-birthday-conditions>Condições da oferta<input name="birthdayConditions" maxlength="120" value="'+esc(cfg.conditions)+'" placeholder="Ex.: válido no mês do aniversário, mediante agendamento"></label><div class="field wide"><strong>Prévia da mensagem</strong><p class="notice" data-birthday-preview style="white-space:pre-wrap;overflow-wrap:anywhere" aria-live="polite"></p><span class="form-hint">Exemplo com nome fictício, usando a oferta padrão do salão. Benefícios individuais substituem essa oferta; não altera os preços nem aplica desconto automaticamente no caixa.</span>'+(!ready?'<p class="notice">Você pode salvar o texto agora. O envio desta mensagem ficará aguardando a configuração do modelo personalizado aprovado no WhatsApp.</p>':'<p class="form-hint">O envio usa o modelo personalizado do WhatsApp. Mantenha o conteúdo de acordo com a categoria e o modelo aprovados.</p>')+'</div>';
}

export function readBirthdayCampaign(form){
 const fd=new FormData(form);
 return {message:String(fd.get('birthdayMessage')||'').trim(),offerType:fd.get('birthdayOfferType'),gift:String(fd.get('birthdayGift')||'').trim(),discount:Number(fd.get('birthdayDiscount')||0),conditions:String(fd.get('birthdayConditions')||'').trim()};
}

export function bindBirthdayCampaign(form,salon){
 function update(){
  const cfg=readBirthdayCampaign(form),gift=cfg.offerType==='gift',discount=['percent','amount'].includes(cfg.offerType);
  for(const [selector,visible] of [['[data-birthday-gift]',gift],['[data-birthday-discount]',discount],['[data-birthday-conditions]',cfg.offerType!=='none']]){const label=form.querySelector(selector);label.hidden=!visible;label.style.display=visible?'':'none';label.querySelector('input').disabled=!visible;}
  form.elements.birthdayGift.required=gift;form.elements.birthdayDiscount.required=discount;
  form.elements.birthdayDiscount.max=cfg.offerType==='percent'?'100':'10000';
  form.querySelector('[data-birthday-discount-label]').textContent=cfg.offerType==='percent'?'Desconto (%)':'Desconto (R$)';
  form.querySelector('[data-birthday-preview]').textContent=birthdayPreview(cfg,'Maria',salon);
 }
 form.addEventListener('input',update);form.addEventListener('change',update);update();
}
