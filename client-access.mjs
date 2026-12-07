// Missing settings keep the existing behavior for installations created before v0.8.
export const clientAccessMode=business=>business?.clientAccess==='internal'?'internal':'self-service';
export function clientSelfServiceEnabled(db,businessId='main'){
 const row=db.prepare('SELECT data FROM businesses WHERE id=?').get(businessId);
 return Boolean(row)&&clientAccessMode(JSON.parse(row.data))==='self-service';
}
export function requireClientSelfService(db,businessId='main'){
 if(!clientSelfServiceEnabled(db,businessId))throw Object.assign(new Error('O salão está em uso interno. O acesso de clientes está desativado; fale com a equipe para agendar.'),{status:403,publicCode:'CLIENT_ACCESS_DISABLED'});
}
export function requireUserAccess(db,user){if(user.role==='client')requireClientSelfService(db,user.business_id);}
