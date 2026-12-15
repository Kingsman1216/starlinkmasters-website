-- Finance reporting and controlled refund-request workflow.
-- This records requests and approvals only; it never changes payment_orders or triggers a money transfer.
CREATE TABLE IF NOT EXISTS finance_refund_requests (
 request_id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES payment_orders(order_id),
 amount INTEGER NOT NULL CHECK(amount > 0),
 reason TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','rejected')),
 requested_by_admin_id TEXT NOT NULL,
 requested_by_email TEXT NOT NULL,
 review_note TEXT,
 reviewed_by_admin_id TEXT,
 reviewed_by_email TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_finance_refunds_order ON finance_refund_requests(order_id,created_at);
CREATE INDEX IF NOT EXISTS idx_finance_refunds_status ON finance_refund_requests(status,created_at);
