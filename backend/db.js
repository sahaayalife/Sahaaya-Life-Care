const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = process.env.SLC_DB_PATH || path.join(DATA_DIR, "sahaaya.sqlite");
const DEFAULT_SITE_CONFIG_PATH = path.join(__dirname, "..", "data", "site-config.json");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createDatabase() {
  ensureDir(path.dirname(DB_PATH));
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      service_required TEXT NOT NULL,
      district TEXT NOT NULL,
      location_town TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_time TEXT NOT NULL,
      description TEXT NOT NULL,
      preferred_contact_method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New'
        CHECK (status IN ('New', 'Contacted', 'Availability Checking', 'Confirmed', 'Completed', 'Cancelled')),
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS confirmed_appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      service_type TEXT NOT NULL,
      appointment_date TEXT NOT NULL,
      appointment_time TEXT NOT NULL,
      location TEXT NOT NULL,
      assigned_staff TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Scheduled'
        CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed default site_config if empty
  const existingConfig = db.prepare("SELECT id FROM site_config WHERE id = 1").get();
  if (!existingConfig) {
    const rawConfig = fs.readFileSync(DEFAULT_SITE_CONFIG_PATH, "utf8");
    JSON.parse(rawConfig); // verify valid JSON
    db.prepare("INSERT INTO site_config (id, config_json) VALUES (1, ?)").run(rawConfig);
  }

  return db;
}

function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    saltHex: salt.toString("hex"),
    hashHex: derived.toString("hex")
  };
}

function verifyPassword(password, saltHex, expectedHashHex) {
  if (!password || !saltHex || !expectedHashHex) return false;
  const { hashHex } = hashPassword(password, saltHex);
  const a = Buffer.from(hashHex, "hex");
  const b = Buffer.from(expectedHashHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = {
  createDatabase,
  hashPassword,
  verifyPassword,
  DB_PATH
};
