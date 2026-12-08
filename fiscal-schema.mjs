export function migrateFiscal(db){
 db.exec('BEGIN IMMEDIATE');try{db.exec(`
 CREATE TABLE IF NOT EXISTS fiscal_settings(business_id TEXT PRIMARY KEY REFERENCES businesses(id),data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS fiscal_profiles(business_id TEXT NOT NULL REFERENCES businesses(id),kind TEXT NOT NULL CHECK(kind IN ('service','product')),entity_id TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(business_id,kind,entity_id));
 CREATE TABLE IF NOT EXISTS fiscal_sequences(business_id TEXT NOT NULL REFERENCES businesses(id),cnpj TEXT NOT NULL,environment TEXT NOT NULL,series INTEGER NOT NULL,next_number INTEGER NOT NULL,PRIMARY KEY(business_id,cnpj,environment,series));
 CREATE TABLE IF NOT EXISTS fiscal_documents(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),sale_id TEXT NOT NULL REFERENCES sales(id),kind TEXT NOT NULL CHECK(kind IN ('service','product')),
  environment TEXT NOT NULL CHECK(environment IN ('homologation','production')),endpoint TEXT NOT NULL CHECK(endpoint IN ('nfe','nfse','nfsen')),
  reference TEXT NOT NULL UNIQUE,issuer_cnpj TEXT NOT NULL,total_cents INTEGER NOT NULL CHECK(total_cents>0),status TEXT NOT NULL,
  payload TEXT NOT NULL,snapshot TEXT NOT NULL,recipient TEXT NOT NULL,config_hash TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,updated_at TEXT NOT NULL,number TEXT NOT NULL DEFAULT '',access_key TEXT NOT NULL DEFAULT '',message TEXT NOT NULL DEFAULT '',
  links TEXT NOT NULL DEFAULT '{}',lease_until INTEGER NOT NULL DEFAULT 0,cancel_reason TEXT NOT NULL DEFAULT '');
 CREATE UNIQUE INDEX IF NOT EXISTS fiscal_active_sale ON fiscal_documents(business_id,sale_id,kind,environment) WHERE status NOT IN ('cancelled','void');
 CREATE INDEX IF NOT EXISTS fiscal_business_date ON fiscal_documents(business_id,created_at);
 CREATE TABLE IF NOT EXISTS fiscal_events(id INTEGER PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),document_id TEXT NOT NULL REFERENCES fiscal_documents(id),action TEXT NOT NULL,status TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS fiscal_requests(business_id TEXT NOT NULL REFERENCES businesses(id),request_id TEXT NOT NULL,fingerprint TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(business_id,request_id));
 CREATE TABLE IF NOT EXISTS fiscal_artifacts(document_id TEXT NOT NULL REFERENCES fiscal_documents(id),kind TEXT NOT NULL CHECK(kind IN ('xml','pdf','cancel_xml')),content BLOB NOT NULL,mime TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(document_id,kind));
 CREATE TABLE IF NOT EXISTS fiscal_certificates(business_id TEXT PRIMARY KEY REFERENCES businesses(id),cnpj TEXT NOT NULL,envelope TEXT NOT NULL,metadata TEXT NOT NULL,updated_at TEXT NOT NULL);
 PRAGMA user_version=6;`);
 const columns=db.prepare('PRAGMA table_info(fiscal_documents)').all().map(x=>x.name);
 if(!columns.includes('connector'))db.exec("ALTER TABLE fiscal_documents ADD COLUMN connector TEXT NOT NULL DEFAULT 'focus'");
 if(!columns.includes('direct_state'))db.exec("ALTER TABLE fiscal_documents ADD COLUMN direct_state TEXT NOT NULL DEFAULT '{}'");
 db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
}
