import {reportCSV} from './report-csv.mjs';

export function createReportsUI(ctx){
 const {esc,icon,money,empty,localDate,api}=ctx;
 let from=localDate().slice(0,8)+'01',to=localDate(),last=null,owner=null,sequence=0;
 const cash=cents=>money(cents/100),dateLabel=d=>d.split('-').reverse().join('/');
 const table=(headers,rows,footer='')=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody>'+footer+'</table></div>';
 const cells=values=>values.map(v=>'<td>'+v+'</td>').join('');
 const signed=cents=>'<span class="'+(cents<0?'negative':'positive')+'">'+cash(cents)+'</span>';
 const exportButton=kind=>'<button type="button" class="btn small" data-report-export="'+kind+'">'+icon('export')+' Exportar CSV</button>';
 const panel=(title,i,body,action='')=>'<section class="panel report-panel"><div class="panel-head"><div class="panel-title">'+icon(i)+'<h2>'+title+'</h2></div>'+action+'</div>'+body+'</section>';
 function reset(){last=null;owner=null;sequence++;from=localDate().slice(0,8)+'01';to=localDate();}
 function render(){
  if(owner!==ctx.userId()){last=null;owner=ctx.userId();}
  return '<section class="panel report-filters"><form id="report-filters"><div class="report-period-heading"><span class="eyebrow">ENCONTRE OS NÚMEROS DO SEU NEGÓCIO</span><h2>Qual período você quer analisar?</h2></div><div class="report-date-fields"><label class="field">Data inicial<input type="date" name="from" value="'+esc(from)+'" required></label><label class="field">Data final<input type="date" name="to" value="'+esc(to)+'" required></label><button class="btn primary" type="submit">'+icon('reports')+' Aplicar período</button></div><div class="report-presets" aria-label="Períodos rápidos">'+[['today','Hoje'],['week','Últimos 7 dias'],['month','Este mês'],['previous','Mês passado'],['year','Este ano']].map(([key,label])=>'<button class="btn small" type="button" data-report-preset="'+key+'">'+label+'</button>').join('')+'</div></form></section><div id="report-results" class="report-results" aria-live="polite">'+(last?results(last):'<section class="panel report-loading">Consultando os registros do período…</section>')+'</div>';
 }
 function chart(r){
  if(!r.revenue.sale_count&&!r.revenue.refund_count)return empty('Nenhum recebimento neste período','Vendas e estornos registrados no caixa aparecerão aqui.');
  const values=r.buckets.map(b=>b.net_cents),max=Math.max(...values,100),min=Math.min(...values,0),y=v=>190-(v-min)/(max-min)*145,zero=y(0);
  const count=r.buckets.length,x=i=>80+i*700/Math.max(1,count-1),points=r.buckets.map((b,i)=>[x(i),y(b.net_cents)]);
  const label=b=>r.period.group==='day'?b.slice(8,10)+'/'+b.slice(5,7):b.slice(5,7)+'/'+b.slice(0,4);
  const step=Math.max(1,Math.ceil((count-1)/6));
  return '<div class="report-chart-scroll"><svg class="report-chart" viewBox="0 0 820 240" role="img" aria-label="Faturamento líquido '+(r.period.group==='day'?'por dia':'por mês')+' do período selecionado"><defs><linearGradient id="report-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d5a15b" stop-opacity=".4"/><stop offset="1" stop-color="#d5a15b" stop-opacity=".02"/></linearGradient></defs>'+[0,1,2,3].map(i=>{const v=max-(max-min)*i/3;return '<line class="chart-grid" x1="80" x2="780" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="68" y="'+(y(v)+4)+'" text-anchor="end">'+esc(new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(v/100))+'</text>';}).join('')+'<line class="chart-zero" x1="80" x2="780" y1="'+zero+'" y2="'+zero+'"/><polygon points="80,'+zero+' '+points.map(p=>p.join(',')).join(' ')+' '+x(count-1)+','+zero+'" fill="url(#report-area)"/><polyline class="chart-line" points="'+points.map(p=>p.join(',')).join(' ')+'"/>'+points.map(([px,py],i)=>'<circle cx="'+px+'" cy="'+py+'" r="'+(count>62?2:3.5)+'"><title>'+label(r.buckets[i].bucket)+': '+cash(values[i])+'</title></circle>'+((i%step===0||i===count-1)?'<text x="'+px+'" y="221" text-anchor="middle">'+label(r.buckets[i].bucket)+'</text>':'')).join('')+'<text x="12" y="22">R$</text></svg></div>';
 }
 function results(r){
  const rev=r.revenue,ct=r.commissionTotals,product=r.categories.find(c=>c.kind==='product'),service=r.categories.find(c=>c.kind==='service');
  const metrics=[[rev.net_cents,'Faturamento líquido','cash','Recebimentos menos estornos'],[rev.gross_cents,'Recebimentos brutos','store',rev.sale_count+' venda(s) recebida(s)'],[rev.refund_cents,'Estornos no período','refund',rev.refund_count+' estorno(s) registrado(s)'],[ct.paid_cents,'Comissões pagas','coins','Pagamentos registrados no período']];
  const productRows=r.products.map(p=>'<tr>'+cells(['<strong>'+esc(p.name)+'</strong><br><span class="subtle">'+esc(p.sku)+'</span>',p.sold_quantity,p.returned_quantity,p.net_quantity,cash(p.gross_cents),cash(p.refund_cents),signed(p.net_cents)])+'</tr>');
  const productFooter=product?'<tfoot><tr>'+cells(['Total',product.sold_quantity,product.returned_quantity,product.net_quantity,cash(product.gross_cents),cash(product.refund_cents),signed(product.net_cents)])+'</tr></tfoot>':'';
  const commissionRows=r.commissions.map(c=>'<tr>'+cells(['<strong>'+esc(c.name)+'</strong>',cash(c.generated_cents),cash(c.voided_cents),signed(c.net_generated_cents),cash(c.paid_cents),cash(c.pending_end_cents)])+'</tr>');
  const commissionFooter='<tfoot><tr>'+cells(['Total',cash(ct.generated_cents),cash(ct.voided_cents),signed(ct.net_generated_cents),cash(ct.paid_cents),cash(ct.pending_end_cents)])+'</tr></tfoot>';
  const names={cash:'Dinheiro',pix:'Pix',debit:'Débito',credit:'Crédito'};
  return '<div class="report-applied"><div>'+icon('calendar')+'<strong>'+dateLabel(r.period.from)+' a '+dateLabel(r.period.to)+'</strong><span>'+r.period.days+' dia(s) · Fortaleza</span></div><small>Atualizado em '+new Date(r.generated_at).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short'})+'</small></div><div class="stats report-stats">'+metrics.map(([value,label,i,detail])=>'<div class="stat"><span class="stat-icon">'+icon(i)+'</span><div><p>'+label+'</p><strong class="'+(value<0?'negative':'')+'">'+cash(value)+'</strong><small>'+detail+'</small></div></div>').join('')+'</div>'+
   '<div class="report-chart-grid">'+panel('Evolução do faturamento','reports',chart(r)+'<p class="report-footnote">Agrupamento '+(r.period.group==='day'?'diário':'mensal')+'. Valores registrados no caixa na data do recebimento ou estorno.</p>',exportButton('revenue'))+
   panel('Composição dos recebimentos','store','<div class="report-breakdown">'+[['Serviços líquidos',service?.net_cents||0,'scissors'],['Produtos líquidos',product?.net_cents||0,'box'],['Ticket médio bruto',rev.average_ticket_cents,'cash']].map(([label,value,i])=>'<div>'+icon(i)+'<span>'+label+'</span><strong>'+cash(value)+'</strong></div>').join('')+'</div><p class="report-footnote">O ticket médio divide os recebimentos brutos pela quantidade de vendas. Uma venda pode reunir serviço e produtos.</p>')+'</div>'+
   panel('Recebimentos por forma de pagamento','cash',r.methods.length?table(['Forma','Vendas','Bruto','Estornos','Líquido'],r.methods.map(m=>'<tr>'+cells([names[m.method]||esc(m.method),m.sale_count,cash(m.gross_cents),cash(m.refund_cents),signed(m.net_cents)])+'</tr>')):empty('Sem movimentos de vendas','As formas de pagamento aparecerão após um recebimento.'))+
   panel('Vendas de produtos no período','box',productRows.length?table(['Produto','Vendidas','Devolvidas','Unidades líquidas','Bruto','Estornos','Líquido'],productRows,productFooter):empty('Nenhum produto vendido ou devolvido','Os resultados usam todos os registros do período.'),exportButton('products'))+
   panel('Comissões por profissional','coins',(commissionRows.length?table(['Profissional','Geradas','Anuladas','Geração líquida','Pagas no período','A pagar no fim'],commissionRows,commissionFooter):empty('Nenhuma comissão para mostrar','Configure os percentuais e registre os recebimentos para gerar comissões.'))+'<p class="report-footnote">Geradas e anuladas seguem a data de cada evento. Pagas considera pagamentos registrados neste período, inclusive de comissões anteriores. “A pagar no fim” reconstrói o saldo na data final e pode incluir valores de períodos anteriores.</p>',exportButton('commissions'))+
   '<p class="commerce-note report-definition">Faturamento por recebimento: vendas de serviços e produtos menos estornos registrados no período, em todas as formas de pagamento. Outras entradas, suprimentos, sangrias, despesas e pagamentos de comissão não compõem esse faturamento. Não representa lucro nem apuração fiscal. A consulta inclui todo o histórico do intervalo, sem o limite das listas recentes.</p>';
 }
 function bind(){
  const form=document.querySelector('#report-filters'),target=document.querySelector('#report-results');if(!form||!target)return;
  form.onsubmit=e=>{e.preventDefault();load();};
  form.querySelectorAll('[data-report-preset]').forEach(button=>button.onclick=()=>{
   const today=localDate(),d=new Date(today+'T12:00:00Z');let start=today,end=today;
   if(button.dataset.reportPreset==='week'){d.setUTCDate(d.getUTCDate()-6);start=d.toISOString().slice(0,10);}
   if(button.dataset.reportPreset==='month')start=today.slice(0,8)+'01';
   if(button.dataset.reportPreset==='year')start=today.slice(0,4)+'-01-01';
   if(button.dataset.reportPreset==='previous'){d.setUTCDate(0);end=d.toISOString().slice(0,10);start=end.slice(0,8)+'01';}
   form.elements.from.value=start;form.elements.to.value=end;load();
  });
  target.onclick=e=>{const button=e.target.closest('[data-report-export]');if(!button||!last||owner!==ctx.userId())return;
   const kind=button.dataset.reportExport,content=reportCSV(last,kind),blob=new Blob([content],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='invictus-'+({revenue:'faturamento',products:'produtos',commissions:'comissoes'}[kind])+'-'+last.period.from+'-a-'+last.period.to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  async function load(){
   if(!form.reportValidity())return;
   from=form.elements.from.value;to=form.elements.to.value;const request=++sequence,userId=ctx.userId();
   target.setAttribute('aria-busy','true');target.innerHTML='<section class="panel report-loading">Consultando os registros do período…</section>';last=null;
   try{
    const report=await api('/api/reports?'+new URLSearchParams({from,to}));
    if(request!==sequence||userId!==ctx.userId()||!target.isConnected||!ctx.isActive())return;
    last=report;owner=userId;target.innerHTML=results(report);
   }catch(error){if(request===sequence&&target.isConnected&&ctx.isActive())target.innerHTML='<section class="panel report-loading" role="alert"><strong>Não foi possível carregar o relatório.</strong><p>'+esc(error.message)+'</p><span>Confira o período e clique em Aplicar período para tentar novamente.</span></section>';
   }finally{if(request===sequence)target.setAttribute('aria-busy','false');}
  }
  load();
 }
 return {render,bind,reset};
}
