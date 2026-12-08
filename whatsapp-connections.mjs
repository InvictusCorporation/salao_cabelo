import {whatsappTemplates} from './whatsapp-template-guide.mjs';
import {randomUUID,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {transaction,audit} from './database.mjs';
import {fail} from './validation.mjs';

export function migrateWhatsAppConnections(db){
 db.exec('BEGIN IMMEDIATE');try{
  db.exec(`CREATE TABLE IF NOT EXISTS whatsapp_connections(business_id TEXT PRIMARY KEY REFERENCES businesses(id),id TEXT NOT NULL UNIQUE,version INTEGER NOT NULL,phone_id TEXT UNIQUE,envelope TEXT,checked_at TEXT,metadata TEXT NOT NULL DEFAULT '{}',updated_at TEXT NOT NULL);`);
  for(const table of ['whatsapp_outbox','reception_messages'])if(!db.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name==='connection_key'))db.exec('ALTER TABLE '+table+' ADD COLUMN connection_key TEXT');
  if(!db.prepare('PRAGMA table_info(whatsapp_receipts)').all().some(c=>c.name==='business_id'))db.exec("ALTER TABLE whatsapp_receipts ADD COLUMN business_id TEXT; UPDATE whatsapp_receipts SET business_id='main';");
  db.exec('PRAGMA user_version=8; COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
}

export function createWhatsAppConnections(db,{config,env=process.env,fetchImpl=fetch,clock=()=>Date.now()}={}){
 const storageReady=()=>/^[a-fA-F0-9]{64}$/.test(env.WHATSAPP_CREDENTIAL_KEY||'');
 const master=()=>{if(!storageReady())fail('O cofre do WhatsApp precisa ser preparado pelo operador da plataforma.',409);return Buffer.from(env.WHATSAPP_CREDENTIAL_KEY,'hex');};
 const aad=row=>row.business_id+':'+row.id+':'+row.version;
 function encrypt(value,row){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',master(),iv);cipher.setAAD(Buffer.from(aad(row)));const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return JSON.stringify({iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')});}
 function decrypt(row){try{const v=JSON.parse(row.envelope),cipher=createDecipheriv('aes-256-gcm',master(),Buffer.from(v.iv,'base64'));cipher.setAAD(Buffer.from(aad(row)));cipher.setAuthTag(Buffer.from(v.tag,'base64'));return JSON.parse(Buffer.concat([cipher.update(Buffer.from(v.data,'base64')),cipher.final()]).toString('utf8'));}catch{fail('Não foi possível abrir a conexão protegida deste salão. Contate o operador da plataforma.',409);}}
 const row=b=>db.prepare('SELECT * FROM whatsapp_connections WHERE business_id=?').get(b);
 function load(b){const saved=row(b);if(saved){const value=saved.envelope?decrypt(saved):{};return {config:{...value,templates:value.templates||{},publicOrigin:config.publicOrigin},key:saved.id+':'+saved.version,managed:true,checked:Boolean(saved.checked_at),row:saved};}return {config:b==='main'?config:{templates:{},publicOrigin:config.publicOrigin},key:null,managed:false,checked:true,row:null};}
 function status(b){const value=load(b),c=value.config;return {storageReady:storageReady(),managed:value.managed,saved:Boolean(value.row?.envelope),version:value.row?.version||0,source:c.source||'manual',checkedAt:value.row?.checked_at||null,metadata:value.row?JSON.parse(value.row.metadata):{},hasToken:Boolean(c.token),hasAppSecret:Boolean(c.appSecret),config:{phoneId:c.phoneId||'',wabaId:c.wabaId||'',version:c.version||'v25.0',language:c.language||'pt_BR',templates:c.templates,birthdayCampaignTemplate:c.birthdayCampaignTemplate||''},webhookPath:value.row?.envelope?(c.source==='embedded'?'/webhooks/whatsapp/embedded':'/webhooks/whatsapp/'+value.row.id):null};}
 const admin=u=>{if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);};
 function pause(b){
  const prefs=db.prepare('SELECT data FROM whatsapp_settings WHERE business_id=?').get(b);if(prefs)db.prepare('UPDATE whatsapp_settings SET data=?,verified_fingerprint=NULL,verified_at=NULL WHERE business_id=?').run(JSON.stringify({...JSON.parse(prefs.data),enabled:false}),b);
  const reception=db.prepare('SELECT data FROM reception_settings WHERE business_id=?').get(b);if(reception)db.prepare('UPDATE reception_settings SET data=?,version=version+1 WHERE business_id=?').run(JSON.stringify({...JSON.parse(reception.data),enabled:false,publicNumber:''}),b);
  db.prepare("UPDATE whatsapp_outbox SET state='skipped',error='Conexão do salão alterada; mensagem anterior desativada.',updated_at=? WHERE business_id=? AND state IN ('queued','failed')").run(clock(),b);
  db.prepare("UPDATE reception_messages SET state='skipped',error='Conexão do salão alterada.',updated_at=? WHERE business_id=? AND state IN ('queued','human_queued','processing')").run(clock(),b);
  for(const table of ['booking_tokens','booking_sessions'])db.prepare('DELETE FROM '+table+' WHERE business_id=?').run(b);
 }
 function save(u,input,internal={}){admin(u);master();return transaction(db,()=>{
  const previous=row(u.business_id);if(input.version!==(previous?.version||0))fail('Conexão alterada. Recarregue a página antes de salvar.',409);
  const old=load(u.business_id).config,value=input.config;if(!value||typeof value!=='object')fail('Preencha os dados da conexão.');
  const id=(key)=>{if(typeof value[key]!=='string'||!/^\d{6,30}$/.test(value[key]))fail('Informe os identificadores numéricos do WhatsApp e da conta empresarial.');return value[key];};
  const secret=(key,min,max)=>{if(value[key]!==undefined&&typeof value[key]!=='string')fail('Credencial inválida.');const s=value[key]?.trim()||old[key]||'';if(s.length<min||s.length>max||/\s/.test(s))fail('Preencha o token de acesso e o segredo do aplicativo Meta.');return s;};
  const token=secret('token',16,4096),appSecret=secret('appSecret',16,256),phoneId=id('phoneId'),wabaId=id('wabaId');
  if(!/^v\d{2,3}\.0$/.test(value.version||'')||!/^[a-z]{2,3}(_[A-Z]{2})?$/.test(value.language||''))fail('Versão da API ou idioma inválido.');
  const templates={};for(const kind of ['booking','reminder','birthday']){const name=value.templates?.[kind]||'';if(typeof name!=='string'||name&&!/^[a-z0-9_]{1,512}$/.test(name))fail('Use nomes válidos para os modelos de mensagem.');templates[kind]=name;}
  const custom=value.birthdayCampaignTemplate||'';if(typeof custom!=='string'||custom&&!/^[a-z0-9_]{1,512}$/.test(custom))fail('Nome do modelo de aniversário inválido.');
  const duplicate=db.prepare('SELECT business_id FROM whatsapp_connections WHERE phone_id=? AND business_id!=?').get(phoneId,u.business_id);if(duplicate||u.business_id!=='main'&&!row('main')&&config.phoneId===phoneId)fail('Este número já possui uma conexão na plataforma.',409);
  const next={business_id:u.business_id,id:previous?.id||randomUUID(),version:(previous?.version||0)+1},verifyToken=randomBytes(32).toString('base64url');
  const envelope=encrypt({phoneId,wabaId,token,appSecret,verifyToken,version:value.version,language:value.language,templates,birthdayCampaignTemplate:custom,birthdayEndpoint:'messages',source:internal.source||'manual',appId:internal.appId||''},next);
  pause(u.business_id);db.prepare("INSERT INTO whatsapp_connections(business_id,id,version,phone_id,envelope,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(business_id) DO UPDATE SET version=excluded.version,phone_id=excluded.phone_id,envelope=excluded.envelope,checked_at=NULL,metadata='{}',updated_at=excluded.updated_at").run(u.business_id,next.id,next.version,phoneId,envelope,new Date(clock()).toISOString());audit(db,u,'whatsapp_connection_saved');
  return {...status(u.business_id),verificationToken:verifyToken};
 });}
 async function check(u,version){admin(u);const current=load(u.business_id),c=current.config;if(!current.row?.envelope||version!==current.row.version)fail('Salve os dados atuais antes de verificar a conexão.',409);
  const graph=async(path,params)=>{const url=new URL('https://graph.facebook.com/'+c.version+'/'+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);let r,result;try{r=await fetchImpl(url.href,{method:'GET',headers:{Authorization:'Bearer '+c.token},signal:AbortSignal.timeout(12000)});result=await r.json();}catch{fail('A Meta não respondeu à verificação. Tente novamente.',502);}if(!r.ok)fail('A Meta recusou a verificação. Confira permissões, validade do token e identificadores.',409);return result;};
  let metadata;try{
   const numbers=await graph(c.wabaId+'/phone_numbers',{fields:'id,display_phone_number,verified_name',limit:'100'}),number=numbers.data?.find(p=>p.id===c.phoneId);if(!number)fail('O número não foi localizado nesta conta empresarial. Confira os identificadores.',409);
   const templates=[];let after='';for(let page=0;page<10;page++){const result=await graph(c.wabaId+'/message_templates',{fields:'name,language,status,category,components',limit:'100',...(after?{after}:{})});if(!Array.isArray(result.data))fail('Não foi possível consultar os modelos na Meta.',409);templates.push(...result.data);after=result.paging?.cursors?.after;if(!result.paging?.next||!after)break;if(page===9)fail('A conta tem muitos modelos. A verificação precisa ser concluída pelo operador.',409);}
   const approved={};for(const [kind,name] of Object.entries({...c.templates,custom:c.birthdayCampaignTemplate})){const template=templates.find(t=>t.name===name&&t.language===c.language&&t.status==='APPROVED'),body=template?.components?.find(v=>v.type==='BODY')?.text||'',variables=[...new Set(body.match(/\{\{\d+\}\}/g)||[])],count=kind==='custom'?4:kind==='birthday'?2:6,buttons=template?.components?.find(v=>v.type==='BUTTONS')?.buttons||[];approved[kind]=Boolean(name&&template&&variables.length===count&&Array.from({length:count},(_,i)=>'{{'+(i+1)+'}}').every(v=>variables.includes(v))&&(['birthday','custom'].includes(kind)?template.category==='MARKETING':template.category==='UTILITY'&&buttons.length===3&&buttons.every((b,i)=>b.type==='QUICK_REPLY'&&b.text===whatsappTemplates[kind].buttons[i]))&&body===whatsappTemplates[kind].body);}
   const publicNumber='+'+String(number.display_phone_number||'').replace(/\D/g,'');if(!/^\+[1-9]\d{7,14}$/.test(publicNumber))fail('A Meta não retornou um número internacional válido.',409);
   metadata={publicNumber,name:String(number.verified_name||'').slice(0,120),approved};
  }catch(error){db.prepare('UPDATE whatsapp_connections SET checked_at=NULL,metadata=\'{}\' WHERE business_id=? AND version=?').run(u.business_id,current.row.version);throw error;}
  transaction(db,()=>{const latest=row(u.business_id);if(latest?.version!==current.row.version)fail('Conexão alterada durante a verificação. Recarregue e verifique novamente.',409);db.prepare('UPDATE whatsapp_connections SET checked_at=?,metadata=? WHERE business_id=?').run(new Date(clock()).toISOString(),JSON.stringify(metadata),u.business_id);const rec=db.prepare('SELECT data FROM reception_settings WHERE business_id=?').get(u.business_id);if(rec)db.prepare('UPDATE reception_settings SET data=?,version=version+1 WHERE business_id=?').run(JSON.stringify({...JSON.parse(rec.data),publicNumber:metadata.publicNumber}),u.business_id);audit(db,u,'whatsapp_connection_checked');});return status(u.business_id);
 }
 function disconnect(u,version){admin(u);return transaction(db,()=>{const previous=row(u.business_id);if(version!==(previous?.version||0))fail('Conexão alterada. Recarregue.',409);pause(u.business_id);db.prepare("INSERT INTO whatsapp_connections(business_id,id,version,updated_at) VALUES(?,?,?,?) ON CONFLICT(business_id) DO UPDATE SET version=excluded.version,phone_id=NULL,envelope=NULL,checked_at=NULL,metadata='{}',updated_at=excluded.updated_at").run(u.business_id,previous?.id||randomUUID(),(previous?.version||0)+1,new Date(clock()).toISOString());audit(db,u,'whatsapp_disconnected');return status(u.business_id);});}
 function resolve(connectionId){if(connectionId){const found=db.prepare('SELECT business_id FROM whatsapp_connections WHERE id=? AND envelope IS NOT NULL').get(connectionId);return found?.business_id||null;}return row('main')?null:'main';}
 return {load,status,save,check,disconnect,resolve,saveEmbedded:(u,input,appId)=>save(u,input,{source:'embedded',appId}),sealSignup:(b,id,value)=>encrypt(value,{business_id:b,id:'signup:'+id,version:1}),openSignup:(b,id,envelope)=>decrypt({business_id:b,id:'signup:'+id,version:1,envelope})};
}
