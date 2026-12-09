-- STARLINK MASTERS PAY schema v1 — DESIGN DRAFT ONLY
-- Intended for a NEW, separate D1 database.
-- DO NOT execute against the existing STARLINK MASTERS Academy database.
-- SQLite / Cloudflare D1 compatible baseline.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS tenants (
  tenant_id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  legal_name TEXT,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
  plan_code TEXT NOT NULL DEFAULT 'pilot',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);

CREATE TABLE IF NOT EXISTS merchant_accounts (
  merchant_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  daraja_environment TEXT NOT NULL
    CHECK (daraja_environment IN ('sandbox', 'production')),
  shortcode TEXT NOT NULL,
  party_b TEXT,
  transaction_type TEXT NOT NULL,
  consumer_key_ciphertext TEXT NOT NULL,
  consumer_secret_ciphertext TEXT NOT NULL,
  passkey_ciphertext TEXT NOT NULL,
  encryption_key_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'disabled', 'needs_review')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id, merchant_id)
);

CREATE INDEX IF NOT EXISTS idx_merchant_accounts_tenant
  ON merchant_accounts(tenant_id, status);

CREATE TABLE IF NOT EXISTS api_keys (
  api_key_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  key_name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'revoked')),
  last_used_at TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_api_keys_tenant_status
  ON api_keys(tenant_id, status);

CREATE TABLE IF NOT EXISTS payment_transactions (
  payment_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  merchant_id TEXT NOT NULL,
  external_reference TEXT NOT NULL,
  phone TEXT NOT NULL,
  amount_kes INTEGER NOT NULL CHECK (amount_kes > 0),
  currency TEXT NOT NULL DEFAULT 'KES' CHECK (currency = 'KES'),
  description TEXT,
  status TEXT NOT NULL
    CHECK (status IN ('initiated', 'pending', 'paid', 'failed', 'review', 'request_failed', 'cancelled')),
  merchant_request_id TEXT,
  checkout_request_id TEXT UNIQUE,
  mpesa_receipt TEXT,
  paid_amount_kes INTEGER,
  paid_phone TEXT,
  result_code INTEGER,
  result_description TEXT,
  daraja_response_json TEXT,
  callback_summary_json TEXT,
  verification_summary_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id, merchant_id) REFERENCES merchant_accounts(tenant_id, merchant_id),
  UNIQUE (merchant_id, external_reference),
  UNIQUE (tenant_id, payment_id)
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant_created
  ON payment_transactions(tenant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant_status
  ON payment_transactions(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_receipt
  ON payment_transactions(mpesa_receipt);

CREATE TABLE IF NOT EXISTS callback_events (
  callback_event_id TEXT PRIMARY KEY,
  payment_id TEXT,
  checkout_request_id TEXT NOT NULL,
  result_code INTEGER,
  payload_json TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'unmatched', 'error', 'duplicate')),
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TEXT,
  FOREIGN KEY (payment_id) REFERENCES payment_transactions(payment_id)
);

CREATE INDEX IF NOT EXISTS idx_callback_events_checkout
  ON callback_events(checkout_request_id, received_at);

CREATE TABLE IF NOT EXISTS idempotency_records (
  idempotency_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  payment_id TEXT,
  response_status INTEGER,
  response_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payment_transactions(tenant_id, payment_id),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS webhook_endpoints (
  webhook_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  target_url TEXT NOT NULL,
  signing_secret_ciphertext TEXT NOT NULL,
  encryption_key_version TEXT NOT NULL,
  subscribed_events TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id, webhook_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_tenant
  ON webhook_endpoints(tenant_id, status);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  delivery_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  webhook_id TEXT NOT NULL,
  payment_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  last_http_status INTEGER,
  last_error TEXT,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'delivered', 'retrying', 'failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at TEXT,
  FOREIGN KEY (tenant_id, webhook_id) REFERENCES webhook_endpoints(tenant_id, webhook_id),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payment_transactions(tenant_id, payment_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_due
  ON webhook_deliveries(status, next_attempt_at);

CREATE TABLE IF NOT EXISTS audit_events (
  audit_event_id TEXT PRIMARY KEY,
  tenant_id TEXT,
  actor_type TEXT NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_audit_events_tenant_created
  ON audit_events(tenant_id, created_at);

CREATE TABLE IF NOT EXISTS usage_events (
  usage_event_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  payment_id TEXT,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payment_transactions(tenant_id, payment_id)
);

CREATE INDEX IF NOT EXISTS idx_usage_events_tenant_time
  ON usage_events(tenant_id, occurred_at);
