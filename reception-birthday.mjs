import {readState} from './database.mjs';
import {localDate} from './domain.mjs';
import {birthdayContent,birthdayOffer,defaultBirthdayCampaign,individualBirthdayBenefit} from './birthday-campaign.mjs';

// The sender comes exclusively from the verified WhatsApp webhook, never from model arguments.
export function receptionBirthday(db,businessId,phone,now,connectionKey){
 const state=readState(db,businessId),matches=state.clients.filter(c=>c.whatsappNumber==='+'+phone);
 const unavailable=reason=>({hasBenefit:false,needsHuman:true,reason});
 if(matches.length!==1)return unavailable(matches.length?'Cadastro ambíguo: a equipe precisa conferir o número.':'A equipe precisa localizar o cadastro deste número.');
 const client=matches[0];
 if(db.prepare('SELECT id FROM users WHERE business_id=? AND client_id=? AND active=0').get(businessId,client.id))return unavailable('A equipe precisa conferir o acesso deste cadastro.');
 const prefs=db.prepare('SELECT data FROM whatsapp_settings WHERE business_id=?').get(businessId),campaign=prefs?JSON.parse(prefs.data).birthdayCampaign:undefined;
 const current=birthdayContent(campaign,client.birthdayBenefit),today=localDate(new Date(now));
 const sent=db.prepare("SELECT snapshot,next_at FROM whatsapp_outbox WHERE business_id=? AND client_id=? AND recipient=? AND kind='birthday' AND dedupe_key=? AND connection_key IS ? AND state IN ('accepted','sent','delivered','read') ORDER BY rowid DESC LIMIT 1").get(businessId,client.id,phone,businessId+':birthday:'+client.id+':'+today.slice(0,4),connectionKey||null);
 let offered='';try{const snapshot=JSON.parse(sent?.snapshot||'null');if(Array.isArray(snapshot?.values)&&snapshot.values.length===4&&typeof snapshot.values[3]==='string')offered=individualBirthdayBenefit(snapshot.values[3]);}catch{/* Legacy simple birthday messages contain no benefit. */}
 const hasCurrent=Boolean(individualBirthdayBenefit(client.birthdayBenefit)||campaign&&campaign.offerType!=='none');
 const hasSent=Boolean(offered&&offered!==birthdayOffer(defaultBirthdayCampaign));
 const changed=Boolean(hasSent&&offered!==current.offer);
 return {clientName:client.name,hasBenefit:hasSent||hasCurrent,benefit:hasSent?offered:hasCurrent?current.offer:'',source:hasSent?'birthday_message':hasCurrent?current.source:'none',recentBirthdayMessage:Boolean(sent&&sent.next_at<=now&&sent.next_at+86400000>now),birthdayInCurrentMonth:Boolean(client.birthDate&&client.birthDate.slice(5,7)===today.slice(5,7)),needsHuman:changed,...(changed?{reason:'O benefício cadastrado mudou após a mensagem. A equipe precisa conferir a oferta recebida.'}:{}),eligibilityConfirmed:false,staffMustValidate:true,automaticRedemption:false,automaticDiscount:false};
}
