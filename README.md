# HR & Payroll Suite

A full-featured, multi-tenant HR and Payroll web application built for UAE-based
companies — inspired by Zoho People and Zoho Payroll. It is a single Next.js
codebase (with a PostgreSQL database) covering employee records, attendance,
leave, documents & expiry alerts, HR letters, travel tracking, configurable
payroll runs, UAE-compliant gratuity, staff loans, granular role-based
permissions, a reporting module with a custom report builder, and an in-app +
email notification center. It's responsive and usable on mobile out of the box
(installable as a PWA).

## Feature overview

**Multi-tenant & access control**
- One platform, many companies. A "platform admin" can create/manage every
  company; regular users can belong to one or more companies with a different
  role in each (a company switcher appears automatically for multi-company
  users).
- Five built-in roles (Company Admin, HR Manager, Payroll Manager, Manager,
  Employee), each with a sensible default permission set drawn from ~21
  granular permission keys — and every individual user's permissions can be
  further customized from the Users & Roles screen.

**HR**
- Employee master data: personal details, joining date, birthday, department,
  position, manager, employment status, salary.
- Shifts & daily attendance sign-in, assignable per workplace.
- Leave: configurable leave types (Annual, Sick, Maternity, Unpaid, ...),
  opening/accrued/adjustment balances per year, apply/approve/reject workflow.
- Document tracking (passports, visas, Emirates IDs, insurance, labour cards,
  etc.) with a configurable notice period before expiry, surfaced as in-app +
  email notifications. Documents are treated as sensitive — regular employees
  only ever see their own.
- HR letters (experience letters, bank letters, salary certificates, ...)
  generated from admin-designable templates, with a clean print/PDF view.
- Travel & vacation ticket tracking (ticket provided, cost paid).

**Payroll**
- Configurable allowance & deduction types, per-employee salary structures.
- Monthly payroll runs that combine basic salary, allowances, deductions, and
  loan installments into payslips (with a print/PDF view).
- Full salary/position increment history.
- UAE Labour Law (Federal Decree-Law No. 33 of 2021) gratuity calculator —
  21 days/year for the first 5 years, 30 days/year beyond that, capped at 24
  months' basic salary, with a 1-year minimum service requirement.
- Staff loans with tenor-based monthly installments that are automatically
  deducted each payroll run and the loan auto-closed once fully repaid.

**Reporting & notifications**
- Prebuilt reports (headcount by department, leave balances, loans
  outstanding, documents expiring, payroll register, gratuity liability) each
  exportable to CSV.
