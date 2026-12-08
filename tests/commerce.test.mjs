import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createApp} from '../server.mjs';
import {readState,writeAppointment} from '../database.mjs';
import {localDate,seed} from '../domain.mjs';

let dir,app,app2,base,admin,client,professional,productId,receiptId,paidSaleId;
const password='Financeiro somente teste 2026!';
const reqId=()=>randomUUID();
async function request(route,{method='GET',data,user=admin,csrf=true}={}){
 const headers={};if(user)headers.Cookie=user.cookie;
 if(method!=='GET'){headers['Content-Type']='application/json';headers.Origin=base;if(csrf)headers['X-CSRF-Token']=user?.csrf||'';}
 const res=await fetch(base+route,{method,headers,...(data?{body:JSON.stringify(data)}:{})});
 return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
const auth=r=>({...r.data,cookie:r.cookie});
const command=(action,input={},extra={})=>request('/api/commerce/'+action,{method:'POST',data:{requestId:reqId(),...input},...extra});
const view=async()=>{const r=await request('/api/commerce');assert.equal(r.status,200);return r.data;};
async function product(input={}){const r=await command('product-save',{name:'Pomada premium',sku:reqId(),priceCents:6990,costCents:2800,minimum:2,initialStock:10,active:true,...input});assert.equal(r.status,200,JSON.stringify(r.data));return r.data.id;}
async function sell(id,quantity=1,extra={}){return command('sale-create',{items:[{productId:id,quantity}],expectedTotalCents:6990*quantity,method:'cash',professionalId:'lucas',...extra});}
before(async()=>{
 dir=await mkdtemp(path.join(tmpdir(),'invictus-commerce-'));app=createApp({dbPath:path.join(dir,'commerce.sqlite')});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;
 admin=auth(await request('/api/auth/setup',{method:'POST',user:null,data:{name:'Gestor',email:'finance@example.test',businessName:'Teste',password}}));
 client=auth(await request('/api/auth/register',{method:'POST',user:null,data:{name:'Cliente',email:'client@example.test',password}}));
 const current=readState(app.db,'main'),fixture=seed();
 const r=await request('/api/admin/state',{method:'PUT',data:{...current,services:fixture.services,professionals:fixture.professionals,clients:[...current.clients,...fixture.clients],business:{...current.business,days:[0,1,2,3,4,5,6]}}});assert.equal(r.status,200);
 for(const a of fixture.appointments)writeAppointment(app.db,'main',{...a,date:localDate()});
 const hash=app.db.prepare('SELECT password_hash FROM users WHERE id=?').get(admin.user.id).password_hash;
 app.db.prepare("INSERT INTO users(id,business_id,name,email,password_hash,role,professional_id) VALUES('pro-user','main','Lucas','pro@example.test',?,'professional','lucas')").run(hash);
 professional=auth(await request('/api/auth/login',{method:'POST',user:null,data:{email:'pro@example.test',password}}));
 app2=createApp({dbPath:path.join(dir,'commerce.sqlite')});
});
after(async()=>{if(app2){app2.server.close();app2.db.close();}await new Promise(r=>app.server.close(r));app.db.close();await rm(dir,{recursive:true,force:true});});

test('módulos exigem administrador, sessão e CSRF e não vazam pelo estado comum',async()=>{
 assert.equal((await request('/api/commerce',{user:null})).status,401);
 for(const user of [client,professional]){
  for(const route of ['/api/commerce','/api/commerce/pending?professionalId=lucas','/api/commerce/register?id=x'])assert.equal((await request(route,{user})).status,403);
  assert.equal((await command('register-open',{openingCents:0},{user})).status,403);
  assert.equal('products' in (await request('/api/state',{user})).data,false);
 }
 assert.equal((await command('register-open',{openingCents:0},{csrf:false})).status,403);
 for(const route of ['/commerce.mjs','/commerce-schema.mjs'])assert.equal((await request(route)).status,404);
});
test('migração é aditiva e mantém clientes, reservas e usuários ao abrir outra conexão',()=>{
 assert.equal(app2.db.prepare('PRAGMA user_version').get().user_version,12);
 assert.equal(readState(app2.db,'main').appointments.length,5);assert.equal(readState(app2.db,'main').clients.length,6);
 assert.equal(app2.db.prepare('SELECT count(*) AS n FROM users').get().n,3);
});
test('migração de banco v3 real preserva cadastros, senha e sessão existentes',()=>{
 const file=path.join(dir,'legacy.sqlite'),legacy=createApp({dbPath:file}),fixture=seed();
 for(const table of ['clients','services','professionals'])for(const item of fixture[table])legacy.db.prepare('INSERT INTO '+table+' VALUES(?,?,?)').run(item.id,'main',JSON.stringify(item));
 writeAppointment(legacy.db,'main',fixture.appointments[0]);
 legacy.db.prepare("INSERT INTO users(id,business_id,name,email,password_hash,role) VALUES('legacy-admin','main','Gestor','legacy@example.test','preserved-hash','admin')").run();
 legacy.db.prepare("INSERT INTO sessions VALUES('preserved-session','legacy-admin','preserved-csrf',9999999999999)").run();
 const original=readState(legacy.db,'main');
 legacy.db.exec('DROP TRIGGER protect_settled_appointment');
 for(const table of ['fiscal_certificates','fiscal_artifacts','fiscal_events','fiscal_requests','fiscal_documents','fiscal_sequences','fiscal_profiles','fiscal_settings','commissions','commission_payouts','commission_rules','stock_movements','cash_movements','sale_items','sales','cash_sessions','products','commerce_requests'])legacy.db.exec('DROP TABLE '+table);
 legacy.db.exec('PRAGMA user_version=3');legacy.db.close();
 const migrated=createApp({dbPath:file});try{
  assert.deepEqual(readState(migrated.db,'main'),original);
  assert.equal(migrated.db.prepare("SELECT password_hash FROM users WHERE id='legacy-admin'").get().password_hash,'preserved-hash');
  assert.equal(migrated.db.prepare('SELECT csrf FROM sessions').get().csrf,'preserved-csrf');
  assert.equal(migrated.db.prepare('PRAGMA user_version').get().user_version,12);
 }finally{migrated.db.close();}
});
test('produtos validam centavos inteiros, código único, estoque e versão concorrente',async()=>{
 assert.equal((await command('product-save',{name:'X',sku:'X',priceCents:1.1,costCents:0,minimum:0,active:true})).status,400);
 productId=await product({sku:'POMADA'});let p=(await view()).products.find(p=>p.id===productId);assert.equal(p.stock,10);
 assert.equal((await command('product-save',{name:'Cópia',sku:'pomada',priceCents:1,costCents:0,minimum:0,active:true})).status,409);
 assert.equal((await command('stock-adjust',{id:p.id,version:p.version,delta:3,reason:'Reposição'})).status,200);
 assert.equal((await command('stock-adjust',{id:p.id,version:p.version,delta:1,reason:'Atrasada'})).status,409);
 p=(await view()).products.find(p=>p.id===productId);assert.equal(p.stock,13);
 assert.equal((await command('stock-adjust',{id:p.id,version:p.version,delta:-14,reason:'Baixa inválida'})).status,409);
 assert.equal((await view()).products.find(x=>x.id===productId).stock,13);
});
test('abertura é única e reenvio da mesma operação retorna o mesmo caixa',async()=>{
 const requestId=reqId(),input={openingCents:10000,requestId};
 const a=await command('register-open',input),b=await command('register-open',input);assert.equal(a.status,200);assert.equal(b.data.id,a.data.id);
 assert.equal((await command('register-open',{openingCents:0})).status,409);
 assert.equal((await command('register-open',{...input,openingCents:1})).status,409);
 assert.equal((await view()).current.cash_cents,10000);
});
test('venda usa preço do servidor, baixa estoque e guarda comissão sem alterar dinheiro em Pix',async()=>{
 assert.equal((await command('rule-save',{professionalId:'lucas',serviceBps:4000,productBps:1000,version:0})).status,200);
 const r=await sell(productId,2,{method:'pix',expectedTotalCents:13980,unitCents:1,commission:999});assert.equal(r.status,200);receiptId=r.data.id;
 const d=await view(),s=d.sales.find(s=>s.id===receiptId);assert.equal(s.total_cents,13980);assert.equal(s.items[0].unit_cents,6990);
 assert.equal(d.products.find(p=>p.id===productId).stock,11);assert.equal(d.current.cash_cents,10000);
 const c=d.commissions.find(c=>c.sale_id===receiptId);assert.equal(c.amount_cents,1398);assert.equal(c.rate_bps,1000);
});
test('preço alterado e linhas duplicadas são recusados sem movimentos parciais',async()=>{
 let d=await view(),count=d.movements.length;
 assert.equal((await sell(productId,1,{expectedTotalCents:1})).status,409);
 assert.equal((await command('sale-create',{items:[{productId,quantity:1},{productId,quantity:1}],expectedTotalCents:13980,method:'cash'})).status,400);
 assert.equal((await view()).movements.length,count);
});
test('venda idempotente baixa estoque uma vez mesmo com dois cliques concorrentes',async()=>{
 const p=await product(),requestId=reqId();const results=await Promise.all([sell(p,1,{requestId}),sell(p,1,{requestId})]);
 assert.equal(results[0].status,200);assert.equal(results[1].data.id,results[0].data.id);
 const d=await view();assert.equal(d.products.find(x=>x.id===p).stock,9);assert.equal(d.sales.filter(s=>s.id===results[0].data.id).length,1);
});
test('concorrência pela última unidade permite somente uma venda e nenhum estoque negativo',async()=>{
 const p=await product({initialStock:1});const results=await Promise.all([sell(p),sell(p)]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal((await view()).products.find(x=>x.id===p).stock,0);
});
test('estoque insuficiente em um item reverte a operação inteira',async()=>{
 const good=await product(),bad=await product({initialStock:0}),before=await view();
 assert.equal((await command('sale-create',{items:[{productId:good,quantity:1},{productId:bad,quantity:1}],expectedTotalCents:13980,method:'cash'})).status,409);
 const after=await view();assert.equal(after.products.find(x=>x.id===good).stock,10);assert.equal(after.movements.length,before.movements.length);
});
test('recebimento de atendimento é único e bloqueia cancelamento e remarcação até o estorno',async()=>{
 const input={appointmentId:'a1',items:[],expectedTotalCents:7500,method:'cash'};const r=await command('sale-create',input);assert.equal(r.status,200);
 assert.equal((await command('sale-create',input)).status,409);
 assert.equal((await request('/api/appointments/a1/cancel',{method:'POST',data:{}})).status,409);
 assert.equal((await request('/api/appointments/a1',{method:'PUT',data:{}})).status,409);
 assert.throws(()=>app2.db.prepare("UPDATE appointments SET status='cancelled' WHERE id='a1'").run(),/appointment_settled/);
 const c=(await view()).commissions.find(c=>c.sale_id===r.data.id);assert.equal(c.amount_cents,3000);
 assert.equal((await command('sale-refund',{id:r.data.id,reason:'Devolução do atendimento'})).status,200);
 assert.equal((await request('/api/appointments/a1/cancel',{method:'POST',data:{}})).status,200);
});
test('estorno devolve estoque, reduz recebimentos e anula comissões pendentes uma única vez',async()=>{
 const d=await view(),stock=d.products.find(p=>p.id===productId).stock,requestId=reqId();
 const a=await command('sale-refund',{id:receiptId,reason:'Produto devolvido',requestId});assert.equal(a.status,200);
 assert.equal((await command('sale-refund',{id:receiptId,reason:'Produto devolvido',requestId})).status,200);
 const after=await view();assert.equal(after.products.find(p=>p.id===productId).stock,stock+2);assert.equal(after.commissions.find(c=>c.sale_id===receiptId).status,'void');
 assert.equal(after.days.at(-1).cents,d.days.at(-1).cents-13980);
 assert.equal((await command('sale-refund',{id:receiptId,reason:'Duplicado'})).status,409);
});
test('mudar regra não recalcula comissões anteriores nem aceita edição concorrente',async()=>{
 const p=await product(),s=await sell(p);assert.equal(s.status,200);paidSaleId=s.data.id;
 const rule=(await view()).rules.find(r=>r.professional_id==='lucas');assert.equal((await command('rule-save',{professionalId:'lucas',version:rule.version,serviceBps:5000,productBps:2000})).status,200);
 assert.equal((await command('rule-save',{professionalId:'lucas',version:rule.version,serviceBps:1,productBps:1})).status,409);
 assert.equal((await view()).commissions.find(c=>c.sale_id===paidSaleId).rate_bps,1000);
});
test('pagamento de comissão registra saída atômica e impede pagamento e estorno duplicados',async()=>{
 const d=await view(),c=d.commissions.find(c=>c.sale_id===paidSaleId),requestId=reqId(),input={professionalId:'lucas',ids:[c.id],method:'pix',note:'Comprovante teste',requestId};
 const a=await command('commission-pay',input),b=await command('commission-pay',input);assert.equal(a.status,200);assert.equal(b.data.id,a.data.id);
 assert.equal((await command('commission-pay',{...input,requestId:reqId()})).status,409);
 assert.equal((await command('sale-refund',{id:paidSaleId,reason:'Após pagamento'})).status,409);
 const after=await view();assert.equal(after.commissions.find(x=>x.id===c.id).status,'paid');assert.equal(after.movements.filter(m=>m.reference_id===a.data.id).length,1);
});
test('pagamento com dinheiro insuficiente não marca comissão como paga nem cria comprovante',async()=>{
 const p=await product({priceCents:10000000}),s=await sell(p,1,{method:'pix',expectedTotalCents:10000000});assert.equal(s.status,200);
 const d=await view(),c=d.commissions.find(c=>c.sale_id===s.data.id);
 const r=await command('commission-pay',{professionalId:'lucas',ids:[c.id],method:'cash',note:'Teste sem saldo'});assert.equal(r.status,409);
 const after=await view();assert.equal(after.commissions.find(x=>x.id===c.id).status,'pending');assert.equal(after.payouts.length,d.payouts.length);
});
test('movimentos distinguem dinheiro, Pix, suprimento e despesa e não podem ser reescritos',async()=>{
 const before=(await view()).current.cash_cents;
 assert.equal((await command('cash-move',{kind:'supply',method:'cash',amountCents:5000,description:'Troco'})).status,200);
 assert.equal((await command('cash-move',{kind:'expense',method:'pix',amountCents:2000,description:'Insumos'})).status,200);
 assert.equal((await command('cash-move',{kind:'withdrawal',method:'pix',amountCents:1,description:'Inválida'})).status,400);
 assert.equal((await view()).current.cash_cents,before+5000);
 const m=(await view()).movements[0];assert.throws(()=>app.db.prepare('UPDATE cash_movements SET amount_cents=1 WHERE id=?').run(m.id),/immutable_cash/);
});
test('fechamento confere saldo atual, exige motivo para diferença e preserva histórico',async()=>{
 const r=(await view()).current;
 assert.equal((await command('register-close',{id:r.id,expectedCents:r.cash_cents-1,countedCents:0,note:'x'})).status,409);
 assert.equal((await command('register-close',{id:r.id,expectedCents:r.cash_cents,countedCents:r.cash_cents-100,note:''})).status,400);
 assert.equal((await command('register-close',{id:r.id,expectedCents:r.cash_cents,countedCents:r.cash_cents-100,note:'Diferença conferida'})).status,200);
 const d=await view();assert.equal(d.current,null);assert.equal(d.registers[0].difference_cents,-100);
 assert.equal((await sell(productId)).status,409);assert.equal((await command('cash-move',{kind:'income',method:'cash',amountCents:1,description:'x'})).status,409);
 const history=await request('/api/commerce/register?id='+r.id);assert.equal(history.status,200);assert.ok(history.data.movements.length);
});
test('outra conexão vê os registros e novo caixa pode receber estorno de venda anterior',async()=>{
 assert.equal(app2.db.prepare('SELECT count(*) AS n FROM sales').get().n,app.db.prepare('SELECT count(*) AS n FROM sales').get().n);
 assert.equal((await command('register-open',{openingCents:100000})).status,200);
 const sale=(await view()).sales.find(s=>s.status==='completed'&&s.id!==paidSaleId&&s.method==='cash'&&s.items.every(i=>i.kind==='product'));
 assert.ok(sale);assert.equal((await command('sale-refund',{id:sale.id,reason:'Devolução em outro caixa'})).status,200);
 assert.equal((await view()).current.cash_cents,100000-sale.total_cents);
});
test('identificadores de outro estabelecimento e produtos inativos são recusados',async()=>{
 app.db.prepare("INSERT INTO businesses(id,data) VALUES('other','{}')").run();
 app.db.prepare("INSERT INTO products(id,business_id,name,sku,price_cents,cost_cents,stock,minimum,active) VALUES('other-product','other','Outro','OTHER',100,0,5,0,1)").run();
 assert.equal((await sell('other-product')).status,404);
 assert.equal((await command('stock-adjust',{id:'other-product',version:1,delta:1,reason:'x'})).status,404);
 const p=await product({active:false});assert.equal((await sell(p)).status,409);
});
