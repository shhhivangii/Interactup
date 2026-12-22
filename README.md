# InteractUp — Competition Platform & Registration System

A redesigned, full-stack student competition and community platform built for the **InteractUp NEXUS National Hackathon**. It pairs a Figma-aligned responsive UI (aligned 1180px grid, locked Light/Dark color palettes, crisp 16:10 landscape imagery, and zero overlapping boxes) with a Node.js + Express + MySQL-compatible cloud database (TiDB Cloud Starter) and optional Nodemailer confirmation emails.

- **Live Website:** https://interactup-lzgv.onrender.com
- **Source Code:** https://github.com/shhhivangii/Interactup.git

> **Live Deployment Note:** Hosted on Render's Free Web Service tier with TiDB Cloud Starter over TLS/SSL (`DB_SSL=true`). Free instances spin down when idle, so initial load can take 50+ seconds to wake up. Automated confirmation emails (`SMTP_*`) are wired in code and left optional on the current free-tier deployment—every registration saves directly to the cloud database.

## Folder Structure

```text
Interactup/
├── index.html                  # Responsive UI (+ inline #modalFormError & Copy ID button)
├── styles.css                  # Figma-aligned Light/Dark color styles (+ form/copy-ID states)
├── script.js                   # Client JS + async POST /api/register + offline fallback
├── server.js                   # Express API (/api/register, /api/health) + safe static serving
├── package.json                # express, mysql2, nodemailer, dotenv
├── .env.example                # DB_* & SMTP_* template (copy to .env; never commit secrets)
├── .gitignore                  # Ignores .env and node_modules/
├── db/
│   └── schema.sql              # MySQL 8.4 LTS schema (registrations + certificates tables)
├── PRODUCTION_NEXT_STEPS.md    # MySQL 8.4 LTS production-readiness roadmap
└── README.md                   # This setup guide
