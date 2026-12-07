# STARLINK MASTERS M-Pesa callback and payment verification

This Worker source is a D1-backed Sandbox implementation. It is intentionally separate from the GitHub Pages website and does not put Daraja credentials in browser code.

## Routes

- `GET /health` — health check.
- `POST /api/stk-push` — creates a pending order, then requests an STK Push.
  JSON body: `{"phone":"2547XXXXXXXX","amount":1}`
- `POST /api/mpesa/callback` — receives Safaricom's STK callback.
- `GET /api/order-status?orderId=...&phone=2547XXXXXXXX` — returns the order status to the customer.

## Required Cloudflare setup

1. Create a Cloudflare D1 database, e.g. `starlink-masters-payments`.
2. Run `schema.sql` against that database in the D1 Console.
3. Add a Worker D1 binding named **DB** pointing to that database.
4. Keep the existing encrypted Worker secrets:
   - `MPESA_CONSUMER_KEY`
   - `MPESA_CONSUMER_SECRET`
   - `MPESA_PASSKEY`
   - `MPESA_SHORTCODE` (Sandbox value: `174379`)
5. Deploy `index.js` as the Worker entry point.
6. Keep the callback URL in the source pointed to the deployed Worker URL.

## Callback behaviour

A callback is only marked `paid` when the callback reports ResultCode 0, a Daraja STK Query request also confirms ResultCode 0, the callback amount equals the pending order amount, the callback phone matches the order phone, and an M-Pesa receipt number is present. Other success-shaped callbacks are marked `review`, not paid. Non-zero callback ResultCode values are marked `failed`. The STK Query response is retained in the order record for audit.

Unmatched callbacks are stored in `payment_callback_events` for reconciliation. Callback processing is idempotent at the order level because it updates by the unique CheckoutRequestID.

**This is payment recording, not automatic course fulfilment.** Do not release course files until the paid order is linked to a defined product, the fulfilment process is implemented, and reconciliation/production testing is complete. The callback endpoint is public by design; do not expose secrets in its URL or payload.

## Sandbox test

After D1 is bound and this Worker is deployed, send:
```powershell
$body = '{"phone":"254708374149","amount":1}'
Invoke-RestMethod -Uri "https://starlink-masters-api.oderajo.workers.dev/api/stk-push" -Method POST -ContentType "application/json" -Body $body
```

The response now includes `orderId`. After approving/declining the Sandbox prompt, query:
```
GET /api/order-status?orderId=ORDER_ID&phone=254708374149
```

Expected statuses: `pending`, `paid`, `failed`, or `review`. Sandbox callbacks and metadata may differ; inspect the stored callback event if the order remains pending.
