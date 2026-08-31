# 26 — External Integrations

## Direct answer

**There are no production external integrations in this codebase.** No payment gateway, no email service, no SMS, no analytics, no Sentry/Datadog, no cloud storage.

## Inventory of declared-but-unused libraries

| Library | Declared in `package.json` | Used? |
| --- | --- | --- |
| `pg` | yes | **No** — Postgres driver, never imported |
| `typeorm`, `@nestjs/typeorm` | yes | **No** — entities exist but no `forRoot()` |
| `helmet` | yes | Yes — in `main.ts` |
| `socket.io` | yes | Yes — gateway |
| `qrcode` | yes | Likely unused or partially used for supervisor QR codes |
| `swagger-ui-express` | yes | Yes — in `main.ts` |
| `class-validator` | yes | Yes — DTOs |
| `class-transformer` | yes | Yes — via `ValidationPipe` |
| `bcryptjs` | yes | Yes — password hashing |
| `passport-jwt` | yes | Yes — JWT strategy |
| `passport-local` | yes | Likely partially — `local.strategy.ts` exists but is not registered in `AuthModule` |
| `jsonwebtoken` | yes | Yes — direct `jwt.sign` calls |
| `qrcode` | yes | (uncertain usage) |

## What the "integrations" actually are

- **Authentication provider**: in-house. No OAuth, no SAML, no Auth0, no Firebase Auth.
- **Payment provider**: stub. `PaymentsService` writes an intent to the JSON store and confirms it; no real charge happens. (INFERENCE: this is intentional — a TODO for a real gateway like Razorpay or Stripe.)
- **Email provider**: none. Verification, approval notifications, and password resets don't exist.
- **Cloud storage**: none. Uploads stay on local disk in `backend/uploads/`.
- **Push notifications**: none beyond the in-process Socket.IO.

## What the professor might ask

- **Q: Did you integrate with a real payment gateway?**
  A: "No — the Payments service is a stub that records intent and confirmation. A real integration would replace the create/confirm flow with calls to a provider like Razorpay."
- **Q: How would you add Stripe?**
  A: "Add a `StripeModule`, inject the Stripe client, replace the create intent with `stripe.paymentIntents.create`, and webhook the confirmation back to `POST /payments/webhook`."

## Where the file is configured

- `backend/src/payments/payments.service.ts` is the integration point to be replaced.
- The Socket.IO gateway (`backend/src/common/gateways/broadcast.gateway.ts`) is the integration point for any future push-notification provider — but again, in-process only today.
