const ALLOWED_ORIGINS = new Set([
  "https://starlinkmasters.co.ke",
  "https://www.starlinkmasters.co.ke"
]);

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://starlinkmasters.co.ke",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(digits)) return "254" + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) return "254" + digits;
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  return null;
}

function darajaTimestamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.year + p.month + p.day + p.hour + p.minute + p.second;
}

function mpesaConfig(env) {
  const production = env.MPESA_ENVIRONMENT === "production";
  const shortcode = production ? env.MPESA_PROD_SHORTCODE : (env.MPESA_SHORTCODE || "174379");
  return {
    production,
    baseUrl: production ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    consumerKey: production ? env.MPESA_PROD_CONSUMER_KEY : env.MPESA_CONSUMER_KEY,
    consumerSecret: production ? env.MPESA_PROD_CONSUMER_SECRET : env.MPESA_CONSUMER_SECRET,
    passkey: production ? env.MPESA_PROD_PASSKEY : env.MPESA_PASSKEY,
    shortcode,
    partyB: production ? env.MPESA_PROD_TILL_NUMBER : shortcode,
    transactionType: production ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline"
  };
}

async function getAccessToken(env) {
  const config = mpesaConfig(env);
  const key = config.consumerKey;
  const secret = config.consumerSecret;
  if (!key || !secret) throw new Error("Missing Daraja Consumer Key or Consumer Secret Worker secret.");
  const credentials = btoa(key + ":" + secret);
  const response = await fetch(config.baseUrl + "/oauth/v1/generate?grant_type=client_credentials", {
    method: "GET",
    headers: { Authorization: "Basic " + credentials }
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { data = null; }
  if (!response.ok || !data?.access_token) {
    throw new Error("Daraja OAuth failed (HTTP " + response.status + "). " + (data?.errorMessage || raw.slice(0, 300) || "Empty response"));
  }
  return data.access_token;
}

function metadataMap(callback) {
  const items = callback?.Body?.stkCallback?.CallbackMetadata?.Item || [];
  return Object.fromEntries(items.map(item => [item.Name, item.Value]));
}

async function queryStkStatus(env, checkoutRequestId) {
  const config = mpesaConfig(env);
  if (!config.shortcode || !config.passkey) {
    throw new Error(config.production
      ? "Missing MPESA_PROD_SHORTCODE or MPESA_PROD_PASSKEY Worker configuration."
      : "Missing MPESA_SHORTCODE or MPESA_PASSKEY Worker configuration.");
  }
  const token = await getAccessToken(env);
  const timestamp = darajaTimestamp();
  const password = btoa(config.shortcode + config.passkey + timestamp);
  const response = await fetch(config.baseUrl + "/mpesa/stkpushquery/v1/query", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId
    })
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { data = null; }
  return { httpStatus: response.status, data, raw: data ? undefined : raw.slice(0, 500) };
}

async function handlePublicCourses(request,env,origin){
 if(!env.DB)return json({error:"Academy catalogue is not configured."},503,origin);
 const rows=await env.DB.prepare("SELECT course_id,course_name,description FROM academy_courses WHERE status='active' AND is_published=1 ORDER BY course_name").all();
 return json({courses:rows.results||[]},200,origin);
}
async function handleStkPush(request, env, origin) {
  if (!env.DB) return json({ error: "Payment database is not configured. Add the D1 binding named DB before enabling checkout." }, 503, origin);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }

  const phone = normalizePhone(input.phone);
  const amount = Number(input.amount);
  const courseName = String(input.course || "").trim();
  if (!phone) return json({ error: "Enter a valid Kenyan mobile number." }, 400, origin);
  if (!(await isActiveAcademyCourse(env,courseName))) return json({ error: "Select an active STARLINK MASTERS course." }, 400, origin);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 150000) return json({ error: "Amount must be a whole KSh value between 1 and 150,000." }, 400, origin);

  const config = mpesaConfig(env);
  if (!config.shortcode || !config.passkey) {
    return json({ error: config.production
      ? "Missing MPESA_PROD_SHORTCODE or MPESA_PROD_PASSKEY Worker configuration."
      : "Missing MPESA_SHORTCODE or MPESA_PASSKEY Worker configuration." }, 500, origin);
  }
  if (config.production && !config.partyB) {
    return json({ error: "Missing MPESA_PROD_TILL_NUMBER Worker variable." }, 500, origin);
  }

  const orderId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO payment_orders (order_id, phone, amount, course_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'initiated', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
  ).bind(orderId, phone, amount, courseName).run();

  try {
    const token = await getAccessToken(env);
    const timestamp = darajaTimestamp();
    const password = btoa(config.shortcode + config.passkey + timestamp);
    const stkResponse = await fetch(config.baseUrl + "/mpesa/stkpush/v1/processrequest", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: config.transactionType,
        Amount: amount,
        PartyA: phone,
        PartyB: config.partyB,
        PhoneNumber: phone,
        CallBackURL: "https://starlink-masters-api.oderajo.workers.dev/api/mpesa/callback",
        AccountReference: ("SM-" + orderId.slice(0, 10)).slice(0, 12),
        TransactionDesc: "STARLINK MASTERS order"
      })
    });
    const raw = await stkResponse.text();
    let result;
    try { result = JSON.parse(raw); } catch { result = null; }
    if (!stkResponse.ok || !result?.CheckoutRequestID) {
      await env.DB.prepare(
        "UPDATE payment_orders SET status = 'request_failed', result_desc = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?"
      ).bind(result?.errorMessage || raw.slice(0, 500) || ("STK HTTP " + stkResponse.status), orderId).run();
      return json({ success: false, orderId, error: result?.errorMessage || "Safaricom did not accept the STK request.", details: result || raw }, stkResponse.status || 502, origin);
    }

    await env.DB.prepare(
      "UPDATE payment_orders SET status = 'pending', merchant_request_id = ?, checkout_request_id = ?, response_json = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?"
    ).bind(result.MerchantRequestID || null, result.CheckoutRequestID, JSON.stringify(result), orderId).run();

    return json({
      success: true,
      message: "STK Push request sent. Check your phone.",
      orderId,
      checkoutRequestId: result.CheckoutRequestID,
      merchantRequestId: result.MerchantRequestID
    }, 200, origin);
  } catch (error) {
    await env.DB.prepare(
      "UPDATE payment_orders SET status = 'request_failed', result_desc = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?"
    ).bind(String(error.message || error).slice(0, 500), orderId).run();
    return json({ success: false, orderId, error: error.message || "Unable to send STK Push." }, 502, origin);
  }
}

async function handleCallback(request, env) {
  if (!env.DB) return json({ ResultCode: 1, ResultDesc: "Payment database is not configured." }, 503);
  let payload;
  try { payload = await request.json(); } catch {
    return json({ ResultCode: 1, ResultDesc: "Invalid callback JSON." }, 400);
  }

  const stk = payload?.Body?.stkCallback;
  const checkoutId = stk?.CheckoutRequestID;
  if (!checkoutId) return json({ ResultCode: 1, ResultDesc: "Missing CheckoutRequestID." }, 400);

  const resultCode = Number(stk.ResultCode);
  const resultDesc = String(stk.ResultDesc || "");
  const meta = metadataMap(payload);
  const order = await env.DB.prepare(
    "SELECT order_id, phone, amount, course_name FROM payment_orders WHERE checkout_request_id = ?"
  ).bind(checkoutId).first();

  if (!order) {
    await env.DB.prepare(
      "INSERT INTO payment_callback_events (checkout_request_id, result_code, payload_json, received_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)"
    ).bind(checkoutId, Number.isFinite(resultCode) ? resultCode : -1, JSON.stringify(payload)).run();
    return json({ ResultCode: 0, ResultDesc: "Callback received for reconciliation." });
  }

  let status = "failed";
  let receipt = meta.MpesaReceiptNumber || null;
  let paidAmount = meta.Amount == null ? null : Number(meta.Amount);
  let paidPhone = meta.PhoneNumber == null ? null : normalizePhone(meta.PhoneNumber);
  let queryResult = null;

  if (resultCode === 0) {
    try {
      queryResult = await queryStkStatus(env, checkoutId);
    } catch (error) {
      queryResult = { error: String(error.message || error) };
    }
    const queryCode = Number(queryResult?.data?.ResultCode);
    const queryConfirmed = queryResult?.httpStatus === 200 && queryCode === 0;
    const matchesAmount = paidAmount !== null && paidAmount === Number(order.amount);
    const matchesPhone = paidPhone !== null && paidPhone === order.phone;
    status = queryConfirmed && matchesAmount && matchesPhone && receipt ? "paid" : "review";
  }

  await env.DB.prepare(
    "UPDATE payment_orders SET status = ?, result_code = ?, result_desc = ?, mpesa_receipt = ?, paid_amount = ?, paid_phone = ?, callback_json = ?, stk_query_json = ?, updated_at = CURRENT_TIMESTAMP WHERE checkout_request_id = ?"
  ).bind(status, Number.isFinite(resultCode) ? resultCode : -1, resultDesc, receipt, paidAmount, paidPhone, JSON.stringify(payload), queryResult ? JSON.stringify(queryResult) : null, checkoutId).run();

  if (status === "paid" && env.PAYMENT_MODE === "production" && env.MPESA_ENVIRONMENT === "production" && order.course_name) {
    await env.DB.prepare("INSERT OR IGNORE INTO course_enrollments (enrollment_id, order_id, learner_phone, course_name, status, content_status, created_at) VALUES (?, ?, ?, ?, 'active', 'pending_materials', CURRENT_TIMESTAMP)")
      .bind(crypto.randomUUID(), order.order_id, order.phone, order.course_name).run();
  }

  return json({ ResultCode: 0, ResultDesc: "Callback accepted." });
}

