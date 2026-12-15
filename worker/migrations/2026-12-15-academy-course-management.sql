-- STARLINK MASTERS Academy course catalogue.
-- Apply to D1 database starlink-masters-payments before deploying the Worker update.
-- Seeds existing courses without changing any lesson, payment, enrolment, progress or certificate rows.
CREATE TABLE IF NOT EXISTS academy_courses (
 course_id TEXT PRIMARY KEY,
 course_name TEXT NOT NULL UNIQUE,
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academy_courses_status_name ON academy_courses(status,course_name);
INSERT OR IGNORE INTO academy_courses (course_id,course_name,description,status) VALUES
 ('course-ai-web','AI & Web Development','Build practical AI, web development and publishing skills.','active'),
 ('course-computer-literacy','Computer Literacy','Develop essential computer, file management and digital safety skills.','active'),
 ('course-excel-business','Excel for Work & Business','Use spreadsheets, formulas and business reporting confidently.','active'),
 ('course-data-analysis','Data Analysis Foundations','Learn data types, preparation, exploration and communication.','active');
