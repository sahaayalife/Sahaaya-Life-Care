const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { getStore, hashPassword, verifyPassword } = require("./db");
const { resolveSiteOrigin, buildSitemapXml, buildRobotsTxt } = require("./seo");
const {
  isSessionSecretConfigured,
  createAdminSessionCookie,
  clearAdminSessionCookie,
  getAuthenticatedAdmin,
  createCustomerSessionCookie,
  clearCustomerSessionCookie,
  getAuthenticatedCustomer
} = require("./auth");
const {
  ALLOWED_ENQUIRY_STATUSES,
  validateEnquiryPayload,
  validateCustomerRegisterPayload,
  validateAssistantPayload,
  validateAppointmentPayload,
  validateSiteConfigUpdate,
  validateMobile,
  cleanText
} = require("./validation");

const PUBLIC_ROOT = path.resolve(__dirname, "..");
const ADMIN_ROOT = path.resolve(__dirname, "admin");
const LOCAL_UPLOADS_ROOT = path.resolve(__dirname, "uploads");
const ALLOWED_CORS_ORIGIN = process.env.SLC_CORS_ORIGIN || "";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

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
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function isHttpsRequest(req) {
  return req.headers["x-forwarded-proto"] === "https" || process.env.VERCEL === "1";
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

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  // Vercel / Express style pre-parsed req.body support
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) {
      try {
        const raw = req.body.toString("utf8");
        return raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error("Invalid JSON");
      }
    }
    if (typeof req.body === "object" && req.body !== null) return req.body;
    if (typeof req.body === "string") {
      try {
        return req.body ? JSON.parse(req.body) : {};
      } catch {
        throw new Error("Invalid JSON");
      }
    }
  }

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

async function serveFileSafe(res, rootDir, relPath, noStore = false) {
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(rootDir, normalized);
  if (!fullPath.startsWith(rootDir + path.sep) && fullPath !== rootDir) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const stats = await fs.promises.stat(fullPath);
    if (!stats.isFile()) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const data = await fs.promises.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    setSecurityHeaders(res, noStore);
    if (!noStore) {
      const normalizedRel = normalized.replace(/\\/g, "/");
      const cacheHeader = normalizedRel.startsWith("assets/")
        ? "public, max-age=604800, stale-while-revalidate=86400"
        : "public, max-age=3600";
      res.setHeader("Cache-Control", cacheHeader);
    }
    res.writeHead(200, { "Content-Type": mime });
    res.end(data);
  } catch {
    if (!res.headersSent) {
      res.writeHead(404);
      res.end("Not Found");
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

function detectImageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: ".png", mime: "image/png" };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return { ext: ".webp", mime: "image/webp" };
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

function resolvePathname(req) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const rewritten = url.searchParams.get("__route");
  if (rewritten && rewritten.startsWith("/")) {
    return { url, pathname: rewritten };
  }
  return { url, pathname: url.pathname };
}

function getEnvAdminConfig() {
  const username = (process.env.ADMIN_USERNAME || process.env.SLC_ADMIN_USERNAME || "").trim();
  const rawPassword = (process.env.ADMIN_PASSWORD || process.env.SLC_ADMIN_PASSWORD || "").replace(/[\r\n]+$/, "");
  const preHashed = (process.env.ADMIN_PASSWORD_HASH || "").trim();
  const hasValidHash =
    Boolean(preHashed) &&
    preHashed.includes(":") &&
    /^[0-9a-f]+$/i.test(preHashed.split(":")[0]) &&
    /^[0-9a-f]+$/i.test(preHashed.split(":")[1]);
  const envAdminConfigured = Boolean(username && (hasValidHash || rawPassword.length >= 10));
  return { username, rawPassword, preHashed, hasValidHash, envAdminConfigured };
}

