import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createApp} from '../server.mjs';
import {createSession} from '../auth.mjs';
import {readReports,reportPeriod} from '../reports.mjs';
import {reportCSV} from '../report-csv.mjs';

let app,base,admin,client,professional,recordA,recordB;
const user={id:'main-admin',business_id:'main',role:'admin'};
function tenant(b){
 if(b!=='main')app.db.prepare('INSERT INTO businesses(id,data) VALUES(?,?)').run(b,'{}');
 app.db.prepare('INSERT INTO clients VALUES(?,?,?)').run(b+'-client',b,JSON.stringify({id:b+'-client',name:'Cliente'}));
 app.db.prepare('INSERT INTO professionals VALUES(?,?,?)').run(b+'-pro',b,JSON.stringify({id:b+'-pro',name:'Lucas · '+b}));
 app.db.prepare('INSERT INTO products(id,business_id,name,sku,price_cents,cost_cents,stock,minimum,active) VALUES(?,?,?,?,2500,1000,10,1,1)').run(b+'-product',b,'Pomada Ouro',b.toUpperCase());
 for(const role of ['admin','professional','client'])app.db.prepare('INSERT INTO users(id,business_id,name,email,password_hash,role,professional_id,client_id) VALUES(?,?,?,?,?,?,?,?)').run(b+'-'+role,b,role,b+'-'+role+'@example.test','unused-test-hash',role,role==='professional'?b+'-pro':null,role==='client'?b+'-client':null);
 app.db.prepare('INSERT INTO cash_sessions(id,business_id,opened_at,opened_by,opening_cents) VALUES(?,?,?,?,1000000)').run(b+'-register',b,'2025-01-01T12:00:00.000Z',b+'-admin');
}
function movement(b,saleId,kind,value,date,method='cash',at=date+'T12:00:00.000Z'){
 app.db.prepare('INSERT INTO cash_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),b,b+'-register',kind,method,value,'Teste',saleId,at,date,b+'-admin');
}
function sale({business='main',date,products=0,quantity=1,service=0,method='cash',at=date+'T12:00:00.000Z',rate=1000}){
 const b=business,id=randomUUID(),total=products+service,commissions=[];
 app.db.prepare('INSERT INTO sales(id,business_id,session_id,client_id,professional_id,client_name,professional_name,total_cents,method,status,created_at,business_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,\'completed\',?,?,?)').run(id,b,b+'-register',b+'-client',b+'-pro','Cliente','Lucas',total,method,at,date,b+'-admin');
 for(const [kind,value,q] of [['product',products,quantity],['service',service,1]])if(value){
  const itemId=randomUUID();app.db.prepare('INSERT INTO sale_items VALUES(?,?,?,?,?,?,?,?,?)').run(itemId,id,kind==='product'?b+'-product':null,kind,kind==='product'?'Nome histórico da pomada':'Corte histórico',q,value/q,0,value);
  const commissionId=randomUUID(),amount=Math.round(value*rate/10000);
  app.db.prepare("INSERT INTO commissions(id,business_id,sale_id,item_id,professional_id,professional_name,basis_cents,rate_bps,amount_cents,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,'pending',?)").run(commissionId,b,id,itemId,b+'-pro','Lucas',value,rate,amount,at);commissions.push(commissionId);
 }
 movement(b,id,'sale',total,date,method,at);return {id,commissions};
}
function refund(record,date){
 const s=app.db.prepare('SELECT * FROM sales WHERE id=?').get(record.id);
 movement(s.business_id,s.id,'refund',-s.total_cents,date,s.method);
 app.db.prepare("UPDATE sales SET status='refunded',refunded_at=?,refund_note='Devolução' WHERE id=?").run(date+'T12:00:00.000Z',s.id);
 app.db.prepare("UPDATE commissions SET status='void' WHERE sale_id=?").run(s.id);
}
function pay(record,at){
 const id=randomUUID(),amount=app.db.prepare('SELECT SUM(amount_cents) AS n FROM commissions WHERE sale_id=?').get(record.id).n;
 app.db.prepare('INSERT INTO commission_payouts VALUES(?,?,?,?,?,?,?,?,?)').run(id,'main','main-pro','Lucas',amount,'pix',at,'main-admin','Pago');
 app.db.prepare("UPDATE commissions SET status='paid',payout_id=? WHERE sale_id=?").run(id,record.id);
 movement('main',id,'commission',-amount,'2026-11-10','pix',at);
}
const report=(from='2026-11-01',to='2026-11-30')=>readReports(app.db,user,from,to);
async function request(route,session=admin){const res=await fetch(base+route,{headers:session?{Cookie:'invictus_session='+session.token}:{}});const body=await res.text();let data;try{data=JSON.parse(body);}catch{data=body;}return {status:res.status,data};}
before(async()=>{
 app=createApp({dbPath:':memory:'});tenant('main');tenant('other');
 admin=createSession(app.db,'main-admin');client=createSession(app.db,'main-client');professional=createSession(app.db,'main-professional');
 sale({date:'2026-10-20',products:1000});
 recordA=sale({date:'2026-10-31',products:5000,quantity:2,service:10000,rate:2000});
 // Override only this fixture's product rate to model the 10% product rule.
 app.db.prepare("UPDATE commissions SET amount_cents=500,rate_bps=1000 WHERE sale_id=? AND basis_cents=5000").run(recordA.id);
 recordB=sale({date:'2026-11-01',products:8000,quantity:2,service:2000,method:'pix',rate:1000});
 app.db.prepare("UPDATE commissions SET amount_cents=400,rate_bps=2000 WHERE sale_id=? AND basis_cents=2000").run(recordB.id);
 refund(recordA,'2026-11-05');pay(recordB,'2026-11-11T02:59:00.000Z');
 movement('main',null,'income',99000,'2026-11-01');movement('main',null,'supply',50000,'2026-11-01');movement('main',null,'expense',-3000,'2026-11-01');movement('main',null,'withdrawal',-5000,'2026-11-01');
 sale({business:'other',date:'2026-11-01',products:999000,method:'credit'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;
});
after(async()=>{await new Promise(r=>app.server.close(r));app.db.close();});

test('relatórios exigem login administrativo e mantêm implementação privada',async()=>{
 assert.equal((await request('/api/reports?from=2026-11-01&to=2026-11-30',null)).status,401);
 for(const session of [client,professional])assert.equal((await request('/api/reports?from=2026-11-01&to=2026-11-30',session)).status,403);
 assert.equal((await request('/reports.mjs')).status,404);
 assert.equal((await request('/reports-ui.js')).status,200);
 assert.equal((await request('/report-csv.mjs')).status,200);
 assert.throws(()=>readReports(app.db,{...user,role:'client'},'2026-11-01','2026-11-30'),/administrador/);
});
test('datas obrigatórias e reais, ordem e limite de período são validados',async()=>{
 for(const [from,to] of [[null,null],['2026-02-29','2026-03-01'],['2026-11-30','2026-11-01'],['0000-01-01','0000-01-02'],['2000-01-01','2026-11-01'],['2026-11-01\' OR 1=1','2026-11-30']])assert.throws(()=>report(from,to));
 assert.equal((await request('/api/reports?from=2026-02-30&to=2026-03-01')).status,400);
 assert.equal(reportPeriod('2024-02-29','2024-02-29').days,1);
});
test('faturamento usa recebimentos e estornos do período e não entradas, despesas ou comissões',()=>{
 const r=report();assert.equal(r.revenue.gross_cents,10000);assert.equal(r.revenue.refund_cents,15000);assert.equal(r.revenue.net_cents,-5000);
 assert.equal(r.revenue.sale_count,1);assert.equal(r.revenue.refund_count,1);assert.equal(r.revenue.average_ticket_cents,10000);
 assert.equal(r.methods.find(m=>m.method==='cash').net_cents,-15000);assert.equal(r.methods.find(m=>m.method==='pix').net_cents,10000);
 assert.equal(r.methods.some(m=>m.method==='credit'),false);
});
test('estorno em novembro não apaga o faturamento de outubro',()=>{
 const r=report('2026-10-01','2026-10-31');assert.equal(r.revenue.gross_cents,16000);assert.equal(r.revenue.refund_cents,0);assert.equal(r.revenue.net_cents,16000);
 const single=report('2026-11-05','2026-11-05');assert.equal(single.revenue.gross_cents,0);assert.equal(single.revenue.net_cents,-15000);assert.equal(single.revenue.average_ticket_cents,0);
});
test('produtos agrupam quantidade e valores fotografados na venda com devoluções do período',()=>{
 const r=report(),p=r.products[0];assert.equal(r.products.length,1);assert.equal(p.sold_quantity,2);assert.equal(p.returned_quantity,2);assert.equal(p.net_quantity,0);
 assert.equal(p.gross_cents,8000);assert.equal(p.refund_cents,5000);assert.equal(p.net_cents,3000);
 assert.equal(r.categories.find(c=>c.kind==='service').net_cents,-8000);
 assert.equal(r.categories.reduce((sum,c)=>sum+c.net_cents,0),r.revenue.net_cents);
});
test('comissões distinguem geração, anulação e pagamento de eventos em períodos diferentes',()=>{
 const r=report(),c=r.commissions[0];assert.equal(c.generated_cents,1200);assert.equal(c.voided_cents,2500);assert.equal(c.net_generated_cents,-1300);assert.equal(c.paid_cents,1200);assert.equal(c.pending_end_cents,100);
 assert.equal(r.commissionTotals.paid_cents,1200);assert.equal(r.commissions.length,1);
});
test('saldo no fim reconstrói o passado mesmo quando a comissão já foi paga ou anulada depois',()=>{
 assert.equal(report('2026-10-31','2026-10-31').commissionTotals.pending_end_cents,2600);
 assert.equal(report('2026-11-01','2026-11-01').commissionTotals.pending_end_cents,3800);
 assert.equal(report('2026-11-06','2026-11-06').commissionTotals.pending_end_cents,1300);
 assert.equal(report('2026-11-10','2026-11-10').commissionTotals.pending_end_cents,100);
});
test('datas inclusivas de comissão e pagamento seguem Fortaleza, não o dia UTC',()=>{
 assert.equal(report('2026-11-10','2026-11-10').commissionTotals.paid_cents,1200);
 assert.equal(report('2026-11-11','2026-11-11').commissionTotals.paid_cents,0);
 const entry=sale({date:'2027-01-31',products:3000,at:'2027-02-01T02:59:59.999Z'});
 sale({date:'2027-02-01',products:4000,at:'2027-02-01T03:00:00.000Z'});
 assert.equal(report('2027-01-31','2027-01-31').commissionTotals.generated_cents,300);
 assert.equal(report('2027-02-01','2027-02-01').commissionTotals.generated_cents,400);assert.ok(entry.id);
});
test('intervalos sem movimento retornam zeros e ainda mostram pendências anteriores quando existem',()=>{
 const empty=report('2020-01-01','2020-01-31');assert.equal(empty.revenue.net_cents,0);assert.equal(empty.products.length,0);assert.equal(empty.commissions.length,0);assert.equal(empty.buckets.length,31);assert.equal(empty.commissionTotals.pending_end_cents,0);
 const carry=report('2026-10-21','2026-10-21');assert.equal(carry.revenue.net_cents,0);assert.equal(carry.commissionTotals.pending_end_cents,100);
});
test('gráfico preenche dias sem movimento e agrupa meses para períodos longos sem perder os totais',()=>{
 const daily=report();assert.equal(daily.buckets.length,30);assert.equal(daily.buckets[1].net_cents,0);assert.equal(daily.buckets.reduce((s,b)=>s+b.net_cents,0),daily.revenue.net_cents);
 const monthly=report('2026-09-15','2026-11-10');assert.equal(monthly.period.group,'day');
 const annual=report('2026-01-01','2026-12-31');assert.equal(annual.period.group,'month');assert.equal(annual.buckets.length,12);assert.equal(annual.buckets[9].net_cents,16000);assert.equal(annual.buckets[10].net_cents,-5000);
});
test('relatório inclui todas as vendas e comissões, além dos limites das listas recentes',()=>{
 for(let i=0;i<205;i++)sale({date:'2025-03-01',products:100});
 const r=report('2025-03-01','2025-03-01');assert.equal(r.revenue.sale_count,205);assert.equal(r.revenue.net_cents,20500);assert.equal(r.products[0].sold_quantity,205);assert.equal(r.commissionTotals.generated_cents,2050);
});
test('consulta e exportação não escrevem dados nem auditoria e a API entrega o período solicitado',async()=>{
 const before=app.db.prepare('SELECT total_changes() AS n').get().n;
 const r=await request('/api/reports?from=2026-11-05&to=2026-11-05');assert.equal(r.status,200);assert.equal(r.data.period.from,'2026-11-05');assert.equal(r.data.revenue.net_cents,-15000);
 reportCSV(r.data,'revenue');assert.equal(app.db.prepare('SELECT total_changes() AS n').get().n,before);
});
test('CSV usa UTF-8, separador brasileiro, valores em reais e protege fórmulas em nomes',()=>{
 const r=structuredClone(report());r.products[0].name='=HYPERLINK("https://example.test";"teste")';r.products[0].sku='+SUM(1;2)';r.commissions[0].name='\t@SUM(1;2)';
 const products=reportCSV(r,'products');assert.ok(products.startsWith('\ufeff'));assert.ok(products.includes('"\'=HYPERLINK(""https://example.test"";""teste"")"'));assert.ok(products.includes('"\'+SUM(1;2)"'));assert.ok(products.includes('80,00;50,00;30,00'));
 assert.ok(reportCSV(r,'commissions').includes("'\t@SUM"));assert.ok(reportCSV(r,'revenue').includes('-50,00'));assert.throws(()=>reportCSV(r,'unknown'));
});
