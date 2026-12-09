# STARLINK MASTERS PAY — Architecture draft

Status: design-only; not deployed.

## Purpose

Build a multi-merchant M-Pesa integration service on Cloudflare Workers and D1. Each business is a tenant with its own authorised Daraja application and merchant configuration. Funds settle directly to that business's Safaricom-authorised merchant account; STARLINK MASTERS PAY does not pool or hold client funds.

## Production protection

- This design lives on the `starlink-pay-development` Git branch.
- Do not deploy this branch to the existing Academy Worker.
- Do not run the draft SQL against the existing Academy D1 database.
- Keep the current Academy routes, callback URL, database and credentials unchanged until a tested migration and rollback plan exists.
- The initial pilot should use Daraja Sandbox and a separate D1 database/binding.

## Proposed components

1. **API layer** — authenticates a tenant API key, validates requests, enforces limits and resolves the tenant's active merchant account. The client cannot choose or override a shortcode.
2. **Daraja adapter** — obtains OAuth tokens and submits STK Push requests using the selected merchant's credentials.
3. **Transaction service** — persists an initiated transaction before calling Daraja, records Safaricom request IDs, handles status transitions and enforces idempotency.
4. **Callback processor** — correlates callbacks to a known transaction and merchant, validates amount/phone/receipt and performs the configured status verification before marking a transaction paid. Duplicate callbacks must not duplicate fulfilment or webhook events.
5. **Webhook dispatcher** — signs outbound event payloads, retries transient failures with bounded backoff and records delivery attempts.
6. **Merchant dashboard** — manages business profile, merchant configuration, API keys, transactions, webhook endpoints and usage. Secrets must never be returned to the browser.
7. **Academy adapter** — later connects Academy checkout to the generic payment service while keeping course enrolment and lesson access in the Academy domain.

## Proposed API surface

- `POST /v1/payments/stk-push`
- `GET /v1/payments/{payment_id}`
- `GET /v1/transactions`
- `POST /v1/webhooks/test`
- `GET /v1/account`

Example request:

```json
{
  "phone": "2547XXXXXXXX",
  "amount": 500,
  "reference": "INV-10025",
  "description": "Invoice payment"
}
```

The authenticated API key selects the tenant and merchant account. A request must not be allowed to provide its own tenant ID, shortcode, passkey or Daraja credentials.

## Data model

See [schema-v1-draft.sql](./schema-v1-draft.sql). It defines tenants, merchant accounts, hashed API keys, payment transactions, callback events, idempotency records, webhook endpoints and deliveries, audit events, and usage events.

Merchant Daraja credentials are represented as authenticated-encryption ciphertext fields. The application must encrypt/decrypt them with a key held only as a Cloudflare Worker secret (for example, an AES-GCM master key); never store plaintext credentials or encryption keys in D1, source control, logs or browser code. Rotate keys with an explicit key-version process.

API keys are shown to the merchant only once at creation. Store a cryptographic hash for verification and a non-secret prefix for identification. Use a high-entropy random key.

## Initial build sequence

1. Complete the audit of current Academy Worker and live D1 schema.
2. Create a separate D1 database for the new gateway and bind it only to a new development Worker.
3. Apply and test this schema in that new database.
4. Implement tenant/API-key authentication and merchant configuration.
5. Implement Sandbox STK Push, callbacks, transaction query and idempotency.
6. Add signed webhooks and basic merchant reporting.
7. Pilot with a separately authorised merchant configuration.
8. Review Kenyan regulatory requirements for the exact service model before commercial launch.

## Security and operational requirements

- Tenant scoping on every read and write; derive tenant identity from the validated API key.
- Encrypt merchant credentials at rest using authenticated encryption; keep the encryption key in Worker secrets.
- Never log API keys, access tokens, passkeys, consumer secrets or full sensitive callback payloads.
- Validate phone numbers, integer KES amounts, references, callback correlation and merchant ownership.
- Apply rate limits and request-size limits.
- Enforce idempotency for payment creation and callback processing.
- Verify callbacks against the stored transaction and expected merchant/amount/phone; a callback alone is not sufficient evidence of payment.
- Sign webhook deliveries (HMAC), timestamp them, and support replay protection.
- Record administrative actions and key rotations in audit events.
- Define retention, backup, incident response and reconciliation procedures.

## Regulatory boundary

This is a technical integration design, not a determination that the service is exempt from payment-service-provider authorisation. Before onboarding paying clients, obtain advice or written guidance from the Central Bank of Kenya on whether the exact operating model is a technical integration service or a regulated payment service. Do not receive, pool or hold merchants' customer funds.
