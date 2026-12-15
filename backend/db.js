const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.join(__dirname, "data");
const DEFAULT_DB_PATH = path.join(DATA_DIR, "sahaaya.sqlite");
const DEFAULT_SITE_CONFIG_PATH = path.join(__dirname, "..", "data", "site-config.json");

function getPostgresUrl() {
  const direct =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_POSTGRES_URL ||
    process.env.STORAGE_DATABASE_URL ||
    process.env.STORAGE_POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    "";
  if (direct.trim()) return direct.trim();

  // Support custom Vercel Storage / Neon integration prefixes (e.g. MYPREFIX_DATABASE_URL)
  for (const [key, val] of Object.entries(process.env)) {
    if (/(?:_DATABASE_URL|_POSTGRES_URL)$/.test(key) && typeof val === "string" && /^postgres(?:ql)?:\/\//i.test(val.trim())) {
      return val.trim();
    }
  }
  return "";
}

const EMBEDDED_DEFAULT_SITE_CONFIG = {
  businessName: "SAHAAYA LIFE CARE",
  tagline: "A Helping Hand for Every Need.",
  heroSlogan: "Caring for You, Every Step of the Way.",
  announcementTitle: "SAHAAYA LIFE CARE | Personal Assistance & Health Support",
  announcementSubtitle: "A Helping Hand for Every Need · Here to Care",
  heroLabel: "PERSONAL ASSISTANCE & HEALTH SUPPORT",
  heroHeading: "SAHAAYA LIFE CARE",
  heroDescription:
    "Reliable personal assistance, health representative support, personal driver services, and everyday help for individuals and families.",
  contacts: {
    primary: {
      label: "PRIMARY CONTACT",
      name: "Jomins George",
      displayPhone: "9946760819",
      e164Phone: "+919946760819",
      waDigits: "919946760819",
      callButtonText: "Call Jomins George",
      whatsappButtonText: "WhatsApp Jomins George",
      shortCallLabel: "Call Jomins",
      defaultWhatsAppMessage:
        "Hello Jomins George, I would like to enquire about Sahaaya Life Care services. Please let me know your availability."
    },
    official: {
      label: "OFFICIAL ENQUIRY",
      name: "Sahaaya Life Care",
      displayPhone: "9526494729",
      e164Phone: "+919526494729",
      waDigits: "919526494729",
      callButtonText: "Call Sahaaya Life Care",
      whatsappButtonText: "WhatsApp Sahaaya Life Care",
      shortWhatsAppLabel: "WhatsApp Sahaaya",
      defaultWhatsAppMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your personal assistance and health support services. Please contact me with details."
    }
  },
  social: {
    instagramUrl: "https://www.instagram.com/sahaaya_life_care?evlk=MWh3bnBlYjlvd292eQ==",
    instagramHandle: "@sahaaya_life_care",
    youtubeUrl: "https://youtube.com/@sahaayalife?si=kPjU2pcFi7B7cxBR",
    youtubeHandle: "@sahaayalife"
  },
  serviceAreasNote:
    "Service availability in these locations is confirmed individually based on timing and assistance requirements. Contact us to confirm availability in your area.",
  serviceAreas: [
    "Koothattukulam",
    "Thodupuzha",
    "Muvattupuzha",
    "Kothamangalam",
    "Kolenchery",
    "Piravom"
  ],
  services: [
    {
      id: "health-representative",
      title: "Health Representative",
      icon: "stethoscope",
      featured: true,
      badge: "Featured Support",
      description:
        "Assistance with hospital visits, clinic appointments, registration coordination, and accompanying customers when arranged.",
      items: [
        "Hospital and clinic appointment coordination.",
        "Accompaniment to medical appointments, subject to availability.",
        "Assistance with hospital registration and reception procedures.",
        "Help communicating appointment-related information.",
        "Authorized medical report collection.",
        "Follow-up appointment coordination.",
        "Support for senior citizens."
      ],
      notice:
        "Sahaaya Life Care provides assistance and coordination, not medical diagnosis or treatment. Health representatives do not replace qualified healthcare professionals.",
      buttonText: "Enquire About Health Representative",
      dropdownValue: "Health Representative",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Health Representative Service. Please contact me with the available services and details."
    },
    {
      id: "personal-assistance",
      title: "Personal Assistance",
      icon: "handshake",
      featured: false,
      description: "Support with everyday activities, errands, and personal assistance.",
      items: [
        "Everyday personal assistance.",
        "Help with errands and local tasks.",
        "Technology and routine support.",
        "Respectful assistance for senior citizens and families."
      ],
      notice: "Availability depends on the requested service, timing, and your location.",
      buttonText: "Enquire About Personal Assistance",
      dropdownValue: "Personal Assistance",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Personal Assistance service. Please contact me with details and availability."
    },
    {
      id: "personal-driver",
      title: "Personal Driver",
      icon: "car",
      featured: false,
      description:
        "Personal driver assistance for planned journeys, appointments, and everyday travel, subject to availability.",
      items: [
        "Hospital visits and planned clinic trips.",
        "Shopping and family visits.",
        "Local journeys and agreed travel schedules."
      ],
      notice:
        "Driver availability, vehicle arrangements, and service areas must be confirmed before booking.",
      buttonText: "Enquire About Personal Driver",
      dropdownValue: "Personal Driver",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Personal Driver service. Please contact me regarding driver and trip availability."
    },
    {
      id: "daily-life-assistance",
      title: "Daily Life Assistance",
      icon: "bag",
      featured: false,
      description:
        "Help with groceries, pharmacy pickups, bill-payment assistance, and other agreed everyday tasks.",
      items: [
        "Grocery shopping and home delivery pickup.",
        "Pharmacy pickups as directed.",
        "Bill-payment assistance.",
        "Agreed routine household errands."
      ],
      notice:
        "Please share your list and preferred timing so our team can confirm support availability.",
      buttonText: "Enquire About Daily Life Assistance",
      dropdownValue: "Daily Life Assistance",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Daily Life Assistance service. Please contact me with details and availability."
    },
    {
      id: "appointment-support",
      title: "Appointment Support",
      icon: "calendar",
      featured: false,
      description: "Help coordinating appointments, schedules, and visits.",
      items: [
        "Appointment scheduling and reminder support.",
        "Visit planning and timing coordination.",
        "Assistance for older adults preparing for scheduled visits."
      ],
      notice: "All appointment schedules and support availability are confirmed in advance with our team.",
      buttonText: "Enquire About Appointment Support",
      dropdownValue: "Appointment Support",
      whatsappMessage:
        "Hello Sahaaya Life Care, I would like to enquire about your Appointment Support service. Please contact me with details and availability."
    }
  ],
  gallery: [
    {
      id: "gallery-personal-assistance",
      title: "Personal Assistance & Daily Life Help",
      caption:
        "Illustrative scene: Practical support with groceries, pharmacy pickups, and everyday errands.",
      image: "assets/images/service-personal-assistance.jpg",
      alt: "SAHAAYA Life Care Personal Assistance Service helper supporting a senior citizen with daily assistance, shopping, and elderly care in Kerala"
    },
    {
      id: "gallery-health-rep",
      title: "Health Representative Services",
      caption:
        "Illustrative scene: Help with hospital registration, appointment coordination, and family updates.",
      image: "assets/images/service-health-representative.jpg",
      alt: "SAHAAYA Life Care Health Representative providing hospital assistance, appointment coordination, and patient support"
    },
    {
      id: "gallery-senior-care",
      title: "Senior Citizen & Appointment Support",
      caption:
        "Illustrative scene: Friendly assistance for older adults managing daily schedules, technology, and appointments.",
      image: "assets/images/service-senior-support.jpg",
      alt: "SAHAAYA Life Care elderly care companion assisting a senior citizen with doctor appointments and medicine reminders"
    },
    {
      id: "gallery-hospital-accompaniment",
      title: "Hospital Visits & Care Coordination",
      caption:
        "Illustrative scene: Calm coordination and accompaniment support for planned clinic visits and follow-ups.",
      image: "assets/images/hero-banner.jpg",
      alt: "SAHAAYA Life Care hospital assistance representative accompanying an elderly patient for hospital visit and care coordination"
    },
    {
      id: "gallery-personal-driver",
      title: "Personal Driver Services",
      caption:
        "Illustrative scene: Courteous driving assistance for planned hospital visits, family trips, and local errands.",
      image: "assets/images/service-personal-driver.jpg",
      alt: "SAHAAYA Life Care personal driver assisting a senior citizen safely for hospital visits and planned everyday travel in Kerala"
    }
  ]
};

