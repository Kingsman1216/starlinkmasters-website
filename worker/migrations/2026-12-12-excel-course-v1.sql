-- STARLINK MASTERS Academy: Excel for Work & Business, Curriculum v1.0
-- Apply to the Cloudflare D1 database bound to the Academy Worker (starlink-masters-payments).
-- Idempotent: archives the four legacy Excel lessons, preserves all learner progress rows,
-- and inserts the fourteen structured v1 lessons once. No payment or enrolment rows are changed.
-- Review the content before applying to production.

UPDATE course_lessons
SET status = 'archived', updated_at = CURRENT_TIMESTAMP
WHERE course_name = 'Excel for Work & Business'
  AND lesson_id IN ('excel-001','excel-002','excel-003','excel-004');

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-01','Excel for Work & Business','Module 1: Spreadsheet foundations','Workbooks, worksheets, cells and navigation',1,'## Learning outcomes
- Distinguish a workbook, worksheet, row, column, cell and range.
- Navigate, select, rename, insert and move worksheets.
- Save a workbook in an appropriate format.

## Core lesson
An Excel workbook is the file that contains one or more worksheets. A worksheet is a grid of rows and columns. A cell is identified by its column letter and row number: B4 means column B, row 4. A range is a group of cells, such as A1:D20. The Name Box can jump to a cell or range; the formula bar displays the active cell''s contents.

Use separate worksheets for related tasks such as Sales, Expenses and Summary. Give sheets clear names, keep one header row per data table and avoid merged cells inside data tables. Save working files as .xlsx. Export a PDF copy only when a fixed-layout document is needed.

## Demonstration
Create a workbook named Shop_Records.xlsx. Rename Sheet1 to Sales, add Expenses and Summary sheets, and enter headers Date, Receipt, Product, Quantity, Unit Price and Sales Total in row 1.

## Guided practice
Enter five fictional sales records. Practise selecting A1, a whole column, a row and the range A1:F6. Save, close and reopen the workbook.

## Knowledge check
1. What does the reference C7 identify?
2. What is the difference between a workbook and a worksheet?
3. Why should data tables avoid merged cells?

## Assignment
Submit a workbook with Sales, Expenses and Summary worksheets, clear names and correctly labelled headers.
## Self-check
C7 is column C, row 7. A workbook contains worksheets. Merged cells interfere with sorting, filtering and structured data operations.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-02','Excel for Work & Business','Module 2: Data entry, tables and formatting','Enter, structure and present reliable business data',2,'## Learning outcomes
- Enter text, numbers, dates and currency values consistently.
- Convert a range into an Excel Table.
- Apply number formats, filters and useful table styles.

## Core lesson
Keep raw values numeric. Enter 1250 as a number and apply a currency format to display KSh; do not type "KSh" into every numeric cell. Use genuine date values and a consistent date display. A percentage is stored as a decimal: 15% is 0.15. Formatting changes presentation, not the underlying value.

Convert a clean data range to a Table using Insert > Table or Ctrl+T, and confirm that the header row is present. Tables expand as records are added and provide filter controls. Use descriptive, unique column headings. Avoid blank rows within the data table.

## Demonstration
Create a sales table with Date, ReceiptNo, Product, Category, Quantity, UnitPrice and Sales. Format Date as a date, UnitPrice and Sales as KSh, and Quantity as a whole number. Convert the range into a table named tblSales.

## Guided practice
Add ten fictional sales transactions. Filter the table to one product, sort Sales from largest to smallest, then clear the filters.

## Knowledge check
1. Why should currency remain numeric rather than be typed as text?
2. What does Ctrl+T do in Excel?
3. What can happen if a table has blank rows in its middle?

