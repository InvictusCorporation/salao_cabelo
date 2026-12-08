import {randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {transaction,readState,writeAppointment,audit} from './database.mjs';
import {minutes,overlap,validateAppointment} from './domain.mjs';
import {fail} from './validation.mjs';
const activeStates="('queued','sending','offered','unknown')";
const at=a=>Date.parse(a.date+'T'+a.start+':00-03:00');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const snapshot=a=>hash([a.id,a.clientId,a.professionalId,a.serviceId,a.date,a.start,a.duration,a.gap,a.price]);
const consent=c=>hash([c.whatsappNumber,c.whatsappAppointments,c.whatsappAdvancements,c.whatsappConsentAt]);
const equal=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);};
const localTime=n=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(n));

export function migrateAdvancement(db){db.exec('BEGIN IMMEDIATE');try{db.exec(`
 CREATE TABLE IF NOT EXISTS advancement_vacancies(id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),source_id TEXT NOT NULL UNIQUE REFERENCES appointments(id),professional_id TEXT NOT NULL,date TEXT NOT NULL,start TEXT NOT NULL,end_min INTEGER NOT NULL,source_snapshot TEXT NOT NULL,connection_key TEXT,state TEXT NOT NULL DEFAULT 'open',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,error TEXT);
 CREATE TABLE IF NOT EXISTS advancement_offers(id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),vacancy_id TEXT NOT NULL REFERENCES advancement_vacancies(id),appointment_id TEXT NOT NULL REFERENCES appointments(id),client_id TEXT NOT NULL REFERENCES clients(id),original_date TEXT NOT NULL,original_start TEXT NOT NULL,snapshot TEXT NOT NULL,consent_snapshot TEXT NOT NULL,recipient TEXT NOT NULL,connection_key TEXT,state TEXT NOT NULL DEFAULT 'queued',provider_id TEXT UNIQUE,delivery TEXT,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,error TEXT,UNIQUE(vacancy_id,client_id));
 CREATE UNIQUE INDEX IF NOT EXISTS advancement_one_vacancy ON advancement_offers(vacancy_id) WHERE state IN ('queued','sending','offered','unknown');
 CREATE UNIQUE INDEX IF NOT EXISTS advancement_one_client ON advancement_offers(business_id,client_id) WHERE state IN ('queued','sending','offered','unknown');
 CREATE TABLE IF NOT EXISTS advancement_replies(id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),offer_id TEXT NOT NULL REFERENCES advancement_offers(id),kind TEXT NOT NULL,recipient TEXT NOT NULL,connection_key TEXT,text TEXT NOT NULL,received_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'queued',provider_id TEXT,updated_at INTEGER NOT NULL,error TEXT,UNIQUE(offer_id,kind));
 PRAGMA user_version=10; COMMIT;`);}catch(error){db.exec('ROLLBACK');throw error;}}

