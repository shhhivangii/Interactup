# InteractUp v12 — v7 Figma Color-Locked UI + MySQL Registration & Email Confirmation

This release pairs the **exact `interactup-v7` UI design** (aligned `1180px` grid, locked Figma Light/Dark palettes, crisp `16:10` landscape imagery, and zero overlapping boxes) with a lightweight **Node.js + Express + MySQL + Nodemailer** backend so every registration is saved in MySQL and triggers a confirmation email.

## Folder Structure
```text
interactup-v12-mysql/
├── index.html                  # v7 UI design (+ inline #modalFormError & Copy ID button)
├── styles.css                  # v7 Figma color-locked styles (+ minimal form/copy-ID states)
├── script.js                   # v7 JS + async POST /api/register + offline fallback
├── server.js                   # Express API (/api/register, /api/health) + safe static serving
├── package.json                # express, mysql2, nodemailer, dotenv
├── .env.example                # DB_* & SMTP_* template (copy to .env; never commit secrets)
├── .gitignore                  # Ignores .env and node_modules/
├── db/
│   └── schema.sql              # MySQL 8.4 LTS schema (registrations + certificates tables)
├── PRODUCTION_NEXT_STEPS.md    # MySQL 8.4 LTS production-readiness roadmap
└── README.md                   # This setup guide
```

## Quick Start (Local Development)

### 1. Prerequisites
- **Node.js** 18+ (`node -v`)
- **MySQL 8.4 LTS** (recommended; MySQL 8.0 reached community EOL on April 30, 2026)

### 2. Import the MySQL Schema
```bash
mysql -u root -p < db/schema.sql
```
*(Recommended)* Create a least-privilege application account instead of using `root`:
```sql
CREATE USER 'interactup_app'@'localhost' IDENTIFIED BY 'replace_with_strong_password';
GRANT SELECT, INSERT, UPDATE ON interactup_db.* TO 'interactup_app'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Configure Environment Variables
```bash
cp .env.example .env
```
Update `.env` with your MySQL credentials (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) and SMTP mail credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`).

- **Using Gmail SMTP?** Enable 2-Step Verification on the Google account and create a 16-character **App Password** for `SMTP_PASS`.
- **Using managed cloud MySQL** (AWS RDS, Aiven, Railway, etc.)? Set `DB_SSL=true`.

### 4. Install Dependencies & Start the Server
```bash
npm install
npm start
```
Open **`http://localhost:3000`** in your browser.

### 5. Verify Database & Email Flow
1. Visit `http://localhost:3000/api/health` — confirm it returns:
   `{"ok":true,"database":"connected","smtpConfigured":true}`
2. Click any **Join / Register** button, submit the modal form, and verify:
   - The modal confirms a server-generated `IU-2026-XXXXXX` reference ID with a **COPY ID** button.
   - Row saved in MySQL: `SELECT * FROM interactup_db.registrations ORDER BY created_at DESC LIMIT 5;`
   - Confirmation email arrives in the submitted inbox (`email_sent = 1`).

## Notes on Offline / Static Preview
If `index.html` is opened directly via `file://` without running `node server.js`, the modal automatically falls back to browser `localStorage` (`interactup_v12_registrations`) and clearly informs the user that no MySQL record or email was sent.

## Security Defaults Included
- Allowlisted static routes (`/`, `/index.html`, `/styles.css`, `/script.js`) so `.env`, `server.js`, and `db/schema.sql` cannot be downloaded over HTTP.
- Parameterized prepared statements (`mysql2` `pool.execute`) to prevent SQL injection.
- Server-side input validation, header newline stripping, and HTML escaping in confirmation emails.
- In-memory rate limiting on `POST /api/register` plus security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

See **`PRODUCTION_NEXT_STEPS.md`** for the complete MySQL 8.4 LTS production-hardening roadmap.
