-- STARLINK MASTERS Academy certificate revocation audit table.
-- revoked_reason was added by the first certificate-controls deployment.
CREATE TABLE IF NOT EXISTS academy_admin_audit (
 action_id TEXT PRIMARY KEY,
 action_type TEXT NOT NULL,
 certificate_id TEXT,
 enrollment_id TEXT,
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academy_admin_audit_created ON academy_admin_audit(created_at);