## Assignment
Build a formatted sales table with at least 15 fictional transactions and consistent data types.
## Self-check
Numeric values can be calculated. Ctrl+T creates a Table. Blank rows can split a data range and cause incomplete sorting or analysis.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-03','Excel for Work & Business','Module 3: Formulas and cell references','Build accurate calculations that copy correctly',3,'## Learning outcomes
- Write arithmetic formulas using cell references.
- Explain relative, absolute and mixed references.
- Use order of operations and copy formulas safely.

## Core lesson
Every Excel formula starts with =. Operators include +, -, *, / and ^. Use parentheses to make intended calculation order clear. For a sales line, Sales = Quantity × Unit Price. If Quantity is in D2 and UnitPrice in E2, enter =D2*E2.

A relative reference such as A2 changes when a formula is copied. An absolute reference such as $A$2 stays fixed. Mixed references such as A$2 or $A2 lock only the row or column. Press F4 while editing a reference to cycle through reference types in supported desktop versions.

## Demonstration
In F2 enter =D2*E2, then fill the formula down. Place a tax rate such as 16% in J1. Calculate tax using =F2*$J$1 and copy down. Change J1 and observe how all calculations update.

## Guided practice
Create a discount column. Put a discount rate in one fixed cell and calculate discounted sales using an absolute reference. Check the first, middle and last rows.

## Knowledge check
1. What happens to A2 when copied one row down?
2. Which reference keeps both row and column fixed?
3. Why use parentheses in a complex formula?

## Assignment
Create a sales calculator with quantity, unit price, gross sales, discount rate and net sales. Include at least 12 rows and use an absolute reference for the rate.
## Self-check
A2 normally becomes A3. $A$2 remains fixed. Parentheses make calculation order explicit and reduce errors.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-04','Excel for Work & Business','Module 4: Essential functions','Summarise totals, averages, counts and extremes',4,'## Learning outcomes
- Use SUM, AVERAGE, MIN, MAX, COUNT and COUNTA.
- Select correct ranges and interpret results.
- Check calculations against sample records.

## Core lesson
Functions are predefined formulas. SUM adds values; AVERAGE calculates the arithmetic mean; MIN and MAX return the smallest and largest values; COUNT counts numeric cells; COUNTA counts non-empty cells. For sales in F2:F16, examples are =SUM(F2:F16), =AVERAGE(F2:F16), =MIN(F2:F16), =MAX(F2:F16), =COUNT(F2:F16) and =COUNTA(C2:C16).

COUNT does not count text labels. COUNTA counts any non-empty cell. Blank cells and zeros are different: a blank has no recorded value, while zero is a numeric value. Use a clearly defined range and verify that it includes all relevant rows.

## Demonstration
Create a Summary sheet showing total sales, average sale, highest sale, lowest sale, number of numeric sales and number of product entries. Link formulas to the Sales table.

## Guided practice
Add two more records and check that your summary includes them. If using a normal range, extend the range; if using a Table, use structured references or confirm that the table expanded.

## Knowledge check
1. Which function counts numeric cells?
2. How does COUNTA differ from COUNT?
3. Why is zero not the same as a blank?

## Assignment
Prepare a monthly expense summary using all six functions and explain what each result tells a business owner.
## Self-check
COUNT counts numeric cells; COUNTA counts non-empty cells. Zero is a recorded number and affects calculations.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-05','Excel for Work & Business','Module 5: Logical functions','Use IF, AND, OR and IFERROR for business rules',5,'## Learning outcomes
- Build IF formulas with clear conditions.
- Combine conditions using AND and OR.
- Handle expected formula errors with IFERROR.

## Core lesson
IF tests a condition and returns one result when true and another when false. Example: =IF(D2<=E2,"REORDER","OK") where D2 is stock quantity and E2 is reorder level. AND returns TRUE only when every condition is true; OR returns TRUE when at least one condition is true. Combine them with IF, such as =IF(AND(D2<=E2,F2="Active"),"Review","OK").

IFERROR returns a chosen value if a formula produces an error. Use it to make reports readable, not to hide broken logic. During development, inspect the underlying error before deciding how to handle it.

