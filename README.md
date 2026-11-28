# NEXLIVO

**Hyperlocal food, grocery & parcel delivery: one platform, four roles, zero paid APIs.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?style=flat-square&logo=next.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST_+_Socket.IO-000000?style=flat-square&logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-React_Native-000020?style=flat-square&logo=expo&logoColor=white)
[![CI](https://github.com/ejajlemon-11725/NEXLIVO/actions/workflows/ci.yml/badge.svg)](https://github.com/ejajlemon-11725/NEXLIVO/actions/workflows/ci.yml)

NEXLIVO is a full-stack delivery platform built as a monorepo for university campuses and urban neighborhoods. The pilot is configured for **Mirpur & Campus Zone, Dhaka**. Customers order **food**, shop **groceries** or send **parcels**. Sellers, riders and admins run the operation from their own panels. Maps use OpenStreetMap and payments run in a built-in sandbox, so it works without any paid map or payment API keys.

<!-- Add when deployed:  **Live demo:** https://your-demo-url -->

## Screenshots

<!-- Add images to docs/screenshots/ and uncomment:
| Customer home | Seller panel |
| --- | --- |
| ![Customer home](docs/screenshots/customer-home.png) | ![Seller panel](docs/screenshots/seller.png) |

| Rider app | Admin dashboard |
| --- | --- |
| ![Rider](docs/screenshots/rider.png) | ![Admin](docs/screenshots/admin.png) |
-->

*Screenshots coming soon.*

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Order & Parcel Lifecycles](#order--parcel-lifecycles)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Demo Accounts](#demo-accounts)
- [API Overview](#api-overview)
- [Testing & CI](#testing--ci)
- [Project Status & Roadmap](#project-status--roadmap)
- [Documentation](#documentation)
- [Author](#author)

## Features

### Four roles, one backend

| Role | Routes | What they can do |
| --- | --- | --- |
| **Customer** | `/`, `/parcel`, `/orders` | Browse food and grocery stores, drop a delivery pin on an OpenStreetMap picker, apply promo codes, pay by COD or the online sandbox, track orders live, print receipts. |
| **Seller** | `/seller` | Manage inventory, toggle item availability, get instant sound and socket alerts for new orders, move orders through `CONFIRMED → PREPARING → READY_FOR_PICKUP`. |
| **Rider** | `/rider` | See assigned deliveries, accept or reject, verify 4-digit pickup and delivery OTPs for parcels, complete deliveries, track COD cash in hand. |
| **Admin** | `/admin` | Watch platform KPIs, assign riders manually or with auto-dispatch, settle rider COD cash into the ledger, export order reports to CSV. |

### Three services on one order model

- **Food & grocery checkout:** stock is decremented atomically inside a database transaction, and an idempotency key prevents duplicate orders.
- **Point-to-point parcels:** a dedicated sender and receiver flow with dual OTP verification (`pickupOtp`, `deliveryOtp`) for chain of custody.

### Money handled correctly

- All amounts (prices, delivery fees, discounts, balances) are stored as **integer poisha** (1 BDT = 100 poisha), so there are no floating-point rounding errors.
- **Append-only ledger and audit log:** COD collection (`RIDER_COD_COLLECTED`), admin settlement (`ADMIN_COD_SETTLED`) and sandbox payments are recorded in `LedgerEntry` and `AuditLog`.
- **Payment sandbox (`/checkout/sandbox`):** simulates gateway success and failure callbacks without merchant credentials. It is not a real payment gateway.

### Built without paid services

- **OpenStreetMap location picker** with one-click campus and neighborhood presets. No Google Maps key needed.
- **Promo engine:** server-side validation with minimum-order rules (`CAMPUS50`, `FIRST20`, `NEXLIVO30`).
- **Auto-dispatch:** assigns an order to the verified, active rider with the lowest current workload.
- **Printable receipts and CSV export** for customers and admins.
- **Bilingual UI (English / বাংলা):** client-side language toggle, no page reload.
- **Custom Tailwind v4 design system** ("Ink & Volt"): ink-navy text, electric-lime primary actions, tiger-orange alerts, and sticker-style buttons.

## Architecture

```mermaid
flowchart LR
  Web["Next.js web<br/>customer · seller · rider · admin"] -->|REST + JWT| API
  Mobile["Expo mobile"] -->|REST + JWT| API
  API["Express API"] --> DB[("PostgreSQL<br/>via Prisma")]
  API <-->|order:created<br/>order:updated| WS["Socket.IO"]
  WS --> Web
```

### Monorepo structure

```text
NEXLIVO/
├── apps/
│   ├── api/                 # Express REST API + Socket.IO server (port 4000)
│   │   └── src/
│   │       ├── middleware/  # JWT auth, role guards, error handler
│   │       ├── routes/      # auth, store, order, payment, seller, rider, admin
│   │       └── socket.ts    # Socket.IO broadcaster (order:created, order:updated)
│   ├── web/                 # Next.js App Router frontend (port 3000)
│   │   └── src/
│   │       ├── app/         # Route groups: (customer), (seller), (rider), (admin), login
│   │       ├── components/  # Navbar, CustomerHero, OsmLocationPicker
│   │       └── lib/         # API helpers, auth session, Socket.IO client, EN/BN i18n
│   └── mobile/              # Expo React Native client
├── packages/
│   ├── db/                  # Prisma schema, client, seed script
│   └── shared/              # Shared Zod schemas, TypeScript types, Vitest suite
├── docs/                    # Requirements, diagrams, state machines, viva guide
├── infra/                   # Docker Compose for local PostgreSQL
└── .github/workflows/       # CI: type-check, lint, unit tests
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| Monorepo & tooling | pnpm workspaces, Turborepo, TypeScript |
| Web | Next.js (App Router), React, Tailwind CSS v4 |
| Mobile | Expo, React Native |
| Backend | Node.js, Express, Socket.IO, Zod |
| Database | PostgreSQL (Neon or Docker), Prisma ORM |
| Auth | JWT bearer tokens, `bcryptjs` hashing, role-based middleware |
| Maps | OpenStreetMap embed with coordinate pinning (no API key) |
| Testing & CI | Vitest, GitHub Actions |

## Order & Parcel Lifecycles

**Food & grocery**

```mermaid
flowchart LR
  A[PLACED] --> B[CONFIRMED] --> C[PREPARING] --> D[READY_FOR_PICKUP] --> E[RIDER_ASSIGNED] --> F[RIDER_ACCEPTED] --> G[PICKED_UP] --> H[ON_THE_WAY] --> I[DELIVERED]
```

**Parcel**

```mermaid
flowchart LR
  A[PLACED] --> B[RIDER_ASSIGNED] --> C[RIDER_ACCEPTED] --> D["PICKED_UP<br/>(pickup OTP)"] --> E[ON_THE_WAY] --> F["DELIVERED<br/>(delivery OTP)"]
```

Orders can also end as `CANCELLED` or `FAILED`. Allowed transitions per role are in [`docs/state-machines.md`](docs/state-machines.md).

## Getting Started

### Prerequisites

- **Node.js** 20 or newer
- **pnpm** 9 or newer (`npm install -g pnpm`)
- A **PostgreSQL** connection string: a free Neon database, or local Docker via `pnpm db:up`

### Setup

```bash
# 1. Clone
git clone https://github.com/ejajlemon-11725/NEXLIVO.git
cd NEXLIVO

# 2. Install dependencies
pnpm install

# 3. Create your env file, then set DATABASE_URL and JWT_SECRET inside it
cp .env.example .env            # PowerShell: Copy-Item .env.example .env

# 4. Generate the Prisma client, create tables, seed demo data
pnpm --filter @nexlivo/db db:generate
pnpm --filter @nexlivo/db db:push
pnpm --filter @nexlivo/db db:seed
```

### Run

Use two terminals:

```bash
# Terminal 1: API + Socket.IO  -> http://localhost:4000/api/v1
pnpm --filter @nexlivo/api dev

# Terminal 2: Web app          -> http://localhost:3000
pnpm --filter @nexlivo/web dev
```

Optional mobile client:

```bash
pnpm --filter @nexlivo/mobile start
```

## Environment Variables

Copy `.env.example` to `.env` in the repo root:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/nexlivo?sslmode=require"
JWT_SECRET="replace-with-a-long-random-string"
PORT=4000
CORS_ORIGIN="http://localhost:3000"
NEXT_PUBLIC_API_URL="http://localhost:4000/api/v1"
```

> Never commit `.env`. Use a long random `JWT_SECRET` outside local development.

## Demo Accounts

After `db:seed`, use the **Quick Demo Login** buttons on `/login`, or sign in with the accounts below. The demo password is `Password123!`.

| Role | Email | Try this |
| --- | --- | --- |
| Customer | `customer@nexlivo.local` | Order food or grocery, apply `CAMPUS50`, send a parcel, print a receipt |
| Seller | `seller@nexlivo.local` | Manage Campus Biryani & Grill and Fresh Mart orders and stock |
| Rider | `rider@nexlivo.local` | Accept deliveries, verify parcel OTPs, collect COD |
| Admin | `admin@nexlivo.local` | Auto-dispatch riders, settle COD, export CSV |

> These accounts are for local demos only. Do not seed them in a production database.

## API Overview

Base URL: `http://localhost:4000/api/v1`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a customer, seller or rider |
| `POST` | `/auth/login` | Public | Log in and receive a JWT |
| `GET` | `/stores` | Public | List active food and grocery stores with menus |
| `POST` | `/orders/validate-promo` | Customer | Validate a promo code |
| `POST` | `/orders` | Customer | Place a food or grocery order (atomic stock update) |
| `POST` | `/orders/parcel` | Customer | Book a parcel with pickup and delivery OTPs |
| `POST` | `/payments/sandbox/confirm` | Customer | Complete or fail a sandbox payment |
| `PATCH` | `/seller/orders/:id/status` | Seller | Advance store-side preparation status |
| `PATCH` | `/rider/orders/:id/status` | Rider | Accept, pick up (OTP), transit and deliver |
| `POST` | `/admin/orders/:id/auto-dispatch` | Admin | Assign the least-loaded verified rider |
| `POST` | `/admin/riders/:id/settle-cod` | Admin | Settle rider COD cash and write a ledger entry |

## Testing & CI

```bash
# Unit tests: poisha formatting, delivery fee and parcel fare calculators, Zod schemas
pnpm --filter @nexlivo/shared test
```

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request. It runs the shared unit tests and type-checks all workspaces.

## Project Status & Roadmap

NEXLIVO is a university project built to be extended into a real business.

**Working now**
- Food, grocery and parcel order flows, with COD and a payment sandbox
- Seller, rider and admin panels, auto-dispatch, COD ledger
- OpenStreetMap pin-drop, promo codes, EN/BN toggle, receipts, CSV export

**Not built yet**
- [ ] Real payment gateway (bKash / Nagad / card via a hosted checkout) with verified webhooks
- [ ] Live rider GPS tracking on the map
- [ ] Push and SMS notifications, phone-number OTP login
- [ ] Mobile app feature parity with the web
- [ ] Refunds, seller payouts and settlements
- [ ] Production deployment, backups and monitoring

## Documentation

More detail is in [`/docs`](docs/):

- [`docs/requirements.md`](docs/requirements.md): functional and non-functional requirements
- [`docs/diagrams.md`](docs/diagrams.md): architecture and entity-relationship diagrams
- [`docs/state-machines.md`](docs/state-machines.md): order, parcel and payment transitions
- [`docs/demo-and-viva.md`](docs/demo-and-viva.md): live demo script and viva Q&A notes

## Author

Built by [@ejajlemon-11725](https://github.com/ejajlemon-11725).

<!-- Add a LICENSE file and a "License" section here (e.g. MIT) if you want others to reuse the code. -->