export function createAdvancement(db,{settings,ready,templateReady,getConfig,connectionKey,fetchImpl=fetch,clock=()=>Date.now(),enqueueBooking,sendService,isStopped=()=>false}={}){
 let running=null;
 const enabled=b=>{const c=settings(b);return Boolean(c.enabled&&c.advancements);};
 const paid=(b,id)=>Boolean(db.prepare("SELECT id FROM sales WHERE business_id=? AND appointment_id=? AND status='completed'").get(b,id));
 const vacancy=id=>db.prepare('SELECT * FROM advancement_vacancies WHERE id=?').get(id);
 const offer=id=>db.prepare('SELECT * FROM advancement_offers WHERE id=?').get(id);
 const event=(b,action,id)=>audit(db,{id:'whatsapp-advance',business_id:b},action,id);
 function cancelled(b,a){
  if(!enabled(b)||at(a)<=clock())return null;
  const original=readState(db,b).appointments.find(x=>x.id===a.id);if(!original||original.status!=='cancelled'||snapshot(original)!==snapshot(a))return null;
  const id=randomUUID(),now=clock(),expired=at(a)-settings(b).advanceLeadMinutes*60000<=now;
  const result=db.prepare('INSERT OR IGNORE INTO advancement_vacancies(id,business_id,source_id,professional_id,date,start,end_min,source_snapshot,connection_key,state,created_at,updated_at,error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,b,a.id,a.professionalId,a.date,a.start,minutes(a.start)+a.duration+a.gap,snapshot(a),connectionKey(b),expired?'expired':'open',now,now,expired?'Cancelamento com pouca antecedência para oferecer.':null);
  if(result.changes){event(b,'advance_vacancy_created',id);return id;}return null;
 }
 function vacancyReason(v,state=readState(db,v.business_id)){
  if(!enabled(v.business_id))return 'Antecipação automática desativada.';
  if((v.connection_key||null)!==connectionKey(v.business_id))return 'Conexão do salão alterada.';
  if(at(v)-settings(v.business_id).advanceLeadMinutes*60000<=clock())return 'Prazo da vaga encerrado.';
  const source=state.appointments.find(a=>a.id===v.source_id);if(!source||source.status!=='cancelled'||snapshot(source)!==v.source_snapshot)return 'Vaga original alterada.';
  if(state.appointments.some(a=>a.status!=='cancelled'&&a.professionalId===v.professional_id&&a.date===v.date&&minutes(a.start)<=minutes(v.start)&&minutes(a.start)+a.duration+a.gap>minutes(v.start)))return 'A vaga já foi ocupada.';
  return null;
 }
 function candidateReason(v,a,state){
  const c=state.clients.find(c=>c.id===a?.clientId);
  if(!a||a.status==='cancelled'||a.professionalId!==v.professional_id||a.date!==v.date||at(a)<=at(v)||paid(v.business_id,a.id))return 'Agendamento original indisponível ou já recebido.';
  if(!c?.whatsappNumber||!c.whatsappAdvancements)return 'Número ou autorização de antecipação indisponível.';
  if(minutes(v.start)+a.duration+a.gap>v.end_min)return 'O serviço e o intervalo não cabem na vaga.';
  const moved={...a,date:v.date,start:v.start};
  const view={...state,services:state.services.map(s=>s.id===a.serviceId?{...s,duration:a.duration,gap:a.gap}:s)};
  const error=validateAppointment(view,moved,a.id);if(error)return error;
  if(state.appointments.some(other=>other.id!==a.id&&other.clientId===a.clientId&&other.date===v.date&&other.status!=='cancelled'&&overlap(minutes(v.start),minutes(v.start)+a.duration+a.gap,minutes(other.start),minutes(other.start)+other.duration+other.gap)))return 'O cliente possui outro atendimento nesse horário.';
  return null;
 }
 function eligibility(o,requireTemplate=false){
  const v=vacancy(o.vacancy_id);if(!v||v.business_id!==o.business_id||v.state!=='open')return 'A oferta não está mais disponível.';
  const state=readState(db,o.business_id),a=state.appointments.find(a=>a.id===o.appointment_id),c=state.clients.find(c=>c.id===o.client_id);
  if(o.expires_at<=clock())return 'Prazo para resposta encerrado.';
  if((o.connection_key||null)!==connectionKey(o.business_id)||!ready(o.business_id))return 'Conexão indisponível ou alterada.';
  if(requireTemplate&&!templateReady(o.business_id))return 'Modelo de antecipação não aprovado.';
  if(!a||snapshot(a)!==o.snapshot||!c||c.whatsappNumber?.slice(1)!==o.recipient||consent(c)!==o.consent_snapshot)return 'Agendamento ou autorização alterados.';
  return vacancyReason(v,state)||candidateReason(v,a,state);
 }
 function invalidate(b,reason='Antecipação desativada ou configuração alterada.'){
  db.prepare("UPDATE advancement_vacancies SET state='disabled',error=?,updated_at=? WHERE business_id=? AND state IN ('open','blocked')").run(reason,clock(),b);
  db.prepare('UPDATE advancement_offers SET state=\'cancelled\',error=?,updated_at=? WHERE business_id=? AND state IN '+activeStates).run(reason,clock(),b);
 }
 function schedule(){
  const now=clock();db.prepare("UPDATE advancement_offers SET state='unknown',error='Envio interrompido; conferir no WhatsApp Manager.',updated_at=? WHERE state='sending' AND updated_at<?").run(now,now-60000);
  for(const o of db.prepare('SELECT * FROM advancement_offers WHERE state IN '+activeStates).all()){
   const reason=eligibility(o);if(reason)db.prepare('UPDATE advancement_offers SET state=?,error=?,updated_at=? WHERE id=?').run(o.expires_at<=now?'expired':'skipped',reason,now,o.id);
  }
  for(const v of db.prepare("SELECT * FROM advancement_vacancies WHERE state='open' ORDER BY created_at,id").all()){
   const state=readState(db,v.business_id),reason=vacancyReason(v,state);if(reason){db.prepare('UPDATE advancement_vacancies SET state=?,error=?,updated_at=? WHERE id=?').run(at(v)-settings(v.business_id).advanceLeadMinutes*60000<=now?'expired':'unavailable',reason,now,v.id);continue;}
   if(!ready(v.business_id)||!templateReady(v.business_id)||db.prepare('SELECT id FROM advancement_offers WHERE vacancy_id=? AND state IN '+activeStates).get(v.id))continue;
   const priority=a=>{const index=state.waitlist.findIndex(w=>w.clientId===a.clientId&&w.serviceId===a.serviceId);return index<0?Number.MAX_SAFE_INTEGER:index;};
   const candidates=state.appointments.filter(a=>!candidateReason(v,a,state)).sort((a,b)=>priority(a)-priority(b)||at(a)-at(b)||a.id.localeCompare(b.id));
   for(const a of candidates){if(db.prepare('SELECT id FROM advancement_offers WHERE vacancy_id=? AND client_id=?').get(v.id,a.clientId)||db.prepare('SELECT id FROM advancement_offers WHERE business_id=? AND client_id=? AND state IN '+activeStates).get(v.business_id,a.clientId))continue;
    const c=state.clients.find(c=>c.id===a.clientId),id=randomUUID(),expires=Math.min(now+settings(v.business_id).advanceResponseMinutes*60000,at(v)-settings(v.business_id).advanceLeadMinutes*60000);
    db.prepare('INSERT INTO advancement_offers(id,business_id,vacancy_id,appointment_id,client_id,original_date,original_start,snapshot,consent_snapshot,recipient,connection_key,created_at,expires_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,v.business_id,v.id,a.id,c.id,a.date,a.start,snapshot(a),consent(c),c.whatsappNumber.slice(1),connectionKey(v.business_id),now,expires,now);event(v.business_id,'advance_offer_queued',id);break;
   }
  }
 }
 function actionPayload(o,action){return 'adv:'+o.id+':'+action+':'+createHmac('sha256',getConfig(o.business_id).appSecret).update([o.business_id,o.id,action,o.snapshot,o.connection_key,o.expires_at].join('|')).digest('hex').slice(0,32);}
 function payload(o){const s=readState(db,o.business_id),a=s.appointments.find(a=>a.id===o.appointment_id),v=vacancy(o.vacancy_id),c=s.clients.find(c=>c.id===o.client_id),cfg=getConfig(o.business_id);const values=[c.name,s.services.find(x=>x.id===a.serviceId)?.name||'Atendimento',s.professionals.find(x=>x.id===a.professionalId)?.name||'Profissional',v.date.split('-').reverse().join('/'),v.start,a.start,new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'2-digit'}).format(new Date(o.expires_at))+' às '+localTime(o.expires_at)];return {messaging_product:'whatsapp',recipient_type:'individual',to:o.recipient,type:'template',template:{name:cfg.templates.advance,language:{code:cfg.language},components:[{type:'body',parameters:values.map(text=>({type:'text',text}))},...['accept','decline'].map((action,index)=>({type:'button',sub_type:'quick_reply',index:String(index),parameters:[{type:'payload',payload:actionPayload(o,action)}]}))]}};}
 function receipt(b,r){const o=db.prepare('SELECT * FROM advancement_offers WHERE business_id=? AND provider_id=? AND recipient=?').get(b,r.provider_id,r.recipient);if(!o)return;const rank={accepted:0,sent:1,delivered:2,read:3};if(o.delivery==='read'||(r.status!=='failed'&&(rank[o.delivery]??-1)>(rank[r.status]??-1)))return;if(r.status==='failed'&&['delivered','read'].includes(o.delivery))return;
  db.prepare("UPDATE advancement_offers SET delivery=?,state=CASE WHEN ?='failed' AND state IN ('queued','sending','offered','unknown') THEN 'failed' ELSE state END,error=CASE WHEN ?='failed' AND state!='accepted' THEN 'Falha informada pela Meta.' ELSE error END,updated_at=? WHERE id=?").run(r.status,r.status,r.status,clock(),o.id);
 }
 async function dispatch(o){try{const cfg=getConfig(o.business_id),r=await fetchImpl('https://graph.facebook.com/'+cfg.version+'/'+cfg.phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify(payload(o)),signal:AbortSignal.timeout(10000)});let data;try{data=await r.json();}catch{throw Error('uncertain');}
   if(r.ok&&typeof data.messages?.[0]?.id==='string'&&data.messages[0].id.startsWith('wamid.')){db.prepare("UPDATE advancement_offers SET provider_id=?,delivery=COALESCE(delivery,'accepted'),state=CASE WHEN state='sending' THEN 'offered' ELSE state END,updated_at=? WHERE id=?").run(data.messages[0].id,clock(),o.id);for(const row of db.prepare('SELECT * FROM whatsapp_receipts WHERE provider_id=? AND business_id=? ORDER BY at').all(data.messages[0].id,o.business_id))receipt(o.business_id,{...row,recipient:row.recipient});}
   else if(r.status>=400&&r.status<500){db.prepare("UPDATE advancement_offers SET state='failed',error='Meta recusou a oferta; confira a conexão e o modelo.',updated_at=? WHERE id=? AND state='sending'").run(clock(),o.id);if([401,403,429].includes(r.status)||[190,132000,132001,132015,132016].includes(data.error?.code))db.prepare("UPDATE advancement_vacancies SET state='blocked',error='Conexão ou modelo recusado pela Meta; revisar antes de continuar.',updated_at=? WHERE id=? AND state='open'").run(clock(),o.vacancy_id);}
   else throw Error('uncertain');
  }catch{db.prepare("UPDATE advancement_offers SET state='unknown',error='Resultado incerto. Não reenviar; conferir no WhatsApp Manager.',updated_at=? WHERE id=? AND state='sending'").run(clock(),o.id);}}
 function queueReply(o,kind,text,timestamp){if(!Number.isFinite(timestamp)||timestamp>clock()+300000||timestamp+86400000<=clock())return;db.prepare('INSERT OR IGNORE INTO advancement_replies(id,business_id,offer_id,kind,recipient,connection_key,text,received_at,expires_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),o.business_id,o.id,kind,o.recipient,o.connection_key,text,timestamp,Math.min(timestamp+86400000,clock()+15*60000),clock());}
 function handleReply(b,message,data){if(typeof data!=='string'||!data.startsWith('adv:'))return false;const [,id,action]=data.split(':');if(!['accept','decline'].includes(action))return true;const o=offer(id);if(!o||o.business_id!==b||o.recipient!==message.from||(o.connection_key||null)!==connectionKey(b)||!equal(data,actionPayload(o,action)))return true;
  if(o.provider_id&&message.context?.id&&message.context.id!==o.provider_id)return true;
  const s=readState(db,b),c=s.clients.find(c=>c.id===o.client_id);if(!c?.whatsappAdvancements||c.whatsappNumber?.slice(1)!==message.from||!enabled(b))return true;
  if(o.state==='accepted'||o.state==='declined')return true;
  const received=Number(message.timestamp)*1000,reason=eligibility(o);
  if(!['offered','sending','unknown'].includes(o.state)||reason){if(activeStates.includes("'"+o.state+"'"))db.prepare("UPDATE advancement_offers SET state='unavailable',error=?,updated_at=? WHERE id=?").run(reason||'Oferta encerrada.',clock(),o.id);queueReply(o,'unavailable','Essa oferta não está mais disponível. Seu agendamento não foi alterado por esta resposta. Consulte seu horário atual com o salão.',received);return true;}
  if(action==='decline'){db.prepare("UPDATE advancement_offers SET state='declined',updated_at=? WHERE id=?").run(clock(),o.id);event(b,'advance_offer_declined',o.id);queueReply(o,'declined','Você manteve seu horário. Esta oferta não alterou seu agendamento.',received);return true;}
  const v=vacancy(o.vacancy_id),a=s.appointments.find(a=>a.id===o.appointment_id),moved={...a,date:v.date,start:v.start};
  writeAppointment(db,b,moved);db.prepare("UPDATE advancement_offers SET state='accepted',updated_at=? WHERE id=?").run(clock(),o.id);db.prepare("UPDATE advancement_vacancies SET state='filled',updated_at=? WHERE id=?").run(clock(),v.id);db.prepare('DELETE FROM waitlist WHERE business_id=? AND json_extract(data,\'$.clientId\')=? AND json_extract(data,\'$.serviceId\')=?').run(b,a.clientId,a.serviceId);event(b,'advance_offer_accepted',o.id);
  const confirmation=enqueueBooking(b,moved,clock(),'advance-'+o.id);if(!confirmation)queueReply(o,'accepted','Antecipação confirmada: seu atendimento foi atualizado para '+v.date.split('-').reverse().join('/')+' às '+v.start+'. O profissional, o serviço e o valor do seu agendamento foram mantidos.',received);return true;
 }
 async function dispatchReplies(){for(let i=0;i<20&&!isStopped();i++){const r=transaction(db,()=>{const rows=db.prepare("SELECT * FROM advancement_replies WHERE state='queued' ORDER BY updated_at LIMIT 100").all();for(const row of rows){const o=offer(row.offer_id),c=readState(db,row.business_id).clients.find(c=>c.id===o?.client_id);if(row.expires_at<=clock()||!enabled(row.business_id)||(row.connection_key||null)!==connectionKey(row.business_id)||!c?.whatsappAdvancements||c.whatsappNumber?.slice(1)!==row.recipient){db.prepare("UPDATE advancement_replies SET state='skipped',updated_at=? WHERE id=?").run(clock(),row.id);continue;}if(!ready(row.business_id))continue;db.prepare("UPDATE advancement_replies SET state='sending',updated_at=? WHERE id=?").run(clock(),row.id);return row;}});if(!r)break;try{const sent=await sendService(r.business_id,r.recipient,r.text,r.received_at,r.connection_key);db.prepare("UPDATE advancement_replies SET state='accepted',provider_id=?,updated_at=? WHERE id=?").run(sent.id,clock(),r.id);}catch(e){db.prepare('UPDATE advancement_replies SET state=?,error=?,updated_at=? WHERE id=?').run(e.definite?'failed':'unknown','Não foi possível confirmar a resposta. Confira antes de qualquer reenvio.',clock(),r.id);}}}
 async function run(){transaction(db,()=>{db.prepare("UPDATE advancement_replies SET state='unknown',error='Envio interrompido; conferir antes de reenviar.',updated_at=? WHERE state='sending' AND updated_at<?").run(clock(),clock()-60000);schedule();});for(let i=0;i<20&&!isStopped();i++){const next=transaction(db,()=>{for(const o of db.prepare("SELECT * FROM advancement_offers WHERE state='queued' ORDER BY created_at,id LIMIT 100").all()){const reason=eligibility(o,true);if(reason){db.prepare("UPDATE advancement_offers SET state='skipped',error=?,updated_at=? WHERE id=?").run(reason,clock(),o.id);continue;}db.prepare("UPDATE advancement_offers SET state='sending',updated_at=? WHERE id=? AND state='queued'").run(clock(),o.id);return o;}});if(!next)break;await dispatch(next);}await dispatchReplies();}
 function read(b){return {vacancies:db.prepare('SELECT id,source_id,professional_id,date,start,state,created_at,updated_at,error FROM advancement_vacancies WHERE business_id=? ORDER BY created_at DESC LIMIT 100').all(b),offers:db.prepare('SELECT o.id,o.vacancy_id,o.appointment_id,o.client_id,o.original_date,o.original_start,o.state,o.delivery,o.expires_at,o.created_at,o.updated_at,o.error,v.date,v.start FROM advancement_offers o JOIN advancement_vacancies v ON v.id=o.vacancy_id WHERE o.business_id=? ORDER BY o.created_at DESC LIMIT 100').all(b),replies:db.prepare('SELECT id,offer_id,kind,state,updated_at,error FROM advancement_replies WHERE business_id=? ORDER BY updated_at DESC LIMIT 100').all(b)};}
 function close(u,id){if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);return transaction(db,()=>{const v=vacancy(id);if(!v||v.business_id!==u.business_id)fail('Vaga não encontrada.',404);if(v.state==='filled')fail('Esta antecipação já foi aceita. Consulte o agendamento.',409);db.prepare("UPDATE advancement_vacancies SET state='closed',updated_at=? WHERE id=?").run(clock(),id);db.prepare('UPDATE advancement_offers SET state=\'cancelled\',error=\'Oferta encerrada pelo salão.\',updated_at=? WHERE vacancy_id=? AND state IN '+activeStates).run(clock(),id);audit(db,u,'advance_vacancy_closed',id);return {ok:true};});}
 return {cancelled,invalidate,read,close,handleReply,receipt,actionPayload,tick:()=>running||(running=run().finally(()=>running=null))};
}
