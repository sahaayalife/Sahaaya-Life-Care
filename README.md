# Sahaaya Life Care — Personal Assistance & Health Support Website

**Sahaaya Life Care** (*A Helping Hand for Every Need.*) is a responsive, mobile-first platform for personal assistance, **Health Representative** coordination, personal driver enquiries, daily life assistance, and appointment support in Kerala, India.

---

## Brand & Contact Information

- **Business Name:** SAHAAYA LIFE CARE
- **Tagline:** A Helping Hand for Every Need.
- **Primary Contact:** **Jomins George** — `9946760819` (`tel:+919946760819` · `https://wa.me/919946760819`)
- **Official Enquiry:** **Sahaaya Life Care** — `9526494729` (`tel:+919526494729` · `https://wa.me/919526494729`)
- **Service Areas:** Koothattukulam, Thodupuzha, Muvattupuzha, Kothamangalam, Kolenchery, Piravom
- **Instagram:** [@sahaaya_life_care](https://www.instagram.com/sahaaya_life_care?evlk=MWh3bnBlYjlvd292eQ==)
- **YouTube:** [@sahaayalife](https://youtube.com/@sahaayalife?si=kPjU2pcFi7B7cxBR)

---

## Architecture Overview

This repository supports four deployment methods cleanly from one codebase:

1. **Vercel Full-Stack Serverless + PostgreSQL (`sahaayalifecare.vercel.app`)**
   - [vercel.json](file:///e:/Sahaaya%20Life%20Care/vercel.json) serves static assets (`index.html`, `privacy.html`, `terms.html`, `assets/*`, `data/*`) directly from Vercel's CDN and routes `/api/*`, `/admin*`, `/uploads/*`, and `/assets/js/runtime-config.js` to the serverless function [api/index.js](file:///e:/Sahaaya%20Life%20Care/api/index.js) → [backend/app.js](file:///e:/Sahaaya%20Life%20Care/backend/app.js).
   - Uses **PostgreSQL** (`pg`) via `DATABASE_URL` / `POSTGRES_URL` for persistent customer accounts, enquiries/bookings, personal assistants, confirmed appointments, site configuration, and uploaded promotional images.
2. **Render Blueprint Full-Stack Node.js + PostgreSQL (`render.yaml`)**
   - Deploy [render.yaml](file:///e:/Sahaaya%20Life%20Care/render.yaml) on Render (**New → Blueprint**) for a long-running Node.js 22 web service (`node backend/server.js`) with managed PostgreSQL and auto-generated `SLC_SESSION_SECRET`.
3. **Local Node.js + SQLite Development (`npm run start:local`)**
   - Uses [backend/server.js](file:///e:/Sahaaya%20Life%20Care/backend/server.js) + SQLite ([backend/data/sahaaya.sqlite](file:///e:/Sahaaya%20Life%20Care/backend/data/sahaaya.sqlite)) automatically when `DATABASE_URL` is not set.
4. **GitHub Pages Static Hosting (`https://sahaayalife.github.io/Sahaaya-Life-Care/`)**
   - Serves the root static files with [assets/js/runtime-config.js](file:///e:/Sahaaya%20Life%20Care/assets/js/runtime-config.js) (`backendEnabled: false`), using WhatsApp enquiries and click-to-call links.

---

## Deploying to Vercel with Persistent PostgreSQL

### 1. Vercel Project Settings
In **Vercel Dashboard → Project Settings → General**:
- **Framework Preset:** `Other`
- **Root Directory:** `.` (project root — **not** `backend`)
- **Build Command:** *(leave empty)*
- **Output Directory:** *(leave empty)*
- **Install Command:** `npm install` (default)
- **Node.js Version:** `22.x`

### 2. Provision a Persistent PostgreSQL Database
Vercel serverless functions have an ephemeral/read-only bundle filesystem, so local SQLite cannot persist in production. Connect a managed PostgreSQL database (for example **Neon**, **Supabase**, or **Vercel Postgres** via Vercel Integrations).

### 3. Configure Required Environment Variables in Vercel
In **Vercel Dashboard → Project Settings → Environment Variables** (for **Production** and **Preview**):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string (also auto-detects `POSTGRES_URL` / `NEON_DATABASE_URL` if integrated via Vercel Storage). |
| `SLC_SESSION_SECRET` | **Yes** | Random secret string (`32+` characters) used to sign `HttpOnly` admin and customer session cookies. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `ADMIN_USERNAME` | **Yes** | Initial administrator username (e.g. `admin`, 3–40 characters). |
| `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH` | **Yes** | Initial administrator password (**minimum 10 characters**), or `saltHex:hashHex` generated via `node backend/setup-admin.js`. Never put this in frontend JS. |
| `SLC_CORS_ORIGIN` | Optional | Only needed if a separate static origin (e.g. GitHub Pages) calls this API directly. |

> **Important:** After adding or updating Environment Variables in Vercel, click **Deployments → `...` → Redeploy** so running serverless functions receive the updated values.

### 4. Create or Update Admin Account Directly in Production PostgreSQL
If you prefer creating or resetting the administrator row directly in PostgreSQL (stored as a salted `scrypt` hash in `admin_users`), run locally with your production `DATABASE_URL`:

```powershell
$env:DATABASE_URL="postgres://USER:PASSWORD@HOST/DB?sslmode=require"
node backend/setup-admin.js admin
```

*(You can also pass `ADMIN_USERNAME` and `ADMIN_PASSWORD` via environment variables or enter them interactively; the script prints an optional `ADMIN_PASSWORD_HASH` backup for Vercel.)*

### 5. Migrate Existing Local SQLite Data (Optional)
To preserve existing admin accounts, bookings, or configuration from `backend/data/sahaaya.sqlite` into production PostgreSQL:

```powershell
$env:DATABASE_URL="postgres://USER:PASSWORD@HOST/DB?sslmode=require"
npm run migrate:pg
```

### 6. Verify Production Endpoints
After deploying on Vercel:
- Public website: `https://sahaayalifecare.vercel.app/`
- Health & DB check: `https://sahaayalifecare.vercel.app/api/health`
- Admin Dashboard: `https://sahaayalifecare.vercel.app/admin`

---

## Deploying to Render (Node.js 22 + PostgreSQL Blueprint)

1. Push this repository (including [render.yaml](file:///e:/Sahaaya%20Life%20Care/render.yaml)) to GitHub.
2. In Render Dashboard, click **New → Blueprint**, connect `sahaayalife/Sahaaya-Life-Care`, and approve `render.yaml`.
3. When prompted for unsynced variables, enter your chosen `ADMIN_USERNAME` and strong `ADMIN_PASSWORD` (`10+` characters). Render automatically provisions PostgreSQL (`DATABASE_URL`) and generates `SLC_SESSION_SECRET`.
4. Once live, verify `/`, `/api/health`, and `/admin` on your Render URL.

---

## Local Development & Automated Tests

```powershell
# Install dependencies (pg)
npm install

# Create or update a local admin account
node backend/setup-admin.js admin

# Start local full-stack server (http://127.0.0.1:3000)
npm run start:local

# Run automated API, auth, validation & serverless smoke tests
npm test
```
