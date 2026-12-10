const PASS_MARK = 70;
const COURSE_NAMES = new Set([
  "AI & Web Development",
  "Computer Literacy",
  "Data Analysis Foundations",
  "Excel for Work & Business"
]);

// Each course has a short, course-specific final assessment.
// Correct answers remain on the Worker and are never sent to the browser.
const QUESTION_BANK = {
  "AI & Web Development": [
    { id:"ai1", q:"What does HTML primarily define on a web page?", o:["Page structure and content","Database permissions","Internet speed","Image compression"], a:0 },
    { id:"ai2", q:"Which language is primarily used to add interactivity in a browser?", o:["SQL","JavaScript","XML","Bash"], a:1 },
    { id:"ai3", q:"What is CSS used for?", o:["Styling and layout","Hosting a domain","Encrypting passwords","Managing databases"], a:0 },
    { id:"ai4", q:"What does a responsive website do?", o:["Works only on desktops","Adapts layout to different screen sizes","Blocks mobile users","Loads without HTML"], a:1 },
    { id:"ai5", q:"Which practice helps protect an API?", o:["Expose secret keys in page source","Validate inputs and keep secrets server-side","Disable all error handling","Trust every request"], a:1 },
    { id:"ai6", q:"What is a sensible use of generative AI in web development?", o:["Reviewing or drafting code that a developer checks","Replacing all testing","Publishing unverified output automatically","Sharing private credentials"], a:0 }
  ],
  "Computer Literacy": [
    { id:"cl1", q:"Which component is commonly described as the computer's main processor?", o:["CPU","Monitor","Keyboard","Printer"], a:0 },
    { id:"cl2", q:"What is the purpose of a file extension such as .pdf?", o:["Indicates the file type or format","Shows the owner's password","Measures internet speed","Deletes old files"], a:0 },
    { id:"cl3", q:"Which is the strongest password practice?", o:["Reuse one password everywhere","Use a long, unique password for each account","Use your phone number","Share it with colleagues"], a:1 },
    { id:"cl4", q:"What should you do with a suspicious email attachment?", o:["Open it immediately","Forward it to everyone","Avoid opening it and verify the sender","Disable antivirus"], a:2 },
    { id:"cl5", q:"Which application is primarily used to browse websites?", o:["Web browser","Calculator","File compressor","Media player"], a:0 },
    { id:"cl6", q:"Why are backups important?", o:["They increase screen brightness","They help recover data after loss or device failure","They replace software updates","They prevent every cyberattack"], a:1 }
  ],
  "Data Analysis Foundations": [
    { id:"da1", q:"What is the first sensible step before analysing a dataset?", o:["Inspect and understand the data","Delete all missing values automatically","Create a chart without checking columns","Publish the results"], a:0 },
    { id:"da2", q:"What does the median represent?", o:["The middle value in ordered data","The most frequent value","The sum of all values","The largest value"], a:0 },
    { id:"da3", q:"Which chart is generally suitable for comparing categories?", o:["Bar chart","A paragraph","A file tree","A network cable diagram"], a:0 },
    { id:"da4", q:"What is a missing value in a dataset?", o:["A field with no recorded value","A value that is always zero","A duplicate column name","A chart title"], a:0 },
    { id:"da5", q:"Why should analysts check for duplicate records?", o:["Duplicates can distort counts and summaries","They always improve accuracy","They make all data anonymous","They guarantee causation"], a:0 },
    { id:"da6", q:"What is the purpose of communicating analytical findings?", o:["Help people make informed decisions","Hide assumptions","Replace the underlying data","Guarantee a desired result"], a:0 }
  ],
  "Excel for Work & Business": [
    { id:"ex1", q:"Which symbol begins a formula in Excel?", o:["=","#","@","&"], a:0 },
    { id:"ex2", q:"What does SUM do?", o:["Adds selected numbers","Counts text characters only","Sorts rows alphabetically","Removes duplicates"], a:0 },
    { id:"ex3", q:"What is a cell reference such as B4?", o:["Column B, row 4","Workbook number 4","Four worksheets","A chart type"], a:0 },
    { id:"ex4", q:"Which feature is useful for displaying only rows that meet criteria?", o:["Filter","Page border","Spell check","Zoom"], a:0 },
    { id:"ex5", q:"What does an absolute reference such as $A$1 do when copied?", o:["Keeps the referenced cell fixed","Deletes the cell","Changes the sheet name","Converts text to a date"], a:0 },
    { id:"ex6", q:"Which Excel feature helps summarise and group large datasets?", o:["PivotTable","WordArt","Page colour","Freeze animation"], a:0 }
  ]
};

