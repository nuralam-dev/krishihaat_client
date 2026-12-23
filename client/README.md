# KrishiHaat — Farm-to-Home Harvest Batch Platform

KrishiHaat is a full-stack farm-to-home platform built with Next.js, Express, BetterAuth, and MongoDB. It supports verified harvest batches, role-based dashboards (Buyer, Operator, Admin), cross-site Google OAuth, resilient Stripe Checkout retries, and server-proxied AI assistance.

## Live Deployments

- **Client (Web App):** https://krishihaat-client-mu.vercel.app/
- **Server (API):** https://krishihaat-server-rho.vercel.app/

## Repositories

- **Client Repository:** https://github.com/nuralam-dev/krishihaat_client
- **Server Repository:** https://github.com/nuralam-dev/krishihaat_server

## Demo Credentials

> Replace the placeholders below with verified non-production test accounts before final submission.

| Role              | Email                | Password              | Access Scope                                                |
| ----------------- | -------------------- | --------------------- | ----------------------------------------------------------- |
| Admin             | `admin@gmail.com`    | `Admin@gmail.com`     | Crop management, user verification, platform stats & charts |
| Verified Operator | `operator@gmail.com` | `Ooperator@gmail.com` | Harvest batch creation, status updates, batch orders        |
| Buyer             | `bayer@gmail.com`    | `Bayer@gmail.com`     | Pre-orders, Stripe Checkout & retry, payment history        |

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript, BetterAuth
- **Database:** MongoDB (Mongoose / Native Driver)
- **Payments:** Stripe Checkout & Webhooks (test mode)
- **AI Integration:** Server-proxied Gemini API
- **Deployment:** Vercel (Client & Server)

## Key Features

- **Authentication & Sessions:** Email/password sign-in and Google OAuth via BetterAuth, configured with HTTPS cross-site cookies (`SameSite=None; Secure`), diagnostic logging (`feature-logs.ts`), and `returnTo` redirects.
- **Role-Based Dashboards:** Dedicated workspaces for Buyer, Operator, and Admin with two-tier profile caching (`DashboardGuard`), skeleton loading states, route prefetching, and single-pass MongoDB aggregations.
- **Resilient Stripe Checkout:** Per-attempt idempotency keys, stale lock detection (`lockIsStale`), atomic claim replacement, webhook reconciliation, and safe retry from `My Orders` and post-order confirmation.
- **Harvest Catalog & Ordering:** Search, category/district filtering, URL-synced sorting, pagination, RBAC/ownership checks, and oversell protection.
- **AI Assistance:** Server-proxied Gemini integration with loading and error handling.

## Environment Variables

### Client (`client/.env.local` / Vercel)

| Variable              | Description          | Example                                    |
| --------------------- | -------------------- | ------------------------------------------ |
| `NEXT_PUBLIC_API_URL` | Backend API base URL | `https://krishihaat-server-rho.vercel.app` |

### Server (`server/.env` / Vercel)

| Variable                  | Description                                                         |
| ------------------------- | ------------------------------------------------------------------- |
| `MONGODB_URI`             | MongoDB connection string                                           |
| `MONGODB_DB_NAME`         | Target database name                                                |
| `CLIENT_URL`              | Allowed frontend origin (`https://krishihaat-client-mu.vercel.app`) |
| `BETTER_AUTH_URL`         | Auth base URL (`https://krishihaat-server-rho.vercel.app`)          |
| `BETTER_AUTH_SECRET`      | Session signing secret (32+ characters)                             |
| `GOOGLE_CLIENT_ID`        | Google OAuth client ID (must be paired with secret)                 |
| `GOOGLE_CLIENT_SECRET`    | Google OAuth client secret                                          |
| `STRIPE_CHECKOUT_ENABLED` | Must be exact `true` or `false`                                     |
| `STRIPE_SECRET_KEY`       | Stripe test secret key (`sk_test_...`)                              |
| `STRIPE_WEBHOOK_SECRET`   | Stripe webhook signing secret (`whsec_...`)                         |
| `GEMINI_API_KEY`          | Server-side Gemini API key                                          |
| `GEMINI_MODEL`            | Gemini model identifier                                             |

## Local Development

```bash
# 1. Server
cd server
npm install
npx tsc --noEmit
npm run dev
```
