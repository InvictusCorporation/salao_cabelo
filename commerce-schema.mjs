export function migrateCommerce(db) {
 db.exec('BEGIN IMMEDIATE');
 try{db.exec(`
 CREATE TABLE IF NOT EXISTS products(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),name TEXT NOT NULL,sku TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK(price_cents>=0),cost_cents INTEGER NOT NULL CHECK(cost_cents>=0),
  stock INTEGER NOT NULL CHECK(stock>=0),minimum INTEGER NOT NULL CHECK(minimum>=0),
  active INTEGER NOT NULL CHECK(active IN (0,1)),version INTEGER NOT NULL DEFAULT 1,
  UNIQUE(business_id,sku));
 CREATE TABLE IF NOT EXISTS cash_sessions(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),opened_at TEXT NOT NULL,opened_by TEXT NOT NULL REFERENCES users(id),
  opening_cents INTEGER NOT NULL CHECK(opening_cents>=0),closed_at TEXT,closed_by TEXT REFERENCES users(id),
  counted_cents INTEGER,expected_cents INTEGER,difference_cents INTEGER,note TEXT NOT NULL DEFAULT '');
 CREATE UNIQUE INDEX IF NOT EXISTS one_open_register ON cash_sessions(business_id) WHERE closed_at IS NULL;
 CREATE TABLE IF NOT EXISTS sales(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),session_id TEXT NOT NULL REFERENCES cash_sessions(id),
  appointment_id TEXT REFERENCES appointments(id),client_id TEXT REFERENCES clients(id),professional_id TEXT REFERENCES professionals(id),
  client_name TEXT NOT NULL,professional_name TEXT NOT NULL,total_cents INTEGER NOT NULL CHECK(total_cents>0),
  method TEXT NOT NULL CHECK(method IN ('cash','pix','debit','credit')),status TEXT NOT NULL CHECK(status IN ('completed','refunded')),
  created_at TEXT NOT NULL,business_date TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES users(id),refunded_at TEXT,refund_note TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS one_receipt_per_appointment ON sales(business_id,appointment_id) WHERE status='completed' AND appointment_id IS NOT NULL;
 CREATE TABLE IF NOT EXISTS sale_items(
  id TEXT PRIMARY KEY,sale_id TEXT NOT NULL REFERENCES sales(id),product_id TEXT REFERENCES products(id),kind TEXT NOT NULL CHECK(kind IN ('product','service')),
  name TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),unit_cents INTEGER NOT NULL CHECK(unit_cents>=0),cost_cents INTEGER NOT NULL CHECK(cost_cents>=0),
  total_cents INTEGER NOT NULL CHECK(total_cents>=0));
 CREATE INDEX IF NOT EXISTS items_by_sale ON sale_items(sale_id);
 CREATE INDEX IF NOT EXISTS sales_by_business ON sales(business_id,business_date);
 CREATE TABLE IF NOT EXISTS cash_movements(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),session_id TEXT NOT NULL REFERENCES cash_sessions(id),
  kind TEXT NOT NULL CHECK(kind IN ('sale','refund','income','expense','supply','withdrawal','commission')),
  method TEXT NOT NULL CHECK(method IN ('cash','pix','debit','credit')),amount_cents INTEGER NOT NULL CHECK(amount_cents!=0),
  description TEXT NOT NULL,reference_id TEXT,created_at TEXT NOT NULL,business_date TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES users(id));
 CREATE INDEX IF NOT EXISTS cash_by_session ON cash_movements(business_id,session_id);
 CREATE TABLE IF NOT EXISTS stock_movements(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),product_id TEXT NOT NULL REFERENCES products(id),
  delta INTEGER NOT NULL CHECK(delta!=0),balance INTEGER NOT NULL CHECK(balance>=0),reason TEXT NOT NULL,sale_id TEXT REFERENCES sales(id),
  created_at TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES users(id));
 CREATE TABLE IF NOT EXISTS commission_rules(
  business_id TEXT NOT NULL REFERENCES businesses(id),professional_id TEXT NOT NULL REFERENCES professionals(id),
  service_bps INTEGER NOT NULL CHECK(service_bps BETWEEN 0 AND 10000),product_bps INTEGER NOT NULL CHECK(product_bps BETWEEN 0 AND 10000),
  version INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(business_id,professional_id));
 CREATE TABLE IF NOT EXISTS commission_payouts(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),professional_id TEXT NOT NULL REFERENCES professionals(id),
  professional_name TEXT NOT NULL,total_cents INTEGER NOT NULL CHECK(total_cents>0),method TEXT NOT NULL CHECK(method IN ('cash','pix')),
  created_at TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES users(id),note TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS commissions(
  id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),sale_id TEXT NOT NULL REFERENCES sales(id),
  item_id TEXT NOT NULL UNIQUE REFERENCES sale_items(id),professional_id TEXT NOT NULL REFERENCES professionals(id),professional_name TEXT NOT NULL,
  basis_cents INTEGER NOT NULL CHECK(basis_cents>=0),rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
  amount_cents INTEGER NOT NULL CHECK(amount_cents>0),status TEXT NOT NULL CHECK(status IN ('pending','paid','void')),
  payout_id TEXT REFERENCES commission_payouts(id),created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS commission_balance ON commissions(business_id,professional_id,status);
 CREATE TABLE IF NOT EXISTS commerce_requests(
  business_id TEXT NOT NULL REFERENCES businesses(id),request_id TEXT NOT NULL,fingerprint TEXT NOT NULL,result TEXT NOT NULL,
  PRIMARY KEY(business_id,request_id));
 CREATE TRIGGER IF NOT EXISTS protect_settled_appointment BEFORE UPDATE ON appointments
 WHEN (NEW.status='cancelled' OR NEW.date!=OLD.date OR NEW.start!=OLD.start OR NEW.professionalId!=OLD.professionalId OR NEW.clientId!=OLD.clientId OR NEW.serviceId!=OLD.serviceId OR NEW.duration!=OLD.duration OR NEW.gap!=OLD.gap OR NEW.price!=OLD.price)
 AND EXISTS(SELECT 1 FROM sales WHERE business_id=OLD.business_id AND appointment_id=OLD.id AND status='completed')
 BEGIN SELECT RAISE(ABORT,'appointment_settled'); END;
 CREATE TRIGGER IF NOT EXISTS immutable_cash_update BEFORE UPDATE ON cash_movements BEGIN SELECT RAISE(ABORT,'immutable_cash_movement'); END;
 CREATE TRIGGER IF NOT EXISTS immutable_cash_delete BEFORE DELETE ON cash_movements BEGIN SELECT RAISE(ABORT,'immutable_cash_movement'); END;
 PRAGMA user_version=4;`);
 db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
}
