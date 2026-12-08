import {randomUUID,createHash} from 'node:crypto';
import {transaction,readState,audit} from './database.mjs';
import {fail,text} from './validation.mjs';
import {localDate} from './domain.mjs';

const methods=['cash','pix','debit','credit'];
const int=(n,label,min=0,max=100000000)=>{if(!Number.isSafeInteger(n)||n<min||n>max)fail('Informe '+label+' válido.');return n;};
const method=(value,allowed=methods)=>{if(!allowed.includes(value))fail('Forma de pagamento inválida.');return value;};
const note=input=>text(input,'descrição',300);
const id=value=>text(value,'identificador',80);
const now=()=>new Date().toISOString();
const row=(db,table,businessId,key)=>{const r=db.prepare('SELECT * FROM '+table+' WHERE id=? AND business_id=?').get(id(key),businessId);if(!r)fail('Registro não encontrado.',404);return r;};
function entity(db,table,businessId,key){return JSON.parse(row(db,table,businessId,key).data);}
function openRegister(db,businessId){const r=db.prepare('SELECT * FROM cash_sessions WHERE business_id=? AND closed_at IS NULL').get(businessId);if(!r)fail('Abra o caixa antes de registrar esta operação.',409);return r;}
function registerBalance(db,r){return r.opening_cents+db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS total FROM cash_movements WHERE session_id=? AND business_id=? AND method='cash'").get(r.id,r.business_id).total;}
function movement(db,u,r,kind,payment,amount,description,reference=null){
 if(payment==='cash'&&registerBalance(db,r)+amount<0)fail('Dinheiro insuficiente no caixa. Confira o saldo ou faça um suprimento.',409);
 db.prepare('INSERT INTO cash_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),u.business_id,r.id,kind,payment,amount,description,reference,now(),localDate(),u.id);
}
function stock(db,u,p,delta,reason,saleId=null){
 const balance=p.stock+delta;if(balance<0||balance>1000000)fail('Estoque insuficiente ou acima do limite para '+p.name+'.',409);
 db.prepare('UPDATE products SET stock=?,version=version+1 WHERE id=? AND business_id=?').run(balance,p.id,u.business_id);
 db.prepare('INSERT INTO stock_movements VALUES(?,?,?,?,?,?,?,?,?)').run(randomUUID(),u.business_id,p.id,delta,balance,reason,saleId,now(),u.id);
}
export function assertUnsettled(db,businessId,appointmentId){
 if(db.prepare("SELECT id FROM sales WHERE business_id=? AND appointment_id=? AND status='completed'").get(businessId,appointmentId))fail('Este atendimento já foi recebido. Estorne a venda no caixa antes de cancelar ou remarcar.',409);
}
export function commerceCommand(db,u,action,input){
 if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);
 const requestId=text(input.requestId,'identificador da operação',80);
 if(!/^[a-zA-Z0-9_-]{16,80}$/.test(requestId))fail('Identificador da operação inválido.');
 const fingerprint=createHash('sha256').update(JSON.stringify({user:u.id,action,input})).digest('hex');
 return transaction(db,()=>{
  const previous=db.prepare('SELECT * FROM commerce_requests WHERE business_id=? AND request_id=?').get(u.business_id,requestId);
  if(previous){if(previous.fingerprint!==fingerprint)fail('Esta operação já foi usada com outros dados.',409);return JSON.parse(previous.result);}
  const result=execute(db,u,action,input);
  audit(db,u,'commerce_'+action,result.id||'');
  db.prepare('INSERT INTO commerce_requests VALUES(?,?,?,?)').run(u.business_id,requestId,fingerprint,JSON.stringify(result));
  return result;
 });
}
function execute(db,u,action,input){
 const businessId=u.business_id;
 if(action==='product-save'){
  const productId=input.id?id(input.id):randomUUID(),old=input.id?row(db,'products',businessId,productId):null;
  if(old&&input.version!==old.version)fail('Produto alterado por outro acesso. Atualize e tente novamente.',409);
  const name=text(input.name,'nome do produto',100),sku=text(input.sku,'código do produto',60).toUpperCase();
  const price=int(input.priceCents,'preço em centavos'),cost=int(input.costCents,'custo em centavos'),minimum=int(input.minimum,'estoque mínimo',0,1000000);
  if(typeof input.active!=='boolean')fail('Situação do produto inválida.');
  if(db.prepare('SELECT id FROM products WHERE business_id=? AND sku=? AND id!=?').get(businessId,sku,productId))fail('Este código já está em uso.',409);
  if(old)db.prepare('UPDATE products SET name=?,sku=?,price_cents=?,cost_cents=?,minimum=?,active=?,version=version+1 WHERE id=? AND business_id=?').run(name,sku,price,cost,minimum,input.active?1:0,productId,businessId);
  else{
   db.prepare('INSERT INTO products(id,business_id,name,sku,price_cents,cost_cents,stock,minimum,active) VALUES(?,?,?,?,?,?,0,?,?)').run(productId,businessId,name,sku,price,cost,minimum,input.active?1:0);
   const initial=int(input.initialStock??0,'estoque inicial',0,1000000);if(initial)stock(db,u,row(db,'products',businessId,productId),initial,'Estoque inicial');
  }return {id:productId};
 }
 if(action==='stock-adjust'){
  const p=row(db,'products',businessId,input.id);if(input.version!==p.version)fail('Estoque alterado por outro acesso. Atualize e tente novamente.',409);
  const delta=int(input.delta,'quantidade',-1000000,1000000);if(!delta)fail('Informe uma quantidade diferente de zero.');stock(db,u,p,delta,note(input.reason));return {id:p.id};
 }
 if(action==='register-open'){
  if(db.prepare('SELECT id FROM cash_sessions WHERE business_id=? AND closed_at IS NULL').get(businessId))fail('Já existe um caixa aberto.',409);
  const registerId=randomUUID();db.prepare('INSERT INTO cash_sessions(id,business_id,opened_at,opened_by,opening_cents,note) VALUES(?,?,?,?,?,?)').run(registerId,businessId,now(),u.id,int(input.openingCents,'fundo de abertura'),text(input.note||'','observação',300,false));return {id:registerId};
 }
 if(action==='register-close'){
  const r=openRegister(db,businessId);if(input.id!==r.id)fail('Este caixa não está mais aberto.',409);
  const expected=registerBalance(db,r);if(input.expectedCents!==expected)fail('O saldo mudou. Atualize e confira novamente.',409);
  const counted=int(input.countedCents,'dinheiro contado'),difference=counted-expected,reason=text(input.note||'','observação',300,Boolean(difference));
  db.prepare('UPDATE cash_sessions SET closed_at=?,closed_by=?,counted_cents=?,expected_cents=?,difference_cents=?,note=? WHERE id=? AND business_id=?').run(now(),u.id,counted,expected,difference,reason,r.id,businessId);return {id:r.id};
 }
 if(action==='cash-move'){
  const r=openRegister(db,businessId),kind=input.kind;if(!['income','expense','supply','withdrawal'].includes(kind))fail('Tipo de movimentação inválido.');
  const payment=method(input.method,['cash','pix','debit','credit']);if(['supply','withdrawal'].includes(kind)&&payment!=='cash')fail('Suprimento e sangria usam dinheiro.');
  const amount=int(input.amountCents,'valor em centavos',1),description=note(input.description);
  movement(db,u,r,kind,payment,amount*(['expense','withdrawal'].includes(kind)?-1:1),description);return {id:r.id};
 }
 if(action==='rule-save'){
  const pro=entity(db,'professionals',businessId,input.professionalId),old=db.prepare('SELECT * FROM commission_rules WHERE business_id=? AND professional_id=?').get(businessId,pro.id);
  if((old?.version||0)!==input.version)fail('Regra alterada por outro acesso. Atualize e tente novamente.',409);
  const service=int(input.serviceBps,'percentual de serviços',0,10000),product=int(input.productBps,'percentual de produtos',0,10000);
  db.prepare('INSERT INTO commission_rules VALUES(?,?,?,?,1) ON CONFLICT(business_id,professional_id) DO UPDATE SET service_bps=excluded.service_bps,product_bps=excluded.product_bps,version=commission_rules.version+1').run(businessId,pro.id,service,product);return {id:pro.id};
 }
 if(action==='sale-create')return createSale(db,u,input);
 if(action==='sale-refund'){
  const r=openRegister(db,businessId),s=row(db,'sales',businessId,input.id),reason=note(input.reason);
  if(db.prepare("SELECT id FROM fiscal_documents WHERE business_id=? AND sale_id=? AND environment='production' AND status NOT IN ('draft','rejected','cancelled','void')").get(businessId,s.id))fail('A venda possui documento fiscal ativo ou incerto. Cancele ou consulte o documento fiscal antes do estorno.',409);
  if(s.status!=='completed')fail('Esta venda já foi estornada.',409);
  if(db.prepare("SELECT id FROM commissions WHERE sale_id=? AND business_id=? AND status='paid'").get(s.id,businessId))fail('A venda tem comissão já paga. O estorno precisa ser conciliado antes com o profissional.',409);
  movement(db,u,r,'refund',s.method,-s.total_cents,'Estorno: '+reason,s.id);
  for(const item of db.prepare("SELECT * FROM sale_items WHERE sale_id=? AND kind='product'").all(s.id))stock(db,u,row(db,'products',businessId,item.product_id),item.quantity,'Estorno de venda',s.id);
  db.prepare("UPDATE sales SET status='refunded',refunded_at=?,refund_note=? WHERE id=? AND business_id=?").run(now(),reason,s.id,businessId);
  db.prepare("UPDATE commissions SET status='void' WHERE sale_id=? AND business_id=? AND status='pending'").run(s.id,businessId);return {id:s.id};
 }
 if(action==='commission-pay'){
  const r=openRegister(db,businessId),pro=entity(db,'professionals',businessId,input.professionalId),payment=method(input.method,['cash','pix']);
  if(!Array.isArray(input.ids)||!input.ids.length||input.ids.length>500||new Set(input.ids).size!==input.ids.length)fail('Selecione comissões válidas.');
  const entries=input.ids.map(key=>row(db,'commissions',businessId,key));
  if(entries.some(c=>c.professional_id!==pro.id||c.status!=='pending'))fail('Uma comissão já foi paga, estornada ou pertence a outro profissional.',409);
  const amount=entries.reduce((sum,c)=>sum+c.amount_cents,0),payoutId=randomUUID(),description=note(input.note);
  db.prepare('INSERT INTO commission_payouts VALUES(?,?,?,?,?,?,?,?,?)').run(payoutId,businessId,pro.id,pro.name,amount,payment,now(),u.id,description);
  movement(db,u,r,'commission',payment,-amount,'Comissões: '+pro.name,payoutId);
  for(const c of entries)db.prepare("UPDATE commissions SET status='paid',payout_id=? WHERE id=? AND business_id=? AND status='pending'").run(payoutId,c.id,businessId);
  return {id:payoutId,totalCents:amount};
 }
 fail('Operação não encontrada.',404);
}
function createSale(db,u,input){
 const businessId=u.business_id,r=openRegister(db,businessId),payment=method(input.method),items=[];
 let appointment=null,pro=null,client=null;
 if(input.appointmentId){
  appointment=row(db,'appointments',businessId,input.appointmentId);assertUnsettled(db,businessId,appointment.id);
  if(appointment.status==='cancelled'||appointment.date>localDate())fail('Receba somente atendimentos não cancelados, de hoje ou de dias anteriores.',409);
  pro=entity(db,'professionals',businessId,appointment.professionalId);client=entity(db,'clients',businessId,appointment.clientId);
  const service=entity(db,'services',businessId,appointment.serviceId),value=int(Math.round(appointment.price*100),'valor do atendimento');
  items.push({kind:'service',productId:null,name:service.name,quantity:1,unit:value,cost:0,total:value});
 }else{
  if(input.professionalId)pro=entity(db,'professionals',businessId,input.professionalId);
  if(pro?.status==='inactive')fail('Escolha um profissional ativo.');
  if(input.clientId)client=entity(db,'clients',businessId,input.clientId);
 }
 if(!Array.isArray(input.items)||input.items.length>50)fail('Lista de produtos inválida.');
 const seen=new Set();
 for(const line of input.items){
  if(!line||typeof line!=='object')fail('Produto inválido.');
  const p=row(db,'products',businessId,line.productId),quantity=int(line.quantity,'quantidade',1,10000);
  if(!p.active)fail('O produto '+p.name+' está inativo.',409);
  if(seen.has(p.id))fail('Agrupe a quantidade do mesmo produto em uma linha.');seen.add(p.id);
  if(p.stock<quantity)fail('Estoque insuficiente para '+p.name+'.',409);
  const total=int(p.price_cents*quantity,'total do produto');items.push({kind:'product',productId:p.id,name:p.name,quantity,unit:p.price_cents,cost:p.cost_cents,total,product:p});
 }
 const total=int(items.reduce((sum,item)=>sum+item.total,0),'total da venda',1);
 if(input.expectedTotalCents!==total)fail('Os preços mudaram. Atualize e confira o total antes de receber.',409);
 const saleId=randomUUID(),at=now();
 db.prepare('INSERT INTO sales(id,business_id,session_id,appointment_id,client_id,professional_id,client_name,professional_name,total_cents,method,status,created_at,business_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,\'completed\',?,?,?)').run(saleId,businessId,r.id,appointment?.id||null,client?.id||null,pro?.id||null,client?.name||'Consumidor final',pro?.name||'',total,payment,at,localDate(),u.id);
 const rule=pro?db.prepare('SELECT * FROM commission_rules WHERE business_id=? AND professional_id=?').get(businessId,pro.id):null;
 for(const item of items){
  const itemId=randomUUID();db.prepare('INSERT INTO sale_items VALUES(?,?,?,?,?,?,?,?,?)').run(itemId,saleId,item.productId,item.kind,item.name,item.quantity,item.unit,item.cost,item.total);
  if(item.kind==='product')stock(db,u,item.product,-item.quantity,'Venda',saleId);
  const rate=rule?(item.kind==='service'?rule.service_bps:rule.product_bps):0,amount=Math.round(item.total*rate/10000);
  if(amount)db.prepare("INSERT INTO commissions(id,business_id,sale_id,item_id,professional_id,professional_name,basis_cents,rate_bps,amount_cents,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,'pending',?)").run(randomUUID(),businessId,saleId,itemId,pro.id,pro.name,item.total,rate,amount,at);
 }
 movement(db,u,r,'sale',payment,total,'Venda '+saleId.slice(0,8)+(appointment?' · atendimento':''),saleId);
 return {id:saleId,totalCents:total};
}
export function readCommerce(db,u){
 if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);
 const b=u.business_id;
 // A read transaction keeps financial totals and lists on the same SQLite snapshot.
 db.exec('BEGIN');try{
  const products=db.prepare('SELECT * FROM products WHERE business_id=? ORDER BY active DESC,name').all(b);
  const registers=db.prepare('SELECT * FROM cash_sessions WHERE business_id=? ORDER BY opened_at DESC LIMIT 30').all(b);
  const current=db.prepare('SELECT * FROM cash_sessions WHERE business_id=? AND closed_at IS NULL').get(b)||null;
  if(current)current.cash_cents=registerBalance(db,current);
  const movements=current?db.prepare('SELECT * FROM cash_movements WHERE session_id=? AND business_id=? ORDER BY rowid DESC').all(current.id,b):[];
  const sales=db.prepare('SELECT * FROM sales WHERE business_id=? ORDER BY rowid DESC LIMIT 100').all(b);
  for(const s of sales)s.items=db.prepare('SELECT * FROM sale_items WHERE sale_id=? ORDER BY rowid').all(s.id);
  const commissions=db.prepare('SELECT c.*,i.name AS item_name FROM commissions c JOIN sale_items i ON i.id=c.item_id WHERE c.business_id=? ORDER BY c.rowid DESC LIMIT 200').all(b);
  const balances=db.prepare("SELECT professional_id,professional_name,SUM(CASE WHEN status='pending' THEN amount_cents ELSE 0 END) AS pending_cents,SUM(CASE WHEN status='paid' THEN amount_cents ELSE 0 END) AS paid_cents FROM commissions WHERE business_id=? GROUP BY professional_id,professional_name").all(b);
  const today=localDate(),end=new Date(today+'T12:00:00Z');
  const days=Array.from({length:7},(_,i)=>{const d=new Date(end);d.setUTCDate(d.getUTCDate()-6+i);const key=d.toISOString().slice(0,10);const value=db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS cents FROM cash_movements WHERE business_id=? AND business_date=? AND kind IN ('sale','refund')").get(b,key).cents;return {date:key,cents:value};});
  const productSales=db.prepare("SELECT i.name,i.quantity,i.total_cents,s.created_at FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.business_id=? AND s.status='completed' AND i.kind='product' ORDER BY s.rowid DESC,i.rowid DESC LIMIT 4").all(b);
  const unsettled=readState(db,b).appointments.filter(a=>a.status!=='cancelled'&&a.date<=today&&!db.prepare("SELECT id FROM sales WHERE business_id=? AND appointment_id=? AND status='completed'").get(b,a.id)).map(a=>a.id);
  const result={products,registers,current,movements,sales,commissions,balances,days,productSales,unsettled,
   rules:db.prepare('SELECT * FROM commission_rules WHERE business_id=?').all(b),
   payouts:db.prepare('SELECT * FROM commission_payouts WHERE business_id=? ORDER BY rowid DESC LIMIT 100').all(b),
   stockMovements:db.prepare('SELECT m.*,p.name FROM stock_movements m JOIN products p ON p.id=m.product_id WHERE m.business_id=? ORDER BY m.rowid DESC LIMIT 100').all(b)};
  db.exec('COMMIT');return result;
 }catch(error){db.exec('ROLLBACK');throw error;}
}
