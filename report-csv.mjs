const amount=cents=>({cents});
function cell(value){
 if(typeof value==='number')return String(value).replace('.',',');
 if(value&&typeof value==='object'&&Number.isSafeInteger(value.cents))return (value.cents/100).toFixed(2).replace('.',',');
 let text=String(value??'');
 // Spreadsheet applications must not interpret user-supplied names as formulas.
 if(/^[\s]*[=+@-]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
export function reportCSV(report,kind){
 const r=report,rows=[['INVICTUS BEAUTY · RELATÓRIOS'],['Início',r.period.from,'Fim',r.period.to],['Fuso',r.timezone,'Gerado em',r.generated_at],[]];
 if(kind==='revenue'){
  rows.push(['Faturamento por recebimento'],['Indicador','Valor (R$)'],['Recebimentos brutos',amount(r.revenue.gross_cents)],['Estornos no período',amount(r.revenue.refund_cents)],['Faturamento líquido',amount(r.revenue.net_cents)],['Ticket médio bruto',amount(r.revenue.average_ticket_cents)],[],['Vendas recebidas',r.revenue.sale_count],['Estornos registrados',r.revenue.refund_count],[],[r.period.group==='day'?'Dia':'Mês','Recebimentos (R$)','Estornos (R$)','Líquido (R$)','Vendas','Estornos']);
  for(const b of r.buckets)rows.push([b.bucket,amount(b.gross_cents),amount(b.refund_cents),amount(b.net_cents),b.sale_count,b.refund_count]);
  rows.push([],['Forma','Recebimentos (R$)','Estornos (R$)','Líquido (R$)']);
  const names={cash:'Dinheiro',pix:'Pix',debit:'Débito',credit:'Crédito'};
  for(const m of r.methods)rows.push([names[m.method]||m.method,amount(m.gross_cents),amount(m.refund_cents),amount(m.net_cents)]);
 }else if(kind==='products'){
  rows.push(['Vendas de produtos'],['Código','Produto','Unidades vendidas','Unidades devolvidas','Unidades líquidas','Bruto (R$)','Estornos (R$)','Líquido (R$)']);
  for(const p of r.products)rows.push([p.sku,p.name,p.sold_quantity,p.returned_quantity,p.net_quantity,amount(p.gross_cents),amount(p.refund_cents),amount(p.net_cents)]);
  const t=r.categories.find(c=>c.kind==='product');if(t)rows.push(['TOTAL','',t.sold_quantity,t.returned_quantity,t.net_quantity,amount(t.gross_cents),amount(t.refund_cents),amount(t.net_cents)]);
 }else if(kind==='commissions'){
  rows.push(['Comissões por profissional'],['Profissional','Geradas (R$)','Anuladas (R$)','Geração líquida (R$)','Pagas no período (R$)','Saldo a pagar no fim (R$)']);
  for(const c of [...r.commissions,{name:'TOTAL',...r.commissionTotals}])rows.push([c.name,amount(c.generated_cents),amount(c.voided_cents),amount(c.net_generated_cents),amount(c.paid_cents),amount(c.pending_end_cents)]);
  rows.push([],['Saldo no fim inclui comissões anteriores ainda não pagas nessa data. Pagamentos podem quitar comissões de períodos anteriores.']);
 }else throw Error('Tipo de relatório inválido.');
 return '\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