async function verifyEnvAdminFallback(username, password) {
  const { username: envUser, rawPassword: rawEnvPass, preHashed, hasValidHash } = getEnvAdminConfig();
  if (!envUser || username.toLowerCase() !== envUser.toLowerCase()) return false;

  if (hasValidHash) {
    const [saltHex, hashHex] = preHashed.split(":");
    if (verifyPassword(password, saltHex, hashHex)) return true;
  }

  if (rawEnvPass && rawEnvPass.length >= 10) {
    const a = Buffer.from(password, "utf8");
    const b = Buffer.from(rawEnvPass, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
}

function requireDatabaseConfigured(store, res) {
  if (!store.isConfigured) {
    sendJson(res, 503, {
      error:
        "Production database not configured. Set DATABASE_URL (PostgreSQL) in Vercel Environment Variables."
    });
    return false;
  }
  return true;
}

function requireSessionSecretConfigured(res) {
  if (!isSessionSecretConfigured()) {
    sendJson(res, 503, {
      error:
        "Server authentication secret not configured. Set SLC_SESSION_SECRET (32+ characters) in Vercel Environment Variables."
    });
    return false;
  }
  return true;
}

async function handleRequest(req, res) {
  try {
    applyCorsIfConfigured(req, res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const { url, pathname } = resolvePathname(req);
    const store = await getStore();
    const isSecure = isHttpsRequest(req);

    // 1. Dynamic runtime config for public frontend
    if (req.method === "GET" && (pathname === "/runtime-config.js" || pathname === "/assets/js/runtime-config.js")) {
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(
        `window.SAHAAYA_RUNTIME = { backendEnabled: true, apiBaseUrl: '', dbConfigured: ${Boolean(
          store.isConfigured
        )} };\n`
      );
      return;
    }

    // 2. Health check endpoint
    if (req.method === "GET" && pathname === "/api/health") {
      const adminConfigured = store.isConfigured ? (await store.countAdmins()) > 0 : false;
      const envCfg = getEnvAdminConfig();
      return sendJson(res, 200, {
        ok: true,
        mode: store.mode,
        dbConfigured: store.isConfigured,
        adminConfigured,
        envAdminConfigured: envCfg.envAdminConfigured,
        sessionSecretConfigured: isSessionSecretConfigured()
      });
    }

    // 3. Public configuration
    if (req.method === "GET" && pathname === "/api/public/config") {
      const cfgJson = await store.getSiteConfig();
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(cfgJson);
      return;
    }

    // 4. Public Enquiry / Booking creation (also links customer_id if customer logged in)
    if (req.method === "POST" && (pathname === "/api/public/enquiries" || pathname === "/api/bookings")) {
      if (!requireDatabaseConfigured(store, res)) return;
      if (!checkRateLimit(`enq:${getClientIp(req)}`, 25, 15 * 60 * 1000)) {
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
      const customerSession = getAuthenticatedCustomer(req);
      const d = checked.data;
      const created = await store.createEnquiry({
        ...d,
        customerId: customerSession ? customerSession.uid : null,
        referenceId: generateReferenceId()
      });
      return sendJson(res, 201, {
        id: Number(created.id),
        referenceId: created.reference_id,
        status: created.status
      });
    }

    // 5. Customer Registration, Login & Bookings API
    if (req.method === "POST" && pathname === "/api/customer/register") {
      if (!requireDatabaseConfigured(store, res)) return;
      if (!requireSessionSecretConfigured(res)) return;
      if (!checkRateLimit(`cust_reg:${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many registration attempts. Please try again shortly." });
      }
      let body;
      try {
        body = await readJsonBody(req, 32 * 1024);
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
      const checked = validateCustomerRegisterPayload(body);
      if (checked.error) return sendJson(res, 400, { error: checked.error });
      const d = checked.data;
      const existing = await store.findCustomerByLogin(d.phone, d.email);
      if (existing) {
        return sendJson(res, 409, { error: "An account with this mobile number or email already exists." });
      }
      const { saltHex, hashHex } = hashPassword(d.password);
      const customer = await store.createCustomer({ ...d, saltHex, hashHex });
      return sendJson(
        res,
        201,
        {
          authenticated: true,
          customer: {
            id: customer.id,
            fullName: customer.full_name,
            phone: customer.phone,
            email: customer.email,
            district: customer.district,
            locationTown: customer.location_town
          }
        },
        { "Set-Cookie": createCustomerSessionCookie(customer, isSecure) }
      );
    }

    if (req.method === "POST" && pathname === "/api/customer/login") {
      if (!requireDatabaseConfigured(store, res)) return;
      if (!requireSessionSecretConfigured(res)) return;
      if (!checkRateLimit(`cust_login:${getClientIp(req)}`, 15, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Please wait 15 minutes." });
      }
      let body;
      try {
        body = await readJsonBody(req, 16 * 1024);
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
      const identifier = cleanText(body.identifier || body.phone || body.email || "", 160);
      const password = typeof body.password === "string" ? body.password : "";
      const phoneCheck = validateMobile(identifier);
      const emailLower = identifier.includes("@") ? identifier.toLowerCase() : "";
      const customer = await store.findCustomerByLogin(phoneCheck.valid ? phoneCheck.normalized : "", emailLower);
      if (!customer || !verifyPassword(password, customer.password_salt, customer.password_hash)) {
        return sendJson(res, 401, { error: "Invalid mobile number/email or password." });
      }
      return sendJson(
        res,
        200,
        {
          authenticated: true,
          customer: {
            id: customer.id,
            fullName: customer.full_name,
            phone: customer.phone,
            email: customer.email,
            district: customer.district,
            locationTown: customer.location_town
          }
        },
        { "Set-Cookie": createCustomerSessionCookie(customer, isSecure) }
      );
    }

    if (req.method === "POST" && pathname === "/api/customer/logout") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearCustomerSessionCookie(isSecure) });
    }

    if (req.method === "GET" && pathname === "/api/customer/me") {
      if (!store.isConfigured) return sendJson(res, 200, { authenticated: false, customer: null });
      const sess = getAuthenticatedCustomer(req);
      if (!sess) return sendJson(res, 200, { authenticated: false, customer: null });
      const customer = await store.findCustomerById(sess.uid);
      if (!customer) return sendJson(res, 200, { authenticated: false, customer: null });
      return sendJson(res, 200, {
        authenticated: true,
        customer: {
          id: customer.id,
          fullName: customer.full_name,
          phone: customer.phone,
          email: customer.email,
          district: customer.district,
          locationTown: customer.location_town
        }
      });
    }

    if (pathname === "/api/customer/bookings") {
      if (!requireDatabaseConfigured(store, res)) return;
      const sess = getAuthenticatedCustomer(req);
      if (!sess) return sendJson(res, 401, { error: "Customer sign in required." });

      if (req.method === "GET") {
        const rows = await store.listEnquiries({ customerId: sess.uid });
        return sendJson(res, 200, { bookings: rows });
      }

      if (req.method === "POST") {
        let body;
        try {
          body = await readJsonBody(req, 64 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const checked = validateEnquiryPayload(body);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const created = await store.createEnquiry({
          ...checked.data,
          customerId: sess.uid,
          referenceId: generateReferenceId()
        });
        return sendJson(res, 201, {
          id: Number(created.id),
          referenceId: created.reference_id,
          status: created.status,
          booking: created
        });
      }
    }

    const custBookingMatch = pathname.match(/^\/api\/customer\/bookings\/(\d+)$/);
    if (custBookingMatch && req.method === "PATCH") {
      if (!requireDatabaseConfigured(store, res)) return;
      const sess = getAuthenticatedCustomer(req);
      if (!sess) return sendJson(res, 401, { error: "Customer sign in required." });
      const id = Number(custBookingMatch[1]);
      const updated = await store.cancelCustomerEnquiry(id, sess.uid);
      if (!updated) {
        return sendJson(res, 404, { error: "Booking not found or already completed." });
      }
      return sendJson(res, 200, { booking: updated });
    }

    // 6. Admin Authentication Routes
    if (req.method === "POST" && pathname === "/api/admin/login") {
      if (!requireDatabaseConfigured(store, res)) return;
      if (!requireSessionSecretConfigured(res)) return;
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

      let user = await store.findAdminByUsername(username);
      let valid = user && verifyPassword(password, user.password_salt, user.password_hash);

      if (!valid && (await verifyEnvAdminFallback(username, password))) {
        const { username: envUser } = getEnvAdminConfig();
        const canonicalUsername = user ? user.username : envUser || username;
        const { saltHex, hashHex } = hashPassword(password);
        await store.upsertAdmin(canonicalUsername, hashHex, saltHex);
        user = await store.findAdminByUsername(canonicalUsername);
        valid = Boolean(user);
      }

      if (!valid || !user) {
        const adminCount = await store.countAdmins();
        const envCfg = getEnvAdminConfig();
        if (adminCount === 0) {
          if (envCfg.username && envCfg.rawPassword && envCfg.rawPassword.length < 10 && !envCfg.hasValidHash) {
            return sendJson(res, 503, {
              error:
                "Administrator account was not created: ADMIN_PASSWORD must be at least 10 characters (or set ADMIN_PASSWORD_HASH). Update Vercel Environment Variables and redeploy, or run node backend/setup-admin.js against DATABASE_URL."
            });
          }
          return sendJson(res, 503, {
            error:
              "No administrator account exists in the production database yet. Set ADMIN_USERNAME and ADMIN_PASSWORD (min 10 chars) or ADMIN_PASSWORD_HASH in Vercel Environment Variables and redeploy, or run node backend/setup-admin.js against DATABASE_URL."
          });
        }
        if (
          envCfg.username &&
          username.toLowerCase() === envCfg.username.toLowerCase() &&
          envCfg.rawPassword &&
          envCfg.rawPassword.length < 10 &&
          !envCfg.hasValidHash
        ) {
          console.warn(
            "[Sahaaya Auth] ADMIN_PASSWORD fallback was skipped because ADMIN_PASSWORD is shorter than 10 characters."
          );
        }
        return sendJson(res, 401, { error: "Invalid username or password." });
      }
      return sendJson(
        res,
        200,
        { authenticated: true, username: user.username },
        { "Set-Cookie": createAdminSessionCookie(user, isSecure) }
      );
    }

    if (req.method === "POST" && pathname === "/api/admin/logout") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearAdminSessionCookie(isSecure) });
    }

    if (req.method === "GET" && pathname === "/api/admin/me") {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) return sendJson(res, 401, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, username: admin.username });
    }

    // 7. Protected Admin API Routes
    if (pathname.startsWith("/api/admin/")) {
      const admin = getAuthenticatedAdmin(req);
      if (!admin) {
        return sendJson(res, 401, { error: "Administrator authentication required." });
      }
      if (!requireDatabaseConfigured(store, res)) return;
      if (req.method !== "GET" && req.headers["x-slc-admin-request"] !== "1") {
        return sendJson(res, 403, { error: "Missing administrative CSRF request header." });
      }

      // Enquiries / Bookings list
      if (req.method === "GET" && (pathname === "/api/admin/enquiries" || pathname === "/api/admin/bookings")) {
        const statusFilter = cleanText(url.searchParams.get("status") || "", 40);
        const search = cleanText(url.searchParams.get("search") || "", 100);
        const rows = await store.listEnquiries({
          status: ALLOWED_ENQUIRY_STATUSES.has(statusFilter) ? statusFilter : "",
          search
        });
        return sendJson(res, 200, { enquiries: rows, bookings: rows });
      }

      // Update enquiry / booking status, notes, and assigned personal assistant
      const enqMatch = pathname.match(/^\/api\/admin\/(?:enquiries|bookings)\/(\d+)$/);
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
        let assignedAssistantId = null;
        let assignedAssistantName = "";
        if (body.assignedAssistantId) {
          const aId = Number(body.assignedAssistantId);
          if (!Number.isInteger(aId) || aId <= 0) {
            return sendJson(res, 400, { error: "Invalid assistant selection." });
          }
          const assistant = await store.getAssistantById(aId);
          if (!assistant) {
            return sendJson(res, 404, { error: "Selected assistant not found." });
          }
          assignedAssistantId = assistant.id;
          assignedAssistantName = assistant.full_name;
        }
        const updated = await store.updateEnquiry(id, {
          status,
          adminNotes,
          assignedAssistantId,
          assignedAssistantName
        });
        if (!updated) return sendJson(res, 404, { error: "Enquiry not found." });
        return sendJson(res, 200, { enquiry: updated, booking: updated });
      }

      // Personal Assistants CRUD
      if (req.method === "GET" && pathname === "/api/admin/assistants") {
        const assistants = await store.listAssistants();
        return sendJson(res, 200, { assistants });
      }

      if (req.method === "POST" && pathname === "/api/admin/assistants") {
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const checked = validateAssistantPayload(body);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const created = await store.createAssistant(checked.data);
        return sendJson(res, 201, { assistant: created });
      }

      const astMatch = pathname.match(/^\/api\/admin\/assistants\/(\d+)$/);
      if (astMatch && req.method === "PATCH") {
        const id = Number(astMatch[1]);
        const existing = await store.getAssistantById(id);
        if (!existing) return sendJson(res, 404, { error: "Assistant not found." });
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const checked = validateAssistantPayload({
          fullName: body.fullName ?? existing.full_name,
          roleType: body.roleType ?? existing.role_type,
          phone: body.phone ?? existing.phone,
          serviceArea: body.serviceArea ?? existing.service_area,
          availabilityStatus: body.availabilityStatus ?? existing.availability_status,
          notes: body.notes ?? existing.notes
        });
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const updated = await store.updateAssistant(id, checked.data);
        return sendJson(res, 200, { assistant: updated });
      }

      if (astMatch && req.method === "DELETE") {
        const id = Number(astMatch[1]);
        const deleted = await store.deleteAssistant(id);
        if (!deleted) return sendJson(res, 404, { error: "Assistant not found." });
        return sendJson(res, 200, { deleted: true });
      }

      // Confirmed appointments CRUD
      if (req.method === "GET" && pathname === "/api/admin/appointments") {
        const appointments = await store.listAppointments();
        return sendJson(res, 200, { appointments });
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
        if (d.assistantId) {
          const ast = await store.getAssistantById(d.assistantId);
          if (ast && !d.assignedStaff) d.assignedStaff = ast.full_name;
        }
        const created = await store.createAppointment(d);
        return sendJson(res, 201, { appointment: created });
      }

      const apptMatch = pathname.match(/^\/api\/admin\/appointments\/(\d+)$/);
      if (apptMatch && req.method === "PATCH") {
        const id = Number(apptMatch[1]);
        const existing = await store.getAppointmentById(id);
        if (!existing) return sendJson(res, 404, { error: "Appointment not found." });
        let body;
        try {
          body = await readJsonBody(req, 32 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const merged = {
          enquiryId: existing.enquiry_id,
          assistantId: body.assistantId !== undefined ? body.assistantId : existing.assistant_id,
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
        const updated = await store.updateAppointment(id, checked.data);
        return sendJson(res, 200, { appointment: updated });
      }

      if (apptMatch && req.method === "DELETE") {
        const id = Number(apptMatch[1]);
        const deleted = await store.deleteAppointment(id);
        if (!deleted) return sendJson(res, 404, { error: "Appointment not found." });
        return sendJson(res, 200, { deleted: true });
      }

      // Config read & update
      if (req.method === "GET" && pathname === "/api/admin/config") {
        const raw = await store.getSiteConfig();
        return sendJson(res, 200, JSON.parse(raw));
      }

      if (req.method === "PUT" && pathname === "/api/admin/config") {
        let body;
        try {
          body = await readJsonBody(req, 512 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        const currentConfig = JSON.parse(await store.getSiteConfig());
        const checked = validateSiteConfigUpdate(currentConfig, body);
        if (checked.error) return sendJson(res, 400, { error: checked.error });
        const updatedJson = JSON.stringify(checked.data, null, 2);
        await store.updateSiteConfig(updatedJson);
        return sendJson(res, 200, checked.data);
      }

      // Promotional image upload (stored in DB cleanly on Vercel, and disk+DB locally)
      if (req.method === "POST" && pathname === "/api/admin/uploads") {
        let body;
        try {
          body = await readJsonBody(req, 4 * 1024 * 1024);
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
        if (typeof body.dataBase64 !== "string" || !body.dataBase64) {
          return sendJson(res, 400, { error: "Image data is required." });
        }
        const rawB64 = body.dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, "");
        const buffer = Buffer.from(rawB64, "base64");
        if (buffer.length > 3 * 1024 * 1024) {
          return sendJson(res, 400, { error: "Uploaded image exceeds 3 MB limit." });
        }
        const imgType = detectImageType(buffer);
        if (!imgType) {
          return sendJson(res, 400, { error: "Only PNG, JPG, or WEBP images are allowed." });
        }
        const filename = `promo-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${imgType.ext}`;
        const savedPath = await store.saveUpload(filename, imgType.mime, buffer);
        return sendJson(res, 201, { path: savedPath });
      }

      return sendJson(res, 404, { error: "Admin API endpoint not found." });
    }

    // 8. Admin Dashboard UI (literal path.join(__dirname, ...) lets Vercel NFT bundle files without vercel.json functions block)
    if (pathname === "/admin" || pathname === "/admin/" || pathname === "/admin/index.html") {
      const data = await fs.promises.readFile(path.join(__dirname, "admin", "index.html"));
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
      res.end(data);
      return;
    }
    if (pathname === "/admin/admin.js") {
      const data = await fs.promises.readFile(path.join(__dirname, "admin", "admin.js"));
      setSecurityHeaders(res, true);
      res.writeHead(200, { "Content-Type": MIME_TYPES[".js"] });
      res.end(data);
      return;
    }
    if (pathname.startsWith("/admin/")) {
      return await serveFileSafe(res, ADMIN_ROOT, pathname.slice("/admin/".length), true);
    }

    // 9. Uploaded promotional images (DB first for serverless persistence, then local disk fallback)
    if (pathname.startsWith("/uploads/")) {
      const filename = path.basename(pathname.slice("/uploads/".length));
      if (store.isConfigured) {
        const record = await store.getUpload(filename);
        if (record) {
          setSecurityHeaders(res, false);
          res.writeHead(200, { "Content-Type": record.mimeType });
          res.end(record.buffer);
          return;
        }
      }
      return await serveFileSafe(res, LOCAL_UPLOADS_ROOT, filename, false);
    }

    // 10. Block direct HTTP access to /backend source/db files
    if (pathname.startsWith("/backend")) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }

    // 10b. Dynamically generated SEO endpoints (sitemap.xml & robots.txt)
    if (req.method === "GET" && pathname === "/sitemap.xml") {
      const origin = resolveSiteOrigin(req);
      setSecurityHeaders(res, false);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.writeHead(200, { "Content-Type": MIME_TYPES[".xml"] });
      res.end(buildSitemapXml(origin));
      return;
    }
    if (req.method === "GET" && pathname === "/robots.txt") {
      const origin = resolveSiteOrigin(req);
      setSecurityHeaders(res, false);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.writeHead(200, { "Content-Type": MIME_TYPES[".txt"] });
      res.end(buildRobotsTxt(origin));
      return;
    }

    // 11. Static public files (local server & fallback if routed directly)
    if (pathname === "/") {
      return await serveFileSafe(res, PUBLIC_ROOT, "index.html", false);
    }
    return await serveFileSafe(res, PUBLIC_ROOT, pathname.slice(1), false);
  } catch (err) {
    console.error("[Sahaaya API Error]", err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: "Internal server error." });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

module.exports = {
  handleRequest
};