function getDefaultSiteConfigJson() {
  if (fs.existsSync(DEFAULT_SITE_CONFIG_PATH)) {
    return fs.readFileSync(DEFAULT_SITE_CONFIG_PATH, "utf8");
  }
  try {
    // Allow Vercel's Node File Trace to bundle ../data/site-config.json automatically when built from root
    return JSON.stringify(require("../data/site-config.json"), null, 2);
  } catch {
    return JSON.stringify(EMBEDDED_DEFAULT_SITE_CONFIG, null, 2);
  }
}

/**
 * Migrate legacy site_config records that still reference Paingottoor,
 * replacing it with Kolenchery and adding Piravom while keeping custom edits.
 */
function migrateLegacyServiceAreas(rawJson) {
  if (!rawJson || typeof rawJson !== "string") {
    return { changed: false, jsonStr: rawJson };
  }
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.serviceAreas)) {
      return { changed: false, jsonStr: rawJson };
    }
    const hasLegacy = parsed.serviceAreas.some(
      (area) => typeof area === "string" && area.trim().toLowerCase() === "paingottoor"
    );
    if (!hasLegacy) {
      return { changed: false, jsonStr: rawJson };
    }
    const nextAreas = [];
    const seen = new Set();
    for (const area of parsed.serviceAreas) {
      if (typeof area !== "string") continue;
      const trimmed = area.trim();
      if (!trimmed) continue;
      const normalized = trimmed.toLowerCase() === "paingottoor" ? "Kolenchery" : trimmed;
      const key = normalized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        nextAreas.push(normalized);
      }
    }
    if (!seen.has("piravom")) {
      nextAreas.push("Piravom");
    }
    parsed.serviceAreas = nextAreas;
    return { changed: true, jsonStr: JSON.stringify(parsed, null, 2) };
  } catch {
    return { changed: false, jsonStr: rawJson };
  }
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

