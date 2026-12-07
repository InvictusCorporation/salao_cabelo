import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {createApp} from '../server.mjs';
import {readState,writeAppointment} from '../database.mjs';
import {createSession} from '../auth.mjs';
import {localDate,seed} from '../domain.mjs';

let app,base,dir,dbPath,admin,client,secondClient,pro,otherClient,originalClient;
const password='Modo de uso somente teste 2026!';
const tomorrow=localDate(new Date(Date.now()+86400000));
async function request(route,{method='GET',data,user=admin,csrf=true}={}){
 const headers={};if(user?.cookie)headers.Cookie=user.cookie;
 if(method!=='GET'){headers.Origin=base;headers['Content-Type']='application/json';if(csrf)headers['X-CSRF-Token']=user?.csrf||'';}
 const res=await fetch(base+route,{method,headers,...(data?{body:JSON.stringify(data)}:{})});
 return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')};
}
const auth=r=>({user:r.data.user,csrf:r.data.csrf,cookie:r.cookie?.split(';')[0]});
const sessionFor=id=>{const s=createSession(app.db,id);return {cookie:'invictus_session='+s.token,csrf:s.csrf};};
const current=async()=>(await request('/api/state')).data;
async function mode(value){const s=await current();s.business.clientAccess=value;return request('/api/admin/state',{method:'PUT',data:s});}
async function open(){app=createApp({dbPath});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;}
before(async()=>{
 dir=await mkdtemp(path.join(tmpdir(),'invictus-access-'));dbPath=path.join(dir,'test.sqlite');await open();
 admin=auth(await request('/api/auth/setup',{method:'POST',user:null,data:{name:'Gestor',businessName:'Salão teste',email:'admin@example.test',password}}));
 client=auth(await request('/api/auth/register',{method:'POST',user:null,data:{name:'Alice',email:'alice@example.test',password,birthDate:'1990-05-10'}}));
 secondClient=auth(await request('/api/auth/register',{method:'POST',user:null,data:{name:'Bob',email:'bob@example.test',password}}));
 const s=await current(),f=seed();s.business.days=[0,1,2,3,4,5,6];s.services=f.services;s.professionals=f.professionals;s.clients.push(...f.clients);
 assert.equal((await request('/api/admin/state',{method:'PUT',data:s})).status,200);
 writeAppointment(app.db,'main',{...f.appointments[0],id:'existing',clientId:client.user.clientId,date:tomorrow});
 const hash=app.db.prepare('SELECT password_hash FROM users WHERE id=?').get(admin.user.id).password_hash;
 app.db.prepare("INSERT INTO users(id,business_id,name,email,password_hash,role,professional_id) VALUES('pro-user','main','Lucas','pro@example.test',?,'professional','lucas')").run(hash);
 pro=auth(await request('/api/auth/login',{method:'POST',user:null,data:{email:'pro@example.test',password}}));
 app.db.prepare('INSERT INTO businesses(id,data) VALUES(?,?)').run('other',JSON.stringify({...f.business,clientAccess:'self-service'}));
 app.db.prepare('INSERT INTO clients VALUES(?,?,?)').run('other-client','other',JSON.stringify({id:'other-client',name:'Outro'}));
 app.db.prepare("INSERT INTO users(id,business_id,name,email,password_hash,role,client_id) VALUES('other-user','other','Outro','other@example.test',?,'client','other-client')").run(hash);otherClient=sessionFor('other-user');
 originalClient=app.db.prepare('SELECT * FROM users WHERE id=?').get(client.user.id);
});
after(async()=>{await new Promise(r=>app.server.close(r));app.db.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(tmpdir()));await rm(dir,{recursive:true,force:true});});