function normalizePhone(value) {
  const digits = String(value || "").replace(/\\D/g, "");
  if (/^0[17]\\d{8}$/.test(digits)) return "254" + digits.slice(1);
  if (/^[17]\\d{8}$/.test(digits)) return "254" + digits;
  if (/^254[17]\\d{8}$/.test(digits)) return digits;
  return null;
}
function validReceipt(value) {
  return /^[A-Z0-9]{8,12}$/.test(String(value || "").trim().toUpperCase());
}
function makeCertificateId() {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, b => (b % 36).toString(36)).join("").toUpperCase();
  return "SMA-" + new Date().getFullYear() + "-" + token;
}
async function verifiedEnrollment(env, phone, receipt, courseName) {
  return env.DB.prepare(
    "SELECT e.enrollment_id FROM payment_orders p INNER JOIN course_enrollments e ON e.order_id = p.order_id WHERE p.phone = ? AND p.mpesa_receipt = ? AND p.status = 'paid' AND e.status = 'active' AND e.course_name = ? LIMIT 1"
  ).bind(phone, receipt, courseName).first();
}
async function hasCompletedAllLessons(env, enrollmentId, courseName) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN p.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completed FROM course_lessons l LEFT JOIN lesson_progress p ON p.lesson_id = l.lesson_id AND p.enrollment_id = ? WHERE l.course_name = ? AND l.status = 'published'"
  ).bind(enrollmentId, courseName).first();
  return Number(row?.total || 0) > 0 && Number(row?.completed || 0) === Number(row?.total || 0);
}
export async function handleAssessment(request, env, origin, json) {
  if (!env.DB) return json({ error:"Learner database is not configured." },503,origin);
  let input;
  try { input = await request.json(); } catch { return json({ error:"Request body must be valid JSON." },400,origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  const courseName = String(input.courseName || "").trim();
  if (!phone || !validReceipt(receipt) || !COURSE_NAMES.has(courseName)) {
    return json({ error:"Enter valid learner details and select an enrolled course." },400,origin);
  }
  const enrollment = await verifiedEnrollment(env,phone,receipt,courseName);
  if (!enrollment) return json({ error:"This receipt does not verify an active enrolment in that course." },403,origin);
  if (!await hasCompletedAllLessons(env,enrollment.enrollment_id,courseName)) {
    return json({ error:"Complete every published lesson before taking the final assessment." },409,origin);
  }
  const existing = await env.DB.prepare(
    "SELECT certificate_id, learner_name, course_name, score_percent, issued_at FROM course_certificates WHERE enrollment_id = ? AND revoked_at IS NULL"
  ).bind(enrollment.enrollment_id).first();
  if (existing) return json({ alreadyCertified:true, certificate:existing },200,origin);
  return json({
    courseName,
    passMark:PASS_MARK,
    questionCount:QUESTION_BANK[courseName].length,
    questions:QUESTION_BANK[courseName].map(({id,q,o})=>({id,question:q,options:o}))
  },200,origin);
}
export async function handleAssessmentSubmit(request, env, origin, json) {
  if (!env.DB) return json({ error:"Learner database is not configured." },503,origin);
  let input;
  try { input = await request.json(); } catch { return json({ error:"Request body must be valid JSON." },400,origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  const courseName = String(input.courseName || "").trim();
  const learnerName = String(input.learnerName || "").trim().replace(/\\s+/g," ");
  const answers = input.answers && typeof input.answers === "object" && !Array.isArray(input.answers) ? input.answers : {};
  if (!phone || !validReceipt(receipt) || !COURSE_NAMES.has(courseName) || learnerName.length < 3 || learnerName.length > 100) {
    return json({ error:"Enter your full name and valid learner verification details." },400,origin);
  }
  const enrollment = await verifiedEnrollment(env,phone,receipt,courseName);
  if (!enrollment) return json({ error:"This receipt does not verify an active enrolment in that course." },403,origin);
  if (!await hasCompletedAllLessons(env,enrollment.enrollment_id,courseName)) {
    return json({ error:"Complete every published lesson before submitting the final assessment." },409,origin);
  }
  const existing = await env.DB.prepare(
    "SELECT certificate_id, learner_name, course_name, score_percent, issued_at FROM course_certificates WHERE enrollment_id = ? AND revoked_at IS NULL"
  ).bind(enrollment.enrollment_id).first();
  if (existing) return json({ passed:true, alreadyCertified:true, certificate:existing },200,origin);
  const questions = QUESTION_BANK[courseName];
  let correct = 0;
  for (const question of questions) {
    if (Number(answers[question.id]) === question.a) correct++;
  }
  const score = Math.round(correct / questions.length * 100);
  const passed = score >= PASS_MARK;
  const attemptId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO course_assessment_attempts (attempt_id,enrollment_id,course_name,learner_name,score_percent,passed,answers_json,submitted_at) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP)"
  ).bind(attemptId,enrollment.enrollment_id,courseName,learnerName,score,passed,JSON.stringify(answers)).run();
  if (!passed) {
    return json({ passed:false, score, passMark:PASS_MARK, correctAnswers:correct, totalQuestions:questions.length, message:"You have not reached the pass mark. Review your lessons and try again." },200,origin);
  }
  const certificateId = makeCertificateId();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO course_certificates (certificate_id,enrollment_id,learner_name,course_name,score_percent,issued_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP)"
  ).bind(certificateId,enrollment.enrollment_id,learnerName,courseName,score).run();
  const certificate = await env.DB.prepare(
    "SELECT certificate_id, learner_name, course_name, score_percent, issued_at FROM course_certificates WHERE enrollment_id = ? AND revoked_at IS NULL"
  ).bind(enrollment.enrollment_id).first();
  if (!certificate) return json({ error:"Assessment passed but certificate issuance could not be confirmed. Contact Academy support." },500,origin);
  return json({ passed:true, score, passMark:PASS_MARK, certificate },200,origin);
}
export async function handleMyCertificates(request, env, origin, json) {
  if (!env.DB) return json({ error:"Learner database is not configured." },503,origin);
  let input;
  try { input = await request.json(); } catch { return json({ error:"Request body must be valid JSON." },400,origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  if (!phone || !validReceipt(receipt)) return json({ error:"Enter a valid phone number and M-Pesa receipt." },400,origin);
  const rows = await env.DB.prepare(
    "SELECT c.certificate_id,c.learner_name,c.course_name,c.score_percent,c.issued_at FROM course_certificates c INNER JOIN course_enrollments e ON e.enrollment_id=c.enrollment_id INNER JOIN payment_orders p ON p.order_id=e.order_id WHERE p.phone=? AND p.mpesa_receipt=? AND p.status='paid' AND e.status='active' AND c.revoked_at IS NULL ORDER BY c.issued_at DESC"
  ).bind(phone,receipt).all();
  return json({ certificates:rows.results || [] },200,origin);
}
export async function handleCertificateVerify(request, env, origin, json) {
  if (!env.DB) return json({ error:"Certificate verification is temporarily unavailable." },503,origin);
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id || id.length > 64) return json({ error:"Provide a valid certificate ID." },400,origin);
  const certificate = await env.DB.prepare(
    "SELECT certificate_id,learner_name,course_name,score_percent,issued_at,revoked_at FROM course_certificates WHERE certificate_id=?"
  ).bind(id).first();
  if (!certificate) return json({ valid:false, error:"Certificate not found." },404,origin);
  if (certificate.revoked_at) return json({ valid:false, revoked:true, certificateId:id, error:"This certificate has been revoked." },200,origin);
  return json({ valid:true, certificate },200,origin);
}