async function seedEnvAdminIfNeeded(store) {
  const username = (process.env.ADMIN_USERNAME || process.env.SLC_ADMIN_USERNAME || "").trim();
  const rawPassword = (process.env.ADMIN_PASSWORD || process.env.SLC_ADMIN_PASSWORD || "").replace(/[\r\n]+$/, "");
  const preHashed = (process.env.ADMIN_PASSWORD_HASH || "").trim(); // format: saltHex:hashHex
  if (!username) return;

  const existing = await store.findAdminByUsername(username);
  if (existing) return;

  if (preHashed && preHashed.includes(":")) {
    const [saltHex, hashHex] = preHashed.split(":");
    if (/^[0-9a-f]+$/i.test(saltHex) && /^[0-9a-f]+$/i.test(hashHex)) {
      await store.upsertAdmin(username, hashHex, saltHex);
      return;
    }
  }

  if (rawPassword && rawPassword.length >= 10) {
    const { saltHex, hashHex } = hashPassword(rawPassword);
    await store.upsertAdmin(username, hashHex, saltHex);
  } else if (rawPassword) {
    console.warn("[Sahaaya Auth] ADMIN_PASSWORD is shorter than 10 characters; admin account was not seeded.");
  }
}

/* ==========================================================================
   PostgreSQL Store (Production on Vercel / Cloud Postgres)
   ========================================================================== */
function shouldUseSsl(connStr) {
  if (process.env.PGSSLMODE === "disable") return false;
  if (/sslmode=(require|verify-full|verify-ca)/i.test(connStr)) return true;
  return !/localhost|127\.0\.0\.1/i.test(connStr);
}

let cachedPgStore = null;
let cachedPgUrl = "";

