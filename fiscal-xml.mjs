import {SignedXml} from 'xml-crypto';
import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {XmlDocument,XsdValidator,xmlRegisterInputProvider} from 'libxml2-wasm';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {basename} from 'node:path';
import {fail} from './validation.mjs';
export const NFSE_NS='http://www.sped.fazenda.gov.br/nfse',NFE_NS='http://www.portalfiscal.inf.br/nfe';
export const xmlEscape=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export const tag=(k,v)=>v===undefined||v===null||v===''?'':'<'+k+'>'+xmlEscape(v)+'</'+k+'>';
export function group(k,v){if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(k))fail('Nome de campo XML inválido.');if(Array.isArray(v))return v.map(x=>group(k,x)).join('');if(v&&typeof v==='object')return '<'+k+'>'+Object.entries(v).map(([a,b])=>group(a,b)).join('')+'</'+k+'>';return tag(k,v);}
export function parseXml(xml){if(typeof xml!=='string'||Buffer.byteLength(xml)>10485760||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))fail('XML fiscal inválido.',409);let invalid=false;const doc=new DOMParser({onError:()=>{invalid=true;}}).parseFromString(xml,'text/xml');if(invalid||!doc?.documentElement)fail('XML fiscal malformado.',409);return doc;}
export const children=(node,name)=>Array.from(node?.childNodes||[]).filter(x=>x.nodeType===1&&(!name||x.localName===name));
export const child=(node,name)=>children(node,name)[0];
export const value=(node,name)=>child(node,name)?.textContent||'';
export const serialize=node=>new XMLSerializer().serializeToString(node);
export function signXml(xml,element,material,sha256=false){
 const sig=new SignedXml({privateKey:material.key,publicCert:material.cert,signatureAlgorithm:sha256?'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256':'http://www.w3.org/2000/09/xmldsig#rsa-sha1',canonicalizationAlgorithm:'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',getKeyInfoContent:()=>'<X509Data><X509Certificate>'+material.cert.replace(/-----[^-]+-----|\s/g,'')+'</X509Certificate></X509Data>'});
 sig.addReference({xpath:"//*[local-name(.)='"+element+"']",transforms:['http://www.w3.org/2000/09/xmldsig#enveloped-signature','http://www.w3.org/TR/2001/REC-xml-c14n-20010315'],digestAlgorithm:sha256?'http://www.w3.org/2001/04/xmlenc#sha256':'http://www.w3.org/2000/09/xmldsig#sha1'});sig.computeSignature(xml,{location:{reference:"//*[local-name(.)='"+element+"']",action:'after'}});return sig.getSignedXml();
}
let activeSchema=null,handle=0;const open=new Map();
// The national package uses .NET-style anchors; XSD 1.0 already matches the pattern.
// Keep official files intact and remove those literal anchors only in memory for libxml2.
const schemaText=source=>source.replace(/(<(?:xs:)?pattern\s+value=")\^([^"\r\n]*)\$("\s*\/?\s*>)/g,'$1$2$3');
xmlRegisterInputProvider({match:()=>true,open:name=>{if(!activeSchema)return;const path=new URL('./schemas/'+activeSchema+'/'+basename(name),import.meta.url);if(!existsSync(path))return;const id=++handle;open.set(id,{bytes:Buffer.from(schemaText(readFileSync(path,'utf8'))),at:0});return id;},read:(id,out)=>{const x=open.get(id);if(!x)return -1;const n=Math.min(out.length,x.bytes.length-x.at);out.set(x.bytes.subarray(x.at,x.at+n));x.at+=n;return n;},close:id=>open.delete(id)});
export function validateXml(xml,family,schema){parseXml(xml);let doc,xsd,validator;try{activeSchema=family;xsd=XmlDocument.fromString(readFileSync(new URL('./schemas/'+family+'/'+schema,import.meta.url),'utf8'));validator=XsdValidator.fromDoc(xsd);doc=XmlDocument.fromString(xml);validator.validate(doc);}catch(error){fail('XML não passou na validação oficial: '+String(error.message).replace(/\n/g,' ').slice(0,700),409);}finally{doc?.dispose();validator?.dispose();xsd?.dispose();activeSchema=null;}}
