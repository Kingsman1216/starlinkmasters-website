-- Run once against starlink-masters-payments D1 before deploying the updated Worker.
ALTER TABLE payment_orders ADD COLUMN course_name TEXT;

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
