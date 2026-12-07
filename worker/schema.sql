CREATE TABLE IF NOT EXISTS payment_orders (
  order_id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  amount INTEGER NOT NULL,
  course_name TEXT,
  status TEXT NOT NULL CHECK (status IN ('initiated','pending','paid','failed','review','request_failed')),
  merchant_request_id TEXT,
  checkout_request_id TEXT UNIQUE,
  mpesa_receipt TEXT,
  paid_amount REAL,
  paid_phone TEXT,
  result_code INTEGER,
  result_desc TEXT,
  response_json TEXT,
  callback_json TEXT,
  stk_query_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders(status);
CREATE INDEX IF NOT EXISTS idx_payment_orders_created_at ON payment_orders(created_at);

CREATE TABLE IF NOT EXISTS payment_callback_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  checkout_request_id TEXT NOT NULL,
  result_code INTEGER,
  payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS course_enrollments (
  enrollment_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE,
  learner_phone TEXT NOT NULL,
  course_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','suspended','revoked')),
  content_status TEXT NOT NULL CHECK (content_status IN ('pending_materials','ready','delivered')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES payment_orders(order_id)
);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_phone ON course_enrollments(learner_phone);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_course ON course_enrollments(course_name);
