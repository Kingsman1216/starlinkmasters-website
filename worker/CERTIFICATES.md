# STARLINK MASTERS Academy certificates

## What is included

- Ten final-assessment questions for each of the four published courses.
- A 70% pass mark.
- Assessment attempts recorded against the verified course enrolment.
- One certificate per enrolment, with a unique `SMA-YYYY-XXXXXXXX` ID.
- A public verification endpoint and printable A4 landscape certificate page.
- The learner must enter their full name at assessment time; that name is printed on the certificate.

Certificates confirm course completion by STARLINK MASTERS Academy. They do not represent government or external accreditation.

## Deployment order

1. Open the existing Cloudflare D1 database named `starlink-masters-payments`.
2. Open its SQL Console and run the complete SQL in `worker/migrations/2026-12-10-course-certificates.sql`.
3. Deploy the complete `worker/index.js` file to the existing `starlink-masters-api` Worker. The certificate handlers are bundled into this file; no additional Worker module import is required.
4. Allow GitHub Pages to publish the updated `app/` files. The Academy portal uses versioned assets and a new service-worker cache.
5. Test with an active paid enrolment: complete all published lessons, open the final assessment, enter the learner's full name, pass with at least 70%, then open the issued certificate.
6. Test the public verification URL shown on the certificate in a private/incognito browser window.

## API routes

- `POST /api/course-assessment` — returns the assessment only after all published lessons are complete.
- `POST /api/course-assessment/submit` — marks the attempt and issues a certificate on a pass.
- `POST /api/my-certificates` — returns certificates for a verified learner payment.
- `GET /api/certificate/verify?id=SMA-...` — public certificate verification.

## Important

Run the D1 migration before deploying the new Worker. If the Worker is deployed first, the existing Academy and payment routes continue to work, but the new certificate endpoints will return a database-table error until the migration is applied.
