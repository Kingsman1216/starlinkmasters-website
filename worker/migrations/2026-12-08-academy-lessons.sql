-- STARLINK MASTERS Academy lesson delivery and learner progress.
-- Run once in the starlink-masters-payments D1 Console before deploying the updated Worker.

CREATE TABLE IF NOT EXISTS course_lessons (
  lesson_id TEXT PRIMARY KEY,
  course_name TEXT NOT NULL,
  module_title TEXT NOT NULL,
  lesson_title TEXT NOT NULL,
  lesson_order INTEGER NOT NULL,
  content_markdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_course_lessons_course_status_order
  ON course_lessons(course_name, status, lesson_order);

CREATE TABLE IF NOT EXISTS lesson_progress (
  enrollment_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (enrollment_id, lesson_id),
  FOREIGN KEY (enrollment_id) REFERENCES course_enrollments(enrollment_id),
  FOREIGN KEY (lesson_id) REFERENCES course_lessons(lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_lesson
  ON lesson_progress(lesson_id);
