import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {loadEnvFile} from 'node:process';
import {openDatabase,transaction,readState,writeAppointment,audit} from './database.mjs';
import {hashPassword,verifyPassword,passwordValid,safeUser,createSession,getSession,rateLimit} from './auth.mjs';
import {fail,text,email,validDate,birthDate,validateConfig} from './validation.mjs';
import {slots,saveAppointment} from './domain.mjs';
import {whatsappFields} from './whatsapp-fields.mjs';
import {createWhatsApp,appointmentFingerprint} from './whatsapp.mjs';
import {inspectRecovery,completeAdminRecovery} from './recovery.mjs';
import {commerceCommand,readCommerce,assertUnsettled} from './commerce.mjs';
import {readReports} from './reports.mjs';
import {createFiscal} from './fiscal.mjs';
import {createBooking} from './booking.mjs';
import {createReception} from './reception.mjs';
import {createWhatsAppEmbedded} from './whatsapp-embedded.mjs';
import {clientSelfServiceEnabled,requireClientSelfService,requireUserAccess} from './client-access.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.jpg':'image/jpeg'};
const allowed=new Set(['/index.html','/styles.css','/app.js','/domain.mjs','/clients.mjs','/theme.css','/commerce-ui.js','/commerce.css','/reports-ui.js','/report-csv.mjs','/reports.css','/fiscal-ui.js','/fiscal.css','/booking.html','/booking.js','/booking.css','/reception-ui.js','/reception-inbox-ui.js','/whatsapp-connection-ui.js','/whatsapp-signup-ui.js','/advancement-ui.js','/marketing-ui.js','/whatsapp-template-guide.mjs','/birthday-ui.js','/birthday-campaign.mjs','/assets/barbershop-hero.jpg']);
const own=(u,a)=>u.role==='admin'||(u.role==='professional'?a.professionalId===u.professional_id:a.clientId===u.client_id);
export function createApp({dbPath=path.join(root,'data','invictus.sqlite'),secureCookies=false,whatsapp:waOptions={},fiscal:fiscalOptions={},reception:receptionOptions={},startWorkers=false,publicOrigin=process.env.PUBLIC_ORIGIN||''}={}){
 const db=openDatabase(dbPath);
 let reception;
 const whatsapp=createWhatsApp(db,{...waOptions,onMessage:message=>reception?.receive(message),onReceipt:(b,r)=>reception?.manual.receipt(b,r)});
 const booking=createBooking(db,{origin:publicOrigin,enqueueBooking:(...args)=>whatsapp.enqueueBooking(...args)});
 reception=createReception(db,{booking,whatsapp,...receptionOptions});
 const fiscal=createFiscal(db,fiscalOptions);
 const embedded=createWhatsAppEmbedded(db,{whatsapp,env:waOptions.env||process.env,fetchImpl:waOptions.fetchImpl||fetch,clock:waOptions.clock||(()=>Date.now())});
 let publicUrl=null;if(publicOrigin){publicUrl=new URL(publicOrigin);if(publicUrl.protocol!=='https:'||publicUrl.username||publicUrl.password||publicUrl.pathname!=='/'||publicUrl.search||publicUrl.hash)throw Error('PUBLIC_ORIGIN deve ser uma origem HTTPS, sem caminho.');}
 const cookie=(res,token,maxAge=43200)=>res.setHeader('Set-Cookie','invictus_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secureCookies?'; Secure':''));
 const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 const admin=u=>{if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);};
 function scopedState(u){
  const s=readState(db,u.business_id);
  if(u.role==='admin')return s;
  s.appointments=s.appointments.filter(a=>own(u,a));s.waitlist=[];
  if(u.role==='client'){
   s.clients=s.clients.filter(c=>c.id===u.client_id).map(({birthdayBenefit,...c})=>c);
   s.professionals=s.professionals.filter(p=>p.status==='active'||s.appointments.some(a=>a.professionalId===p.id)).map(({id,name,role,status,serviceIds,open,close})=>({id,name,role,status,serviceIds,open,close,blocks:[]}));
  }else{
   s.professionals=s.professionals.filter(p=>p.id===u.professional_id);
   const clients=new Set(s.appointments.map(a=>a.clientId));s.clients=s.clients.filter(c=>clients.has(c.id)).map(({birthDate,birthdayBenefit,whatsappConsentAt,whatsappConsentSource,...c})=>c);
   s.services=s.services.filter(v=>s.professionals[0]?.serviceIds.includes(v.id)||s.appointments.some(a=>a.serviceId===v.id));
  }return s;
 }
 function authenticate(req){const u=getSession(db,req);if(!u)fail('Entre na sua conta para continuar.',401);return u;}
 function loginResult(req,res,u){requireUserAccess(db,u);const old=getSession(db,req);if(old)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(old.token_hash);const session=createSession(db,u.id);cookie(res,session.token);send(res,200,{user:safeUser(u),csrf:session.csrf});}
 async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>262144)fail('Requisição muito grande.',413);}try{const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();return v;}catch{fail('JSON inválido.');}}
 async function api(req,res,url){
  const route=url.pathname,method=req.method;
  let host;try{host=new URL('http://'+req.headers.host);}catch{fail('Host inválido.',403);}
  if(!['127.0.0.1','localhost','[::1]'].includes(host.hostname)&&host.host!==publicUrl?.host)fail('Host não autorizado.',403);
  const write=!['GET','HEAD'].includes(method);
  if(write){
   const expected=host.host===publicUrl?.host?publicUrl.origin:(secureCookies?'https:':'http:')+'//'+req.headers.host;
   if(req.headers.origin!==expected)fail('Origem da requisição não autorizada.',403);
   if(!req.headers['content-type']?.startsWith('application/json'))fail('Envie JSON.',415);
  }
  if(route==='/api/booking/landing'&&method==='GET'){send(res,200,reception.landing(text(url.searchParams.get('salon')||'main','salão',80)));return;}
  if(route==='/api/booking/exchange'&&method==='POST'){if(!rateLimit(db,'booking-exchange:'+req.socket.remoteAddress,30))fail('Muitas tentativas. Aguarde.',429);const input=await body(req),result=booking.exchange(input.token);res.setHeader('Set-Cookie','invictus_booking='+result.session+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800'+(secureCookies?'; Secure':''));send(res,200,{csrf:result.csrf});return;}
  if(route.startsWith('/api/booking/')){const guest=booking.session(req);if(write&&req.headers['x-csrf-token']!==guest.csrf)fail('Reabra o link para atualizar seu acesso.',403);if(route==='/api/booking/catalog'&&method==='GET'){send(res,200,booking.catalog(guest));return;}if(route==='/api/booking/slots'&&method==='GET'){send(res,200,{slots:booking.availability(guest,Object.fromEntries(url.searchParams))});return;}if(route==='/api/booking/appointments'&&method==='POST'){if(!rateLimit(db,'booking-write:'+guest.hash,20))fail('Muitas tentativas.',429);send(res,200,booking.book(guest,await body(req)));return;}fail('Recurso não encontrado.',404);}
  if(route==='/api/auth/status'&&method==='GET'){
   const u=getSession(db,req),enabled=clientSelfServiceEnabled(db);
   send(res,200,{needsSetup:!db.prepare('SELECT id FROM users LIMIT 1').get(),authenticated:Boolean(u&&(u.role!=='client'||clientSelfServiceEnabled(db,u.business_id))),clientSelfService:enabled});return;
  }
  if(['/api/auth/admin-recovery/inspect','/api/auth/admin-recovery/complete'].includes(route)&&method==='POST'){
   if(!rateLimit(db,'admin-recovery:'+req.socket.remoteAddress,20))fail('Muitas tentativas. Aguarde 15 minutos.',429);
   const input=await body(req);
   if(route.endsWith('/inspect')){const row=inspectRecovery(db,input.token);send(res,200,{name:row.name,email:row.email,expiresAt:row.expires_at});return;}
   const result=await completeAdminRecovery(db,input.token,input.password);cookie(res,'',0);send(res,200,result);return;
  }
  if(['/api/auth/setup','/api/auth/register','/api/auth/login'].includes(route)&&method==='POST'){
   const input=await body(req),address=req.socket.remoteAddress;
   if(route.endsWith('/register'))requireClientSelfService(db);
   if(!rateLimit(db,'auth-ip:'+address,100))fail('Muitas tentativas. Aguarde 15 minutos.',429);
   const loginEmail=email(input.email);
   if(!rateLimit(db,'auth-account:'+address+':'+loginEmail))fail('Muitas tentativas. Aguarde 15 minutos.',429);
   if(route.endsWith('/login')){
    if(typeof input.password!=='string'||input.password.length>128)fail('E-mail ou senha inválidos.',401);
    const u=db.prepare('SELECT * FROM users WHERE email=? AND active=1').get(loginEmail);
    const valid=await verifyPassword(input.password,u?.password_hash||('scrypt$00000000000000000000000000000000$'+'00'.repeat(64)));
    if(!u||!valid)fail('E-mail ou senha inválidos.',401);
    loginResult(req,res,u);return;
   }
   if(!passwordValid(input.password))fail('Use uma senha de 12 a 128 caracteres.');
   const name=text(input.name,'nome',100),hash=await hashPassword(input.password),id=randomUUID(),isSetup=route.endsWith('/setup');
   transaction(db,()=>{
    const exists=db.prepare('SELECT id FROM users LIMIT 1').get();
    if(isSetup&&exists)fail('A configuração inicial já foi concluída.',409);
    if(!isSetup&&!exists)fail('Configure primeiro a conta administradora.',409);
    if(!isSetup)requireClientSelfService(db);
    if(db.prepare('SELECT id FROM users WHERE email=?').get(loginEmail))fail('Não foi possível cadastrar esse e-mail.',409);
    let clientId=null;
    if(isSetup){const b=readState(db,'main').business;b.name=text(input.businessName,'nome do estabelecimento',90);db.prepare('UPDATE businesses SET data=? WHERE id=?').run(JSON.stringify(b),'main');}
    else{let wa;try{wa=whatsappFields(input,{},'self-registration');}catch(error){fail(error.message);}clientId=randomUUID();db.prepare('INSERT INTO clients(id,business_id,data) VALUES(?,?,?)').run(clientId,'main',JSON.stringify({id:clientId,name,phone:text(input.phone||'','telefone',30,false),birthDate:birthDate(input.birthDate),birthdayBenefit:'',...wa}));}
    db.prepare('INSERT INTO users(id,business_id,name,email,password_hash,role,client_id) VALUES(?,?,?,?,?,?,?)').run(id,'main',name,loginEmail,hash,isSetup?'admin':'client',clientId);
    audit(db,{id,business_id:'main'},isSetup?'setup':'register',id);
   });
   loginResult(req,res,db.prepare('SELECT * FROM users WHERE id=?').get(id));return;
  }
  const user=authenticate(req);
  if(route!=='/api/auth/logout'){
   try{requireUserAccess(db,user);}catch(error){db.prepare('DELETE FROM sessions WHERE token_hash=?').run(user.token_hash);cookie(res,'',0);throw error;}
  }
  if(write&&req.headers['x-csrf-token']!==user.csrf)fail('Sua sessão precisa ser atualizada. Recarregue a página.',403);
  if(route==='/api/auth/me'&&method==='GET'){send(res,200,{user:safeUser(user),csrf:user.csrf});return;}
  if(route==='/api/auth/logout'&&method==='POST'){db.prepare('DELETE FROM sessions WHERE token_hash=?').run(user.token_hash);cookie(res,'',0);send(res,200,{ok:true});return;}
  if(route==='/api/account/password'&&method==='POST'){
   if(!rateLimit(db,'password:'+user.id))fail('Muitas tentativas. Aguarde 15 minutos.',429);
   const input=await body(req);
   if(typeof input.currentPassword!=='string'||input.currentPassword.length>128||!await verifyPassword(input.currentPassword,user.password_hash))fail('Senha atual incorreta.');
   if(!passwordValid(input.password))fail('Use uma senha de 12 a 128 caracteres.');
   const hash=await hashPassword(input.password);
   transaction(db,()=>{requireUserAccess(db,user);db.prepare('UPDATE users SET password_hash=?,must_change=0 WHERE id=?').run(hash,user.id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);db.prepare('DELETE FROM admin_recovery WHERE user_id=?').run(user.id);audit(db,user,'password_changed',user.id);});
   loginResult(req,res,db.prepare('SELECT * FROM users WHERE id=?').get(user.id));return;
  }
  if(user.must_change)fail('Altere sua senha temporária antes de continuar.',403);
  if(route==='/api/state'&&method==='GET'){send(res,200,scopedState(user));return;}
  if(route==='/api/reception/thread'&&method==='GET'){admin(user);send(res,200,reception.manual.read(user,url.searchParams.get('phone')));return;}
  if(route==='/api/reception/manual'&&method==='POST'){admin(user);send(res,200,await reception.manual.send(user,await body(req)));return;}
  if(route==='/api/reception'&&method==='GET'){admin(user);send(res,200,reception.status(user));return;}
  if(route==='/api/reception'&&method==='PUT'){admin(user);send(res,200,reception.configure(user,await body(req)));return;}
  if(route==='/api/reception/conversation'&&method==='POST'){admin(user);send(res,200,reception.conversation(user,await body(req)));return;}
  if(route==='/api/fiscal'&&method==='GET'){admin(user);send(res,200,fiscal.read(user));return;}
  if(route==='/api/fiscal/file'&&method==='GET'){admin(user);const id=text(url.searchParams.get('id'),'documento',80),kind=text(url.searchParams.get('kind'),'arquivo',10),file=fiscal.download(user,id,kind);res.writeHead(200,{'Content-Type':file.mime,'Content-Disposition':'attachment; filename="nota-'+id.replace(/[^a-zA-Z0-9-]/g,'')+'.'+kind+'"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(file.content);return;}
  if(route==='/api/fiscal/document'&&method==='GET'){admin(user);send(res,200,fiscal.detail(user,text(url.searchParams.get('id'),'documento',80)));return;}
  if(/^\/api\/fiscal\/[a-z-]+$/.test(route)&&method==='POST'){admin(user);send(res,200,await fiscal.command(user,route.split('/').pop(),await body(req)));return;}
  if(route==='/api/reports'&&method==='GET'){admin(user);send(res,200,readReports(db,user,url.searchParams.get('from'),url.searchParams.get('to')));return;}
  if(route==='/api/commerce'&&method==='GET'){admin(user);send(res,200,readCommerce(db,user));return;}
  if(route==='/api/commerce/pending'&&method==='GET'){
   admin(user);const professionalId=text(url.searchParams.get('professionalId'),'profissional',80);
   const entries=db.prepare("SELECT id,amount_cents FROM commissions WHERE business_id=? AND professional_id=? AND status='pending' ORDER BY rowid LIMIT 500").all(user.business_id,professionalId);
   const count=db.prepare("SELECT count(*) AS n FROM commissions WHERE business_id=? AND professional_id=? AND status='pending'").get(user.business_id,professionalId).n;
   send(res,200,{entries,count});return;
  }
  if(route==='/api/commerce/register'&&method==='GET'){
   admin(user);const register=db.prepare('SELECT * FROM cash_sessions WHERE id=? AND business_id=?').get(text(url.searchParams.get('id'),'caixa',80),user.business_id);
   if(!register)fail('Caixa não encontrado.',404);
   send(res,200,{register,movements:db.prepare('SELECT * FROM cash_movements WHERE session_id=? AND business_id=? ORDER BY rowid DESC').all(register.id,user.business_id)});return;
  }
  if(/^\/api\/commerce\/[a-z-]+$/.test(route)&&method==='POST'){
   admin(user);const input=await body(req);send(res,200,commerceCommand(db,user,route.split('/').pop(),input));return;
  }
  if(/^\/api\/whatsapp\/embedded\/(start|exchange|finish|cancel|resume)$/.test(route)&&method==='POST'){admin(user);const action=route.split('/').pop();if(!rateLimit(db,'wa-signup:'+action+':'+user.id,15))fail('Muitas tentativas de conexão. Aguarde.',429);const input=await body(req);const result=action==='start'?embedded.start(user):action==='exchange'?await embedded.exchange(user,input):action==='finish'?await embedded.finish(user,input):action==='resume'?await embedded.resume(user,input.version):embedded.cancel(user,input);send(res,200,result);return;}
  if(route==='/api/whatsapp/connection'&&method==='GET'){admin(user);send(res,200,{...whatsapp.status(user.business_id),signup:embedded.status(user)});return;}
  if(route==='/api/whatsapp/connection'&&method==='PUT'){admin(user);if(!rateLimit(db,'wa-connect:'+user.id,20))fail('Muitas alterações. Aguarde.',429);send(res,200,whatsapp.connections.save(user,await body(req)));return;}
  if(route==='/api/whatsapp/connection/check'&&method==='POST'){admin(user);if(!rateLimit(db,'wa-check:'+user.id,10))fail('Muitas verificações. Aguarde.',429);const input=await body(req);send(res,200,await whatsapp.connections.check(user,input.version));return;}
  if(route==='/api/whatsapp/connection'&&method==='DELETE'){admin(user);const input=await body(req);send(res,200,whatsapp.connections.disconnect(user,input.version));return;}
  if(route==='/api/marketing'&&method==='GET'){send(res,200,whatsapp.marketing.read(user));return;}
  if(route==='/api/marketing'&&method==='POST'){send(res,201,whatsapp.marketing.save(user,await body(req)));return;}
  if(/^\/api\/marketing\/[^/]+(?:\/(?:review|send|cancel))?$/.test(route)){const [, , ,id,action]=route.split('/');if(method==='GET'){send(res,200,action==='review'?whatsapp.marketing.review(user,id):whatsapp.marketing.read(user,id));return;}if(method==='PUT'&&!action){send(res,200,whatsapp.marketing.save(user,await body(req),id));return;}if(method==='POST'&&action==='send'){send(res,200,whatsapp.marketing.send(user,id,await body(req)));return;}if(method==='POST'&&action==='cancel'){send(res,200,whatsapp.marketing.cancel(user,id));return;}}
  if(route==='/api/whatsapp/advancements'&&method==='GET'){admin(user);send(res,200,whatsapp.advancement.read(user.business_id));return;}
  if(/^\/api\/whatsapp\/advancements\/[^/]+\/close$/.test(route)&&method==='POST'){admin(user);send(res,200,whatsapp.advancement.close(user,route.split('/')[4]));return;}
  if(route==='/api/whatsapp'&&method==='GET'){admin(user);send(res,200,{...whatsapp.status(user.business_id),messages:whatsapp.history(user.business_id),advancement:whatsapp.advancement.read(user.business_id)});return;}
  if(route==='/api/whatsapp'&&method==='PUT'){admin(user);const input=await body(req);let result;try{result=whatsapp.configure(user,input);}catch(error){fail(error.message);}send(res,200,result);return;}
  if(route==='/api/whatsapp/process'&&method==='POST'){admin(user);await whatsapp.tick();send(res,200,{...whatsapp.status(user.business_id),messages:whatsapp.history(user.business_id)});return;}
  if(/^\/api\/whatsapp\/[^/]+\/retry$/.test(route)&&method==='POST'){admin(user);try{whatsapp.retry(user,route.split('/')[3]);}catch(error){fail(error.message,409);}send(res,200,{ok:true});return;}
  if(route==='/api/account/whatsapp'&&method==='PUT'){
   if(user.role!=='client')fail('Acesso exclusivo do cliente.',403);const input=await body(req);
   transaction(db,()=>{requireUserAccess(db,user);const c=readState(db,user.business_id).clients.find(c=>c.id===user.client_id);if(!c)fail('Cadastro não encontrado.',404);let wa;try{wa=whatsappFields(input,c,'self-account');}catch(error){fail(error.message);}Object.assign(c,wa);db.prepare('UPDATE clients SET data=? WHERE id=? AND business_id=?').run(JSON.stringify(c),c.id,user.business_id);audit(db,user,'whatsapp_consent_updated',c.id);});send(res,200,{ok:true});return;
  }
  if(route==='/api/admin/state'&&method==='PUT'){
   admin(user);const input=await body(req);
   transaction(db,()=>{
    const current=readState(db,user.business_id),v=validateConfig(input,current);
    for(const table of ['clients','services','professionals','waitlist'])for(const item of v[table]){
     const other=db.prepare('SELECT business_id FROM '+table+' WHERE id=?').get(item.id);if(other&&other.business_id!==user.business_id)fail('Identificador não disponível.',409);
     db.prepare('INSERT INTO '+table+'(id,business_id,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(item.id,user.business_id,JSON.stringify(item));
    }
    for(const row of current.waitlist)if(!v.waitlist.some(x=>x.id===row.id))db.prepare('DELETE FROM waitlist WHERE id=? AND business_id=?').run(row.id,user.business_id);
    db.prepare('UPDATE businesses SET data=? WHERE id=?').run(JSON.stringify(v.business),user.business_id);
    if(v.business.clientAccess==='internal')db.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE business_id=? AND role='client')").run(user.business_id);
    audit(db,user,'configuration_updated');
    if(current.business.clientAccess!==v.business.clientAccess)audit(db,user,'client_access_'+v.business.clientAccess);
   });send(res,200,scopedState(user));return;
  }
  if(route==='/api/availability'&&method==='GET'){
   const s=readState(db,user.business_id),serviceId=url.searchParams.get('serviceId'),professionalId=url.searchParams.get('professionalId'),date=url.searchParams.get('date'),ignoreId=url.searchParams.get('ignoreId')||undefined;
   const clientId=user.role==='client'?user.client_id:url.searchParams.get('clientId');
   if(!validDate(date))fail('Data inválida.');
   if(user.role==='professional'&&professionalId!==user.professional_id)fail('Você só pode consultar sua agenda.',403);
   if(ignoreId){const a=s.appointments.find(a=>a.id===ignoreId);if(!a||!own(user,a))fail('Atendimento não encontrado.',404);}
   send(res,200,{slots:slots(s,serviceId,professionalId,date,ignoreId,clientId)});return;
  }
  if((route==='/api/appointments'&&method==='POST')||(/^\/api\/appointments\/[^/]+$/.test(route)&&method==='PUT')){
   if(user.role==='professional')fail('A criação e a remarcação são feitas pelo cliente ou administrador.',403);
   const input=await body(req),id=method==='PUT'?route.split('/').pop():undefined;
   const result=transaction(db,()=>{
    requireUserAccess(db,user);
    const s=readState(db,user.business_id);
    const previousSnapshot=id?s.appointments.find(a=>a.id===id):null;
    if(id){const previous=s.appointments.find(a=>a.id===id);if(!previous||!own(user,previous))fail('Atendimento não encontrado.',404);assertUnsettled(db,user.business_id,id);}
    const a={clientId:user.role==='client'?user.client_id:text(input.clientId,'cliente',80),serviceId:text(input.serviceId,'serviço',80),professionalId:text(input.professionalId,'profissional',80),date:text(input.date,'data',10),start:text(input.start,'horário',5)};
    let appointment;try{appointment=saveAppointment(s,a,id);}catch(error){fail(error.message,409);}
    writeAppointment(db,user.business_id,appointment);audit(db,user,id?'appointment_rescheduled':'appointment_created',appointment.id);
    if(!previousSnapshot||appointmentFingerprint(previousSnapshot)!==appointmentFingerprint(appointment))whatsapp.enqueueBooking(user.business_id,appointment,Date.now(),'rev-'+(s.revision+1));
    return appointment;
   });send(res,method==='POST'?201:200,result);return;
  }
  if(/^\/api\/appointments\/[^/]+\/(confirm|cancel|late)$/.test(route)&&method==='POST'){
   const parts=route.split('/'),id=parts[3],action=parts[4];
   if(user.role==='professional')fail('Esta ação é feita pelo cliente ou administrador.',403);
   transaction(db,()=>{
    const a=readState(db,user.business_id).appointments.find(a=>a.id===id);
    if(!a||!own(user,a))fail('Atendimento não encontrado.',404);
    if(a.status==='cancelled')fail('Este atendimento já foi cancelado.',409);
    if(action==='cancel')assertUnsettled(db,user.business_id,id);
    if(action==='cancel')a.status='cancelled';else if(action==='confirm')a.status='confirmed';else a.late=true;
    writeAppointment(db,user.business_id,a);if(action==='cancel')whatsapp.advancement.cancelled(user.business_id,a);audit(db,user,'appointment_'+action,a.id);
   });send(res,200,{ok:true});return;
  }
  if(route==='/api/professional/status'&&method==='POST'){
   if(user.role!=='professional')fail('Acesso exclusivo do profissional.',403);
   const input=await body(req);if(!['active','absent'].includes(input.status))fail('Situação inválida.');
   transaction(db,()=>{const s=readState(db,user.business_id),p=s.professionals.find(p=>p.id===user.professional_id);if(!p)fail('Cadastro não encontrado.',404);if(p.status==='inactive')fail('Procure o administrador para reativar o cadastro.',403);p.status=input.status;db.prepare('UPDATE professionals SET data=? WHERE id=? AND business_id=?').run(JSON.stringify(p),p.id,user.business_id);audit(db,user,'professional_status',p.id);});send(res,200,{ok:true});return;
  }
  if(route==='/api/users'&&method==='GET'){admin(user);send(res,200,{users:db.prepare('SELECT * FROM users WHERE business_id=? ORDER BY name').all(user.business_id).map(safeUser)});return;}
  if(route==='/api/users'&&method==='POST'){
   admin(user);const input=await body(req),role=input.role;
   if(!['professional','client'].includes(role))fail('Escolha profissional ou cliente.');
   if(role==='client')requireClientSelfService(db,user.business_id);
   const loginEmail=email(input.email),referenceId=text(input.referenceId,'cadastro vinculado',80);
   if(!passwordValid(input.password))fail('Use uma senha temporária de 12 a 128 caracteres.');
   const hash=await hashPassword(input.password),id=randomUUID();
   transaction(db,()=>{
    if(role==='client')requireClientSelfService(db,user.business_id);
    const table=role==='professional'?'professionals':'clients',record=db.prepare('SELECT data FROM '+table+' WHERE id=? AND business_id=?').get(referenceId,user.business_id);
    if(!record)fail('Cadastro vinculado não encontrado.',404);
    if(db.prepare('SELECT id FROM users WHERE email=? OR professional_id=? OR client_id=?').get(loginEmail,referenceId,referenceId))fail('E-mail ou cadastro já possui uma conta.',409);
    db.prepare('INSERT INTO users(id,business_id,name,email,password_hash,role,professional_id,client_id,must_change) VALUES(?,?,?,?,?,?,?,?,1)').run(id,user.business_id,JSON.parse(record.data).name,loginEmail,hash,role,role==='professional'?referenceId:null,role==='client'?referenceId:null);
    audit(db,user,'user_created',id);
   });send(res,201,{ok:true});return;
  }
  fail('Recurso não encontrado.',404);
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try{
   const url=new URL(req.url,'http://localhost');
   if(/^\/webhooks\/whatsapp(?:\/(?:[a-f0-9-]{36}|embedded))?$/.test(url.pathname)){
    const connectionId=url.pathname.split('/')[3];
    if(req.method==='GET'){const challenge=connectionId==='embedded'?embedded.verification(url.searchParams):whatsapp.verification(url.searchParams,connectionId);if(challenge===null){send(res,403,{error:'Verificação recusada.'});return;}res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});res.end(challenge);return;}
    if(req.method==='POST'){
     const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>(connectionId==='embedded'?4194304:1048576))fail('Payload muito grande.',413);chunks.push(chunk);}
     let valid;try{valid=connectionId==='embedded'?embedded.handleWebhook(Buffer.concat(chunks),req.headers['x-hub-signature-256']):whatsapp.handleWebhook(Buffer.concat(chunks),req.headers['x-hub-signature-256'],connectionId);}catch(error){if(error instanceof SyntaxError)fail('JSON inválido.');throw error;}
     send(res,valid?200:403,valid?{ok:true}:{error:'Assinatura inválida.'});return;
    }send(res,405,{error:'Método não permitido.'});return;
   }
   if(/^\/campaign-media\/[a-f0-9-]{36}\/[a-f0-9]{48}$/.test(url.pathname)&&['GET','HEAD'].includes(req.method)){const [, ,id,token]=url.pathname.split('/'),media=whatsapp.marketing.media(id,token);if(!media){send(res,404,{error:'Imagem não encontrada.'});return;}res.writeHead(200,{'Content-Type':media.mime,'Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:media.bytes);return;}
   if(url.pathname.startsWith('/api/')){await api(req,res,url);return;}
   const file=url.pathname==='/'?'/index.html':url.pathname==='/agendar'?'/booking.html':url.pathname;
   if(!allowed.has(file)||!['GET','HEAD'].includes(req.method)){send(res,404,{error:'Não encontrado.'});return;}
   const content=await readFile(path.join(root,file));res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(req.method==='HEAD'?undefined:content);
  }catch(error){
   const conflict=error.message.includes('appointment_overlap'),status=error.status||(conflict?409:500);
   if(status===500)console.error('Falha interna:',error.code||error.name);
   send(res,status,{error:conflict?'Este horário já está ocupado. Escolha outro horário.':status===500?'Não foi possível concluir a operação. Tente novamente.':error.message,...(error.publicCode==='CLIENT_ACCESS_DISABLED'?{code:error.publicCode}:{})});
  }
 });
 if(startWorkers){whatsapp.start();reception.start();embedded.startWorker();}
 server.on('close',()=>{embedded.stopWorker();whatsapp.stop().catch(()=>{});reception.stop().catch(()=>{});});
 return {server,db,whatsapp,reception,booking,embedded};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 if(existsSync(path.join(root,'.env')))loadEnvFile(path.join(root,'.env'));
 const {server,db,whatsapp,reception,embedded}=createApp({dbPath:process.env.DB_PATH||path.join(root,'data','invictus.sqlite'),secureCookies:process.env.COOKIE_SECURE==='1',startWorkers:true});
 server.listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('Invictus Beauty: http://127.0.0.1:'+server.address().port));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{embedded.stopWorker();await reception.stop();await whatsapp.stop();server.close(()=>{db.close();process.exit(0);});});
}