## Demonstration
Create a stock status formula, a sales target status formula and a formula that displays "Not found" when a lookup fails. Test boundary values equal to the target or reorder level.

## Guided practice
Use IF to classify sales as High or Standard, AND to identify products that are both active and below reorder level, and OR to flag products in either of two priority categories.

## Knowledge check
1. What does IF evaluate?
2. When does AND return TRUE?
3. Why should IFERROR not be used to conceal every error?

## Assignment
Create a stock-monitoring sheet with reorder flags and a sales-target status. Include at least three test cases for each rule.
## Self-check
IF evaluates a logical test. AND requires all tests to be true. IFERROR should handle anticipated errors only after the formula logic has been checked.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-06','Excel for Work & Business','Module 6: Conditional aggregation','Summarise records by category, product or period',6,'## Learning outcomes
- Apply SUMIF and SUMIFS.
- Apply COUNTIF and COUNTIFS.
- Use AVERAGEIF for grouped performance.

## Core lesson
Conditional aggregation calculates totals or counts for records matching criteria. SUMIF adds values for one condition; SUMIFS adds values meeting multiple conditions. COUNTIF and COUNTIFS count matching records. AVERAGEIF calculates an average for records meeting a condition.

Examples using Category in C and Sales in F:
- =SUMIF(C2:C100,"Transport",F2:F100)
- =SUMIFS(F2:F100,C2:C100,"Food",A2:A100,">="&DATE(2026,1,1))
- =COUNTIF(C2:C100,"Electronics")
- =COUNTIFS(C2:C100,"Food",D2:D100,">=5")
- =AVERAGEIF(C2:C100,"Food",F2:F100)

Criteria can refer to cells, which makes reports easier to update. Ensure the criteria range and sum/average range cover the same rows.

## Demonstration
Build a category summary with total sales, transaction count and average sale for each product category. Add a date criterion to calculate monthly totals.

## Guided practice
Use a dropdown or criteria cell to choose a category. Link the selected category to SUMIF and COUNTIF formulas.

## Knowledge check
1. Which function supports multiple sum criteria?
2. What is the purpose of the ampersand in a criterion such as ">="&H2?
3. Why should criteria and sum ranges have matching dimensions?

## Assignment
Create a report showing monthly sales and transaction counts by category, using at least two criteria in one formula.
## Self-check
SUMIFS handles multiple sum conditions. The ampersand joins an operator to a cell value. Matching ranges ensure each criterion is tested against the corresponding record.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-07','Excel for Work & Business','Module 7: Lookup and reference functions','Match records across business tables',7,'## Learning outcomes
- Use XLOOKUP where available.
- Use VLOOKUP and INDEX/MATCH as alternatives.
- Handle missing matches and verify lookup keys.

## Core lesson
Lookups retrieve information from another table. XLOOKUP searches a lookup array and returns a value from a corresponding return array. Example: =XLOOKUP(A2,Products[ProductID],Products[UnitPrice],"Not found"). Use an exact match for identifiers unless an approximate match is deliberately required.

VLOOKUP searches the first column of a table and returns a value from a specified column to its right. Example: =VLOOKUP(A2,$J$2:$L$20,3,FALSE). FALSE requests an exact match. INDEX/MATCH offers flexible lookup arrangements: =INDEX($L$2:$L$20,MATCH(A2,$J$2:$J$20,0)).

Lookup keys should be unique where one record is expected. Watch for leading/trailing spaces, inconsistent data types and duplicate IDs. Use IFERROR or XLOOKUP''s not-found argument to handle missing matches after checking the source data.

## Demonstration
Create a Products table with ProductID, ProductName and UnitPrice. In a sales table, enter ProductID and retrieve ProductName and UnitPrice automatically.

## Guided practice
Test a valid key, a missing key, a duplicate key and a key stored as text instead of a number. Explain the result in each case.

