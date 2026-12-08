import {createHash} from 'node:crypto';
import {fail,text} from './validation.mjs';
const ufs='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
export const fiscalHash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const fiscalEnvKey=(businessId,environment)=>'FISCAL_FOCUS_'+(businessId==='main'?'MAIN':fiscalHash(businessId).slice(0,12).toUpperCase())+'_'+environment.toUpperCase();
export const fiscalDefaults=()=>({connector:'direct',taxRegime:'',nfeNext:1,enabled:false,environment:'homologation',productionApproved:false,reviewed:false,cnpj:'',legalName:'',tradeName:'',ie:'',im:'',cnae:'',crt:'',city:'',cityCode:'',uf:'',cep:'',street:'',number:'',district:'',nfseModel:'national',dpsSeries:1,dpsNext:1,nfeSeries:1,serviceExtra:{},productExtra:{}});
const str=(v,label,max=100)=>text(v??'',label,max,false);
const numeric=(n,label,min,max)=>{if(!Number.isSafeInteger(n)||n<min||n>max)fail('Informe '+label+' válido.');return n;};
const code=(value,pattern,label)=>{if(value&&!pattern.test(value))fail('Informe '+label+' válido.');return value;};
export function fiscalExtra(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||JSON.stringify(value).length>16000)fail('Parâmetros complementares devem ser um objeto JSON de até 16 KB.');
 function visit(v,depth=0){if(depth>8)fail('Parâmetros complementares muito aninhados.');if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(/token|senha|password|secret|authorization|certificado|__proto__|^constructor$|^prototype$/i.test(k))fail('Não informe credenciais nos parâmetros fiscais.');visit(x,depth+1);}else if(typeof v==='number'&&!Number.isFinite(v))fail('Número fiscal inválido.');}
 visit(value);return structuredClone(value);
}
export function validateFiscalSettings(input){
 const c=fiscalDefaults();for(const key of ['enabled','productionApproved','reviewed']){if(typeof input[key]!=='boolean')fail('Opção fiscal inválida.');c[key]=input[key];}
 c.connector=input.connector||'focus';if(!['focus','direct'].includes(c.connector))fail('Conector inválido.');c.taxRegime=input.taxRegime||'';if(!['','mei','simples','presumido','real'].includes(c.taxRegime))fail('Regime tributário inválido.');c.nfeNext=numeric(input.nfeNext??1,'próximo número NF-e',1,999999999);
 if(c.connector==='direct'&&c.enabled&&!c.taxRegime)fail('Selecione o regime tributário do salão.');
 if(!['homologation','production'].includes(input.environment)||!['national','municipal'].includes(input.nfseModel))fail('Ambiente ou modelo fiscal inválido.');
 c.environment=input.environment;c.nfseModel=input.nfseModel;
 for(const k of ['legalName','tradeName','city','street','district'])c[k]=str(input[k],k,150);
 for(const k of ['ie','im','number'])c[k]=str(input[k],k,30);
 c.cnpj=code(str(input.cnpj,'CNPJ',24).replace(/[.\/-]/g,'').toUpperCase(),/^[A-Z0-9]{12}\d{2}$/,'CNPJ');
 c.cityCode=code(str(input.cityCode,'código IBGE',7),/^\d{7}$/,'código IBGE de 7 dígitos');
 c.cep=code(str(input.cep,'CEP',9).replace('-',''),/^\d{8}$/,'CEP');c.cnae=code(str(input.cnae,'CNAE',9).replace(/[\/-]/g,''),/^\d{7}$/,'CNAE');
 c.uf=str(input.uf,'UF',2).toUpperCase();if(c.uf&&!ufs.includes(c.uf))fail('UF inválida.');
 c.crt=str(input.crt,'regime tributário',1);if(c.crt&&!['1','2','3','4'].includes(c.crt))fail('Regime tributário inválido.');
 c.dpsSeries=numeric(input.dpsSeries,'série DPS',1,49999);c.dpsNext=numeric(input.dpsNext,'próximo número DPS',1,999999999999999);c.nfeSeries=numeric(input.nfeSeries,'série NF-e',1,999);
 c.serviceExtra=fiscalExtra(input.serviceExtra);c.productExtra=fiscalExtra(input.productExtra);
 if(c.environment==='production'&&(!c.productionApproved||!c.reviewed))fail('Confira os dados fiscais e autorize o uso do ambiente de produção.');return c;
}
export function validateFiscalProfile(kind,input){
 const p={extra:fiscalExtra(input.extra)};
 if(kind==='product'){
  for(const k of ['ncm','cfop','unit','origin','icms','pis','cofins'])p[k]=str(input[k],k,12).toUpperCase();
  code(p.ncm,/^\d{8}$/,'NCM');code(p.cfop,/^[5-6]\d{3}$/,'CFOP de venda interna ou interestadual');code(p.origin,/^[0-8]$/,'origem do produto');code(p.icms,/^\d{2,3}$/,'CST/CSOSN do ICMS');code(p.pis,/^\d{2}$/,'CST do PIS');code(p.cofins,/^\d{2}$/,'CST da COFINS');
 }else if(kind==='service'){
  p.nationalCode=code(str(input.nationalCode,'código nacional',6),/^\d{6}$/,'tributação nacional de 6 dígitos');p.listCode=code(str(input.listCode,'item da lista',10),/^[\d.]+$/,'item da lista de serviços');p.cityTaxCode=str(input.cityTaxCode,'tributação municipal',30);
 }else fail('Tipo fiscal inválido.');return p;
}
export function validateRecipient(input){
 const r={};for(const k of ['name','city','street','district'])r[k]=text(input[k],k,150);r.number=text(input.number,'número',30);r.uf=text(input.uf,'UF',2).toUpperCase();if(!ufs.includes(r.uf))fail('UF do destinatário inválida.');
 r.document=text(input.document,'CPF/CNPJ',24).replace(/[.\/-]/g,'').toUpperCase();if(!/^\d{11}$|^[A-Z0-9]{12}\d{2}$/.test(r.document))fail('Informe CPF ou CNPJ do destinatário.');
 r.cityCode=text(input.cityCode,'código IBGE',7);if(!/^\d{7}$/.test(r.cityCode))fail('Código IBGE do destinatário inválido.');r.cep=text(input.cep,'CEP',9).replace('-','');if(!/^\d{8}$/.test(r.cep))fail('CEP do destinatário inválido.');return r;
}
export function issuerMissing(c){return [['cnpj','CNPJ'],['legalName','Razão social'],['city','Cidade'],['cityCode','Código IBGE'],['uf','UF'],['cep','CEP'],['street','Logradouro'],['number','Número'],['district','Bairro'],['crt','Regime tributário']].filter(([k])=>!c[k]).map(([,label])=>label);}
export function buildFiscalPayload(c,sale,items,profiles,r,kind,at,dpsNumber){
 const missing=issuerMissing(c);if(!c.reviewed)missing.push('Conferência fiscal com a contabilidade');
 if(kind==='product'&&!c.ie)missing.push('Inscrição estadual');
 const productRows=[];let serviceProfile;
 for(const item of items){const p=profiles.get(item.id);if(!p)missing.push('Classificação fiscal: '+item.name);else if(kind==='product'){
   for(const k of ['ncm','cfop','unit','origin','icms','pis','cofins'])if(!p[k])missing.push(item.name+': '+k);
   if(p.cfop&&p.cfop[0]!== (r.uf===c.uf?'5':'6'))missing.push(item.name+': CFOP incompatível com a UF do destinatário');
   productRows.push({...p.extra,numero_item:productRows.length+1,codigo_produto:item.product_id,descricao:item.name,codigo_ncm:p.ncm,cfop:p.cfop,unidade_comercial:p.unit,quantidade_comercial:item.quantity,valor_unitario_comercial:item.unit_cents/100,unidade_tributavel:p.unit,quantidade_tributavel:item.quantity,valor_unitario_tributavel:item.unit_cents/100,valor_bruto:item.total_cents/100,icms_origem:p.origin,icms_situacao_tributaria:p.icms,pis_situacao_tributaria:p.pis,cofins_situacao_tributaria:p.cofins,inclui_no_total:1});
  }else{serviceProfile=p;if(c.nfseModel==='national'&&!p.nationalCode)missing.push('Código nacional do serviço');if(c.nfseModel==='municipal'&&!p.listCode)missing.push('Item da lista de serviços');}
 }
 if(missing.length)fail('Pendências fiscais: '+[...new Set(missing)].join('; '),409);
 const total=items.reduce((sum,i)=>sum+i.total_cents,0)/100;
 if(kind==='product'){
  const extra={...c.productExtra};for(const k of ['cpf_emitente','cnpj_destinatario','cpf_destinatario','transportador','numero'])delete extra[k];
  return {...extra,natureza_operacao:extra.natureza_operacao||'Venda de mercadorias',serie:c.nfeSeries,data_emissao:at,tipo_documento:1,finalidade_emissao:1,local_destino:r.uf===c.uf?1:2,consumidor_final:1,presenca_comprador:1,cnpj_emitente:c.cnpj,nome_emitente:c.legalName,nome_fantasia_emitente:c.tradeName,logradouro_emitente:c.street,numero_emitente:c.number,bairro_emitente:c.district,municipio_emitente:c.city,codigo_municipio_emitente:c.cityCode,uf_emitente:c.uf,cep_emitente:c.cep,inscricao_estadual_emitente:c.ie,regime_tributario_emitente:Number(c.crt),nome_destinatario:r.name,[r.document.length===11?'cpf_destinatario':'cnpj_destinatario']:r.document,indicador_inscricao_estadual_destinatario:9,logradouro_destinatario:r.street,numero_destinatario:r.number,bairro_destinatario:r.district,municipio_destinatario:r.city,codigo_municipio_destinatario:r.cityCode,uf_destinatario:r.uf,cep_destinatario:r.cep,valor_frete:0,valor_seguro:0,valor_desconto:0,valor_outras_despesas:0,valor_produtos:total,valor_total:total,modalidade_frete:9,items:productRows,formas_pagamento:[{forma_pagamento:{cash:'01',pix:'17',debit:'04',credit:'03'}[sale.method],valor_pagamento:total}]};
 }
 const p=serviceProfile,description=items.map(i=>i.quantity+' × '+i.name).join('; '),extra={...c.serviceExtra,...p.extra};
 if(c.nfseModel==='national'){
  for(const k of ['cpf_prestador','nif_prestador','cpf_tomador','cnpj_tomador','nif_tomador'])delete extra[k];
  return {...extra,data_emissao:at,serie_dps:c.dpsSeries,numero_dps:dpsNumber,data_competencia:sale.business_date,emitente_dps:'1',codigo_municipio_emissora:Number(c.cityCode),cnpj_prestador:c.cnpj,inscricao_municipal_prestador:c.im,razao_social_prestador:c.legalName,codigo_municipio_prestador:c.cityCode,[r.document.length===11?'cpf_tomador':'cnpj_tomador']:r.document,razao_social_tomador:r.name,codigo_municipio_tomador:r.cityCode,cep_tomador:r.cep,logradouro_tomador:r.street,numero_tomador:r.number,bairro_tomador:r.district,codigo_municipio_prestacao:c.cityCode,codigo_tributacao_nacional_iss:p.nationalCode,descricao_servico:description,valor_servico:total};
 }
 return {...extra,data_emissao:at,prestador:{cnpj:c.cnpj,inscricao_municipal:c.im,codigo_municipio:c.cityCode},tomador:{[r.document.length===11?'cpf':'cnpj']:r.document,razao_social:r.name,endereco:{logradouro:r.street,numero:r.number,bairro:r.district,codigo_municipio:r.cityCode,uf:r.uf,cep:r.cep}},servico:{...(extra.servico||{}),item_lista_servico:p.listCode,codigo_tributario_municipio:p.cityTaxCode,codigo_cnae:c.cnae,codigo_municipio:c.cityCode,discriminacao:description,valor_servicos:total}};
}
