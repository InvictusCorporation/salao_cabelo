export const defaultBirthdayCampaign={message:'Que seu dia seja cheio de alegria e bons momentos! Preparamos este carinho para celebrar com você.',offerType:'none',gift:'',discount:0,conditions:''};

export function validateBirthdayCampaign(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Preencha a mensagem de aniversário.');
 const text=(key,max,required=false)=>{const value=input[key];if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim())||/[\u0000-\u001f\u007f]/.test(value))throw Error('Revise o texto de aniversário e as condições (sem quebras de linha).');return value.trim();};
 const message=text('message',300,true),conditions=text('conditions',120),gift=text('gift',120);
 if(!['none','gift','percent','amount'].includes(input.offerType))throw Error('Escolha um tipo de benefício válido.');
 const discount=input.discount;
 if(typeof discount!=='number'||!Number.isFinite(discount)||discount<0||Math.abs(Math.round(discount*100)-discount*100)>0.000001)throw Error('Informe um desconto com até duas casas decimais.');
 if(input.offerType==='gift'&&!gift)throw Error('Descreva o brinde oferecido.');
 if(['percent','amount'].includes(input.offerType)&&(discount<=0||discount>(input.offerType==='percent'?100:10000)))throw Error('Informe um desconto válido (até 100% ou R$ 10.000).');
 return {message,offerType:input.offerType,gift:input.offerType==='gift'?gift:'',discount:['percent','amount'].includes(input.offerType)?discount:0,conditions:input.offerType==='none'?'':conditions};
}

export function birthdayOffer(campaign){
 let offer=campaign.offerType==='gift'?'Seu presente: '+campaign.gift+'.':campaign.offerType==='percent'?'Você ganhou '+campaign.discount.toLocaleString('pt-BR')+'% de desconto.':campaign.offerType==='amount'?'Você ganhou '+campaign.discount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' de desconto.':'Esperamos celebrar com você em uma próxima visita!';
 return offer+(campaign.conditions?' Condições: '+campaign.conditions:'');
}

export function individualBirthdayBenefit(value){
 return typeof value==='string'?value.replace(/[\s\u0000-\u001f\u007f]+/g,' ').trim():'';
}

export function birthdayContent(campaign=defaultBirthdayCampaign,individual=''){
 const benefit=individualBirthdayBenefit(individual),cfg=campaign||defaultBirthdayCampaign;
 return {message:cfg.message,offer:benefit||birthdayOffer(cfg),source:benefit?'client':'salon'};
}

export function birthdayPreview(campaign,client,salon,individual=''){
 const content=birthdayContent(campaign,individual);
 return 'Olá, '+client+'! A equipe do '+salon+' deseja um feliz aniversário! Mensagem da equipe: '+content.message+' Seu benefício de aniversário: '+content.offer+' Fale conosco para agendar e conferir os detalhes.\nPara parar mensagens, responda SAIR.';
}
