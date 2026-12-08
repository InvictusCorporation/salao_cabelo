import {createCipheriv,createDecipheriv,randomBytes,createPrivateKey,X509Certificate} from 'node:crypto';
import forge from 'node-forge';
import {fail} from './validation.mjs';
import {audit,transaction} from './database.mjs';
export function certificateMaterial(pfx,password,cnpj,at=Date.now()){
 let store;try{store=forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(pfx.toString('binary')),false,password);}catch{fail('Certificado A1 ou senha inválidos.');}
 const keys=store.getBags({bagType:forge.pki.oids.pkcs8ShroudedKeyBag})[forge.pki.oids.pkcs8ShroudedKeyBag]||[];
 const plain=store.getBags({bagType:forge.pki.oids.keyBag})[forge.pki.oids.keyBag]||[];
 const key=(keys[0]||plain[0])?.key;if(!key)fail('O arquivo não contém a chave privada do certificado A1.');const keyPem=forge.pki.privateKeyToPem(key),privateKey=createPrivateKey(keyPem);
 const certs=(store.getBags({bagType:forge.pki.oids.certBag})[forge.pki.oids.certBag]||[]).map(x=>({forge:x.cert,pem:forge.pki.certificateToPem(x.cert)}));const leaf=certs.find(x=>new X509Certificate(x.pem).checkPrivateKey(privateKey));if(!leaf)fail('A chave privada não corresponde ao certificado.');
 const cert=new X509Certificate(leaf.pem);if(Date.parse(cert.validFrom)>at||Date.parse(cert.validTo)<=at)fail('Certificado vencido ou ainda não válido.');
 const san=leaf.forge.getExtension('subjectAltName');let owner='';
 function walk(node){if(Array.isArray(node?.value)&&node.value[0]?.type===forge.asn1.Type.OID&&forge.asn1.derToOid(node.value[0].value)==='2.16.76.1.3.3'){
  function values(n){if(Array.isArray(n.value))return n.value.flatMap(values);return typeof n.value==='string'?[n.value]:[];}const v=values(node.value[1]||{}).find(v=>/^\d{14}$/.test(v));if(v)owner=v;
 }if(Array.isArray(node?.value))for(const child of node.value)walk(child);}
 try{if(san)walk(forge.asn1.fromDer(san.value));}catch{fail('Não foi possível identificar o titular do certificado.');}
 if(!owner||owner!==cnpj)fail('O CNPJ do certificado deve corresponder exatamente ao emitente deste salão.');
 return {pfx,passphrase:password,key:keyPem,cert:leaf.pem,caChain:certs.filter(x=>x!==leaf).map(x=>x.pem),metadata:{cnpj:owner,subject:cert.subject,serial:cert.serialNumber,fingerprint:cert.fingerprint256,validFrom:new Date(cert.validFrom).toISOString(),validTo:new Date(cert.validTo).toISOString()}};
}
export function createCertificateVault(db,{env=process.env,inspect=certificateMaterial}={}){
 const master=()=>{const v=env.FISCAL_CERTIFICATE_KEY;if(!/^[a-fA-F0-9]{64}$/.test(v||''))fail('Cofre fiscal não configurado no servidor.',409);return Buffer.from(v,'hex');};
 const encrypt=(value,aad)=>{const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',master(),iv);cipher.setAAD(Buffer.from(aad));const content=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return JSON.stringify({iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),content:content.toString('base64')});};
 const decrypt=(value,aad)=>{try{const v=JSON.parse(value),cipher=createDecipheriv('aes-256-gcm',master(),Buffer.from(v.iv,'base64'));cipher.setAAD(Buffer.from(aad));cipher.setAuthTag(Buffer.from(v.tag,'base64'));return JSON.parse(Buffer.concat([cipher.update(Buffer.from(v.content,'base64')),cipher.final()]).toString());}catch{fail('Não foi possível abrir o certificado no cofre fiscal. Verifique a chave do servidor.',409);}};
 function status(b){const row=db.prepare('SELECT metadata FROM fiscal_certificates WHERE business_id=?').get(b);const metadata=row?JSON.parse(row.metadata):null;return {configured:/^[a-fA-F0-9]{64}$/.test(env.FISCAL_CERTIFICATE_KEY||''),metadata,valid:Boolean(metadata&&Date.parse(metadata.validTo)>Date.now()&&Date.parse(metadata.validFrom)<=Date.now())};}
 function save(u,input,cnpj){if(u.role!=='admin')fail('Acesso exclusivo do administrador.',403);master();if(!/^\d{14}$/.test(cnpj))fail('Configure o CNPJ numérico do emitente antes de cadastrar o certificado.',409);if(typeof input.pfx!=='string'||input.pfx.length>180000||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.pfx)||typeof input.password!=='string'||input.password.length>256)fail('Arquivo A1 inválido (máximo 128 KB).');const pfx=Buffer.from(input.pfx,'base64');if(!pfx.length||pfx.length>131072)fail('Arquivo A1 inválido.');const material=inspect(pfx,input.password,cnpj),aad=u.business_id+':'+cnpj,cipher=encrypt({pfx:input.pfx,password:input.password},aad);transaction(db,()=>{db.prepare('INSERT INTO fiscal_certificates VALUES(?,?,?,?,?) ON CONFLICT(business_id) DO UPDATE SET cnpj=excluded.cnpj,envelope=excluded.envelope,metadata=excluded.metadata,updated_at=excluded.updated_at').run(u.business_id,cnpj,cipher,JSON.stringify(material.metadata),new Date().toISOString());audit(db,u,'fiscal_certificate_updated');});return status(u.business_id);}
 function load(b,cnpj){const row=db.prepare('SELECT * FROM fiscal_certificates WHERE business_id=? AND cnpj=?').get(b,cnpj);if(!row)fail('Cadastre o certificado A1 deste emitente.',409);const v=decrypt(row.envelope,b+':'+cnpj);return inspect(Buffer.from(v.pfx,'base64'),v.password,cnpj);}
 return {status,save,load};
}
