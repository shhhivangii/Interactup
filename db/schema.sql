-- =========================================================
-- InteractUp v12 — MySQL 8.4 LTS Schema
-- Import with: mysql -u root -p < db/schema.sql
-- =========================================================

CREATE DATABASE IF NOT EXISTS interactup_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE interactup_db;

CREATE TABLE IF NOT EXISTS registrations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ref_id VARCHAR(20) NOT NULL UNIQUE,
  program VARCHAR(150) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  org VARCHAR(160) NOT NULL,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  email_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_email_error VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_registrations_email (email),
  INDEX idx_registrations_program (program),
  INDEX idx_registrations_created_at (created_at),
  INDEX idx_registrations_email_retry (email_sent, email_attempts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional table for Streak Arena certificate issuance & verification
CREATE TABLE IF NOT EXISTS certificates (
  cert_id VARCHAR(20) NOT NULL PRIMARY KEY,
  recipient_name VARCHAR(120) NOT NULL,
  org VARCHAR(160) NOT NULL,
  tier VARCHAR(60) NOT NULL,
  issued_date VARCHAR(40) NOT NULL,
  is_demo TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_certificates_recipient (recipient_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional sample demo certificates (safe to re-run)
INSERT IGNORE INTO certificates (cert_id, recipient_name, org, tier, issued_date, is_demo)
VALUES
  ('IU-2026-DEMO1', 'Aarav Sharma', 'Delhi Technological University', 'Gold Streak Builder', '15 Dec 2026', 1),
  ('IU-2026-DEMO2', 'Meera Nair', 'SRCC, University of Delhi', 'Silver Streak Builder', '18 Dec 2026', 1);
