# Sahaaya Life Care — Personal Assistance & Health Support Website

**Sahaaya Life Care** (*Caring for You, Every Step of the Way.*) is a responsive, mobile-first website for personal assistance, **Health Representative Service**, personal driver enquiries, and appointment/daily support in Kerala, India.

---

## Brand & Contact Architecture

- **Business Name:** Sahaaya Life Care
- **Tagline:** Caring for You, Every Step of the Way.
- **Alternative Slogan:** Your Care. Your Comfort. Our Responsibility.
- **Primary Contact:** **Jomins George** — `9946760819` (`tel:+919946760819` · `https://wa.me/919946760819`)
- **Official Enquiry:** **Sahaaya Life Care** — `9526494729` (`tel:+919526494729` · `https://wa.me/919526494729`)

> **Note:** Contact details are configured cleanly in `data/site-config.json` and `assets/js/config.js` so you can maintain them in one place without risking phone number mix-ups.

---

## Project Structure

```text
├── index.html                    # Main responsive public website
├── privacy.html                  # Privacy Policy page
├── terms.html                    # Terms of Service page
├── .nojekyll                     # Ensures clean static serving on GitHub Pages
├── data/
│   └── site-config.json          # Easy-to-edit static config (contacts, social URLs, service areas, services, gallery)
├── assets/
│   ├── css/styles.css            # Custom blue-and-white palette, cards, bottom bar, responsive spacing
│   ├── images/                   # Custom Sahaaya Life Care SVG logos, favicon, and service illustrations
│   ├── js/
│   │   ├── runtime-config.js     # Static mode toggle (backendEnabled: false on GitHub Pages)
│   │   ├── config.js             # Synchronous default config (supports file:// and instant hydration)
│   │   └── app.js                # IST live clock, dynamic rendering, form validation, WhatsApp preparation
│   └── vendor/bootstrap/         # Locally vendored Bootstrap 5.3.9 CSS & JS (zero CDN dependency)
└── backend/                      # Optional Node.js + SQLite backend & secure Admin Dashboard
    ├── package.json
    ├── server.js                 # HTTP server, REST API, rate limiter, static + /admin serving
    ├── db.js                     # SQLite schema & scrypt password hashing
    ├── auth.js                   # Signed HttpOnly session cookie management
    ├── validation.js             # Strict input validation for enquiries, appointments & site config
    ├── setup-admin.js            # CLI script to create/update authorized admin credentials
    ├── admin/                    # Standalone Admin Dashboard UI (/admin)
    └── test/smoke.test.js        # Backend API, auth, validation & isolation automated tests
```

---

## Option A: Static Deployment on GitHub Pages (No Server Required)

The root directory (`index.html`, `privacy.html`, `terms.html`, `assets/`, `data/`, `.nojekyll`) is **100% static** and works directly on **GitHub Pages**.

1. Push the repository to GitHub.
2. In your GitHub repository, go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
4. Your site will be live without needing Node.js or a database.

### Editing Static Site Settings (Service Areas, Social Profiles, Contacts)
Edit `data/site-config.json` (and matching defaults in `assets/js/config.js`):
- **Instagram / YouTube links:** Add valid `https://...` URLs to `social.instagramUrl` and `social.youtubeUrl`. Leave empty (`""`) to hide unconfigured social buttons rather than showing broken links.
- **Confirmed Service Areas:** Add confirmed town/area names to the `serviceAreas` array (e.g., `["Kottayam", "Pala"]`). Leaving it empty (`[]`) shows an honest prompt asking visitors to enquire about availability in their location.

> **Important limitation of GitHub Pages:** GitHub Pages serves static files only and cannot run server-side code, store private customer enquiries in a database, or authenticate administrators securely. On GitHub Pages, the enquiry form prepares a validated WhatsApp message for `9526494729` and offers direct click-to-call options. To persist enquiries and manage them in an Admin Dashboard, use **Option B** below.

---

## Option B: Full-Stack Mode (Node.js + SQLite Backend & Secure Admin Dashboard)

Requires **Node.js >= 22.0.0** (uses built-in `node:sqlite` and `node:crypto` — zero `npm install` dependencies required).

### 1. Create an Administrator Account
Never hardcode administrator passwords in frontend JavaScript. Create an authorized admin account locally via CLI:

```bash
node backend/setup-admin.js admin
```

You will be prompted to enter a password (minimum 10 characters), which is salted and hashed with `scrypt` into `backend/data/sahaaya.sqlite`.

### 2. Start the Server

```bash
node backend/server.js
```

Optional environment variables:
- `PORT` (default: `3000`)
- `HOST` (default: `127.0.0.1`)
- `SLC_SESSION_SECRET` (recommended >= 32-character secret in production so sessions survive server restarts)
- `SLC_CORS_ORIGIN` (optional, e.g. `https://your-org.github.io`, if hosting the public site on GitHub Pages while pointing `assets/js/runtime-config.js` to this backend API)

### 3. Access Public Site & Admin Dashboard
- **Public Website:** `http://127.0.0.1:3000/` (automatically receives `backendEnabled: true` via `/runtime-config.js` and saves validated enquiries into SQLite in addition to preparing WhatsApp messages)
- **Administrator Dashboard:** `http://127.0.0.1:3000/admin`

### Admin Dashboard Capabilities
- **Enquiries:** Filter by status (`New`, `Contacted`, `Availability Checking`, `Confirmed`, `Completed`, `Cancelled`), search by customer name/phone/reference/town, save internal notes, and promote confirmed requests to appointments.
- **Confirmed Appointments:** Separate schedule tracking confirmed bookings, assigned coordinator/driver, date/time, and completion status.
- **Areas & Contacts:** Add/remove confirmed service locations, update contact numbers, and configure Instagram/YouTube links.
- **Services:** Edit, add, or remove service categories and prefilled WhatsApp messages.
- **Website Text & Gallery:** Update hero/header copy and manage or upload promotional gallery images (`.png`, `.jpg`, `.webp` validated via magic bytes).

---

## Connecting a GitHub Pages Frontend to a Hosted Backend

If you host the static site on GitHub Pages and deploy `backend/` on a Node host (e.g., Render, Railway, or a VPS with HTTPS):
1. Set `SLC_CORS_ORIGIN=https://<your-github-pages-domain>` on the backend server.
2. Update `assets/js/runtime-config.js` on GitHub Pages:
   ```js
   window.SAHAAYA_RUNTIME = {
     backendEnabled: true,
     apiBaseUrl: "https://your-backend-domain.example.com"
   };
   ```
3. Never deploy `backend/` or database files to GitHub Pages; restrict `/admin` access to your backend host.

---

## Running Automated Tests

```bash
node --test backend/test/smoke.test.js
```