async function handleDiagnosticStkQuery(request, env, origin) {
  const expectedToken = env.MPESA_DIAGNOSTIC_TOKEN;
  const suppliedAuthorization = request.headers.get("Authorization") || "";
  if (!expectedToken || suppliedAuthorization !== "Bearer " + expectedToken) {
    return json({ error: "Unauthorized." }, 401, origin);
  }
  if (!env.DB) return json({ error: "Payment database is not configured." }, 503, origin);

  const url = new URL(request.url);
  const orderId = url.searchParams.get("orderId");
  if (!orderId) return json({ error: "Provide orderId." }, 400, origin);

  const order = await env.DB.prepare(
    "SELECT order_id, status, checkout_request_id FROM payment_orders WHERE order_id = ?"
  ).bind(orderId).first();
  if (!order) return json({ error: "Order not found." }, 404, origin);
  if (!order.checkout_request_id) {
    return json({ error: "This order has no CheckoutRequestID yet.", orderId }, 409, origin);
  }

  let query;
  try {
    query = await queryStkStatus(env, order.checkout_request_id);
  } catch (error) {
    query = { httpStatus: 0, error: String(error.message || error) };
  }
  await env.DB.prepare(
    "UPDATE payment_orders SET stk_query_json = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?"
  ).bind(JSON.stringify(query), orderId).run();

  return json({
    orderId,
    orderStatusBeforeQuery: order.status,
    checkoutRequestId: order.checkout_request_id,
    stkQueryHttpStatus: query.httpStatus,
    stkQueryResponse: query.data || query.raw || null
  }, 200, origin);
}


async function handleLearnerAccess(request, env, origin) {
  if (!env.DB) return json({ error: "Learner database is not configured." }, 503, origin);
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Request body must be valid JSON." }, 400, origin);
  }

  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  if (!phone || !/^[A-Z0-9]{8,12}$/.test(receipt)) {
    return json({ error: "Enter the phone number used for payment and a valid M-Pesa receipt." }, 400, origin);
  }

  const verifiedPurchase = await env.DB.prepare(
    "SELECT p.order_id FROM payment_orders p INNER JOIN course_enrollments e ON e.order_id = p.order_id WHERE p.phone = ? AND p.mpesa_receipt = ? AND p.status = 'paid' AND e.status = 'active' LIMIT 1"
  ).bind(phone, receipt).first();

  if (!verifiedPurchase) {
    return json({ error: "We could not match that phone number and M-Pesa receipt to an active enrolment. Check the details or contact support." }, 404, origin);
  }

  const result = await env.DB.prepare(
    "SELECT e.enrollment_id, e.course_name, e.status, e.content_status, e.created_at FROM course_enrollments e INNER JOIN payment_orders p ON p.order_id = e.order_id WHERE p.phone = ? AND p.mpesa_receipt = ? AND p.status = 'paid' AND e.status = 'active' ORDER BY e.created_at DESC"
  ).bind(phone, receipt).all();

  const enrollments = (result.results || []).map(enrollment => ({
    enrollmentId: enrollment.enrollment_id,
    courseName: enrollment.course_name,
    status: enrollment.status,
    contentStatus: enrollment.content_status,
    enrolledAt: enrollment.created_at
  }));

  for (const enrollment of (result.results || [])) {
    await env.DB.prepare('INSERT INTO learner_access_events (event_id,enrollment_id,accessed_at) VALUES (?,?,CURRENT_TIMESTAMP)')
      .bind(crypto.randomUUID(), enrollment.enrollment_id).run();
  }

  return json({
    learner: { phone },
    enrollments
  }, 200, origin);
}

async function verifyLearnerCourse(env, phone, receipt, courseName) {
  return env.DB.prepare(
    "SELECT e.enrollment_id FROM payment_orders p INNER JOIN course_enrollments e ON e.order_id = p.order_id WHERE p.phone = ? AND p.mpesa_receipt = ? AND p.status = 'paid' AND e.status = 'active' AND e.course_name = ? LIMIT 1"
  ).bind(phone, receipt, courseName).first();
}

async function handleCourseLessons(request, env, origin) {
  if (!env.DB) return json({ error: "Learner database is not configured." }, 503, origin);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  const courseName = String(input.courseName || "").trim();
  if (!phone || !/^[A-Z0-9]{8,12}$/.test(receipt) || !(await isAcademyCourse(env,courseName))) {
    return json({ error: "Enter valid learner verification details and select an enrolled course." }, 400, origin);
  }
  const enrollment = await verifyLearnerCourse(env, phone, receipt, courseName);
  if (!enrollment) return json({ error: "This receipt does not verify an active enrolment in that course." }, 403, origin);
  const result = await env.DB.prepare(
    "SELECT l.lesson_id, l.module_title, l.lesson_title, l.lesson_order, l.content_markdown, CASE WHEN p.completed_at IS NULL THEN 0 ELSE 1 END AS completed FROM course_lessons l LEFT JOIN lesson_progress p ON p.lesson_id = l.lesson_id AND p.enrollment_id = ? WHERE l.course_name = ? AND l.status = 'published' ORDER BY l.lesson_order ASC"
  ).bind(enrollment.enrollment_id, courseName).all();
  return json({ courseName, lessons: result.results || [] }, 200, origin);
}

async function handleLessonProgress(request, env, origin) {
  if (!env.DB) return json({ error: "Learner database is not configured." }, 503, origin);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  const courseName = String(input.courseName || "").trim();
  const lessonId = String(input.lessonId || "").trim();
  const completed = input.completed === true;
  if (!phone || !/^[A-Z0-9]{8,12}$/.test(receipt) || !(await isAcademyCourse(env,courseName)) || !lessonId) {
    return json({ error: "Invalid learner, course or lesson details." }, 400, origin);
  }
  const enrollment = await verifyLearnerCourse(env, phone, receipt, courseName);
  if (!enrollment) return json({ error: "This receipt does not verify an active enrolment in that course." }, 403, origin);
  const lesson = await env.DB.prepare(
    "SELECT lesson_id FROM course_lessons WHERE lesson_id = ? AND course_name = ? AND status = 'published'"
  ).bind(lessonId, courseName).first();
  if (!lesson) return json({ error: "Published lesson not found." }, 404, origin);
  if (completed) {
    await env.DB.prepare(
      "INSERT INTO lesson_progress (enrollment_id, lesson_id, completed_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(enrollment_id, lesson_id) DO UPDATE SET completed_at = CURRENT_TIMESTAMP"
    ).bind(enrollment.enrollment_id, lessonId).run();
  } else {
    await env.DB.prepare(
      "DELETE FROM lesson_progress WHERE enrollment_id = ? AND lesson_id = ?"
    ).bind(enrollment.enrollment_id, lessonId).run();
  }
  return json({ success: true, completed }, 200, origin);
}

