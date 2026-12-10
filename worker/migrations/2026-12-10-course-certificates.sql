-- STARLINK MASTERS Academy assessments and verifiable course certificates.
-- Run once against the existing starlink-masters-payments D1 database.

CREATE TABLE IF NOT EXISTS course_assessment_attempts (
  attempt_id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL,
  course_name TEXT NOT NULL,
  learner_name TEXT NOT NULL,
  score_percent INTEGER NOT NULL,
  passed INTEGER NOT NULL CHECK (passed IN (0,1)),
  answers_json TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (enrollment_id) REFERENCES course_enrollments(enrollment_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_attempts_enrollment
  ON course_assessment_attempts(enrollment_id, submitted_at);

CREATE TABLE IF NOT EXISTS course_certificates (
  certificate_id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL UNIQUE,
  learner_name TEXT NOT NULL,
  course_name TEXT NOT NULL,
  score_percent INTEGER NOT NULL,
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT,
  FOREIGN KEY (enrollment_id) REFERENCES course_enrollments(enrollment_id)
);

CREATE INDEX IF NOT EXISTS idx_course_certificates_issued
  ON course_certificates(issued_at);
