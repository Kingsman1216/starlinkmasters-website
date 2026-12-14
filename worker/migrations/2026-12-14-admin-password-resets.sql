CREATE TABLE IF NOT EXISTS admin_password_resets (
 reset_id TEXT PRIMARY KEY,
 admin_id TEXT NOT NULL REFERENCES admin_users(admin_id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL,
 used_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_password_resets_admin ON admin_password_resets(admin_id,created_at);
CREATE INDEX IF NOT EXISTS idx_admin_password_resets_expiry ON admin_password_resets(expires_at);
