# STARLINK MASTERS Digital Store (PWA MVP)

A separate /app/ Progressive Web App. Existing website homepage and files are untouched.

## Included
- Responsive digital-course storefront and search
- WhatsApp enrolment enquiries
- M-Pesa Buy Goods Till display (9444009)
- Installable PWA shell and offline caching

## Current limitations
This is a front-end MVP, not yet an automated e-commerce/payment system. It does not collect payments, verify M-Pesa transactions, create customer accounts, or deliver paid course files automatically. Those functions require a secure backend and database, Safaricom Daraja credentials, callback endpoint, hosting, confirmed product content/prices, and fulfilment/access control. Never put Daraja consumer secrets or passkeys in browser JavaScript.

## Deployment
Publish this folder at https://starlinkmasters.co.ke/app/ after reviewing and merging this branch. The existing root website files are untouched.

## Before automated checkout
1. Confirm products, prices, course content and refund/fulfilment terms.
2. Set up a secure backend and database.
3. Configure a Safaricom Daraja app and callback URL.
4. Implement STK Push, callback validation, transaction reconciliation and idempotent fulfilment.
5. Test in Daraja sandbox before production payments.
