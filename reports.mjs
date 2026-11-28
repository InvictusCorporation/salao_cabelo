import {fail,validDate} from './validation.mjs';

export function reportPeriod(from,to){
 if(!validDate(from)||!validDate(to)||from.startsWith('0000')||to.startsWith('0000')||from>to)fail('Informe datas válidas, com início até o fim do período.');
 const days=Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000)+1;
 if(days>3660)fail('Selecione um período de até 3.660 dias.');
 return {from,to,days,group:days<=62?'day':'month'};
}

// Cash movements are the source of revenue. A later refund belongs to its own
// business date, rather than deleting the receipt from an earlier report.
const revenueCTE=`WITH events AS (
 SELECT m.* FROM cash_movements m JOIN sales s ON s.id=m.reference_id AND s.business_id=m.business_id
 WHERE m.business_id=? AND m.business_date BETWEEN ? AND ? AND m.kind IN ('sale','refund')
) `;
const sums=`COALESCE(SUM(CASE WHEN kind='sale' THEN amount_cents ELSE 0 END),0) AS gross_cents,
 COALESCE(-SUM(CASE WHEN kind='refund' THEN amount_cents ELSE 0 END),0) AS refund_cents,
 COALESCE(SUM(amount_cents),0) AS net_cents,
 COALESCE(SUM(CASE WHEN kind='sale' THEN 1 ELSE 0 END),0) AS sale_count,
 COALESCE(SUM(CASE WHEN kind='refund' THEN 1 ELSE 0 END),0) AS refund_count`;
const itemSums=`SUM(CASE WHEN e.kind='sale' THEN i.quantity ELSE 0 END) AS sold_quantity,
 SUM(CASE WHEN e.kind='refund' THEN i.quantity ELSE 0 END) AS returned_quantity,
 SUM(CASE WHEN e.kind='sale' THEN i.quantity ELSE -i.quantity END) AS net_quantity,
 SUM(CASE WHEN e.kind='sale' THEN i.total_cents ELSE 0 END) AS gross_cents,
 SUM(CASE WHEN e.kind='refund' THEN i.total_cents ELSE 0 END) AS refund_cents,
 SUM(CASE WHEN e.kind='sale' THEN i.total_cents ELSE -i.total_cents END) AS net_cents`;

export function readReports(db,user,from,to){
 if(user.role!=='admin')fail('Acesso exclusivo do administrador.',403);
 const period=reportPeriod(from,to),b=user.business_id,args=[b,from,to];
 db.exec('BEGIN');try{
  const revenue=db.prepare(revenueCTE+'SELECT '+sums+' FROM events').get(...args);
  revenue.average_ticket_cents=revenue.sale_count?Math.round(revenue.gross_cents/revenue.sale_count):0;
  const methods=db.prepare(revenueCTE+'SELECT method,'+sums+' FROM events GROUP BY method ORDER BY method').all(...args);
  const categories=db.prepare(revenueCTE+'SELECT i.kind,'+itemSums+' FROM events e JOIN sale_items i ON i.sale_id=e.reference_id GROUP BY i.kind').all(...args);
  const products=db.prepare(revenueCTE+`SELECT p.id,p.name,p.sku,${itemSums} FROM events e
   JOIN sale_items i ON i.sale_id=e.reference_id AND i.kind='product'
   JOIN products p ON p.id=i.product_id AND p.business_id=e.business_id
   GROUP BY p.id ORDER BY net_cents DESC,p.name,p.id`).all(...args);
  const length=period.group==='day'?10:7;
  const aggregated=db.prepare(revenueCTE+'SELECT substr(business_date,1,'+length+') AS bucket,'+sums+' FROM events GROUP BY bucket').all(...args);
  const byBucket=new Map(aggregated.map(row=>[row.bucket,row])),buckets=[];
  // Calendar arithmetic uses UTC only to iterate civil dates; financial dates
  // and commission timestamps are consistently interpreted in Fortaleza.
  const cursor=new Date(from+'T12:00:00Z'),last=new Date(to+'T12:00:00Z');
  if(period.group==='month')cursor.setUTCDate(1);
  while(cursor<=last){
   const key=cursor.toISOString().slice(0,length);
   buckets.push(byBucket.get(key)||{bucket:key,gross_cents:0,refund_cents:0,net_cents:0,sale_count:0,refund_count:0});
   if(period.group==='day')cursor.setUTCDate(cursor.getUTCDate()+1);else cursor.setUTCMonth(cursor.getUTCMonth()+1);
  }
  const earned=db.prepare(`SELECT professional_id,SUM(amount_cents) AS amount FROM commissions
   WHERE business_id=? AND date(created_at,'-3 hours') BETWEEN ? AND ? GROUP BY professional_id`).all(...args);
  const voided=db.prepare(`SELECT c.professional_id,SUM(c.amount_cents) AS amount FROM commissions c
   WHERE c.business_id=? AND EXISTS(SELECT 1 FROM cash_movements m WHERE m.business_id=c.business_id AND m.reference_id=c.sale_id AND m.kind='refund' AND m.business_date BETWEEN ? AND ?)
   GROUP BY c.professional_id`).all(...args);
  const paid=db.prepare(`SELECT professional_id,SUM(total_cents) AS amount FROM commission_payouts
   WHERE business_id=? AND date(created_at,'-3 hours') BETWEEN ? AND ? GROUP BY professional_id`).all(...args);
  const pending=db.prepare(`SELECT c.professional_id,SUM(c.amount_cents) AS amount FROM commissions c
   LEFT JOIN commission_payouts p ON p.id=c.payout_id AND p.business_id=c.business_id
   WHERE c.business_id=? AND date(c.created_at,'-3 hours')<=?
   AND (p.id IS NULL OR date(p.created_at,'-3 hours')>?)
   AND NOT EXISTS(SELECT 1 FROM cash_movements m WHERE m.business_id=c.business_id AND m.reference_id=c.sale_id AND m.kind='refund' AND m.business_date<=?)
   GROUP BY c.professional_id`).all(b,to,to,to);
  const names=new Map(db.prepare('SELECT id,data FROM professionals WHERE business_id=?').all(b).map(p=>[p.id,JSON.parse(p.data).name]));
  const commissionMap=new Map();
  for(const [rows,key] of [[earned,'generated_cents'],[voided,'voided_cents'],[paid,'paid_cents'],[pending,'pending_end_cents']])for(const r of rows){
   if(!commissionMap.has(r.professional_id))commissionMap.set(r.professional_id,{professional_id:r.professional_id,name:names.get(r.professional_id)||'Profissional',generated_cents:0,voided_cents:0,paid_cents:0,pending_end_cents:0});
   commissionMap.get(r.professional_id)[key]+=r.amount;
  }
  const commissions=[...commissionMap.values()].map(r=>({...r,net_generated_cents:r.generated_cents-r.voided_cents})).sort((a,b)=>b.net_generated_cents-a.net_generated_cents||a.name.localeCompare(b.name,'pt-BR')||a.professional_id.localeCompare(b.professional_id));
  const commissionTotals=commissions.reduce((s,r)=>{for(const k of Object.keys(s))s[k]+=r[k];return s;},{generated_cents:0,voided_cents:0,net_generated_cents:0,paid_cents:0,pending_end_cents:0});
  const result={period,generated_at:new Date().toISOString(),timezone:'America/Fortaleza',revenue,methods,categories,products,buckets,commissions,commissionTotals};
  db.exec('COMMIT');return result;
 }catch(error){db.exec('ROLLBACK');throw error;}
}
