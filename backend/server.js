const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createDatabase, verifyPassword } = require("./db");
const { createSessionCookie, clearSessionCookie, getAuthenticatedAdmin } = require("./auth");
const {
  ALLOWED_ENQUIRY_STATUSES,
  validateEnquiryPayload,
  validateAppointmentPayload,
  validateSiteConfigUpdate,
  cleanText
} = require("./validation");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_ROOT = path.resolve(__dirname, "..");
const ADMIN_ROOT = path.resolve(__dirname, "admin");
const UPLOADS_ROOT = path.resolve(__dirname, "uploads");
const ALLOWED_CORS_ORIGIN = process.env.SLC_CORS_ORIGIN || "";

if (!fs.existsSync(UPLOADS_ROOT)) {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

// Sliding-window in-memory rate limiter for login and public enquiries
const rateBuckets = new Map();
function checkRateLimit(bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const hits = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxHits) {
    rateBuckets.set(bucketKey, hits);
    return false;
  }
  hits.push(now);
  rateBuckets.set(bucketKey, hits);
  return true;
}

function getClientIp(req) {
  return req.socket?.remoteAddress || "unknown";
}

function setSecurityHeaders(res, noStore = false) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (noStore) {
    res.setHeader("Cache-Control", "no-store");
  }
}

function applyCorsIfConfigured(req, res) {
  if (!ALLOWED_CORS_ORIGIN) return;
  const reqOrigin = req.headers.origin;
  if (reqOrigin && reqOrigin === ALLOWED_CORS_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", ALLOWED_CORS_ORIGIN);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-SLC-Admin-Request");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  }
}

function sendJson(res, statusCode, data, extraHeaders = {}, noStore = true) {
  setSecurityHeaders(res, noStore);
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", () => reject(new Error("Stream error")));
  });
}

function serveFileSafe(res, rootDir, relPath, noStore = false) {
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(rootDir, normalized);
  if (!fullPath.startsWith(rootDir + path.sep) && fullPath !== rootDir) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    setSecurityHeaders(res, noStore);
    res.writeHead(200, { "Content-Type": mime });
    fs.createReadStream(fullPath).pipe(res);
  });
}

function detectImageExtension(buf) {
  if (buf.length < 12) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return ".png";
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  // WEBP
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return ".webp";
  }
  return null;
}

