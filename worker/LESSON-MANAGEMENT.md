# STARLINK MASTERS Academy — Lesson management

## How lesson access works

- A learner must verify a phone number and M-Pesa receipt in the Academy portal.
- The receipt must belong to a paid order with an active enrolment in the requested course.
- Only lessons with status = 'published' are returned to the learner.
- Lesson completion is stored separately for each enrolment. The learner can mark a lesson complete or reopen it.
- Draft and archived lessons are not shown.

## Database setup

Run migrations/2026-12-08-academy-lessons.sql once in the Cloudflare D1 Console for starlink-masters-payments.

Do not rerun the older course-enrolment migration. The existing payment and enrolment tables must remain intact.

## Add a lesson

Use the D1 Console and run an INSERT like this. Give every lesson a unique ID and an increasing order number within its course.

~~~sql
INSERT INTO course_lessons
  (lesson_id, course_name, module_title, lesson_title, lesson_order, content_markdown, status)
VALUES
  (
    'excel-001',
    'Excel for Work & Business',
    'Module 1: Spreadsheet Foundations',
    'Understanding Workbooks, Worksheets and Cells',
    1,
    'Learning objectives
- Understand the difference between a workbook and a worksheet.
- Identify rows, columns, cells and cell ranges.

Lesson notes
An Excel workbook is a file that can contain one or more worksheets. A worksheet is a grid made up of rows and columns. A cell is the intersection of a row and a column, identified by an address such as A1. A range is a group of selected cells, such as A1:C5.

Practice
Open a blank workbook. Rename Sheet1 to Sales. Enter Product in A1, Quantity in B1 and Unit Price in C1. Save the workbook as Practice-Sales.xlsx.

Knowledge check
1. What is the difference between a workbook and a worksheet?
2. What does the cell reference B3 identify?',
    'draft'
  );
~~~

Change the lesson_id, course, module, title, order and content for each new lesson. For other courses, use one of these exact course names:

- AI & Web Development
- Computer Literacy
- Excel for Work & Business
- Data Analysis Foundations

## Publish a lesson

After reviewing its notes and exercises, publish it:

~~~sql
UPDATE course_lessons
SET status = 'published', updated_at = CURRENT_TIMESTAMP
WHERE lesson_id = 'excel-001';
~~~

To hide a lesson temporarily, set status = 'draft'. To retire it, set status = 'archived'.

## Review lessons and progress

~~~sql
SELECT lesson_id, course_name, module_title, lesson_title, lesson_order, status
FROM course_lessons
ORDER BY course_name, lesson_order;
~~~

~~~sql
SELECT e.learner_phone, e.course_name, l.lesson_title, p.completed_at
FROM lesson_progress p
JOIN course_enrollments e ON e.enrollment_id = p.enrollment_id
JOIN course_lessons l ON l.lesson_id = p.lesson_id
ORDER BY e.learner_phone, e.course_name, l.lesson_order;
~~~

## API routes added

- POST /api/course-lessons — returns published lessons for a verified active course enrolment.
- POST /api/lesson-progress — records or clears completion for a published lesson.

Both routes require the learner phone, M-Pesa receipt and course name in the JSON body. Do not put payment credentials or diagnostic tokens in lesson content.
