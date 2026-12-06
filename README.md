# Hazelwick Pantry Rewards (Next.js + Node)

A stamp-card loyalty app for a small cafe. Customers hold a digital stamp card and a member code. Staff at the till type the code to credit stamps and redeem one-time codes. The owner sees the numbers.

"Hazelwick Pantry" is a fictional brand invented for portfolio demos. It should be checked for trademark conflicts before any public release. All people and emails in the seed data are fake (`example.com`).

## Stack

- Next.js 16 (App Router) and TypeScript, React 19
- API served from Node route handlers in the same project (`app/api/**/route.ts`)
- In-memory store loaded from `seed.json` at server start. No database, no external services.
- Demo auth only: a role picker issues a signed opaque token (HMAC with a per-process random secret). Roles are decided server-side from the token, never from client claims.
- Fonts: Fraunces, Nunito Sans, JetBrains Mono via `next/font`. QR codes drawn locally with `qrcode`.
- Tests: Vitest

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
npm test
```

State lives in server memory, so restarting the server restores the seed. The signed-in role and member are kept in the browser (`localStorage`) and survive reloads. If the server restarts, the client quietly signs in again.

### Seed timestamps and birthdays

At load, every timestamp in `seed.json` is shifted by `now - 2026-12-06T18:00:00Z` so the specials stay live. Members flagged `birthdayThisMonth` get the current month (in `America/Chicago`) swapped into their date of birth. `POST /api/demo/reset` rebuilds the store the same way, and the Welcome and Sign in screens have a "Reset demo data" link.

## Screens (7 MVP screens)

| # | Screen | Route | Role |
|---|--------|-------|------|
| M1 | Welcome | `/` | public |
| M2 | Sign in (demo role picker) | `/signin` | public |
| M3 | Card (stamp card, specials, recent activity) | `/card` | customer |
| M4 | Rewards (stats, redeem, birthday treat, codes, history, code sheet with QR) | `/rewards` | customer |
| M5 | Special detail and claim | `/special/[id]` | public to view, customer to claim |
| M6 | Till (find member, credit stamps, undo, redeem code) | `/till` | staff or owner |
| M7 | Owner Numbers | `/owner/numbers` | owner |

The owner tab bar shows Staff, Specials, Rewards, Activity and Customers as disabled ("Skipped in demo").

## API

All bodies are JSON. Errors are `{ "error": "TOKEN", "message": "..." }`. Send `Authorization: Bearer <token>` from `POST /api/session`.

| Method | Path | Role | Notes |
|--------|------|------|-------|
| GET | `/api/settings` | public | Reward settings |
| GET | `/api/specials` | public | Active specials, soonest end first |
| GET | `/api/specials/:id` | public | Special plus `status` |
| GET | `/api/demo/members` | public | Members for the role picker |
| POST | `/api/session` | public | Body `{ role, memberId?, staffId? }` |
| POST | `/api/demo/reset` | public | Restore seed data |
| GET | `/api/me` | customer | Member profile |
| GET | `/api/me/balance` | customer | Stamps, total earned, rewards available |
| GET | `/api/me/activity?limit=5` | customer | Newest first, max 100 |
| GET | `/api/me/codes` | customer | All codes, newest first |
| GET | `/api/me/claims` | customer | Claimed special ids (plus `birthdayAvailable`) |
| POST | `/api/me/rewards/redeem` | customer | Creates an `RDM-` code |
| POST | `/api/me/birthday` | customer | Creates a `BD-` code in the birthday month |
| POST | `/api/specials/:id/claim` | customer | Creates an `SP-` code |
| GET | `/api/till/lookup?code=` | staff, owner | Member code or one-time code |
| POST | `/api/till/stamps` | staff, owner | `{ memberCode, qty, confirmCode? }` |
| POST | `/api/till/undo` | staff, owner | `{ memberCode, confirmCode }` |
| POST | `/api/till/redeem` | staff, owner | `{ code }` |
| GET | `/api/owner/numbers` | owner | Dashboard counts |

The stretch owner endpoints (specials list, settings update, customer search, activity feed) are not built.

## Layout

- `lib/store.ts`: seed loading and every business rule, as plain functions over a store
- `lib/http.ts`: token signing, role checks, error mapping
- `app/api/**`: thin route handlers
- `app/**/page.tsx` and `components/`: the screens
- `tests/api.test.ts`: API tests that call the route handlers directly
