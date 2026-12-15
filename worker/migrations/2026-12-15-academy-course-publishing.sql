-- Add an explicit public-catalogue publication switch for Academy courses.
-- Existing four courses remain published; newly created courses stay private until an admin publishes them.
ALTER TABLE academy_courses ADD COLUMN is_published INTEGER NOT NULL DEFAULT 0 CHECK(is_published IN (0,1));
UPDATE academy_courses SET is_published=1 WHERE course_id IN ('course-ai-web','course-computer-literacy','course-excel-business','course-data-analysis');
