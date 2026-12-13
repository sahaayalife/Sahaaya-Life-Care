#!/usr/bin/env node
/**
 * Non-destructive migration helper: copies existing records from local SQLite
 * (backend/data/sahaaya.sqlite) into production PostgreSQL (DATABASE_URL).
 *
 * Usage:
 *   DATABASE_URL="postgres://..." node backend/migrate-sqlite-to-postgres.js
 */
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { getStore, getPostgresUrl, DEFAULT_DB_PATH } = require("./db");

async function main() {
  const pgUrl = getPostgresUrl();
  if (!pgUrl) {
    console.error("Error: Set DATABASE_URL (or POSTGRES_URL) before running this migration.");
    process.exit(1);
  }
  const sqlitePath = process.env.SLC_DB_PATH || DEFAULT_DB_PATH;
  if (!fs.existsSync(sqlitePath)) {
    console.error(`Error: Local SQLite file not found at ${sqlitePath}`);
    process.exit(1);
  }

  const pgStore = await getStore();
  if (pgStore.mode !== "postgres") {
    console.error("Error: Store did not initialize in PostgreSQL mode.");
    process.exit(1);
  }

  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const pool = pgStore.pool;

  // 1. Admin users
  const admins = sqlite.prepare("SELECT username, password_hash, password_salt FROM admin_users").all();
  for (const a of admins) {
    await pool.query(
      `INSERT INTO admin_users (username, password_hash, password_salt)
       VALUES ($1, $2, $3)
       ON CONFLICT (username) DO NOTHING`,
      [a.username, a.password_hash, a.password_salt]
    );
  }
  console.log(`Migrated/checked ${admins.length} admin account(s).`);

  // 2. Site config
  const cfg = sqlite.prepare("SELECT config_json FROM site_config WHERE id = 1").get();
  if (cfg?.config_json) {
    await pool.query("UPDATE site_config SET config_json = $1, updated_at = NOW() WHERE id = 1", [cfg.config_json]);
    console.log("Migrated site_config.");
  }

  // 3. Enquiries
  const enquiries = sqlite.prepare("SELECT * FROM enquiries").all();
  for (const e of enquiries) {
    await pool.query(
      `INSERT INTO enquiries (
         reference_id, full_name, mobile_number, service_required, district,
         location_town, preferred_date, preferred_time, description,
         preferred_contact_method, status, admin_notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (reference_id) DO NOTHING`,
      [
        e.reference_id,
        e.full_name,
        e.mobile_number,
        e.service_required,
        e.district,
        e.location_town,
        e.preferred_date,
        e.preferred_time,
        e.description,
        e.preferred_contact_method,
        e.status,
        e.admin_notes || ""
      ]
    );
  }
  console.log(`Migrated/checked ${enquiries.length} enquiry record(s).`);

  // 4. Confirmed appointments
  const appts = sqlite.prepare("SELECT * FROM confirmed_appointments").all();
  for (const ap of appts) {
    const exists = await pool.query(
      "SELECT id FROM confirmed_appointments WHERE customer_phone = $1 AND appointment_date = $2 AND appointment_time = $3",
      [ap.customer_phone, ap.appointment_date, ap.appointment_time]
    );
    if (exists.rowCount === 0) {
      await pool.query(
        `INSERT INTO confirmed_appointments (
           customer_name, customer_phone, service_type, appointment_date,
           appointment_time, location, assigned_staff, status, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          ap.customer_name,
          ap.customer_phone,
          ap.service_type,
          ap.appointment_date,
          ap.appointment_time,
          ap.location,
          ap.assigned_staff || "",
          ap.status,
          ap.notes || ""
        ]
      );
    }
  }
  console.log(`Migrated/checked ${appts.length} confirmed appointment(s).`);

  sqlite.close();
  await pgStore.close();
  console.log("Migration completed cleanly without modifying local SQLite.");
}

main().catch((err) => {
  console.error("Migration error:", err.message);
  process.exit(1);
});