async function handleOrderStatus(request, env, origin) {
  if (!env.DB) return json({ error: "Payment database is not configured." }, 503, origin);
  const url = new URL(request.url);
  const orderId = url.searchParams.get("orderId");
  const phone = normalizePhone(url.searchParams.get("phone"));
  if (!orderId || !phone) return json({ error: "Provide orderId and the phone number used for checkout." }, 400, origin);

  const order = await env.DB.prepare(
    "SELECT order_id, phone, amount, course_name, status, mpesa_receipt, result_desc, created_at, updated_at FROM payment_orders WHERE order_id = ? AND phone = ?"
  ).bind(orderId, phone).first();
  if (!order) return json({ error: "Order not found." }, 404, origin);
  const enrollment = await env.DB.prepare("SELECT status, content_status, created_at FROM course_enrollments WHERE order_id = ?").bind(orderId).first();
  return json({ order, enrollment: enrollment || null }, 200, origin);
}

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
    { id:"ai6", q:"What is a sensible use of generative AI in web development?", o:["Reviewing or drafting code that a developer checks","Replacing all testing","Publishing unverified output automatically","Sharing private credentials"], a:0 },
    { id:"ai7", q:"What does DNS help translate?", o:["Domain names into IP addresses","HTML into CSS","Passwords into usernames","Images into videos"], a:0 },
    { id:"ai8", q:"What is Git commonly used for?", o:["Version control and tracking code changes","Compressing images","Registering domain names","Measuring screen size"], a:0 },
    { id:"ai9", q:"Why use semantic HTML elements?", o:["To give page content meaningful structure","To hide all page content","To replace CSS completely","To store payment credentials"], a:0 },
    { id:"ai10", q:"Why test a website on different browsers and screen sizes?", o:["To check compatibility and usability","To increase the number of passwords","To remove the need for backups","To prevent all server errors"], a:0 }
  ],
  "Computer Literacy": [
    { id:"cl1", q:"Which component is commonly described as the computer's main processor?", o:["CPU","Monitor","Keyboard","Printer"], a:0 },
    { id:"cl2", q:"What is the purpose of a file extension such as .pdf?", o:["Indicates the file type or format","Shows the owner's password","Measures internet speed","Deletes old files"], a:0 },
    { id:"cl3", q:"Which is the strongest password practice?", o:["Reuse one password everywhere","Use a long, unique password for each account","Use your phone number","Share it with colleagues"], a:1 },
    { id:"cl4", q:"What should you do with a suspicious email attachment?", o:["Open it immediately","Forward it to everyone","Avoid opening it and verify the sender","Disable antivirus"], a:2 },
    { id:"cl5", q:"Which application is primarily used to browse websites?", o:["Web browser","Calculator","File compressor","Media player"], a:0 },
    { id:"cl6", q:"Why are backups important?", o:["They increase screen brightness","They help recover data after loss or device failure","They replace software updates","They prevent every cyberattack"], a:1 },
    { id:"cl7", q:"Which device is primarily used to enter text into a computer?", o:["Keyboard","Monitor","Speaker","Projector"], a:0 },
    { id:"cl8", q:"What is RAM mainly used for?", o:["Temporary working storage while programs run","Permanent paper printing","Long-term internet hosting","Displaying sound"], a:0 },
    { id:"cl9", q:"Why should operating systems and applications be updated?", o:["To receive fixes, improvements and security patches","To delete every personal file","To disable security controls","To make passwords public"], a:0 },
    { id:"cl10", q:"What is cloud storage?", o:["Data storage accessed over the internet","A folder that exists only on paper","A computer's cooling fan","A type of keyboard"], a:0 }
  ],
  "Data Analysis Foundations": [
    { id:"da1", q:"What is the first sensible step before analysing a dataset?", o:["Inspect and understand the data","Delete all missing values automatically","Create a chart without checking columns","Publish the results"], a:0 },
    { id:"da2", q:"What does the median represent?", o:["The middle value in ordered data","The most frequent value","The sum of all values","The largest value"], a:0 },
    { id:"da3", q:"Which chart is generally suitable for comparing categories?", o:["Bar chart","A paragraph","A file tree","A network cable diagram"], a:0 },
    { id:"da4", q:"What is a missing value in a dataset?", o:["A field with no recorded value","A value that is always zero","A duplicate column name","A chart title"], a:0 },
    { id:"da5", q:"Why should analysts check for duplicate records?", o:["Duplicates can distort counts and summaries","They always improve accuracy","They make all data anonymous","They guarantee causation"], a:0 },
    { id:"da6", q:"What is the purpose of communicating analytical findings?", o:["Hide assumptions","Help people make informed decisions","Replace the underlying data","Guarantee a desired result"], a:1 },
    { id:"da7", q:"What is the arithmetic mean?", o:["The sum of values divided by the number of values","The middle value after sorting","The most frequent value","The largest value"], a:0 },
    { id:"da8", q:"What is an outlier?", o:["A value unusually far from the rest of the observations","A column heading","A missing worksheet","A chart legend"], a:0 },
    { id:"da9", q:"What does correlation alone establish?", o:["Association, not necessarily causation","Proof that one variable causes another","That data has no errors","That two values are identical"], a:0 },
    { id:"da10", q:"What should a clear data chart normally include?", o:["Meaningful title and labelled axes where relevant","Unexplained colours only","Hidden units","Randomly selected values"], a:0 }
  ],
  "Excel for Work & Business": [
    { id:"ex1", q:"Which symbol begins a formula in Excel?", o:["=","#","@","&"], a:0 },
    { id:"ex2", q:"What does a cell reference such as B4 identify?", o:["Column B, row 4","Workbook number 4","Four worksheets","A chart type"], a:0 },
    { id:"ex3", q:"Which reference keeps both the row and column fixed when copied?", o:["A2","$A$2","A$2 only","$A2 only"], a:1 },
    { id:"ex4", q:"Which function counts cells containing numeric values?", o:["COUNTA","COUNT","SUM","MAX"], a:1 },
    { id:"ex5", q:"What does IF return?", o:["A result based on a logical test","A chart","A worksheet name","A file format"], a:0 },
    { id:"ex6", q:"Which function adds values that meet multiple criteria?", o:["SUM","SUMIFS","COUNT","MAX"], a:1 },
    { id:"ex7", q:"What does FALSE specify in the fourth argument of VLOOKUP?", o:["Approximate match","Exact match","Sort descending","Ignore errors"], a:1 },
    { id:"ex8", q:"Which practice is safest before cleaning a raw dataset?", o:["Overwrite the only copy","Preserve an untouched source copy","Delete all unusual records","Remove every blank cell without review"], a:1 },
    { id:"ex9", q:"What is the main purpose of Data Validation?", o:["Restrict or guide cell input","Encrypt the workbook","Create a chart","Refresh a PivotTable"], a:0 },
    { id:"ex10", q:"Which chart is generally suitable for showing a trend across months?", o:["Line chart","Pie chart with many slices","A 3-D doughnut only","A file tree"], a:0 },
    { id:"ex11", q:"What should you do after adding source records to a PivotTable's data?", o:["Refresh the PivotTable","Delete the source table","Convert all numbers to text","Hide the field list"], a:0 },
    { id:"ex12", q:"What should a useful KPI definition include?", o:["Name, formula, target, period and source","Only a colour","A password","An unexplained number"], a:0 },
    { id:"ex13", q:"What is the difference between Append and Merge in Power Query?", o:["Append stacks rows; Merge joins columns using matching keys","Append deletes rows; Merge prints data","They are identical","Append creates charts; Merge creates passwords"], a:0 },
    { id:"ex14", q:"Which is an essential dashboard quality check?", o:["Reconcile displayed totals to source records","Hide reporting dates","Use unexplained metrics","Remove all filters"], a:0 }

  ]
};