test('instalações antigas sem a opção continuam com autoatendimento e status público mínimo',async()=>{
 const b=JSON.parse(app.db.prepare("SELECT data FROM businesses WHERE id='main'").get().data);delete b.clientAccess;app.db.prepare("UPDATE businesses SET data=? WHERE id='main'").run(JSON.stringify(b));
 const status=await request('/api/auth/status',{user:null});assert.equal(status.data.clientSelfService,true);assert.equal(status.data.authenticated,false);
 assert.equal((await current()).business.clientAccess,'self-service');
 assert.equal((await request('/api/state',{user:client})).status,200);assert.equal((await request('/api/auth/status',{user:client})).data.authenticated,true);
 assert.deepEqual(Object.keys(status.data).sort(),['authenticated','clientSelfService','needsSetup']);
});
test('somente administrador pode alterar modo; dados inválidos e revisões antigas são recusados',async()=>{
 for(const user of [client,pro])assert.equal((await request('/api/admin/state',{method:'PUT',user,data:{business:{clientAccess:'internal'}}})).status,403);
 for(const value of [null,true,'','wrong',[]])assert.equal((await mode(value)).status,400);
 const s=await current();s.revision--;s.business.clientAccess='internal';assert.equal((await request('/api/admin/state',{method:'PUT',data:s})).status,409);
 assert.equal((await current()).business.clientAccess,'self-service');
});
test('ativar uso interno revoga só sessões de clientes deste salão e preserva contas e agenda',async()=>{
 const before=await current(),sessions=app.db.prepare("SELECT s.token_hash FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.role!='client' OR u.business_id!='main' ORDER BY token_hash").all();
 const r=await mode('internal');assert.equal(r.status,200);assert.equal(r.data.business.clientAccess,'internal');
 assert.deepEqual(r.data.clients,before.clients);assert.deepEqual(r.data.appointments,before.appointments);
 assert.deepEqual(app.db.prepare('SELECT * FROM users WHERE id=?').get(client.user.id),originalClient);
 assert.equal(app.db.prepare("SELECT count(*) AS n FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.role='client' AND u.business_id='main'").get().n,0);
 assert.deepEqual(app.db.prepare("SELECT s.token_hash FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.role!='client' OR u.business_id!='main' ORDER BY token_hash").all(),sessions);
 assert.equal((await request('/api/auth/status',{user:null})).data.clientSelfService,false);
 assert.equal((await request('/api/auth/status',{user:client})).data.authenticated,false);
 assert.equal((await request('/api/state',{user:otherClient})).status,200);
});
test('cadastro público e login de cliente são bloqueados mesmo com requisições diretas ou privilégios forjados',async()=>{
 const users=app.db.prepare('SELECT count(*) AS n FROM users').get().n,clients=(await current()).clients.length;
 const r=await request('/api/auth/register',{method:'POST',user:null,data:{name:'Forjado',email:'forged@example.test',password,role:'admin',business:{clientAccess:'self-service'}}});assert.equal(r.status,403);assert.equal(r.data.code,'CLIENT_ACCESS_DISABLED');
 assert.equal((await request('/api/auth/login',{method:'POST',user:null,data:{email:'alice@example.test',password}})).status,403);
 assert.equal(app.db.prepare('SELECT count(*) AS n FROM users').get().n,users);assert.equal((await current()).clients.length,clients);
 for(const user of [client,secondClient])assert.equal((await request('/api/state',{user})).status,401);
});
test('modo interno é verificado em todas as APIs de cliente, inclusive sessão antiga e troca de senha',async()=>{
 const routes=[['GET','/api/auth/me'],['GET','/api/state'],['GET','/api/availability?date='+tomorrow+'&serviceId=cut&professionalId=lucas'],['POST','/api/appointments'],['PUT','/api/appointments/existing'],['POST','/api/appointments/existing/confirm'],['POST','/api/appointments/existing/cancel'],['POST','/api/appointments/existing/late'],['POST','/api/account/password'],['PUT','/api/account/whatsapp']];
 const before=(await current()).appointments;
 for(const [method,route] of routes){const stale=sessionFor(client.user.id),r=await request(route,{method,user:stale,data:method==='GET'?undefined:{password,clientId:client.user.clientId,serviceId:'cut',professionalId:'lucas',date:tomorrow,start:'15:00'}});assert.equal(r.status,403,route);assert.equal(r.data.code,'CLIENT_ACCESS_DISABLED');assert.match(r.cookie,/Max-Age=0/);assert.equal((await request('/api/state',{user:stale})).status,401);}
 assert.deepEqual((await current()).appointments,before);assert.deepEqual(app.db.prepare('SELECT * FROM users WHERE id=?').get(client.user.id),originalClient);
});
test('administrador e profissional continuam acessando e administram clientes e reservas internamente',async()=>{
 for(const email of ['admin@example.test','pro@example.test'])assert.equal((await request('/api/auth/login',{method:'POST',user:null,data:{email,password}})).status,200);
 assert.equal((await request('/api/state',{user:pro})).status,200);
 const s=await current();s.clients.push({id:'internal-record',name:'Cadastro interno',phone:'',birthDate:'1988-12-07',birthdayBenefit:'Brinde'});
 assert.equal((await request('/api/admin/state',{method:'PUT',data:s})).status,200);
 const booking=await request('/api/appointments',{method:'POST',data:{clientId:'internal-record',serviceId:'cut',professionalId:'lucas',date:tomorrow,start:'15:00'}});assert.equal(booking.status,201);
 assert.equal((await request('/api/appointments/'+booking.data.id+'/confirm',{method:'POST',data:{}})).status,200);
 assert.equal((await current()).clients.find(c=>c.id==='internal-record').birthdayBenefit,'Brinde');
 assert.equal((await request('/api/reports?from='+localDate()+'&to='+localDate())).status,200);
});
test('criação administrativa de acesso de cliente fica bloqueada; profissionais podem receber acesso',async()=>{
 assert.equal((await request('/api/users',{method:'POST',data:{role:'client',referenceId:'internal-record',email:'internal@example.test',password}})).status,403);
 assert.equal((await request('/api/users',{method:'POST',data:{role:'professional',referenceId:'marina',email:'marina@example.test',password}})).status,201);
 const login=await request('/api/auth/login',{method:'POST',user:null,data:{email:'marina@example.test',password}});assert.equal(login.status,200);assert.equal(login.data.user.mustChange,true);
 assert.equal((await request('/api/account/password',{method:'POST',user:auth(login),data:{currentPassword:password,password:password+' novo'}})).status,200);
});
test('omitir a opção em formulário antigo não reativa clientes nem muda preferências do WhatsApp',async()=>{
 const s=await current(),before=s.clients.map(c=>[c.id,c.whatsappAppointments,c.whatsappBirthdays]);delete s.business.clientAccess;
 const r=await request('/api/admin/state',{method:'PUT',data:s});assert.equal(r.status,200);assert.equal(r.data.business.clientAccess,'internal');assert.deepEqual(r.data.clients.map(c=>[c.id,c.whatsappAppointments,c.whatsappBirthdays]),before);
});
test('modo interno persiste após reiniciar a aplicação sem perder históricos ou a sessão administrativa',async()=>{
 const before=await current();await new Promise(r=>app.server.close(r));app.db.close();await open();
 const after=await current();assert.equal(after.business.clientAccess,'internal');assert.deepEqual(after.clients,before.clients);assert.deepEqual(after.appointments,before.appointments);
 assert.equal((await request('/api/auth/status',{user:null})).data.clientSelfService,false);assert.equal((await request('/api/state',{user:pro})).status,200);
});
test('reativar autoatendimento libera login e cadastro sem restaurar sessões revogadas',async()=>{
 assert.equal((await mode('self-service')).status,200);
 for(const user of [client,secondClient])assert.equal((await request('/api/state',{user})).status,401);
 const login=await request('/api/auth/login',{method:'POST',user:null,data:{email:'alice@example.test',password}});assert.equal(login.status,200);assert.equal(login.data.user.clientId,client.user.clientId);
 const own=(await request('/api/state',{user:auth(login)})).data;assert.equal(own.appointments.find(a=>a.id==='existing').clientId,client.user.clientId);
 assert.equal((await request('/api/auth/register',{method:'POST',user:null,data:{name:'Novo',email:'new@example.test',password}})).status,200);
});
async function pendingBody(route,data,user){
 const raw=JSON.stringify(data),cut=Math.floor(raw.length/2);let req;
 const response=new Promise((resolve,reject)=>{
  req=http.request(base+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(user?{Cookie:user.cookie,'X-CSRF-Token':user.csrf}:{})}},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(body)}));});req.on('error',reject);req.write(raw.slice(0,cut));
 });
 await new Promise(resolve=>req.once('socket',socket=>socket.connecting?socket.once('connect',resolve):resolve()));
 return {finish:()=>{req.end(raw.slice(cut));return response;}};
}
test('mudança de modo durante requisição impede cadastro e reserva em andamento',async()=>{
 const signup=await pendingBody('/api/auth/register',{name:'Lento',email:'slow@example.test',password},null);
 assert.equal((await mode('internal')).status,200);assert.equal((await signup.finish()).status,403);
 assert.equal(app.db.prepare("SELECT id FROM users WHERE email='slow@example.test'").get(),undefined);
 assert.equal((await mode('self-service')).status,200);
 const login=auth(await request('/api/auth/login',{method:'POST',user:null,data:{email:'alice@example.test',password}}));
 const before=(await current()).appointments.length;
 const booking=await pendingBody('/api/appointments',{serviceId:'cut',professionalId:'lucas',date:tomorrow,start:'16:00'},login);
 assert.equal((await mode('internal')).status,200);assert.equal((await booking.finish()).status,403);
 assert.equal((await current()).appointments.length,before);
});