async function createPostgresStore(connStr) {
  if (cachedPgStore && cachedPgUrl === connStr) {
    await cachedPgStore.ready;
    return cachedPgStore;
  }

  const { Pool } = require("pg");
  const pool = new Pool({
    connectionString: connStr,
    ssl: shouldUseSsl(connStr) ? { rejectUnauthorized: false } : false,
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 10000
  });

  const store = {
    mode: "postgres",
    isConfigured: true,
    pool,
    ready: null,

    async init() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS admin_users (
          id SERIAL PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS customers (
          id SERIAL PRIMARY KEY,
          full_name TEXT NOT NULL,
          phone TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL DEFAULT '',
          district TEXT NOT NULL DEFAULT '',
          location_town TEXT NOT NULL DEFAULT '',
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS assistants (
          id SERIAL PRIMARY KEY,
          full_name TEXT NOT NULL,
          role_type TEXT NOT NULL,
          phone TEXT NOT NULL,
          service_area TEXT NOT NULL DEFAULT '',
          availability_status TEXT NOT NULL DEFAULT 'Available'
            CHECK (availability_status IN ('Available', 'Busy', 'Inactive')),
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS site_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          config_json TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS enquiries (
          id SERIAL PRIMARY KEY,
          reference_id TEXT NOT NULL UNIQUE,
          customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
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
          assigned_assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL,
          assigned_assistant_name TEXT NOT NULL DEFAULT '',
          admin_notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS confirmed_appointments (
          id SERIAL PRIMARY KEY,
          enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
          customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
          assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL,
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
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS promotional_uploads (
          id SERIAL PRIMARY KEY,
          filename TEXT NOT NULL UNIQUE,
          mime_type TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      // Safe column additions for pre-existing tables
      await pool.query(`
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS assigned_assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL;
        ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS assigned_assistant_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE confirmed_appointments ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;
        ALTER TABLE confirmed_appointments ADD COLUMN IF NOT EXISTS assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL;
      `);

      const cfgCheck = await pool.query("SELECT id, config_json FROM site_config WHERE id = 1");
      if (cfgCheck.rowCount === 0) {
        const raw = getDefaultSiteConfigJson();
        JSON.parse(raw);
        await pool.query("INSERT INTO site_config (id, config_json) VALUES (1, $1)", [raw]);
      } else {
        const migrated = migrateLegacyServiceAreas(cfgCheck.rows[0].config_json);
        if (migrated.changed) {
          await pool.query("UPDATE site_config SET config_json = $1, updated_at = NOW() WHERE id = 1", [migrated.jsonStr]);
        }
      }

      await seedEnvAdminIfNeeded(store);
    },

    async findAdminByUsername(username) {
      const { rows } = await pool.query(
        "SELECT id, username, password_hash, password_salt FROM admin_users WHERE LOWER(username) = LOWER($1) ORDER BY id ASC LIMIT 1",
        [username]
      );
      return rows[0] || null;
    },

    async countAdmins() {
      const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM admin_users");
      return rows[0]?.count || 0;
    },

    async upsertAdmin(username, hashHex, saltHex) {
      const existing = await this.findAdminByUsername(username);
      if (existing) {
        await pool.query(
          "UPDATE admin_users SET password_hash = $1, password_salt = $2 WHERE id = $3",
          [hashHex, saltHex, existing.id]
        );
        return;
      }
      await pool.query(
        `INSERT INTO admin_users (username, password_hash, password_salt)
         VALUES ($1, $2, $3)
         ON CONFLICT (username) DO UPDATE
         SET password_hash = EXCLUDED.password_hash, password_salt = EXCLUDED.password_salt`,
        [username, hashHex, saltHex]
      );
    },

    async createCustomer(d) {
      const { rows } = await pool.query(
        `INSERT INTO customers (full_name, phone, email, district, location_town, password_hash, password_salt)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, full_name, phone, email, district, location_town, created_at`,
        [d.fullName, d.phone, d.email, d.district, d.locationTown, d.hashHex, d.saltHex]
      );
      return rows[0];
    },

    async findCustomerByLogin(phoneNormalized, emailLower) {
      const { rows } = await pool.query(
        `SELECT id, full_name, phone, email, district, location_town, password_hash, password_salt
         FROM customers
         WHERE ($1 <> '' AND phone = $1) OR ($2 <> '' AND LOWER(email) = $2)
         LIMIT 1`,
        [phoneNormalized || "", emailLower || ""]
      );
      return rows[0] || null;
    },

    async findCustomerById(id) {
      const { rows } = await pool.query(
        "SELECT id, full_name, phone, email, district, location_town, created_at FROM customers WHERE id = $1",
        [id]
      );
      return rows[0] || null;
    },

    async getSiteConfig() {
      const { rows } = await pool.query("SELECT config_json FROM site_config WHERE id = 1");
      return rows[0]?.config_json || getDefaultSiteConfigJson();
    },

    async updateSiteConfig(jsonStr) {
      await pool.query("UPDATE site_config SET config_json = $1, updated_at = NOW() WHERE id = 1", [jsonStr]);
    },

    async listEnquiries({ status = "", search = "", customerId = null } = {}) {
      const params = [];
      const clauses = [];
      if (status) {
        params.push(status);
        clauses.push(`status = $${params.length}`);
      }
      if (customerId) {
        params.push(customerId);
        clauses.push(`customer_id = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        const p = `$${params.length}`;
        clauses.push(`(full_name ILIKE ${p} OR mobile_number ILIKE ${p} OR reference_id ILIKE ${p} OR location_town ILIKE ${p})`);
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      const { rows } = await pool.query(`SELECT * FROM enquiries ${where} ORDER BY id DESC LIMIT 500`, params);
      return rows;
    },

    async getEnquiryById(id) {
      const { rows } = await pool.query("SELECT * FROM enquiries WHERE id = $1", [id]);
      return rows[0] || null;
    },

    async createEnquiry(d) {
      const { rows } = await pool.query(
        `INSERT INTO enquiries (
           reference_id, customer_id, full_name, mobile_number, service_required,
           district, location_town, preferred_date, preferred_time,
           description, preferred_contact_method, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'New')
         RETURNING *`,
        [
          d.referenceId,
          d.customerId || null,
          d.fullName,
          d.mobileNumber,
          d.serviceRequired,
          d.district,
          d.locationTown,
          d.preferredDate,
          d.preferredTime,
          d.description,
          d.preferredContactMethod
        ]
      );
      return rows[0];
    },

    async updateEnquiry(id, { status, adminNotes, assignedAssistantId, assignedAssistantName }) {
      const { rows } = await pool.query(
        `UPDATE enquiries
         SET status = $1,
             admin_notes = $2,
             assigned_assistant_id = $3,
             assigned_assistant_name = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [status, adminNotes, assignedAssistantId || null, assignedAssistantName || "", id]
      );
      return rows[0] || null;
    },

    async cancelCustomerEnquiry(id, customerId) {
      const { rows } = await pool.query(
        `UPDATE enquiries
         SET status = 'Cancelled', updated_at = NOW()
         WHERE id = $1 AND customer_id = $2 AND status <> 'Completed'
         RETURNING *`,
        [id, customerId]
      );
      return rows[0] || null;
    },

    async listAppointments() {
      const { rows } = await pool.query(
        "SELECT * FROM confirmed_appointments ORDER BY appointment_date ASC, id DESC LIMIT 500"
      );
      return rows;
    },

    async getAppointmentById(id) {
      const { rows } = await pool.query("SELECT * FROM confirmed_appointments WHERE id = $1", [id]);
      return rows[0] || null;
    },

    async createAppointment(d) {
      const { rows } = await pool.query(
        `INSERT INTO confirmed_appointments (
           enquiry_id, customer_id, assistant_id, customer_name, customer_phone,
           service_type, appointment_date, appointment_time, location, assigned_staff, status, notes
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
          d.enquiryId || null,
          d.customerId || null,
          d.assistantId || null,
          d.customerName,
          d.customerPhone,
          d.serviceType,
          d.appointmentDate,
          d.appointmentTime,
          d.location,
          d.assignedStaff || "",
          d.status,
          d.notes || ""
        ]
      );
      return rows[0];
    },

    async updateAppointment(id, d) {
      const { rows } = await pool.query(
        `UPDATE confirmed_appointments
         SET assistant_id = $1, customer_name = $2, customer_phone = $3, service_type = $4,
             appointment_date = $5, appointment_time = $6, location = $7, assigned_staff = $8,
             status = $9, notes = $10, updated_at = NOW()
         WHERE id = $11
         RETURNING *`,
        [
          d.assistantId || null,
          d.customerName,
          d.customerPhone,
          d.serviceType,
          d.appointmentDate,
          d.appointmentTime,
          d.location,
          d.assignedStaff || "",
          d.status,
          d.notes || "",
          id
        ]
      );
      return rows[0] || null;
    },

    async deleteAppointment(id) {
      const res = await pool.query("DELETE FROM confirmed_appointments WHERE id = $1", [id]);
      return res.rowCount > 0;
    },

    async listAssistants() {
      const { rows } = await pool.query("SELECT * FROM assistants ORDER BY full_name ASC, id DESC LIMIT 300");
      return rows;
    },

    async getAssistantById(id) {
      const { rows } = await pool.query("SELECT * FROM assistants WHERE id = $1", [id]);
      return rows[0] || null;
    },

    async createAssistant(d) {
      const { rows } = await pool.query(
        `INSERT INTO assistants (full_name, role_type, phone, service_area, availability_status, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [d.fullName, d.roleType, d.phone, d.serviceArea, d.availabilityStatus, d.notes]
      );
      return rows[0];
    },

    async updateAssistant(id, d) {
      const { rows } = await pool.query(
        `UPDATE assistants
         SET full_name = $1, role_type = $2, phone = $3, service_area = $4,
             availability_status = $5, notes = $6, updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [d.fullName, d.roleType, d.phone, d.serviceArea, d.availabilityStatus, d.notes, id]
      );
      return rows[0] || null;
    },

    async deleteAssistant(id) {
      const res = await pool.query("DELETE FROM assistants WHERE id = $1", [id]);
      return res.rowCount > 0;
    },

    async saveUpload(filename, mimeType, buffer) {
      const b64 = buffer.toString("base64");
      await pool.query(
        `INSERT INTO promotional_uploads (filename, mime_type, data_base64)
         VALUES ($1, $2, $3)`,
        [filename, mimeType, b64]
      );
      return `/uploads/${filename}`;
    },

    async getUpload(filename) {
      const { rows } = await pool.query(
        "SELECT mime_type, data_base64 FROM promotional_uploads WHERE filename = $1",
        [filename]
      );
      if (!rows[0]) return null;
      return {
        mimeType: rows[0].mime_type,
        buffer: Buffer.from(rows[0].data_base64, "base64")
      };
    },

    async close() {
      cachedPgStore = null;
      cachedPgUrl = "";
      await pool.end();
    }
  };

  store.ready = store.init().catch((err) => {
    cachedPgStore = null;
    cachedPgUrl = "";
    throw err;
  });

  cachedPgStore = store;
  cachedPgUrl = connStr;
  await store.ready;
  return store;
}

/* ==========================================================================
   Local SQLite Store (Local Node development & automated tests)
   ========================================================================== */
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getSqliteColumns(db, tableName) {
  return new Set(db.prepare(`PRAGMA table_info(${tableName})`).all().map((c) => c.name));
}

async function createSqliteStore(dbPath) {
  const { DatabaseSync } = require("node:sqlite");
  ensureDir(path.dirname(dbPath));
  const db = new DatabaseSync(dbPath);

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

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      location_town TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assistants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      role_type TEXT NOT NULL,
      phone TEXT NOT NULL,
      service_area TEXT NOT NULL DEFAULT '',
      availability_status TEXT NOT NULL DEFAULT 'Available'
        CHECK (availability_status IN ('Available', 'Busy', 'Inactive')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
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
      assigned_assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL,
      assigned_assistant_name TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS confirmed_appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL,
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

    CREATE TABLE IF NOT EXISTS promotional_uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe non-destructive schema migration for existing sahaaya.sqlite files
  const enqCols = getSqliteColumns(db, "enquiries");
  if (!enqCols.has("customer_id")) {
    db.exec("ALTER TABLE enquiries ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL");
  }
  if (!enqCols.has("assigned_assistant_id")) {
    db.exec("ALTER TABLE enquiries ADD COLUMN assigned_assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL");
  }
  if (!enqCols.has("assigned_assistant_name")) {
    db.exec("ALTER TABLE enquiries ADD COLUMN assigned_assistant_name TEXT NOT NULL DEFAULT ''");
  }

  const apptCols = getSqliteColumns(db, "confirmed_appointments");
  if (!apptCols.has("customer_id")) {
    db.exec("ALTER TABLE confirmed_appointments ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL");
  }
  if (!apptCols.has("assistant_id")) {
    db.exec("ALTER TABLE confirmed_appointments ADD COLUMN assistant_id INTEGER REFERENCES assistants(id) ON DELETE SET NULL");
  }

  const existingConfig = db.prepare("SELECT id, config_json FROM site_config WHERE id = 1").get();
  if (!existingConfig) {
    const rawConfig = getDefaultSiteConfigJson();
    JSON.parse(rawConfig);
    db.prepare("INSERT INTO site_config (id, config_json) VALUES (1, ?)").run(rawConfig);
  } else {
    const migrated = migrateLegacyServiceAreas(existingConfig.config_json);
    if (migrated.changed) {
      db.prepare("UPDATE site_config SET config_json = ?, updated_at = datetime('now') WHERE id = 1").run(
        migrated.jsonStr
      );
    }
  }

  const store = {
    mode: "sqlite",
    isConfigured: true,
    sqliteDb: db,

    async findAdminByUsername(username) {
      return db
        .prepare("SELECT id, username, password_hash, password_salt FROM admin_users WHERE LOWER(username) = LOWER(?) ORDER BY id ASC LIMIT 1")
        .get(username) || null;
    },

    async countAdmins() {
      return db.prepare("SELECT COUNT(*) AS count FROM admin_users").get().count;
    },

    async upsertAdmin(username, hashHex, saltHex) {
      const existing = db
        .prepare("SELECT id FROM admin_users WHERE LOWER(username) = LOWER(?) ORDER BY id ASC LIMIT 1")
        .get(username);
      if (existing) {
        db.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ? WHERE id = ?").run(
          hashHex,
          saltHex,
          existing.id
        );
      } else {
        db.prepare("INSERT INTO admin_users (username, password_hash, password_salt) VALUES (?, ?, ?)").run(
          username,
          hashHex,
          saltHex
        );
      }
    },

    async createCustomer(d) {
      const info = db
        .prepare(
          `INSERT INTO customers (full_name, phone, email, district, location_town, password_hash, password_salt)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(d.fullName, d.phone, d.email, d.district, d.locationTown, d.hashHex, d.saltHex);
      return db
        .prepare("SELECT id, full_name, phone, email, district, location_town, created_at FROM customers WHERE id = ?")
        .get(Number(info.lastInsertRowid));
    },

    async findCustomerByLogin(phoneNormalized, emailLower) {
      return (
        db
          .prepare(
            `SELECT id, full_name, phone, email, district, location_town, password_hash, password_salt
             FROM customers
             WHERE (? <> '' AND phone = ?) OR (? <> '' AND LOWER(email) = ?)
             LIMIT 1`
          )
          .get(phoneNormalized || "", phoneNormalized || "", emailLower || "", emailLower || "") || null
      );
    },

    async findCustomerById(id) {
      return (
        db
          .prepare("SELECT id, full_name, phone, email, district, location_town, created_at FROM customers WHERE id = ?")
          .get(id) || null
      );
    },

    async getSiteConfig() {
      const row = db.prepare("SELECT config_json FROM site_config WHERE id = 1").get();
      return row?.config_json || getDefaultSiteConfigJson();
    },

    async updateSiteConfig(jsonStr) {
      db.prepare("UPDATE site_config SET config_json = ?, updated_at = datetime('now') WHERE id = 1").run(jsonStr);
    },

    async listEnquiries({ status = "", search = "", customerId = null } = {}) {
      let sql = "SELECT * FROM enquiries WHERE 1=1";
      const params = [];
      if (status) {
        sql += " AND status = ?";
        params.push(status);
      }
      if (customerId) {
        sql += " AND customer_id = ?";
        params.push(customerId);
      }
      if (search) {
        sql += " AND (full_name LIKE ? OR mobile_number LIKE ? OR reference_id LIKE ? OR location_town LIKE ?)";
        const like = `%${search}%`;
        params.push(like, like, like, like);
      }
      sql += " ORDER BY id DESC LIMIT 500";
      return db.prepare(sql).all(...params);
    },

    async getEnquiryById(id) {
      return db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id) || null;
    },

    async createEnquiry(d) {
      const info = db
        .prepare(
          `INSERT INTO enquiries (
             reference_id, customer_id, full_name, mobile_number, service_required,
             district, location_town, preferred_date, preferred_time,
             description, preferred_contact_method, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`
        )
        .run(
          d.referenceId,
          d.customerId || null,
          d.fullName,
          d.mobileNumber,
          d.serviceRequired,
          d.district,
          d.locationTown,
          d.preferredDate,
          d.preferredTime,
          d.description,
          d.preferredContactMethod
        );
      return db.prepare("SELECT * FROM enquiries WHERE id = ?").get(Number(info.lastInsertRowid));
    },

    async updateEnquiry(id, { status, adminNotes, assignedAssistantId, assignedAssistantName }) {
      const info = db
        .prepare(
          `UPDATE enquiries
           SET status = ?, admin_notes = ?, assigned_assistant_id = ?, assigned_assistant_name = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(status, adminNotes, assignedAssistantId || null, assignedAssistantName || "", id);
      if (info.changes === 0) return null;
      return db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id);
    },

    async cancelCustomerEnquiry(id, customerId) {
      const info = db
        .prepare(
          `UPDATE enquiries
           SET status = 'Cancelled', updated_at = datetime('now')
           WHERE id = ? AND customer_id = ? AND status <> 'Completed'`
        )
        .run(id, customerId);
      if (info.changes === 0) return null;
      return db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id);
    },

    async listAppointments() {
      return db
        .prepare("SELECT * FROM confirmed_appointments ORDER BY appointment_date ASC, id DESC LIMIT 500")
        .all();
    },

    async getAppointmentById(id) {
      return db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(id) || null;
    },

    async createAppointment(d) {
      const info = db
        .prepare(
          `INSERT INTO confirmed_appointments (
             enquiry_id, customer_id, assistant_id, customer_name, customer_phone,
             service_type, appointment_date, appointment_time, location, assigned_staff, status, notes
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          d.enquiryId || null,
          d.customerId || null,
          d.assistantId || null,
          d.customerName,
          d.customerPhone,
          d.serviceType,
          d.appointmentDate,
          d.appointmentTime,
          d.location,
          d.assignedStaff || "",
          d.status,
          d.notes || ""
        );
      return db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(Number(info.lastInsertRowid));
    },

    async updateAppointment(id, d) {
      const info = db
        .prepare(
          `UPDATE confirmed_appointments
           SET assistant_id = ?, customer_name = ?, customer_phone = ?, service_type = ?,
               appointment_date = ?, appointment_time = ?, location = ?, assigned_staff = ?,
               status = ?, notes = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(
          d.assistantId || null,
          d.customerName,
          d.customerPhone,
          d.serviceType,
          d.appointmentDate,
          d.appointmentTime,
          d.location,
          d.assignedStaff || "",
          d.status,
          d.notes || "",
          id
        );
      if (info.changes === 0) return null;
      return db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(id);
    },

    async deleteAppointment(id) {
      const info = db.prepare("DELETE FROM confirmed_appointments WHERE id = ?").run(id);
      return info.changes > 0;
    },

    async listAssistants() {
      return db.prepare("SELECT * FROM assistants ORDER BY full_name ASC, id DESC LIMIT 300").all();
    },

    async getAssistantById(id) {
      return db.prepare("SELECT * FROM assistants WHERE id = ?").get(id) || null;
    },

    async createAssistant(d) {
      const info = db
        .prepare(
          `INSERT INTO assistants (full_name, role_type, phone, service_area, availability_status, notes)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(d.fullName, d.roleType, d.phone, d.serviceArea, d.availabilityStatus, d.notes);
      return db.prepare("SELECT * FROM assistants WHERE id = ?").get(Number(info.lastInsertRowid));
    },

    async updateAssistant(id, d) {
      const info = db
        .prepare(
          `UPDATE assistants
           SET full_name = ?, role_type = ?, phone = ?, service_area = ?,
               availability_status = ?, notes = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(d.fullName, d.roleType, d.phone, d.serviceArea, d.availabilityStatus, d.notes, id);
      if (info.changes === 0) return null;
      return db.prepare("SELECT * FROM assistants WHERE id = ?").get(id);
    },

    async deleteAssistant(id) {
      const info = db.prepare("DELETE FROM assistants WHERE id = ?").run(id);
      return info.changes > 0;
    },

    async saveUpload(filename, mimeType, buffer) {
      const uploadsDir = path.join(__dirname, "uploads");
      ensureDir(uploadsDir);
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
      db.prepare("INSERT INTO promotional_uploads (filename, mime_type, data_base64) VALUES (?, ?, ?)").run(
        filename,
        mimeType,
        buffer.toString("base64")
      );
      return `/uploads/${filename}`;
    },

    async getUpload(filename) {
      const row = db
        .prepare("SELECT mime_type, data_base64 FROM promotional_uploads WHERE filename = ?")
        .get(filename);
      if (!row) return null;
      return {
        mimeType: row.mime_type,
        buffer: Buffer.from(row.data_base64, "base64")
      };
    },

    async close() {
      try {
        db.close();
      } catch {
        // ignore if already closed
      }
    }
  };

  await seedEnvAdminIfNeeded(store);
  return store;
}

/* ==========================================================================
   Unconfigured Stub Store (Safe Fallback if Vercel deployed before DB env set)
   ========================================================================== */
function createUnconfiguredStore() {
  return {
    mode: "unconfigured",
    isConfigured: false,
    async getSiteConfig() {
      return getDefaultSiteConfigJson();
    },
    async close() {}
  };
}

let cachedLocalSqliteStore = null;
let cachedLocalSqlitePath = "";

async function getStore() {
  const pgUrl = getPostgresUrl();
  if (pgUrl) {
    return createPostgresStore(pgUrl);
  }

  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") {
    return createUnconfiguredStore();
  }

  const dbPath = process.env.SLC_DB_PATH || DEFAULT_DB_PATH;
  if (cachedLocalSqliteStore && cachedLocalSqlitePath === dbPath) {
    return cachedLocalSqliteStore;
  }
  const store = await createSqliteStore(dbPath);
  cachedLocalSqliteStore = store;
  cachedLocalSqlitePath = dbPath;
  return store;
}

function resetCachedStore() {
  cachedLocalSqliteStore = null;
  cachedLocalSqlitePath = "";
  cachedPgStore = null;
  cachedPgUrl = "";
}

module.exports = {
  getStore,
  getPostgresUrl,
  getDefaultSiteConfigJson,
  migrateLegacyServiceAreas,
  hashPassword,
  verifyPassword,
  resetCachedStore,
  DEFAULT_DB_PATH
};
