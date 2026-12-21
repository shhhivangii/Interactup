require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const mysql = require("mysql2/promise");
const nodemailer = require("nodemailer");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Basic security headers for public responses
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Serve ONLY the public frontend files (prevents exposing .env, server.js, or db/schema.sql)
const PUBLIC_FILES = {
  "/": "index.html",
  "/index.html": "index.html",
  "/styles.css": "styles.css",
  "/script.js": "script.js"
};

Object.entries(PUBLIC_FILES).forEach(([routePath, fileName]) => {
  app.get(routePath, (_req, res) => {
    res.sendFile(path.join(__dirname, fileName));
  });
});

// Lightweight in-memory rate limiter for POST /api/register (replace with Redis/proxy limiter in multi-instance prod)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;
const rateBuckets = new Map();

function checkRegisterRateLimit(req, res, next) {
  const now = Date.now();
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  const record = rateBuckets.get(ip);

  if (!record || now > record.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return next();
  }

  if (record.count >= RATE_MAX_REQUESTS) {
    const retrySec = Math.ceil((record.resetAt - now) / 1000);
    res.setHeader("Retry-After", String(retrySec));
    return res.status(429).json({
      error: "Too many registration attempts from this device. Please try again in a few minutes."
    });
  }

  record.count += 1;
  return next();
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateBuckets.entries()) {
    if (now > record.resetAt) rateBuckets.delete(ip);
  }
}, 5 * 60 * 1000);
cleanupTimer.unref();

// MySQL connection pool
const poolConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "interactup_db",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  charset: "utf8mb4"
};

if (String(process.env.DB_SSL || "false").toLowerCase() === "true") {
  poolConfig.ssl = { rejectUnauthorized: true };
}

const pool = mysql.createPool(poolConfig);

// SMTP mailer (optional — registration still saves cleanly if SMTP is not yet configured)
const smtpConfigured = Boolean(
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
);

const mailer = smtpConfigured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: String(process.env.SMTP_SECURE || "true").toLowerCase() === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    })
  : null;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeaderText(value, maxLen = 150) {
  return String(value).replace(/[\r\n]+/g, " ").trim().slice(0, maxLen);
}

function generateRefId() {
  return `IU-2026-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      ok: true,
      database: "connected",
      smtpConfigured
    });
  } catch (err) {
    console.error("Health check failed:", err.message);
    res.status(500).json({
      ok: false,
      database: "disconnected",
      smtpConfigured
    });
  }
});

app.post("/api/register", checkRegisterRateLimit, async (req, res) => {
  const name = sanitizeHeaderText(req.body?.name || "", 120);
  const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 190);
  const org = sanitizeHeaderText(req.body?.org || "", 160);
  const program = sanitizeHeaderText(req.body?.program || "InteractUp Circle", 150) || "InteractUp Circle";

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (name.length < 2) {
    return res.status(400).json({ error: "Please enter your full name (at least 2 characters)." });
  }
  if (!emailValid) {
    return res.status(400).json({ error: "Please enter a valid college or work email address." });
  }
  if (org.length < 2) {
    return res.status(400).json({ error: "Please enter your college or organization name." });
  }

  let refId = "";
  let inserted = false;

  for (let attempt = 0; attempt < 5; attempt++) {
    refId = generateRefId();
    try {
      await pool.execute(
        "INSERT INTO registrations (ref_id, program, full_name, email, org) VALUES (?, ?, ?, ?, ?)",
        [refId, program, name, email, org]
      );
      inserted = true;
      break;
    } catch (err) {
      if (err && err.code === "ER_DUP_ENTRY") continue;
      console.error("MySQL insert error:", err.message);
      return res.status(500).json({ error: "Could not save registration to MySQL. Please try again." });
    }
  }

  if (!inserted) {
    return res.status(500).json({ error: "Could not generate a unique reference ID." });
  }

  let emailSent = false;
  if (mailer) {
    const whatsappUrl = process.env.WHATSAPP_URL || "https://chat.whatsapp.com/LVXuFXetdjK0S8jAUXOZgh";
    try {
      await mailer.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: email,
        subject: `Registration Confirmed — ${program} (${refId})`,
        text: [
          `Hi ${name},`,
          "",
          `You are successfully registered for ${program} at InteractUp!`,
          `Reference ID: ${refId}`,
          `College / Organization: ${org}`,
          "",
          `Join the official WhatsApp community: ${whatsappUrl}`,
          "",
          "— Team InteractUp (admin@interactup.in)"
        ].join("\n"),
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;border:2px solid #111827;border-radius:10px;overflow:hidden;">
            <div style="background:#1800A8;color:#FFFFFF;padding:18px 24px;">
              <h2 style="margin:0;font-size:20px;letter-spacing:0.01em;">Registration Confirmed</h2>
            </div>
            <div style="padding:24px;color:#111827;background:#FFFFFF;line-height:1.5;">
              <p style="margin-top:0;">Hi <strong>${escapeHtml(name)}</strong>,</p>
              <p>You are successfully registered for <strong>${escapeHtml(program)}</strong> at InteractUp.</p>
              <div style="background:#F2F3F3;border:1.5px solid #111827;border-radius:8px;padding:14px 16px;margin:18px 0;">
                <div style="font-size:11px;font-weight:700;color:#4B5563;text-transform:uppercase;letter-spacing:0.06em;">Reference ID</div>
                <div style="font-size:20px;font-weight:800;color:#1800A8;margin-top:4px;">${escapeHtml(refId)}</div>
                <div style="font-size:13px;color:#374151;margin-top:10px;"><strong>College / Organization:</strong> ${escapeHtml(org)}</div>
              </div>
              <p style="margin:20px 0;">
                <a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:#8098F8;color:#111827;font-weight:800;text-decoration:none;padding:11px 18px;border-radius:6px;border:2px solid #111827;">
                  Join Official WhatsApp Community
                </a>
              </p>
              <p style="font-size:12px;color:#4B5563;margin-bottom:0;">— Team InteractUp (admin@interactup.in)</p>
            </div>
          </div>
        `
      });

      emailSent = true;
      await pool.execute(
        "UPDATE registrations SET email_sent = 1, email_attempts = email_attempts + 1, last_email_error = NULL WHERE ref_id = ?",
        [refId]
      );
    } catch (mailErr) {
      const errMsg = String(mailErr?.message || "SMTP error").slice(0, 255);
      console.error("SMTP send error:", errMsg);
      await pool.execute(
        "UPDATE registrations SET email_attempts = email_attempts + 1, last_email_error = ? WHERE ref_id = ?",
        [errMsg, refId]
      ).catch((uErr) => console.error("Failed to log email error:", uErr.message));
    }
  }

  return res.status(201).json({
    ok: true,
    refId,
    program,
    emailSent,
    savedAt: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

const server = app.listen(PORT, () => {
  console.log(`InteractUp v12 server running at http://localhost:${PORT}`);
  console.log(`SMTP email confirmations: ${smtpConfigured ? "enabled" : "not configured (set SMTP_* in .env)"}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, closing server and MySQL pool...`);
  server.close(async () => {
    try {
      await pool.end();
    } catch (_) {}
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
