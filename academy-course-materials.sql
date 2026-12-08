-- STARLINK MASTERS Academy initial lesson pack
-- Run in Cloudflare D1: starlink-masters-payments.
-- Safe to re-run: INSERT OR IGNORE preserves existing lesson rows and learner progress.
-- Requires the course_lessons table created by the Academy lesson migration.

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('ai-001','AI & Web Development','Module 1: AI and the Web','Understanding AI and the web',1,'## Objectives
- Explain AI, websites, browsers and search engines.
- Identify HTML, CSS and JavaScript.
- Use AI outputs critically.

## Notes
Artificial intelligence (AI) describes computer systems that perform tasks such as recognising patterns, generating text and summarising information. AI can support learning and development, but it can produce incorrect or biased answers. Verify important claims using reliable sources.

A website is a collection of pages served under a domain. A browser displays web pages; a search engine helps users find them. HTML structures content, CSS controls presentation, and JavaScript adds interaction.

## Practical activity
Visit three Kenyan websites. Identify each domain, navigation menu and main purpose. Ask an AI assistant to explain one web concept and verify its answer independently.

## Knowledge check
1. How does a browser differ from a search engine?
2. What are the three core front-end technologies?
3. Why should AI-generated information be checked?

## Assignment
Write a brief for a small-business website, identifying its audience, purpose and three pages.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('ai-002','AI & Web Development','Module 2: HTML and CSS','Build and style your first web page',2,'## Objectives
- Create a valid HTML page.
- Add headings, paragraphs, links, images and lists.
- Apply CSS styling.

## Notes
HTML gives web content its structure and meaning. A page contains metadata in the head and visible content in the body. Use headings in a logical order, descriptive link text and alternative text for meaningful images.

CSS controls colours, fonts, spacing and layout. Keeping structure in HTML and presentation in CSS makes a website easier to maintain and update.

## Practical activity
Create a folder named my-first-site with index.html and styles.css. Build a page for a fictional local business with a title, introduction, three services and a contact link. Link the stylesheet and test the page in a browser.

## Knowledge check
1. Where does visible page content go?
2. What is the purpose of image alt text?
3. What does CSS control?

## Assignment
Create a one-page business profile with a responsive layout and accessible headings.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('ai-003','AI & Web Development','Module 3: JavaScript and publishing','Add interaction and publish responsibly',3,'## Objectives
- Explain variables, functions and events.
- Add a simple interaction to a page.
- Understand hosting, domains and web security.

## Notes
JavaScript makes pages interactive. Variables store values: use const when a value should not be reassigned and let when it may change. Functions group instructions. Event listeners respond to actions such as button clicks. The Document Object Model (DOM) lets scripts read and update page elements.

A domain is a website address; hosting stores and serves site files. HTTPS encrypts traffic. Never put passwords, API keys, M-Pesa credentials or private tokens in public browser code. Validate important input on the server as well as in the browser.

## Practical activity
Add a button that changes a message when clicked. Create a simple enquiry form and test empty and completed submissions. Check the page on a mobile-sized screen.

## Knowledge check
1. What is an event listener?
2. Why is server-side validation needed?
3. Why must secrets stay out of front-end code?

## Final project
Build a responsive three-page website (Home, Services, Contact). Submit source files, screenshots and a short note explaining how you tested the site and verified any AI assistance.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('computer-001','Computer Literacy','Module 1: Computer foundations','Computer components and operating systems',1,'## Objectives
- Identify input, processing, storage and output components.
- Distinguish hardware from software.
- Start and shut down a computer safely.

## Notes
A computer receives input, processes data, stores information and produces output. A keyboard and mouse are input devices; a monitor and printer are output devices. The processor executes instructions. RAM temporarily holds data while programs run; storage retains files when power is off.

Hardware is the physical equipment. Software is the programs and instructions. An operating system manages devices, files and applications.

Keep liquids away from equipment, use clean dry hands and shut down through the operating system rather than removing power abruptly.

## Practical activity
Identify the monitor, system unit or laptop body, keyboard, mouse/touchpad and available ports. Start the computer, open an application and shut down correctly.

## Knowledge check
1. Give two input-device examples.
2. How does RAM differ from storage?
3. What does an operating system do?

## Assignment
List the main parts of a computer setup and explain the purpose of each.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('computer-002','Computer Literacy','Module 2: Files and productivity','Manage files, folders and documents',2,'## Objectives
- Create, rename, copy and move files.
- Organise folders and backups.
- Create and export a simple document.

## Notes
A file stores information such as a document, image or spreadsheet. A folder groups files. Extensions such as .docx, .pdf, .jpg and .xlsx indicate common formats. Use clear names and save work in a known location. Copying creates another version; moving changes location. Back up important work to a trusted external drive or approved cloud account.

Word processors support letters, reports and notices. Use consistent headings, readable fonts and spell-checking. Preview a document before printing; PDF export helps preserve layout when sharing.

## Practical activity
Create a folder named Computer_Literacy_Practice with Documents and Images subfolders. Create a one-page community meeting notice, save it in Documents and export a PDF copy.

## Knowledge check
1. What is a folder used for?
2. Why should important files be backed up?
3. What is one advantage of PDF?

## Assignment
Submit an organised folder structure and a one-page formatted notice in editable and PDF formats.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('computer-003','Computer Literacy','Module 3: Internet and digital safety','Use the internet, email and online services safely',3,'## Objectives
- Search for information and assess source reliability.
- Compose an email with an attachment.
- Recognise phishing and protect personal information.

## Notes
Search with specific terms and check the publisher, date, evidence and purpose of a page. Prefer official sources for public services. HTTPS encrypts a connection but does not guarantee that a site is honest.

A professional email has a clear recipient, subject and concise message. Check the address and attachment before sending. Be cautious with unexpected links, urgent payment requests and unknown attachments. Use unique passwords and multi-factor authentication where available. Never share M-Pesa PINs, passwords or one-time codes.

Digital citizenship includes respectful communication, privacy protection, copyright awareness and checking facts before sharing them.

## Practical activity
Find information about a Kenyan public service on its official website. Draft a practice email with a clear subject and attach a non-sensitive sample document.

## Knowledge check
1. What makes a source reliable?
2. Name two signs of phishing.
3. Should support staff ask for your M-Pesa PIN?

## Final project
Prepare an online safety checklist for a household or small business and demonstrate a safe email with an attachment.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-002','Excel for Work & Business','Module 1: Spreadsheet foundations','Entering, editing and formatting data',2,'## Objectives
- Enter text, numbers and dates accurately.
- Edit and copy cell contents.
- Apply number formats.

## Notes
Cells may contain text, numbers, dates or formulas. Formatting changes how a value appears, not the underlying value. Use consistent date formats and currency or percentage number formats. Avoid typing currency symbols into numeric values when a number format can display them. The formula bar helps inspect and edit cell contents. Autofill extends patterns and formulas; always check the result.

## Practical activity
Create a daily sales sheet with Date, Item, Quantity, Unit Price and Total. Enter five sample transactions, format dates and prices, and make headings readable.

## Knowledge check
1. What is the difference between a value and its format?
2. Why enter dates consistently?
3. What does Autofill do?

## Assignment
Prepare a formatted daily sales table containing at least ten sample transactions.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-003','Excel for Work & Business','Module 2: Formulas and functions','Calculate with formulas and core functions',3,'## Objectives
- Write formulas using cell references.
- Use arithmetic operators.
- Apply SUM, AVERAGE, MIN, MAX and COUNT.

## Notes
A formula begins with an equals sign. For example, =C2*D2 multiplies quantity by unit price. Relative references adjust when copied; absolute references such as $A$2 remain fixed. SUM adds values, AVERAGE calculates the mean, MIN and MAX return extremes, and COUNT counts numeric cells. Use parentheses to make calculation order clear.

## Practical activity
In your sales sheet, calculate each line total with =C2*D2. Use =SUM(E2:E6) for total sales, =AVERAGE(E2:E6) for average sale and =MAX(E2:E6) for the largest sale. Change a quantity and observe the update.

## Knowledge check
1. What character begins a formula?
2. When is an absolute reference useful?
3. Which function adds a range?

## Assignment
Create a monthly expense table with at least eight items. Calculate total, average, highest and lowest expense.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-004','Excel for Work & Business','Module 3: Business analysis and reporting','Use IF, SUMIF, filters and charts',4,'## Objectives
- Sort and filter records safely.
- Use IF and SUMIF.
- Build a simple business summary.

## Notes
Sort the complete table so related fields remain together. Filters show only records matching selected criteria. IF returns one result when a condition is true and another when false, for example =IF(C2<=D2,"Reorder","Sufficient"). SUMIF adds values matching a condition, for example =SUMIF(B2:B20,"Transport",C2:C20).

Column charts compare categories; line charts show trends over time. Data validation can restrict entries to a list or range. Check for blanks, duplicates and inconsistent labels before reporting.

## Practical activity
Build a stock list with Product, Category, Quantity and Reorder Level. Add an IF status formula, filter for Reorder and create a chart of stock by category.

## Knowledge check
1. Why sort the whole table?
2. What does IF return?
3. Which chart can show a trend over time?

## Final project
Create a small-shop workbook with sales, expenses, stock status, summary formulas and one chart. Explain three decisions the owner could make from it.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('data-001','Data Analysis Foundations','Module 1: Understanding data','Data types and asking answerable questions',1,'## Objectives
- Define data and data analysis.
- Distinguish categorical and numerical variables.
- Frame an answerable analysis question.

## Notes
Data are recorded observations; information is data interpreted in context. Analysis involves defining a question, collecting relevant data, cleaning it, exploring patterns, communicating findings and recognising limitations.

Categorical data describe groups such as county or product type. Numerical data represent counts or measurements. Discrete values are countable; continuous values can take a range. An identifier made of digits, such as a phone number, is not a measurement to average.

Define the population, period, measures and intended decision before collecting data. Avoid collecting personal information that is not needed.

## Practical activity
Choose a small-business question such as which products sell most frequently. Define the period, unit of analysis, required fields and intended use of the findings.

## Knowledge check
1. Is a phone number a numerical measurement?
2. What is categorical data?
3. Why define a question first?

## Assignment
Write an analysis brief stating the question, purpose, population, period and three variables required.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('data-002','Data Analysis Foundations','Module 2: Data preparation','Clean and validate a dataset',2,'## Objectives
- Identify missing, duplicate and inconsistent records.
- Apply basic data-cleaning checks.
- Document corrections.

## Notes
Common quality problems include missing values, duplicate rows, inconsistent categories, impossible values, incorrect data types and typing errors. Preserve an untouched copy of the original file. Inspect column names, row counts, data types and missing values. Standardise labels and dates only where justified. Remove duplicates only after defining what makes a record unique. Do not silently alter unusual values; check the source or document an assumption.

A cleaning log records the issue, action and reason. This makes the work reproducible and easier to review.

## Practical activity
Inspect a sample customer-orders table. Identify duplicate order IDs, blank quantities, inconsistent category labels and invalid dates. Correct only values supported by evidence and record each change.

## Knowledge check
1. Why preserve the original dataset?
2. What should you do with an unverified unusual value?
3. How can duplicates distort totals?

## Assignment
Submit a cleaned sample dataset and a data-quality log describing at least five checks.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('data-003','Data Analysis Foundations','Module 3: Analysis and communication','Summarise data and present evidence-based insights',3,'## Objectives
- Calculate mean, median, minimum, maximum and counts.
- Select appropriate charts.
- Distinguish observation, interpretation and recommendation.

## Notes
The mean is the sum divided by the number of observations and can be influenced by extreme values. The median is the middle value after sorting and is often more representative when data are skewed. Bar charts compare categories; line charts show trends over time; histograms show numerical distributions. Label axes, units and periods clearly.

An observation describes what data show. An interpretation explains what a pattern may mean. A recommendation proposes an action linked to evidence. Correlation alone does not prove causation. Reports should state the source, method, limitations and next steps. Aggregate or remove personal identifiers when individual detail is unnecessary.

## Practical activity
Calculate mean, median, minimum and maximum for sample weekly sales. Create a chart and write two observations, one recommendation and one limitation.

## Knowledge check
1. Which is less affected by extreme values: mean or median?
2. Which chart shows change over time?
3. Why does correlation not prove causation?

## Final project
Analyse a sample sales or expense dataset. Submit a cleaned file, methods note, two charts and a one-page report with three findings, two recommendations and limitations.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

SELECT course_name,status,COUNT(*) AS lesson_count
FROM course_lessons GROUP BY course_name,status ORDER BY course_name,status;

SELECT course_name,module_title,lesson_order,lesson_title,status
FROM course_lessons ORDER BY course_name,lesson_order;