function generateReferenceId() {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  })
    .format(now)
    .replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SLC-${datePart}-${rand}`;
}

function startServer() {
  const db = createDatabase();

  const adminCount = db.prepare("SELECT COUNT(*) AS count FROM admin_users").get().count;
  if (adminCount === 0) {
    console.warn(
      "[Sahaaya Backend] No administrator accounts exist yet. Run `node backend/setup-admin.js <username>` to create one before logging into /admin."
    );
  }

  const server = http.createServer(async (req, res) => {
    applyCorsIfConfigured(req, res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    // 1. Dynamic runtime config for public frontend when served by backend
    if (req.method === "GET" && (pathname === "/runtime-config.js" || pathname === "/assets/js/runtime-config.js")) {
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end("window.SAHAAYA_RUNTIME = { backendEnabled: true, apiBaseUrl: '' };\n");
      return;
    }

    // 2. Public API endpoints
    if (req.method === "GET" && pathname === "/api/public/config") {
      const row = db.prepare("SELECT config_json FROM site_config WHERE id = 1").get();
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(row.config_json);
      return;
    }

    if (req.method === "POST" && pathname === "/api/public/enquiries") {
      if (!checkRateLimit(`enq:${getClientIp(req)}`, 20, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many enquiry requests. Please try again shortly or call us directly." });
      }
      let body;
      try {
        body = await readJsonBody(req, 64 * 1024);
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
      const checked = validateEnquiryPayload(body);
      if (checked.error) {
        return sendJson(res, 400, { error: checked.error });
      }
      const d = checked.data;
      const referenceId = generateReferenceId();
      const stmt = db.prepare(`
        INSERT INTO enquiries (
          reference_id, full_name, mobile_number, service_required,
          district, location_town, preferred_date, preferred_time,
          description, preferred_contact_method, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')
      `);
      const info = stmt.run(
        referenceId,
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
      return sendJson(res, 201, {
        id: Number(info.lastInsertRowid),
        referenceId,
        status: "New"
      });
    }

    // 3. Admin Authentication Routes
    if (req.method === "POST" && pathname === "/api/admin/login") {
      if (!checkRateLimit(`login:${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Please wait 15 minutes." });
      }
      let body;
      try {
        body = await readJsonBody(req, 16 * 1024);
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
      const username = cleanText(body.username, 60);
      const password = typeof body.password === "string" ? body.password : "";
      const user = db.prepare("SELECT id, username, password_hash, password_salt FROM admin_users WHERE username = ?").get(username);
      if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
        return sendJson(res, 401, { error: "Invalid username or password." });
      }
      const isSecure = req.headers["x-forwarded-proto"] === "https";
      return sendJson(
        res,
        200,
        { authenticated: true, username: user.username },
        { "Set-Cookie": createSessionCookie(user, isSecure) }
      );
    }

    if (req.method === "POST" && pathname === "/api/admin/logout") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
    }

    if (req.method === "GET" && pathname === "/api/admin/me") {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) return sendJson(res, 401, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, username: admin.username });
    }

    // 4. Protected Admin API Routes
    if (pathname.startsWith("/api/admin/")) {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: "Administrator authentication required." });
      }

      if (req.method !== "GET" && req.headers["x-slc-admin-request"] !== "1") {
        return sendJson(res, 403, { error: "Missing administrative CSRF request header." });
      }

      // Enquiries list
      if (req.method === "GET" && pathname === "/api/admin/enquiries") {
        const statusFilter = cleanText(url.searchParams.get("status") || "", 40);
        const search = cleanText(url.searchParams.get("search") || "", 100);
        let sql = "SELECT * FROM enquiries WHERE 1=1";
        const params = [];
        if (statusFilter && ALLOWED_ENQUIRY_STATUSES.has(statusFilter)) {
          sql += " AND status = ?";
          params.push(statusFilter);
        }
        if (search) {
          sql += " AND (full_name LIKE ? OR mobile_number LIKE ? OR reference_id LIKE ? OR location_town LIKE ?)";
          const like = `%${search}%`;
          params.push(like, like, like, like);
        }
        sql += " ORDER BY id DESC LIMIT 500";
        const rows = db.prepare(sql).all(...params);
        return sendJson(res, 200, { enquiries: rows });
      }

      // Update enquiry status / notes
      const enqMatch = pathname.match(/^\/api\/admin\/enquiries\/(\d+)$/);
      if (req.method === "PATCH" && enqMatch) {
        const id = Number(enqMatch[1]);
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const status = cleanText(body.status, 40);
        if (!ALLOWED_ENQUIRY_STATUSES.has(status)) {
          return sendJson(res, 400, { error: "Invalid enquiry status." });
        }
        const adminNotes = cleanText(body.adminNotes ?? "", 2000);
        const info = db
          .prepare("UPDATE enquiries SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?")
          .run(status, adminNotes, id);
        if (info.changes === 0) return sendJson(res, 404, { error: "Enquiry not found." });
        const updated = db.prepare("SELECT * FROM enquiries WHERE id = ?").get(id);
        return sendJson(res, 200, { enquiry: updated });
      }

      // Confirmed appointments CRUD
      if (req.method === "GET" && pathname === "/api/admin/appointments") {
        const rows = db.prepare("SELECT * FROM confirmed_appointments ORDER BY appointment_date ASC, id DESC LIMIT 500").all();
        return sendJson(res, 200, { appointments: rows });
      }

      if (req.method === "POST" && pathname === "/api/admin/appointments") {
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const checked = validateAppointmentPayload(body);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const d = checked.data;
        const info = db
          .prepare(`
            INSERT INTO confirmed_appointments (
              enquiry_id, customer_name, customer_phone, service_type,
              appointment_date, appointment_time, location, assigned_staff, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            d.enquiryId,
            d.customerName,
            d.customerPhone,
            d.serviceType,
            d.appointmentDate,
            d.appointmentTime,
            d.location,
            d.assignedStaff,
            d.status,
            d.notes
          );
        const created = db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(Number(info.lastInsertRowid));
        return sendJson(res, 201, { appointment: created });
      }

      const apptMatch = pathname.match(/^\/api\/admin\/appointments\/(\d+)$/);
      if (apptMatch && req.method === "PATCH") {
        const id = Number(apptMatch[1]);
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const existing = db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(id);
        if (!existing) return sendJson(res, 404, { error: "Appointment not found." });

        const merged = {
          enquiryId: existing.enquiry_id,
          customerName: body.customerName ?? existing.customer_name,
          customerPhone: body.customerPhone ?? existing.customer_phone,
          serviceType: body.serviceType ?? existing.service_type,
          appointmentDate: body.appointmentDate ?? existing.appointment_date,
          appointmentTime: body.appointmentTime ?? existing.appointment_time,
          location: body.location ?? existing.location,
          assignedStaff: body.assignedStaff ?? existing.assigned_staff,
          status: body.status ?? existing.status,
          notes: body.notes ?? existing.notes
        };
        const checked = validateAppointmentPayload(merged);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const d = checked.data;
        db.prepare(`
          UPDATE confirmed_appointments
          SET customer_name = ?, customer_phone = ?, service_type = ?, appointment_date = ?,
              appointment_time = ?, location = ?, assigned_staff = ?, status = ?, notes = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `).run(
          d.customerName,
          d.customerPhone,
          d.serviceType,
          d.appointmentDate,
          d.appointmentTime,
          d.location,
          d.assignedStaff,
          d.status,
          d.notes,
          id
        );
        const updated = db.prepare("SELECT * FROM confirmed_appointments WHERE id = ?").get(id);
        return sendJson(res, 200, { appointment: updated });
      }

      if (apptMatch && req.method === "DELETE") {
        const id = Number(apptMatch[1]);
        const info = db.prepare("DELETE FROM confirmed_appointments WHERE id = ?").run(id);
        if (info.changes === 0) return sendJson(res, 404, { error: "Appointment not found." });
        return sendJson(res, 200, { deleted: true });
      }

      // Config read & update
      if (req.method === "GET" && pathname === "/api/admin/config") {
        const row = db.prepare("SELECT config_json FROM site_config WHERE id = 1").get();
        return sendJson(res, 200, JSON.parse(row.config_json));
      }

      if (req.method === "PUT" && pathname === "/api/admin/config") {
        let body;
        try {
          body = await readJsonBody(req, 512 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const row = db.prepare("SELECT config_json FROM site_config WHERE id = 1").get();
        const currentConfig = JSON.parse(row.config_json);
        const checked = validateSiteConfigUpdate(currentConfig, body);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const updatedJson = JSON.stringify(checked.data, null, 2);
        db.prepare("UPDATE site_config SET config_json = ?, updated_at = datetime('now') WHERE id = 1").run(updatedJson);
        return sendJson(res, 200, checked.data);
      }

      // Promotional image upload (base64 JSON payload validated via magic bytes)
      if (req.method === "POST" && pathname === "/api/admin/uploads") {
        let body;
        try {
          body = await readJsonBody(req, 6 * 1024 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        if (typeof body.dataBase64 !== "string" || !body.dataBase64) {
          return sendJson(res, 400, { error: "Image data is required." });
        }
        const rawB64 = body.dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, "");
        const buffer = Buffer.from(rawB64, "base64");
        if (buffer.length > 4 * 1024 * 1024) {
          return sendJson(res, 400, { error: "Uploaded image exceeds 4 MB limit." });
        }
        const ext = detectImageExtension(buffer);
        if (!ext) {
          return sendJson(res, 400, { error: "Only PNG, JPG, or WEBP images are allowed." });
        }
        const filename = `promo-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
        fs.writeFileSync(path.join(UPLOADS_ROOT, filename), buffer);
        return sendJson(res, 201, { path: `/uploads/${filename}` });
      }

      return sendJson(res, 404, { error: "Admin API endpoint not found." });
    }

    // 5. Static Admin Dashboard UI (served only by backend, never on GitHub Pages)
    if (pathname === "/admin" || pathname === "/admin/") {
      return serveFileSafe(res, ADMIN_ROOT, "index.html", true);
    }
    if (pathname.startsWith("/admin/")) {
      return serveFileSafe(res, ADMIN_ROOT, pathname.slice("/admin/".length), true);
    }

    // 6. Uploaded promotional images
    if (pathname.startsWith("/uploads/")) {
      return serveFileSafe(res, UPLOADS_ROOT, pathname.slice("/uploads/".length), false);
    }

    // 7. Block direct static access to /backend source files!
    if (pathname.startsWith("/backend")) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }

    // 8. Public static files from repository root
    if (pathname === "/") {
      return serveFileSafe(res, PUBLIC_ROOT, "index.html", false);
    }
    return serveFileSafe(res, PUBLIC_ROOT, pathname.slice(1), false);
  });

  server.on("close", () => {
    try {
      db.close();
    } catch {
      // ignore if already closed
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`Sahaaya Life Care server listening on http://${HOST}:${PORT}`);
    console.log(`Public website: http://${HOST}:${PORT}/`);
    console.log(`Admin dashboard: http://${HOST}:${PORT}/admin`);
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