function validReceipt(value) {
  return /^[A-Z0-9]{8,12}$/.test(String(value || "").trim().toUpperCase());
}
function makeCertificateId() {
  const bytes = new Uint8Array(8);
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
async function handleAssessment(request, env, origin, json) {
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
async function handleAssessmentSubmit(request, env, origin, json) {
  if (!env.DB) return json({ error:"Learner database is not configured." },503,origin);
  let input;
  try { input = await request.json(); } catch { return json({ error:"Request body must be valid JSON." },400,origin); }
  const phone = normalizePhone(input.phone);
  const receipt = String(input.receipt || "").trim().toUpperCase();
  const courseName = String(input.courseName || "").trim();
  const learnerName = String(input.learnerName || "").trim().replace(/\s+/g," ");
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
async function handleMyCertificates(request, env, origin, json) {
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
async function handleCertificateVerify(request, env, origin, json) {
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


function constantTimeEqual(a,b){
 const left=new TextEncoder().encode(String(a||"")),right=new TextEncoder().encode(String(b||""));
 let diff=left.length^right.length;const length=Math.max(left.length,right.length);
 for(let i=0;i<length;i++)diff|=(left[i]||0)^(right[i]||0);return diff===0;
}

async function hashAdminPassword(password,salt){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},key,256);
 return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function hashAdminToken(token){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function randomAdminToken(){const bytes=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function validAdminPassword(p){return typeof p==="string"&&p.length>=8&&p.length<=128&&/[A-Z]/.test(p)&&/[a-z]/.test(p)&&/[0-9]/.test(p)&&/[^A-Za-z0-9\s]/.test(p)}
async function getAdminActor(request,env){
 const auth=request.headers.get("Authorization")||"",token=auth.startsWith("Bearer ")?auth.slice(7):"";
 if(!token)return null;
 if(env.ACADEMY_ADMIN_TOKEN&&constantTimeEqual(token,env.ACADEMY_ADMIN_TOKEN))return {id:"legacy-root",email:"starlinkmasters@gmail.com",role:"super_admin",legacy:true};
 const tokenHash=await hashAdminToken(token);
 const row=await env.DB.prepare("SELECT u.admin_id,u.email,u.full_name,u.role,u.status,s.session_id FROM admin_sessions s JOIN admin_users u ON u.admin_id=s.admin_id WHERE s.token_hash=? AND s.expires_at> CURRENT_TIMESTAMP AND u.status='active'").bind(tokenHash).first();
 if(!row)return null;
 return row;
}
async function requireAdmin(request,env,roles=[]){
 const actor=await getAdminActor(request,env);
 if(!actor)return {error:"Administrator authentication failed.",status:401};
 if(roles.length&&!roles.includes(actor.role))return {error:"Your administrator role does not have permission for this action.",status:403};
 return {actor};
}
async function adminAudit(env,actor,action,target,details=""){
 await env.DB.prepare("INSERT INTO admin_audit_logs (log_id,admin_id,admin_email,action,target,details,created_at) VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP)")
 .bind(crypto.randomUUID(),actor?.id||"system",actor?.email||"system",action,target||"",String(details).slice(0,1000)).run();
}
async function handleAdminAuth(request,env,origin,json){
 if(!env.DB)return json({error:"Academy database is not configured."},503,origin);
 const path=new URL(request.url).pathname;
 if(path==="/api/admin/auth/login"&&request.method==="POST"){
  let body;try{body=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
  const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||"");
  const user=await env.DB.prepare("SELECT admin_id,email,full_name,role,status,password_hash,password_salt FROM admin_users WHERE email=?").bind(email).first();
  if(!user||user.status!=="active"||!constantTimeEqual(await hashAdminPassword(password,user.password_salt||""),user.password_hash||""))return json({error:"Email or password is incorrect."},401,origin);
  const session=randomAdminToken(),sessionHash=await hashAdminToken(session);
  await env.DB.prepare("INSERT INTO admin_sessions (session_id,admin_id,token_hash,expires_at,created_at) VALUES (?,?,?,datetime('now','+12 hours'),CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),user.admin_id,sessionHash).run();
  await env.DB.prepare("UPDATE admin_users SET last_login_at=CURRENT_TIMESTAMP WHERE admin_id=?").bind(user.admin_id).run();
  await adminAudit(env,{id:user.admin_id,email:user.email},"login",user.admin_id);
  return json({success:true,token:session,admin:{email:user.email,name:user.full_name,role:user.role},expiresIn:43200},200,origin);
 }
 if(path==="/api/admin/auth/bootstrap"&&request.method==="POST"){
  const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_users").first();
  if(Number(count?.n||0)>0)return json({error:"Initial administrator setup has already been completed."},409,origin);
  let body;try{body=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
  const auth=request.headers.get("Authorization")||"",supplied=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!env.ACADEMY_ADMIN_TOKEN||!constantTimeEqual(supplied,env.ACADEMY_ADMIN_TOKEN))return json({error:"Existing owner credential is required for first-time setup."},401,origin);
  const email=String(body.email||"").trim().toLowerCase(),name=String(body.name||"").trim(),password=String(body.password||"");
  if(email!=="starlinkmasters@gmail.com")return json({error:"The first Super Administrator must use starlinkmasters@gmail.com."},400,origin);
  if(!name||name.length>100||!validAdminPassword(password))return json({error:"Enter a name and a password of 8–128 characters with uppercase, lowercase, a digit and a special character."},400,origin);
  const salt=randomAdminToken(),hash=await hashAdminPassword(password,salt),id=crypto.randomUUID();
  const session=randomAdminToken(),sessionHash=await hashAdminToken(session),sessionId=crypto.randomUUID();
  // D1 batch is transactional: never leave a half-created administrator if a later write fails.
  await env.DB.batch([
   env.DB.prepare("INSERT INTO admin_users (admin_id,email,full_name,role,status,password_hash,password_salt,created_at,updated_at) VALUES (?,?,?,'super_admin','active',?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(id,email,name,hash,salt),
   env.DB.prepare("INSERT INTO admin_sessions (session_id,admin_id,token_hash,expires_at,created_at) VALUES (?,?,?,datetime('now','+12 hours'),CURRENT_TIMESTAMP)").bind(sessionId,id,sessionHash),
   env.DB.prepare("INSERT INTO admin_audit_logs (log_id,admin_id,admin_email,action,target,details,created_at) VALUES (?,?,?,'bootstrap_super_admin',?,'',CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),id,email,id)
  ]);
  return json({success:true,token:session,admin:{email,name,role:"super_admin"},expiresIn:43200},201,origin);
 }

 if(path==="/api/admin/auth/request-reset"&&request.method==="POST"){
  if(!env.RESEND_API_KEY||!env.ADMIN_EMAIL_FROM)return json({error:"Password-recovery email is not configured yet. The Super Administrator must add a Resend API key and verified sender address."},503,origin);
  let b;try{b=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
  const email=String(b.email||"").trim().toLowerCase();
  const user=await env.DB.prepare("SELECT admin_id,email,full_name FROM admin_users WHERE email=? AND status='active'").bind(email).first();
  if(user){
   const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_password_resets WHERE admin_id=? AND created_at>=datetime('now','-1 hour')").bind(user.admin_id).first();
   if(Number(recent?.n||0)<3){
    const raw=randomAdminToken(),tokenHash=await hashAdminToken(raw),resetId=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO admin_password_resets (reset_id,admin_id,token_hash,expires_at,created_at) VALUES (?,?,?,datetime('now','+20 minutes'),CURRENT_TIMESTAMP)").bind(resetId,user.admin_id,tokenHash).run();
    const link="https://starlinkmasters.co.ke/app/admin.html?reset="+encodeURIComponent(raw);
    const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.ADMIN_EMAIL_FROM,to:[user.email],subject:"STARLINK MASTERS Academy password reset",html:"<p>Hello "+String(user.full_name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+",</p><p>Use the secure link below to reset your Academy administrator password. It expires in 20 minutes and can be used once.</p><p><a href='"+link+"'>Reset administrator password</a></p><p>If you did not request this, ignore this email.</p>"})});
    if(!mail.ok){await env.DB.prepare("DELETE FROM admin_password_resets WHERE reset_id=?").bind(resetId).run();return json({error:"The password reset email could not be sent. Check the email service configuration."},502,origin)}
    await adminAudit(env,{id:user.admin_id,email:user.email},"request_password_reset",user.admin_id);
   }
  }
  return json({success:true,message:"If an active administrator account matches that email, a reset link will be sent."},200,origin);
 }
 if(path==="/api/admin/auth/reset-password"&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
  const raw=String(b.token||""),password=String(b.password||"");
  if(!raw||!validAdminPassword(password))return json({error:"The reset link or new password is invalid. Passwords must be 8–128 characters with uppercase, lowercase, a digit and a special character."},400,origin);
  const row=await env.DB.prepare("SELECT r.reset_id,r.admin_id FROM admin_password_resets r JOIN admin_users u ON u.admin_id=r.admin_id WHERE r.token_hash=? AND r.used_at IS NULL AND r.expires_at>CURRENT_TIMESTAMP AND u.status='active'").bind(await hashAdminToken(raw)).first();
  if(!row)return json({error:"This reset link is invalid, expired or already used."},400,origin);
  const used=await env.DB.prepare("UPDATE admin_password_resets SET used_at=CURRENT_TIMESTAMP WHERE reset_id=? AND used_at IS NULL AND expires_at>CURRENT_TIMESTAMP").bind(row.reset_id).run();
  if(!used.meta?.changes)return json({error:"This reset link is invalid, expired or already used."},400,origin);
  const salt=randomAdminToken(),hash=await hashAdminPassword(password,salt);
  await env.DB.prepare("UPDATE admin_users SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP WHERE admin_id=?").bind(hash,salt,row.admin_id).run();
  await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=?").bind(row.admin_id).run();
  await env.DB.prepare("UPDATE admin_password_resets SET used_at=CURRENT_TIMESTAMP WHERE admin_id=? AND used_at IS NULL").bind(row.admin_id).run();
  await adminAudit(env,{id:row.admin_id,email:"administrator"},"complete_password_reset",row.admin_id);
  return json({success:true,message:"Password reset successfully. Sign in with your new password."},200,origin);
 }

 if(path==="/api/admin/auth/change-password"&&request.method==="POST"){
  const auth=await requireAdmin(request,env);if(auth.error)return json({error:auth.error},auth.status,origin);
  let body;try{body=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
  const actor=auth.actor;if(actor.legacy)return json({error:"Complete Super Administrator setup before changing to password-based access."},409,origin);
  const user=await env.DB.prepare("SELECT password_hash,password_salt FROM admin_users WHERE admin_id=?").bind(actor.admin_id).first();
  if(!constantTimeEqual(await hashAdminPassword(String(body.currentPassword||""),user.password_salt),user.password_hash))return json({error:"Current password is incorrect."},401,origin);
  const next=String(body.newPassword||"");if(!validAdminPassword(next))return json({error:"New password must be 8–128 characters with uppercase, lowercase, a digit and a special character."},400,origin);
  const salt=randomAdminToken(),hash=await hashAdminPassword(next,salt);
  await env.DB.prepare("UPDATE admin_users SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP WHERE admin_id=?").bind(hash,salt,actor.admin_id).run();
  await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=?").bind(actor.admin_id).run();
  await adminAudit(env,actor,"change_password",actor.admin_id);
  const session=randomAdminToken();await env.DB.prepare("INSERT INTO admin_sessions (session_id,admin_id,token_hash,expires_at,created_at) VALUES (?,?,?,datetime('now','+12 hours'),CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),actor.admin_id,await hashAdminToken(session)).run();
  return json({success:true,token:session,message:"Password updated. Other sessions have been signed out."},200,origin);
 }
 if(path==="/api/admin/auth/logout"&&request.method==="POST"){
  const auth=await requireAdmin(request,env);if(auth.error)return json({success:true},200,origin);
  if(!auth.actor.legacy)await env.DB.prepare("DELETE FROM admin_sessions WHERE session_id=?").bind(auth.actor.session_id).run();
  return json({success:true},200,origin);
 }
 if(path==="/api/admin/auth/me"&&request.method==="GET"){
  const auth=await requireAdmin(request,env);if(auth.error)return json({error:auth.error},auth.status,origin);
  const a=auth.actor;return json({admin:{email:a.email,name:a.full_name||"Super Administrator",role:a.role}},200,origin);
 }
 if(path.startsWith("/api/admin/users")){
  const auth=await requireAdmin(request,env,["super_admin"]);if(auth.error)return json({error:auth.error},auth.status,origin);
  const actor=auth.actor;
  if(path==="/api/admin/users"&&request.method==="GET"){
   const rows=await env.DB.prepare("SELECT admin_id,email,full_name,role,status,created_at,last_login_at FROM admin_users ORDER BY created_at").all();
   return json({admins:rows.results||[]},200,origin);
  }
  if(path==="/api/admin/users"&&request.method==="POST"){
   let b;try{b=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
   const email=String(b.email||"").trim().toLowerCase(),name=String(b.name||"").trim(),role=String(b.role||"").trim(),password=String(b.password||"");
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||name.length>100||!["finance_admin","academic_admin","support_admin"].includes(role)||!validAdminPassword(password))return json({error:"Provide a valid email, name, permitted role and password of 8–128 characters including uppercase, lowercase, a digit and a special character."},400,origin);
   const exists=await env.DB.prepare("SELECT admin_id FROM admin_users WHERE email=?").bind(email).first();if(exists)return json({error:"An administrator with that email already exists."},409,origin);
   const salt=randomAdminToken(),hash=await hashAdminPassword(password,salt),id=crypto.randomUUID();
   await env.DB.prepare("INSERT INTO admin_users (admin_id,email,full_name,role,status,password_hash,password_salt,created_at,updated_at) VALUES (?,?,?,?, 'active',?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(id,email,name,role,hash,salt).run();
   await adminAudit(env,actor,"create_admin",id,role);
   return json({success:true,admin:{admin_id:id,email,full_name:name,role,status:"active"}},201,origin);
  }
  const match=path.match(/^\/api\/admin\/users\/([a-f0-9-]+)$/i);if(match&&request.method==="PATCH"){
   let b;try{b=await request.json()}catch{return json({error:"Invalid request."},400,origin)}
   const target=await env.DB.prepare("SELECT admin_id,email,role,status FROM admin_users WHERE admin_id=?").bind(match[1]).first();if(!target)return json({error:"Administrator not found."},404,origin);
   if(target.admin_id===actor.id)return json({error:"You cannot change your own role or access status."},400,origin);
   const role=b.role===undefined?target.role:String(b.role),status=b.status===undefined?target.status:String(b.status);
   if(!["super_admin","finance_admin","academic_admin","support_admin"].includes(role)||!["active","suspended","revoked"].includes(status))return json({error:"Invalid role or status."},400,origin);
   if(target.role==="super_admin"&&(role!=="super_admin"||status!=="active")){
    const n=await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE role='super_admin' AND status='active'").first();
    if(Number(n?.n||0)<=1)return json({error:"The last active Super Administrator cannot be demoted or disabled."},409,origin);
   }
   await env.DB.prepare("UPDATE admin_users SET role=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE admin_id=?").bind(role,status,target.admin_id).run();
   if(status!=="active"||role!==target.role)await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id=?").bind(target.admin_id).run();
   await adminAudit(env,actor,"update_admin",target.admin_id,"role="+role+"; status="+status);
   return json({success:true},200,origin);
  }
 }
 return json({error:"Not found."},404,origin);
}

async function handleAdminDashboard(request,env,origin,json){
 if(!env.DB)return json({error:"Academy database is not configured."},503,origin);
 const auth=await requireAdmin(request,env,["super_admin","finance_admin","academic_admin","support_admin"]);if(auth.error)return json({error:auth.error},auth.status,origin);
 const url=new URL(request.url),raw=Number(url.searchParams.get("days")||30);
 const days=[7,30,90,365,0].includes(raw)?raw:30,cutoff=days?"-"+days+" days":null;
 const where=cutoff?"WHERE p.created_at >= datetime('now', ?)":"";
 const summarySql="SELECT COUNT(DISTINCT CASE WHEN p.status='paid' THEN p.phone END) AS paid_students,"+
 "COUNT(CASE WHEN p.status='paid' THEN 1 END) AS paid_transactions,"+
 "COALESCE(SUM(CASE WHEN p.status='paid' THEN COALESCE(p.paid_amount,p.amount) ELSE 0 END),0) AS revenue,"+
 "COUNT(DISTINCT CASE WHEN e.status='active' THEN e.enrollment_id END) AS active_enrollments,"+
 "(SELECT COUNT(*) FROM lesson_access_events la "+(cutoff?"WHERE la.accessed_at >= datetime('now', ?)":"")+") AS lesson_accesses,"+
 "(SELECT COUNT(DISTINCT e2.learner_phone) FROM lesson_access_events la INNER JOIN course_enrollments e2 ON e2.enrollment_id=la.enrollment_id "+(cutoff?"WHERE la.accessed_at >= datetime('now', ?)":"")+") AS active_learners,"+
 "(SELECT COUNT(*) FROM learner_access_events le "+(cutoff?"WHERE le.accessed_at >= datetime('now', ?)":"")+") AS learner_logins "+
 "FROM payment_orders p LEFT JOIN course_enrollments e ON e.order_id=p.order_id "+where;
 const summary=await env.DB.prepare(summarySql).bind(...(cutoff?[cutoff,cutoff,cutoff,cutoff]:[])).first();
 const studentWhere=cutoff?"WHERE (p.created_at >= datetime('now', ?) OR c.certificate_id IS NOT NULL)":"";
 const studentsSql="SELECT p.order_id,p.phone,p.course_name,p.amount,p.paid_amount,p.status AS payment_status,p.mpesa_receipt,"+
 "p.created_at AS payment_date,e.enrollment_id,e.status AS enrollment_status,e.created_at AS enrolled_at,"+
 "COALESCE(lt.total_lessons,0) AS total_lessons,COALESCE(lp.completed_lessons,0) AS completed_lessons,"+
 "CASE WHEN COALESCE(lt.total_lessons,0)=0 THEN 0 ELSE ROUND(100.0*COALESCE(lp.completed_lessons,0)/lt.total_lessons) END AS progress_percent,"+
 "COALESCE(la.access_count,0) AS lesson_accesses,la.last_accessed,c.certificate_id,c.learner_name,c.issued_at AS certificate_issued,c.revoked_at AS certificate_revoked_at,c.revoked_reason AS certificate_revoked_reason "+
 "FROM payment_orders p LEFT JOIN course_enrollments e ON e.order_id=p.order_id "+
 "LEFT JOIN (SELECT course_name,COUNT(*) AS total_lessons FROM course_lessons WHERE status='published' GROUP BY course_name) lt ON lt.course_name=p.course_name "+
 "LEFT JOIN (SELECT lp.enrollment_id,COUNT(*) AS completed_lessons FROM lesson_progress lp INNER JOIN course_lessons l ON l.lesson_id=lp.lesson_id AND l.status='published' WHERE lp.completed_at IS NOT NULL GROUP BY lp.enrollment_id) lp ON lp.enrollment_id=e.enrollment_id "+
 "LEFT JOIN (SELECT enrollment_id,COUNT(*) AS access_count,MAX(accessed_at) AS last_accessed FROM lesson_access_events GROUP BY enrollment_id) la ON la.enrollment_id=e.enrollment_id "+
 "LEFT JOIN course_certificates c ON c.enrollment_id=e.enrollment_id "+studentWhere+" ORDER BY CASE WHEN c.certificate_id IS NOT NULL THEN 0 ELSE 1 END, p.created_at DESC LIMIT 250";
 const students=await env.DB.prepare(studentsSql).bind(...(cutoff?[cutoff]:[])).all();
 const coursesSql="SELECT p.course_name,COUNT(CASE WHEN p.status='paid' THEN 1 END) AS paid_transactions,"+
 "COUNT(DISTINCT CASE WHEN p.status='paid' THEN p.phone END) AS paid_students,"+
 "COALESCE(SUM(CASE WHEN p.status='paid' THEN COALESCE(p.paid_amount,p.amount) ELSE 0 END),0) AS revenue,"+
 "COUNT(DISTINCT CASE WHEN e.status='active' THEN e.enrollment_id END) AS active_enrollments,"+
 "(SELECT COUNT(DISTINCT e2.learner_phone) FROM lesson_access_events la INNER JOIN course_enrollments e2 ON e2.enrollment_id=la.enrollment_id INNER JOIN payment_orders p2 ON p2.order_id=e2.order_id WHERE p2.course_name=p.course_name "+(cutoff?"AND la.accessed_at >= datetime('now', ?) ":"")+") AS learners_with_lesson_access FROM payment_orders p "+
 "LEFT JOIN course_enrollments e ON e.order_id=p.order_id "+
 where+" GROUP BY p.course_name ORDER BY revenue DESC";
 const courses=await env.DB.prepare(coursesSql).bind(...(cutoff?[cutoff,cutoff]:[])).all();
 const role=auth.actor.role;
 let safeSummary=summary||{},safeCourses=courses.results||[],safeStudents=students.results||[];
 if(role==="finance_admin"){
  safeSummary={paid_students:safeSummary.paid_students||0,revenue:safeSummary.revenue||0,active_enrollments:safeSummary.active_enrollments||0};
  safeCourses=safeCourses.map(x=>({course_name:x.course_name,paid_transactions:x.paid_transactions,paid_students:x.paid_students,revenue:x.revenue,active_enrollments:x.active_enrollments}));
  safeStudents=safeStudents.map(x=>({phone:x.phone,course_name:x.course_name,amount:x.amount,paid_amount:x.paid_amount,payment_status:x.payment_status,mpesa_receipt:x.mpesa_receipt,payment_date:x.payment_date,enrollment_status:x.enrollment_status}));
 }else if(role==="academic_admin"){
  safeSummary={active_enrollments:safeSummary.active_enrollments||0,active_learners:safeSummary.active_learners||0,lesson_accesses:safeSummary.lesson_accesses||0,learner_logins:safeSummary.learner_logins||0};
  safeCourses=safeCourses.map(x=>({course_name:x.course_name,active_enrollments:x.active_enrollments,learners_with_lesson_access:x.learners_with_lesson_access}));
  safeStudents=safeStudents.map(x=>({phone:x.phone,course_name:x.course_name,enrollment_status:x.enrollment_status,completed_lessons:x.completed_lessons,total_lessons:x.total_lessons,progress_percent:x.progress_percent,lesson_accesses:x.lesson_accesses,last_accessed:x.last_accessed,certificate_id:x.certificate_id,learner_name:x.learner_name,certificate_issued:x.certificate_issued,certificate_revoked_at:x.certificate_revoked_at,certificate_revoked_reason:x.certificate_revoked_reason}));
 }else if(role==="support_admin"){
  safeSummary={active_enrollments:safeSummary.active_enrollments||0,active_learners:safeSummary.active_learners||0,lesson_accesses:safeSummary.lesson_accesses||0};
  safeCourses=safeCourses.map(x=>({course_name:x.course_name,active_enrollments:x.active_enrollments,learners_with_lesson_access:x.learners_with_lesson_access}));
  safeStudents=safeStudents.map(x=>({phone:x.phone,course_name:x.course_name,enrollment_status:x.enrollment_status,completed_lessons:x.completed_lessons,total_lessons:x.total_lessons,progress_percent:x.progress_percent,lesson_accesses:x.lesson_accesses,last_accessed:x.last_accessed}));
 }
 return json({generatedAt:new Date().toISOString(),periodDays:days,role,summary:safeSummary,courses:safeCourses,students:safeStudents},200,origin);
}
// Certificate revocation endpoint: admin-authenticated, audited and non-public. Migration replay is safe.


async function isActiveAcademyCourse(env, courseName) {
 const row = await env.DB.prepare("SELECT course_id FROM academy_courses WHERE course_name=? AND status='active' AND is_published=1").bind(courseName).first();
 return !!row;
}
async function isAcademyCourse(env, courseName) {
 const row = await env.DB.prepare("SELECT course_id FROM academy_courses WHERE course_name=?").bind(courseName).first();
 return !!row;
}
async function handleAdminAcademic(request,env,origin,json) {
 if(!env.DB)return json({error:"Academy database is not configured."},503,origin);
 const auth=await requireAdmin(request,env,["super_admin","academic_admin"]);if(auth.error)return json({error:auth.error},auth.status,origin);
 const actor=auth.actor,url=new URL(request.url),path=url.pathname;
 if(path==="/api/admin/academic/courses"&&request.method==="GET"){
  const rows=await env.DB.prepare("SELECT c.course_id,c.course_name,c.description,c.status,c.is_published,c.created_at,c.updated_at,(SELECT COUNT(*) FROM course_lessons l WHERE l.course_name=c.course_name AND l.status='published') AS published_lessons,(SELECT COUNT(*) FROM course_lessons l WHERE l.course_name=c.course_name AND l.status='draft') AS draft_lessons,(SELECT COUNT(*) FROM course_enrollments e WHERE e.course_name=c.course_name AND e.status='active') AS active_enrolments FROM academy_courses c ORDER BY c.course_name").all();
  return json({courses:rows.results||[]},200,origin);
 }
 if(path==="/api/admin/academic/courses"&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const name=String(b.courseName||"").trim().replace(/\s+/g," "),description=String(b.description||"").trim();
  if(name.length<3||name.length>100||description.length>1000)return json({error:"Course name must be 3–100 characters and description no more than 1,000 characters."},400,origin);
  const id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO academy_courses (course_id,course_name,description,status,is_published,created_at,updated_at) VALUES (?,?,?,'active',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(id,name,description).run();}
  catch{return json({error:"A course with that name already exists, or the course could not be created."},409,origin)}
  await adminAudit(env,actor,"academic_course_created",id,name);
  return json({success:true,course:{course_id:id,course_name:name,description,status:"active"},message:"Course created. Add lessons before making it available to learners."},201,origin);
 }
 if(path.startsWith("/api/admin/academic/courses/")&&request.method==="PATCH"){
  const id=path.split("/").pop();let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const status=b.status===undefined?null:String(b.status),isPublished=b.isPublished===undefined?null:(b.isPublished===true?1:b.isPublished===false?0:-1);
  if((status!==null&&!["active","archived"].includes(status))||(isPublished!==null&&![0,1].includes(isPublished)))return json({error:"Provide a valid course status and/or publication setting."},400,origin);
  if(status===null&&isPublished===null)return json({error:"No course changes were provided."},400,origin);
  const course=await env.DB.prepare("SELECT course_id,course_name,status,is_published FROM academy_courses WHERE course_id=?").bind(id).first();
  if(!course)return json({error:"Course not found."},404,origin);
  await env.DB.prepare("UPDATE academy_courses SET status=COALESCE(?,status),is_published=COALESCE(?,is_published),updated_at=CURRENT_TIMESTAMP WHERE course_id=?").bind(status,isPublished,id).run();
  const nextStatus=status||course.status,nextPublished=isPublished===null?course.is_published:isPublished;
  await adminAudit(env,actor,"academic_course_updated",id,"status="+nextStatus+"; published="+nextPublished+"; "+course.course_name);
  return json({success:true,status:nextStatus,is_published:nextPublished,message:nextPublished?"Course is published in the public catalogue.":"Course changes saved. Catalogue publication is off."},200,origin);
 }
 if(path.startsWith("/api/admin/academic/courses/")&&path.endsWith("/lessons")&&request.method==="GET"){
  const id=path.split("/")[5];
  const course=await env.DB.prepare("SELECT course_id,course_name,status FROM academy_courses WHERE course_id=?").bind(id).first();
  if(!course)return json({error:"Course not found."},404,origin);
  const rows=await env.DB.prepare("SELECT lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at FROM course_lessons WHERE course_name=? ORDER BY lesson_order,created_at").bind(course.course_name).all();
  return json({course,lessons:rows.results||[]},200,origin);
 }
 if(path==="/api/admin/academic/lessons"&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const course=await env.DB.prepare("SELECT course_id,course_name,status FROM academy_courses WHERE course_id=?").bind(String(b.courseId||"")).first();
  const moduleTitle=String(b.moduleTitle||"").trim(),lessonTitle=String(b.lessonTitle||"").trim(),content=String(b.contentMarkdown||"").trim(),order=Number(b.lessonOrder),status=String(b.status||"draft");
  if(!course||course.status!=="active")return json({error:"Select an active course before adding a lesson."},400,origin);
  if(moduleTitle.length<2||moduleTitle.length>150||lessonTitle.length<2||lessonTitle.length>180||content.length<30||content.length>50000||!Number.isInteger(order)||order<1||order>999||!["draft","published"].includes(status))return json({error:"Check the module, lesson title, content (30–50,000 characters), order and status."},400,origin);
  const lessonId="lesson-"+crypto.randomUUID();
  await env.DB.prepare("INSERT INTO course_lessons (lesson_id,course_name,module_title,lesson_title,lesson_order,content_markdown,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(lessonId,course.course_name,moduleTitle,lessonTitle,order,content,status).run();
  await adminAudit(env,actor,"academic_lesson_created",lessonId,course.course_name+"; "+status);
  return json({success:true,lessonId,message:status==="published"?"Lesson created and published to enrolled learners.":"Draft lesson created."},201,origin);
 }
 if(path.startsWith("/api/admin/academic/lessons/")&&request.method==="PATCH"){
  const id=path.split("/").pop();let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const lesson=await env.DB.prepare("SELECT lesson_id,course_name,status FROM course_lessons WHERE lesson_id=?").bind(id).first();
  if(!lesson)return json({error:"Lesson not found."},404,origin);
  const moduleTitle=b.moduleTitle===undefined?null:String(b.moduleTitle).trim(),lessonTitle=b.lessonTitle===undefined?null:String(b.lessonTitle).trim(),content=b.contentMarkdown===undefined?null:String(b.contentMarkdown).trim(),order=b.lessonOrder===undefined?null:Number(b.lessonOrder),status=b.status===undefined?null:String(b.status);
  if((moduleTitle!==null&&(moduleTitle.length<2||moduleTitle.length>150))||(lessonTitle!==null&&(lessonTitle.length<2||lessonTitle.length>180))||(content!==null&&(content.length<30||content.length>50000))||(order!==null&&(!Number.isInteger(order)||order<1||order>999))||(status!==null&&!["draft","published","archived"].includes(status)))return json({error:"One or more lesson fields are invalid."},400,origin);
  await env.DB.prepare("UPDATE course_lessons SET module_title=COALESCE(?,module_title),lesson_title=COALESCE(?,lesson_title),content_markdown=COALESCE(?,content_markdown),lesson_order=COALESCE(?,lesson_order),status=COALESCE(?,status),updated_at=CURRENT_TIMESTAMP WHERE lesson_id=?").bind(moduleTitle,lessonTitle,content,order,status,id).run();
  await adminAudit(env,actor,"academic_lesson_updated",id,"status="+(status||lesson.status));
  return json({success:true,message:status==="published"?"Lesson published and available to enrolled learners.":status==="archived"?"Lesson archived. Existing progress records were preserved.":"Lesson updated."},200,origin);
 }
 return json({error:"Not found."},404,origin);
}

async function handleAdminFinance(request,env,origin,json){
 if(!env.DB)return json({error:"Academy database is not configured."},503,origin);
 const auth=await requireAdmin(request,env,["finance_admin","super_admin"]);if(auth.error)return json({error:auth.error},auth.status,origin);
 const actor=auth.actor,url=new URL(request.url),path=url.pathname;
 if(path==="/api/admin/finance/report"&&request.method==="GET"){
  const daysRaw=Number(url.searchParams.get("days")||30),days=[1,7,30,90,365,0].includes(daysRaw)?daysRaw:30;
  const start=url.searchParams.get("start"),end=url.searchParams.get("end");
  if((start&&!/^\d{4}-\d{2}-\d{2}$/.test(start))||(end&&!/^\d{4}-\d{2}-\d{2}$/.test(end)))return json({error:"Use valid YYYY-MM-DD report dates."},400,origin);
  if(start&&end&&start>end)return json({error:"Report start date must be on or before end date."},400,origin);
  const dateClause=start||end,filter=dateClause?"WHERE date(p.created_at)>=date(?) AND date(p.created_at)<=date(?)":(days?"WHERE p.created_at>=datetime('now', ?)":"");
  const binds=dateClause?[start||"0001-01-01",end||"9999-12-31"]:(days?["-"+days+" days"]:[]);
  const summary=await env.DB.prepare("SELECT COUNT(*) AS transactions,COUNT(CASE WHEN status='paid' THEN 1 END) AS paid_transactions,COUNT(CASE WHEN status IN ('failed','request_failed') THEN 1 END) AS failed_transactions,COUNT(CASE WHEN status IN ('pending','initiated','review') THEN 1 END) AS unresolved_transactions,COUNT(CASE WHEN status='paid' AND (mpesa_receipt IS NULL OR TRIM(mpesa_receipt)='') THEN 1 END) AS paid_missing_receipt,COALESCE(SUM(CASE WHEN status='paid' THEN COALESCE(paid_amount,amount) ELSE 0 END),0) AS gross_revenue,COUNT(DISTINCT CASE WHEN status='paid' THEN phone END) AS paid_customers FROM payment_orders p "+filter).bind(...binds).first();
  const courses=await env.DB.prepare("SELECT course_name,COUNT(CASE WHEN status='paid' THEN 1 END) AS paid_transactions,COALESCE(SUM(CASE WHEN status='paid' THEN COALESCE(paid_amount,amount) ELSE 0 END),0) AS revenue FROM payment_orders p "+filter+" GROUP BY course_name ORDER BY revenue DESC").bind(...binds).all();
  const transactions=await env.DB.prepare("SELECT p.order_id,p.phone,p.course_name,p.amount,p.paid_amount,p.status,p.mpesa_receipt,p.paid_phone,p.result_code,p.result_desc,p.created_at,p.updated_at,CASE WHEN p.status='paid' AND p.mpesa_receipt IS NOT NULL AND TRIM(p.mpesa_receipt)<>'' AND COALESCE(p.paid_amount,p.amount)=p.amount AND COALESCE(p.paid_phone,p.phone)=p.phone THEN 'matched' WHEN p.status='paid' THEN 'check_receipt_or_amount' WHEN p.status='review' THEN 'manual_review' WHEN p.status IN ('pending','initiated') THEN 'awaiting_callback' WHEN p.status IN ('failed','request_failed') THEN 'failed' ELSE 'unclassified' END AS reconciliation_status,CASE WHEN EXISTS(SELECT 1 FROM course_enrollments e WHERE e.order_id=p.order_id AND e.status='active') THEN 'active' ELSE 'not_active' END AS enrolment_status FROM payment_orders p "+filter+" ORDER BY p.created_at DESC LIMIT 500").bind(...binds).all();
  const refundRows=await env.DB.prepare("SELECT r.request_id,r.order_id,r.amount,r.reason,r.status,r.requested_by_email,r.reviewed_by_email,r.review_note,r.created_at,r.reviewed_at,p.phone,p.course_name,p.mpesa_receipt FROM finance_refund_requests r JOIN payment_orders p ON p.order_id=r.order_id ORDER BY r.created_at DESC LIMIT 100").all();
  const audits=await env.DB.prepare("SELECT admin_email,action,target,details,created_at FROM admin_audit_logs WHERE action LIKE 'finance_%' ORDER BY created_at DESC LIMIT 100").all();
  await adminAudit(env,actor,"finance_report_view",String(days),dateClause?("start="+(start||"")+";end="+(end||"")):"");
  return json({generatedAt:new Date().toISOString(),periodDays:days,start:start||null,end:end||null,summary:summary||{},courses:courses.results||[],transactions:transactions.results||[],refundRequests:refundRows.results||[],audit:audits.results||[]},200,origin);
 }
 if(path==="/api/admin/finance/refund-requests"&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const orderId=String(b.orderId||"").trim(),reason=String(b.reason||"").trim().replace(/\s+/g," ");
  if(!orderId||reason.length<10||reason.length>500)return json({error:"Provide an order ID and a reason of 10–500 characters."},400,origin);
  const order=await env.DB.prepare("SELECT order_id,amount,paid_amount,status,mpesa_receipt FROM payment_orders WHERE order_id=?").bind(orderId).first();
  if(!order)return json({error:"Payment order not found."},404,origin);
  if(order.status!=="paid"||!order.mpesa_receipt)return json({error:"Only verified payments with an M-Pesa receipt can have a refund request."},409,origin);
  const existing=await env.DB.prepare("SELECT request_id FROM finance_refund_requests WHERE order_id=? AND status IN ('requested','approved')").bind(orderId).first();
  if(existing)return json({error:"An open or approved refund request already exists for this payment."},409,origin);
  const id=crypto.randomUUID(),amount=Number(order.paid_amount??order.amount);
  await env.DB.prepare("INSERT INTO finance_refund_requests (request_id,order_id,amount,reason,status,requested_by_admin_id,requested_by_email,created_at) VALUES (?,?,?,?, 'requested',?,?,CURRENT_TIMESTAMP)").bind(id,orderId,amount,reason,actor.admin_id||actor.id,actor.email).run();
  await adminAudit(env,actor,"finance_refund_requested",id,"order="+orderId+"; amount="+amount);
  return json({success:true,requestId:id,status:"requested",message:"Refund request recorded for Super Administrator review. No money has been transferred."},201,origin);
 }
 const match=path.match(/^\/api\/admin\/finance\/refund-requests\/([a-f0-9-]+)$/i);
 if(match&&request.method==="PATCH"){
  if(actor.role!=="super_admin")return json({error:"Only the Super Administrator can approve or reject refund requests."},403,origin);
  let b;try{b=await request.json()}catch{return json({error:"Invalid request body."},400,origin)}
  const decision=String(b.decision||"").toLowerCase(),reviewNote=String(b.reviewNote||"").trim().replace(/\s+/g," ");
  if(!["approved","rejected"].includes(decision)||reviewNote.length<5||reviewNote.length>500)return json({error:"Choose approve or reject and provide a review note of 5–500 characters."},400,origin);
  const row=await env.DB.prepare("SELECT request_id,order_id,status FROM finance_refund_requests WHERE request_id=?").bind(match[1]).first();
  if(!row)return json({error:"Refund request not found."},404,origin);
  if(row.status!=="requested")return json({error:"This refund request has already been reviewed."},409,origin);
  await env.DB.prepare("UPDATE finance_refund_requests SET status=?,review_note=?,reviewed_by_admin_id=?,reviewed_by_email=?,reviewed_at=CURRENT_TIMESTAMP WHERE request_id=? AND status='requested'").bind(decision,reviewNote,actor.admin_id||actor.id,actor.email,match[1]).run();
  await adminAudit(env,actor,"finance_refund_"+decision,match[1],"order="+row.order_id+"; "+reviewNote);
  return json({success:true,status:decision,message:"Refund request "+decision+". This records the decision only; it does not initiate a Safaricom refund."},200,origin);
 }
 return json({error:"Not found."},404,origin);
}

async function handleAdminCertificateRevoke(request,env,origin,json){
 if(!env.DB)return json({error:"Academy database is not configured."},503,origin);
 const auth=await requireAdmin(request,env,["super_admin","academic_admin"]);if(auth.error)return json({error:auth.error},auth.status,origin);
 let input;try{input=await request.json()}catch{return json({error:"Request body must be valid JSON."},400,origin)}
 const certificateId=String(input.certificateId||"").trim();
 const reason=String(input.reason||"").trim().replace(/\s+/g," ");
 if(!certificateId||certificateId.length>64||reason.length<10||reason.length>500)return json({error:"Provide a certificate ID and a reason of 10–500 characters."},400,origin);
 const certificate=await env.DB.prepare("SELECT certificate_id,enrollment_id,learner_name,course_name,revoked_at FROM course_certificates WHERE certificate_id=?").bind(certificateId).first();
 if(!certificate)return json({error:"Certificate not found."},404,origin);
 if(certificate.revoked_at)return json({error:"This certificate has already been revoked."},409,origin);
 await env.DB.batch([
  env.DB.prepare("UPDATE course_certificates SET revoked_at=CURRENT_TIMESTAMP,revoked_reason=? WHERE certificate_id=? AND revoked_at IS NULL").bind(reason,certificateId),
  env.DB.prepare("DELETE FROM lesson_progress WHERE enrollment_id=?").bind(certificate.enrollment_id),
  env.DB.prepare("INSERT INTO academy_admin_audit (action_id,action_type,certificate_id,enrollment_id,reason,created_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),"certificate_revoked",certificateId,certificate.enrollment_id,reason)
 ]);
 return json({success:true,certificateId,learnerName:certificate.learner_name,courseName:certificate.course_name,message:"Certificate revoked and recorded course completion cleared."},200,origin);
}
async function handleLessonAccess(request,env,origin){
 if(!env.DB)return json({error:"Learner database is not configured."},503,origin);
 let input;try{input=await request.json();}catch{return json({error:"Request body must be valid JSON."},400,origin);}
 const phone=normalizePhone(input.phone),receipt=String(input.receipt||"").trim().toUpperCase();
 const courseName=String(input.courseName||"").trim(),lessonId=String(input.lessonId||"").trim();
 if(!phone||!validReceipt(receipt)||!COURSE_NAMES.has(courseName)||!lessonId)return json({error:"Invalid learner, course or lesson details."},400,origin);
 const enrollment=await verifiedEnrollment(env,phone,receipt,courseName);
 if(!enrollment)return json({error:"This receipt does not verify an active enrolment in that course."},403,origin);
 const lesson=await env.DB.prepare("SELECT lesson_id FROM course_lessons WHERE lesson_id=? AND course_name=? AND status='published'").bind(lessonId,courseName).first();
 if(!lesson)return json({error:"Published lesson not found."},404,origin);
 await env.DB.prepare("INSERT INTO lesson_access_events (event_id,enrollment_id,lesson_id,accessed_at) VALUES (?,?,?,CURRENT_TIMESTAMP)").bind(crypto.randomUUID(),enrollment.enrollment_id,lessonId).run();
 return json({success:true},200,origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    try {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://starlinkmasters.co.ke",
          "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400"
        }
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "STARLINK MASTERS API running" }, 200, origin);
    }
    if (url.pathname === "/api/courses" && request.method === "GET") {
      return handlePublicCourses(request, env, origin);
    }
    if (url.pathname === "/api/stk-push" && request.method === "POST") {
      return handleStkPush(request, env, origin);
    }
    if (url.pathname === "/api/mpesa/callback" && request.method === "POST") {
      return handleCallback(request, env);
    }
    if (url.pathname.startsWith("/api/admin/auth/") || url.pathname === "/api/admin/users" || /^\/api\/admin\/users\//.test(url.pathname)) {
      return handleAdminAuth(request, env, origin, json);
    }
    if (url.pathname.startsWith("/api/admin/finance/")) {
       return handleAdminFinance(request, env, origin, json);
     }
    if (url.pathname.startsWith("/api/admin/academic/")) {
      return handleAdminAcademic(request, env, origin, json);
    }
     if (url.pathname === "/api/admin/dashboard" && request.method === "GET") {
      return handleAdminDashboard(request, env, origin, json);
    }
    if (url.pathname === "/api/admin/certificates/revoke" && request.method === "POST") {
      return handleAdminCertificateRevoke(request, env, origin, json);
    }
    if (url.pathname === "/api/lesson-access" && request.method === "POST") {
      return handleLessonAccess(request, env, origin);
    }
    if (url.pathname === "/api/admin/stk-query" && request.method === "GET") {
      return handleDiagnosticStkQuery(request, env, origin);
    }
    if (url.pathname === "/api/learner-access" && request.method === "POST") {
      return handleLearnerAccess(request, env, origin);
    }
    if (url.pathname === "/api/course-lessons" && request.method === "POST") {
      return handleCourseLessons(request, env, origin);
    }
    if (url.pathname === "/api/lesson-progress" && request.method === "POST") {
      return handleLessonProgress(request, env, origin);
    }
    if (url.pathname === "/api/course-assessment" && request.method === "POST") {
      return handleAssessment(request, env, origin, json);
    }
    if (url.pathname === "/api/course-assessment/submit" && request.method === "POST") {
      return handleAssessmentSubmit(request, env, origin, json);
    }
    if (url.pathname === "/api/my-certificates" && request.method === "POST") {
      return handleMyCertificates(request, env, origin, json);
    }
    if (url.pathname === "/api/certificate/verify" && request.method === "GET") {
      return handleCertificateVerify(request, env, origin, json);
    }
    if (url.pathname === "/api/order-status" && request.method === "GET") {
      return handleOrderStatus(request, env, origin);
    }
    return json({ error: "Not found." }, 404, origin);
    } catch (error) {
      const requestId = crypto.randomUUID();
      // Keep the browser's CORS contract intact even for unexpected Worker/D1 failures.
      console.error("Academy API request failed", {
        requestId,
        path: new URL(request.url).pathname,
        message: String(error?.message || error).slice(0, 500)
      });
      return json({
        error: "The Academy service encountered an internal error. Please retry shortly.",
        requestId
      }, 500, origin);
    }
  }
};
