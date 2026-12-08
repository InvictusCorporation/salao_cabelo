export const fiscalOrigin=environment=>environment==='production'?'https://api.focusnfe.com.br':'https://homologacao.focusnfe.com.br';
export async function focusArtifact(environment,link,kind,fetcher=fetch){
 const url=new URL(link,fiscalOrigin(environment));if(url.origin!==fiscalOrigin(environment)||url.username||url.password||!url.pathname.startsWith('/')||url.hash)throw Error('Arquivo fora da origem segura do provedor. Consulte o portal fiscal.');
 const r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(25000)});if(!r.ok||!r.body)throw Error('Arquivo fiscal indisponível.');
 const chunks=[];let size=0;for await(const chunk of r.body){size+=chunk.length;if(size>10485760)throw Error('Arquivo fiscal excede 10 MB.');chunks.push(chunk);}const bytes=Buffer.concat(chunks);
 const start=bytes.subarray(0,300).toString().trimStart();if(kind==='pdf'?!start.startsWith('%PDF-'):!/^<\?xml|^<(?:\w+:)?(?:nfeProc|NFe|CompNfse|NFSe|nfse|ConsultarNfse|procEventoNFe)/i.test(start))throw Error('Formato do arquivo fiscal inválido.');
 return bytes;
}
export async function focusRequest({environment,endpoint,reference,token,method='GET',payload},fetcher=fetch){
 const url=new URL('/v2/'+endpoint+(method==='POST'?'':'/'+encodeURIComponent(reference)),fiscalOrigin(environment));
 if(method==='POST')url.searchParams.set('ref',reference);
 const response=await fetcher(url,{method,redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:'Basic '+Buffer.from(token+':').toString('base64'),'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(payload)})});
 const chunks=[];let size=0;if(!response.body)throw Error('Resposta fiscal vazia.');for await(const chunk of response.body){size+=chunk.length;if(size>262144)throw Error('Resposta fiscal excede o limite.');chunks.push(chunk);}const raw=Buffer.concat(chunks).toString('utf8');
 let data;try{data=JSON.parse(raw);}catch{throw Error('Resposta fiscal inválida.');}
 return {code:response.status,data};
}
export function providerResult(response,previous){
 const d=response.data||{},s=response.code>=200&&response.code<300?d.status:undefined;
 const status=s==='cancelado'?'cancelled':s==='autorizado'?'authorized':s==='erro_autorizacao'?'rejected':s==='erro_cancelamento'?'authorized':s==='processando_autorizacao'?'processing':s==='processando_cancelamento'?'cancel_pending':[401,403].includes(response.code)?(previous==='sending'?'rejected':previous):'uncertain';
 const message=String(d.mensagem_sefaz||d.mensagem||d.erros?.map(x=>x.mensagem||x.codigo).join('; ')||s||'Consulte novamente antes de reenviar.').slice(0,1500);
 const links={};for(const [k,v] of Object.entries(d))if(typeof v==='string'&&/^(caminho_xml|caminho_danfe|url_xml|url_danfse)/.test(k))links[k]=v;
 return {status,message,number:String(d.numero||d.numero_nfse||''),key:String(d.chave_nfe||d.chave_nfse||''),links};
}