## Knowledge check
1. What does FALSE mean in VLOOKUP''s fourth argument?
2. What is a lookup key?
3. Why should duplicate identifiers be investigated?

## Assignment
Build an invoice sheet where entering a ProductID retrieves product name and price. Include a clear missing-product message.
## Self-check
FALSE requests an exact VLOOKUP match. A lookup key identifies the record. Duplicate keys can return ambiguous or unintended results.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-08','Excel for Work & Business','Module 8: Data cleaning and preparation','Prepare raw data before analysis',8,'## Learning outcomes
- Detect blanks, duplicates and inconsistent entries.
- Clean text and standardise dates and categories.
- Document transformations without destroying source data.

## Core lesson
Analysis quality depends on input quality. Keep an untouched copy of raw data. Inspect row counts, column names, data types, missing values, duplicate identifiers and unusual values. Do not delete a record simply because it looks unusual; verify it or document the decision.

Useful functions include TRIM to remove extra spaces, CLEAN to remove non-printing characters, UPPER/LOWER/PROPER to standardise text, and SUBSTITUTE to replace known text patterns. Remove Duplicates is useful only after defining which columns make a record unique. Text to Columns can split combined fields. Find and Replace should be used carefully and reviewed.

Standardise dates and category labels. Keep phone numbers, IDs and postal codes as text when leading zeros or exact character sequences matter. Use filters and conditional formatting to find blanks or outliers.

## Demonstration
Clean a customer-orders list containing inconsistent county names, extra spaces, duplicate order IDs and mixed date formats. Preserve the original sheet and create a cleaned copy.

## Guided practice
Create a cleaning log with columns Issue, Record/Range, Action, Reason and Reviewer. Record every change.

## Knowledge check
1. Why preserve raw data?
2. What does TRIM do?
3. When should duplicates be removed?

## Assignment
Submit raw and cleaned versions of a sample dataset plus a cleaning log documenting at least five issues and actions.
## Self-check
Raw data preserves the source. TRIM removes excess spaces. Remove duplicates only after defining a valid unique-record rule.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-09','Excel for Work & Business','Module 9: Data validation and controls','Prevent avoidable data-entry errors',9,'## Learning outcomes
- Create dropdown lists with Data Validation.
- Restrict numeric and date input.
- Add input messages and error alerts.

## Core lesson
Data Validation limits what can be entered into a cell. A list validation creates a dropdown for consistent categories. Whole-number and decimal rules can enforce allowed ranges. Date rules can restrict entries to a period. Input messages explain what users should enter; error alerts can stop or warn about invalid values.

Use a separate Lists worksheet for controlled values such as product categories, payment methods and counties. Use named ranges or Table-based lists where appropriate. Protect formula cells when sharing a template, but remember worksheet protection is not a substitute for secure access controls or backups.

## Demonstration
Create a sales-entry form with dropdowns for Product and PaymentMethod, a positive whole-number rule for Quantity, and a valid date range. Add a message explaining each field.

## Guided practice
Try entering a category not in the list, a negative quantity and a date outside the allowed period. Observe the error alerts and correct the values.

## Knowledge check
1. What is a benefit of a dropdown list?
2. Which validation type can restrict dates?
3. Does worksheet protection encrypt a workbook?

## Assignment
Create a controlled data-entry template with at least three dropdowns and two numeric/date validation rules. Test valid and invalid inputs.
## Self-check
Dropdowns standardise entries. Date validation restricts dates. Worksheet protection does not provide encryption or replace proper security.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-10','Excel for Work & Business','Module 10: Charts and visualisation','Choose charts that communicate the right message',10,'## Learning outcomes
- Select chart types appropriate to a question.
- Create and format charts with meaningful labels.
- Avoid misleading visual design.

## Core lesson
A chart should answer a clear question. Column or bar charts compare categories; line charts show change over time; pie charts are suitable only for a small number of parts that make up one whole; scatter plots show relationships between two numerical variables. Use a table when exact values matter more than visual patterns.

