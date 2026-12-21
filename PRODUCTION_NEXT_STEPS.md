# Production Next Steps — MySQL 8.4 LTS Architecture & Operations

This roadmap outlines the engineering, security, reliability, and operational steps required to take **InteractUp v12** from a working hackathon/staging build to a resilient production deployment running on **MySQL 8.4 LTS**.

---

## What Is Built in v12 vs. Production Next Steps

| Capability | Included in v12 Zip | Production Upgrade Target |
| --- | --- | --- |
| **Database Schema** | InnoDB, `utf8mb4_unicode_ci`, indexed `registrations` & `certificates` tables | Versioned migrations (Prisma Migrate, Knex, or Flyway) in CI/CD |
| **Query Safety** | Parameterized prepared statements via `mysql2` pool | Least-privilege DB user per service + automated SQL audit/slow query review |
| **Email Delivery** | Synchronous Nodemailer SMTP send with `email_sent`, `email_attempts`, and `last_email_error` tracking | Transactional email API (SES, Postmark, or Resend) driven by an asynchronous outbox worker + SPF/DKIM/DMARC |
| **API Protection** | Server-side validation, HTML escaping, header sanitization, in-memory rate limit | Distributed rate limiter (Redis/API Gateway), CAPTCHA (Turnstile/reCAPTCHA), WAF |
| **Secrets & TLS** | `.env.example`, `.gitignore`, optional `DB_SSL=true` toggle | Cloud Secrets Manager / Vault + enforced TLS 1.3 for DB & HTTPS traffic |
| **Availability & Backups** | Single-node MySQL pool with graceful shutdown | MySQL 8.4 LTS primary + read replicas, automated PITR backups, monthly restore drills |

---

## 1. Supported LTS Baseline & Upgrade Readiness
- Deploy on **MySQL 8.4 LTS** (5 years Premier + 3 years Extended support). MySQL 8.0 reached community end of life on **April 30, 2026** and no longer receives security patches or bug fixes.
- If migrating any existing MySQL 8.0 dataset or schema into production:
  - Run MySQL Shell's Upgrade Checker (`util.checkForServerUpgrade()`) prior to upgrading.
  - Upgrade application connectors/drivers (`mysql2`) first and verify compatibility.
  - Resolve stricter MySQL 8.4 rules (including deprecated `AUTO_INCREMENT` on `FLOAT`/`DOUBLE` columns and prefix indexes inside partitioning keys).

## 2. Security & Credential Hardening
- Move off legacy `mysql_native_password` authentication (disabled by default in MySQL 8.4 LTS) in favor of `caching_sha2_password`.
- Remove anonymous users, disable remote `root` logins, and drop any default `test` database.
- Enforce least-privilege application roles (`SELECT`, `INSERT`, `UPDATE` only on `interactup_db`—no `DROP`/`ALTER`/`GRANT` for runtime traffic).
- Enable encrypted (SSL/TLS) database connections (`DB_SSL=true` with verified CA certificates), password validation policies, and audit/firewall rules where compliance requires them.
- Inject database and SMTP secrets exclusively through your cloud platform's secret manager (AWS Secrets Manager, GCP Secret Manager, Railway/Render encrypted env vars)—never commit or zip a live `.env` file.
- Add bot protection (Cloudflare Turnstile / hCaptcha) and distributed Redis-backed rate limiting in front of `POST /api/register`.

## 3. Reliable Email Delivery (Outbox Pattern)
The `registrations` table already includes `email_sent`, `email_attempts`, and `last_email_error` so you can evolve cleanly without schema breakage:
- Decouple HTTP responses from SMTP latency by enqueueing email jobs (or polling `WHERE email_sent = 0 AND email_attempts < 5` via a dedicated worker/cron).
- Switch from personal Gmail SMTP to a dedicated transactional provider (**Amazon SES**, **Postmark**, or **Resend**) with verified domain DNS records (**SPF**, **DKIM**, and **DMARC**).
- Add idempotency / duplicate-registration checks per `(program, email)` if programs should disallow multiple seats per email address.
- Wire a bounce/complaint webhook to suppress invalid addresses and protect sender reputation.

## 4. Backup, Disaster Recovery & Verified Restores
- Define formal **RPO** (Recovery Point Objective, e.g., ≤ 5 minutes) and **RTO** (Recovery Time Objective, e.g., ≤ 30 minutes) targets before launch.
- Keep **binary logging enabled** (default in MySQL 8.4) for **point-in-time recovery (PITR)**.
- Run automated, non-blocking logical backups (`mysqldump --single-transaction`) alongside managed cloud snapshots; compress, encrypt offsite backups, and configure failure alerts.
- Execute **scheduled restore drills** (e.g., monthly) into an isolated staging instance to prove backups recover cleanly within RTO.

## 5. High Availability, Scaling & Zero-Downtime Cutover
- Isolate **development**, **staging**, and **production** environments using Infrastructure as Code (**Terraform**) with drift detection.
- Add **read replicas** for read-heavy dashboards, analytics exports, and certificate verification lookups (`certificates` table).
- Execute major upgrades or schema changes on a parallel replica environment, tracking replication lag until caught up before cutting over traffic.
- Configure connection pools with bounded max sizes, sensible connection lifetimes, and exponential backoff retries to avoid connection storms during failover.

## 6. CI/CD, Safe Rollouts & Observability
- Automate lint/unit/integration tests (including MySQL migration checks) in CI, auto-deploying to staging with a manual approval gate for production.
- Roll out application updates with **blue-green**, **canary**, or **rolling** deployments and keep a tested rollback procedure ready.
- Instrument centralized logs, dashboards, and alert escalations tracking:
  - API latency (`p50`/`p95`/`p99`) and HTTP `429`/`5xx` rates on `/api/register`
  - MySQL slow query log, execution plans, CPU/I/O saturation, InnoDB buffer pool hit rate, active connection counts, and replication lag
  - Email delivery rate (`email_sent = 0` backlog age and SMTP/API error spikes)
