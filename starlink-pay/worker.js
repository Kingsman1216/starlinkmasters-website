/**
 * STARLINK MASTERS PAY — isolated Cloudflare Worker
 *
 * Initial milestone: service and D1 binding health checks only.
 * This file is separate from the STARLINK MASTERS Academy Worker.
 *
 * Required Cloudflare binding:
 *   DB -> starlink-pay-platform
 *
 * No Daraja credentials or payment endpoints are implemented here yet.
 */

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method !== "GET") {
      return json({ ok: false, error: "Method not allowed" }, 405);
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return json({
        ok: true,
        service: "starlink-pay-api",
        stage: "foundation",
      });
    }

    if (url.pathname === "/health/db") {
      if (!env.DB) {
        return json({
          ok: false,
          service: "starlink-pay-api",
          database: "binding_missing",
        }, 503);
      }

      try {
        await env.DB.prepare("SELECT 1 AS ok").first();
        return json({
          ok: true,
          service: "starlink-pay-api",
          database: "connected",
        });
      } catch {
        return json({
          ok: false,
          service: "starlink-pay-api",
          database: "unavailable",
        }, 503);
      }
    }

    return json({ ok: false, error: "Not found" }, 404);
  },
};