Every chart needs a descriptive title and, where appropriate, labelled axes, units, period and source. Avoid truncated axes that exaggerate differences, unnecessary 3-D effects and too many colours. Keep category order meaningful and distinguish actual results from targets or forecasts.

## Demonstration
Create a column chart of sales by product, a line chart of monthly sales and a bar chart of expenses by category. Add titles, labels and KSh units.

## Guided practice
Show the same dataset using two chart types. Explain which chart answers the business question more clearly and why.

## Knowledge check
1. Which chart is suitable for a monthly trend?
2. Why label axes and units?
3. When can a pie chart become difficult to interpret?

## Assignment
Submit three charts from your practice dataset and a short note explaining the question each chart answers.
## Self-check
A line chart is suitable for a time trend. Labels give context and units. Pie charts become difficult with many small categories.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-11','Excel for Work & Business','Module 11: PivotTables and PivotCharts','Analyse large tables without writing many formulas',11,'## Learning outcomes
- Create and refresh a PivotTable.
- Group, filter and summarise data.
- Use PivotCharts and slicers for interactive analysis.

## Core lesson
A PivotTable summarises a structured data source by rearranging fields into Rows, Columns, Values and Filters. For sales data, put Product in Rows and Sales in Values to see sales by product. Change the value calculation from Count to Sum where required. Add Date to Rows and group by month when supported. Use filters or slicers to focus on a category, branch or period.

A PivotTable is a summary, not a replacement for the source data. Refresh it after source records change. Ensure the source has one header row, no merged cells and consistent columns. A PivotChart visualises the summary and responds to supported filters and slicers.

## Demonstration
Create a PivotTable from tblSales showing total sales by Category and Product. Add Month as a column or filter and insert a slicer for PaymentMethod.

## Guided practice
Refresh after adding new transactions. Compare the PivotTable total with a SUM formula to check consistency.

## Knowledge check
1. What are the four main PivotTable field areas?
2. Why refresh a PivotTable?
3. What does a slicer provide?

## Assignment
Submit a PivotTable and PivotChart showing sales by product and month, with at least one working slicer.
## Self-check
The field areas are Filters, Columns, Rows and Values. Refresh updates the summary. A slicer provides a visual filter control.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-12','Excel for Work & Business','Module 12: Business reporting and KPIs','Turn spreadsheet results into management information',12,'## Learning outcomes
- Define a KPI with a formula and reporting period.
- Build a concise monthly report.
- Explain variance, trends and limitations.

## Core lesson
A useful business report links measures to decisions. A KPI should have a name, definition, formula, owner, target, reporting period and source. Examples include total sales, gross profit, expense ratio, average transaction value, stock-out count and collection rate. Define whether figures are daily, monthly or year-to-date and whether they are actuals or estimates.

A basic profit calculation is Revenue minus Cost of Sales and Expenses, but use a consistent accounting definition. Variance is Actual minus Target; percentage variance can be calculated as (Actual-Target)/Target when Target is not zero. Explain whether a positive variance is favourable or unfavourable for the measure.

A management report should include a short summary, key KPIs, a trend or comparison, exceptions, recommendations and limitations. Reconcile totals to the underlying records and avoid presenting estimates as confirmed figures.

## Demonstration
Build a one-page monthly report with sales, expenses, gross profit, transaction count, average transaction value and target variance. Include reporting dates and source notes.

## Guided practice
Write three evidence-based observations and one action. Distinguish a measured result from a possible explanation.

## Knowledge check
1. What should a KPI definition include?
2. How is variance calculated?
3. Why identify the reporting period and source?

## Assignment
Prepare a monthly management report with at least five KPIs, one comparison and three concise findings.
## Self-check
A KPI needs a definition, formula, target, period and source. Variance is actual minus target. Period and source make results interpretable and traceable.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-13','Excel for Work & Business','Module 13: Power Query and repeatable imports','Automate routine data preparation',13,'## Learning outcomes
- Import data from CSV and workbook files.
- Apply repeatable cleaning steps in Power Query.
- Append or merge compatible tables and refresh results.

