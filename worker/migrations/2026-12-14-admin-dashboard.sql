-- STARLINK MASTERS Academy admin reporting and learner access analytics.
-- Idempotent: preserves all existing payment, enrolment and completion records.
CREATE TABLE IF NOT EXISTS learner_access_events (
 event_id TEXT PRIMARY KEY, enrollment_id TEXT NOT NULL,
 accessed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (enrollment_id) REFERENCES course_enrollments(enrollment_id)
);
CREATE INDEX IF NOT EXISTS idx_learner_access_enrollment_time ON learner_access_events(enrollment_id,accessed_at);
CREATE INDEX IF NOT EXISTS idx_learner_access_time ON learner_access_events(accessed_at);
CREATE TABLE IF NOT EXISTS lesson_access_events (
 event_id TEXT PRIMARY KEY, enrollment_id TEXT NOT NULL, lesson_id TEXT NOT NULL,
 accessed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (enrollment_id) REFERENCES course_enrollments(enrollment_id),
 FOREIGN KEY (lesson_id) REFERENCES course_lessons(lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_lesson_access_enrollment_time ON lesson_access_events(enrollment_id,accessed_at);
CREATE INDEX IF NOT EXISTS idx_lesson_access_lesson_time ON lesson_access_events(lesson_id,accessed_at);
CREATE INDEX IF NOT EXISTS idx_lesson_access_time ON lesson_access_events(accessed_at);

-- Certificate revocation audit and reason fields.
ALTER TABLE course_certificates ADD COLUMN revoked_reason TEXT;
CREATE TABLE IF NOT EXISTS academy_admin_audit (
 action_id TEXT PRIMARY KEY,
 action_type TEXT NOT NULL,
 certificate_id TEXT,
 enrollment_id TEXT,
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academy_admin_audit_created ON academy_admin_audit(created_at);
