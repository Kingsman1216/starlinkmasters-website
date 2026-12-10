import { handleAssessment, handleAssessmentSubmit, handleMyCertificates, handleCertificateVerify } from "./certificates.js";
const ALLOWED_COURSES = new Set(["AI & Web Development", "Computer Literacy", "Excel for Work & Business", "Data Analysis Foundations"]);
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
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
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

async function handleStkPush(request, env, origin) {
  if (!env.DB) return json({ error: "Payment database is not configured. Add the D1 binding named DB before enabling checkout." }, 503, origin);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Request body must be valid JSON." }, 400, origin); }

  const phone = normalizePhone(input.phone);
  const amount = Number(input.amount);
  const courseName = String(input.course || "").trim();
  if (!phone) return json({ error: "Enter a valid Kenyan mobile number." }, 400, origin);
  if (!ALLOWED_COURSES.has(courseName)) return json({ error: "Select a valid STARLINK MASTERS course." }, 400, origin);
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
    "SELECT e.course_name, e.status, e.content_status, e.created_at FROM course_enrollments e INNER JOIN payment_orders p ON p.order_id = e.order_id WHERE p.phone = ? AND p.status = 'paid' AND e.status = 'active' ORDER BY e.created_at DESC"
  ).bind(phone).all();

  const enrollments = (result.results || []).map(enrollment => ({
    courseName: enrollment.course_name,
    status: enrollment.status,
    contentStatus: enrollment.content_status,
    enrolledAt: enrollment.created_at
  }));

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
  if (!phone || !/^[A-Z0-9]{8,12}$/.test(receipt) || !ALLOWED_COURSES.has(courseName)) {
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
  if (!phone || !/^[A-Z0-9]{8,12}$/.test(receipt) || !ALLOWED_COURSES.has(courseName) || !lessonId) {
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://starlinkmasters.co.ke",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400"
        }
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "STARLINK MASTERS API running" }, 200, origin);
    }
    if (url.pathname === "/api/stk-push" && request.method === "POST") {
      return handleStkPush(request, env, origin);
    }
    if (url.pathname === "/api/mpesa/callback" && request.method === "POST") {
      return handleCallback(request, env);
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
  }
};