## Core lesson
Power Query is a data connection and transformation tool available in supported desktop versions of Excel. It records transformation steps so that a similar process can be refreshed when new source data arrives. Common operations include changing data types, removing blank rows, trimming text, splitting columns, filtering records, appending tables with the same structure and merging tables using matching keys.

Use Get Data to import a CSV or workbook. Inspect data types and preview each step. Keep source files in a stable location. After updating the source, use Refresh All and check row counts and totals. Power Query availability and features vary by Excel version and platform; if unavailable, practise the same cleaning logic with standard Excel tools and document the manual steps.

## Demonstration
Import two monthly sales CSV files, standardise column names and data types, append the records, and load the result to a worksheet table. Refresh after replacing the source files with an updated month.

## Guided practice
Merge the sales table with a Products table using ProductID. Check unmatched keys and duplicate matches before using the result.

## Knowledge check
1. What is the advantage of recorded transformation steps?
2. What is the difference between append and merge?
3. Why check unmatched keys after a merge?

## Assignment
Submit a repeatable import workflow or documented equivalent, a before/after row count and a short quality-check note.
## Self-check
Recorded steps can be refreshed. Append stacks rows; merge joins fields using a matching key. Unmatched keys can create missing lookup values or incomplete analysis.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO course_lessons
(lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at)
VALUES
('excel-v1-14','Excel for Work & Business','Module 14: Dashboard capstone','Build an interactive small-business performance dashboard',14,'## Learning outcomes
- Design a dashboard around a defined audience and business question.
- Combine formulas, PivotTables, charts and validation checks.
- Communicate KPIs, trends and actions responsibly.

## Capstone brief
Build a practical Excel dashboard for a fictional Kenyan small business. Use a supplied or self-created dataset with at least 100 sales transactions across several months and products. Include a separate product/stock table and expense records. Use fictional data only; do not upload customer personal information.

## Required workbook
1. **Read Me:** purpose, reporting period, data dictionary and instructions.
2. **Sales Data:** clean structured transaction table with dates, product IDs, quantities, prices and payment method.
3. **Expenses:** dated expense records with categories.
4. **Products & Stock:** product list, cost, selling price, quantity on hand and reorder level.
5. **Analysis:** formulas and/or PivotTables that reconcile to the source data.
6. **Dashboard:** KPI cards for sales, expenses, gross profit, transaction count and average transaction value; monthly trend; product/category comparison; stock alerts; and clear filters where supported.

## Build sequence
- Define the business questions and KPI formulas before designing charts.
- Validate and clean the source tables.
- Calculate totals and check them against independent SUM formulas.
- Create PivotTables or conditional formulas for monthly and product summaries.
- Add charts and slicers where available.
- Use clear titles, KSh units, date periods and concise annotations.
- Test filters, refresh operations, formulas and mobile/print readability.

## Assessment rubric (100 marks)
- Data structure, accuracy and validation: 20
- Formula and function correctness: 20
- Analysis and reconciliation: 20
- Dashboard design and usability: 15
- Business interpretation and recommendations: 15
- Documentation and reproducibility: 10

## Submission
Submit the completed .xlsx workbook, a PDF or screenshot of the dashboard, a one-page findings note and a short explanation of your quality checks. A passing capstone score is 70/100. Your final course assessment is separate and must also be passed at 70%.

## Reflection
State three decisions a business owner could make from the dashboard, identify one limitation in the data and explain how you would improve the next reporting cycle.','published',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);

-- Verify the published curriculum after applying this migration.
SELECT lesson_id, module_title, lesson_title, lesson_order, status
FROM course_lessons
WHERE course_name = 'Excel for Work & Business'
ORDER BY lesson_order;