- A custom report builder — pick a data source and columns, run, export.
- An in-app notification center plus pluggable outbound email (see
  [Email](#email-optional) below).

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router, Turbopack, Server Actions)
- React 19 + TypeScript + Tailwind CSS v4
- [Drizzle ORM](https://orm.drizzle.team/) + `node-postgres` — plain SQL
  underneath, no native binaries required, works against any standard
  PostgreSQL instance
- [Auth.js / NextAuth v5](https://authjs.dev/) with the Credentials provider
  (email + password, bcrypt-hashed)
- Radix UI primitives + a small hand-rolled component kit (Tailwind-styled)

## Local setup

### Prerequisites

- Node.js 20+ and npm
- A PostgreSQL 14+ database (local install, Docker, or a hosted instance)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` | Yes | Random secret used to sign session tokens — generate with `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Yes | The base URL the app is served from (e.g. `http://localhost:3000` locally) |
| `SMTP_*` | No | Real outbound email — see [Email](#email-optional) |
| `CRON_SECRET` | No | Protects the document-expiry cron endpoint — see [Scheduled jobs](#scheduled-jobs-document-expiry-checks) |

If you don't already have a database, create an empty one that matches
`DATABASE_URL`, e.g.:

```bash
createdb hrpayroll
# or, with a system Postgres service:
sudo -u postgres psql -c "CREATE DATABASE hrpayroll;"
```

### 3. Push the schema

This project uses Drizzle Kit's `push` workflow (no separate migration files
to run) — it syncs `src/db/schema.ts` straight to your database:

```bash
npm run db:push
```

### 4. Seed demo data

```bash
npm run db:seed
```

This creates two demo companies (Falcon Trading LLC, Oasis Facilities
Management LLC) with employees, leave balances, documents, a couple of
processed payroll runs, a loan, and users covering every role. Every seeded
user has the password:

```
Passw0rd!
```

| Email | Role |
| --- | --- |
| `superadmin@demo.com` | Platform admin (manages every company) |
| `falcon.admin@demo.com` | Company Admin — Falcon Trading LLC |
| `oasis.admin@demo.com` | Company Admin — Oasis Facilities Management LLC |
| `hr@demo.com` | HR Manager — Falcon Trading LLC |
| `payroll@demo.com` | Payroll Manager — Falcon Trading LLC |
| `manager@demo.com` | Manager — Falcon Trading LLC |
| `multi@demo.com` | Belongs to both companies with different roles (shows the company switcher) |
| `john.carter@demo.com`, `priya.sharma@demo.com`, `omar.khalid@demo.com`, `elena.petrova@demo.com`, `michael.santos@demo.com`, `aisha.rahman@demo.com` | Employees — Falcon Trading LLC |
| `oasis.employee1@demo.com` | Employee — Oasis Facilities Management LLC |

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and log in with any of
the accounts above.

Other useful scripts: `npm run build` / `npm run start` (production build and
serve), `npm run lint`, `npm run db:studio` (Drizzle Studio, a GUI for
browsing the database).

## Deployment

The app is a standard Next.js application, so it deploys cleanly to
[Vercel](https://vercel.com), [Railway](https://railway.app), or
[Render](https://render.com). Because it uses Drizzle (not Prisma), there are
no native binary downloads to worry about — any managed PostgreSQL provider
works, e.g. [Neon](https://neon.tech), [Supabase](https://supabase.com),
Railway/Render's own Postgres, or AWS RDS.

General steps:

1. Provision a PostgreSQL database and note its connection string.
2. Set the environment variables from the table above on your hosting
   platform (`DATABASE_URL`, `AUTH_SECRET`, `NEXTAUTH_URL` — set this to your
   production URL — plus `SMTP_*`/`CRON_SECRET` if you're using them).
3. Run `npm run db:push` once against the production database (locally with
   `DATABASE_URL` pointed at production, or as a one-off release command,
   depending on your platform) to create the schema.
4. Optionally run `npm run db:seed` if you want the demo data in production —
   otherwise create your first platform admin manually (see below) and build
   up real company/employee data from the UI.
5. Deploy. Build command `npm run build`, start command `npm run start`.

### Creating a real (non-demo) first admin user

The seed script is meant for demos. For a real deployment, insert your first
platform admin directly, e.g. via `npm run db:studio` or a one-off script that
inserts a row into `users` with `isPlatformAdmin: true` and a bcrypt-hashed
password — from there you can create companies and additional users entirely
from the UI (Administration → Companies / Users & Roles).

## Email (optional)

Outbound email (leave-decision notices, document-expiry alerts, etc.) uses
`nodemailer` behind a small pluggable wrapper (`src/lib/email.ts`):

- **No `SMTP_HOST` set** — the default. Emails are logged to the console
  instead of sent, so the whole notification flow works out of the box for
  local development and demos.
- **`SMTP_HOST` set** — emails are sent for real through that SMTP server.
  Point it at any provider (SendGrid, Postmark, Amazon SES, Office365, your
  own mail server, ...) by setting `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
  `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. No code changes are required.

## Scheduled jobs: document-expiry checks

`GET /api/cron/check-document-expiry` scans all companies for documents
expiring within each company's configured notice period and creates
notifications (+ emails, if SMTP is configured) for HR managers and company
admins. It's a plain HTTP endpoint so it can be triggered by any external
scheduler:

- **Vercel**: add a [Vercel Cron](https://vercel.com/docs/cron-jobs) entry
  hitting this path daily.
- **Any other host**: a system crontab entry (or GitHub Actions scheduled
  workflow) running:

  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" https://yourapp.com/api/cron/check-document-expiry
  ```

Set `CRON_SECRET` in your environment to require that bearer token; leave it
unset to allow unauthenticated calls (fine for a private network, not
recommended for a publicly reachable deployment).

## Project structure

```
src/
  db/
    schema.ts        # Drizzle schema — the source of truth for the data model
    seed/seed.ts      # Demo data seeder
  lib/                # Session/auth helpers, permissions, gratuity engine, email, utils
  actions/            # Server Actions — one file per module (all mutations live here)
  components/         # UI kit, layout shell, shared building blocks
  app/
    (app)/            # Authenticated app pages (dashboard, hr/*, payroll/*, admin/*, reports, notifications)
    print/            # Standalone print/PDF views for letters and payslips
    api/cron/         # Cron-compatible HTTP endpoints
```
