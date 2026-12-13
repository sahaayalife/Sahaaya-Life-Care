const crypto = require("node:crypto");

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const ADMIN_COOKIE_NAME = "slc_admin_session";
const CUSTOMER_COOKIE_NAME = "slc_customer_session";

function isVercelEnv() {
  return process.env.VERCEL === "1" || process.env.VERCEL === "true";
}

function getEnvSessionSecret() {
  return (process.env.SLC_SESSION_SECRET || process.env.SESSION_SECRET || "").trim();
}

function isSessionSecretConfigured() {
  if (!isVercelEnv()) return true;
  return getEnvSessionSecret().length >= 32;
}

function getSessionSecret() {
  const envSecret = getEnvSessionSecret();
  if (envSecret.length >= 32) {
    return envSecret;
  }
  if (isVercelEnv()) {
    throw new Error("SLC_SESSION_SECRET (32+ chars) must be configured in Vercel Environment Variables.");
  }
  if (!global.__slcEphemeralSecret) {
    global.__slcEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return global.__slcEphemeralSecret;
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token, expectedRole) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  if (isVercelEnv() && !isSessionSecretConfigured()) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  let expectedSig;
  try {
    expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded || typeof decoded.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }
    if (expectedRole && decoded.role !== expectedRole) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (typeof cookieHeader !== "string" || !cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function buildCookieString(cookieName, value, maxAgeSec, isSecure) {
  const flags = [
    `${cookieName}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isSecure) flags.push("Secure");
  return flags.join("; ");
}

function createAdminSessionCookie(user, isSecure) {
  const token = signToken({
    role: "admin",
    uid: user.id,
    username: user.username,
    exp: Date.now() + SESSION_TTL_MS
  });
  return buildCookieString(ADMIN_COOKIE_NAME, token, Math.floor(SESSION_TTL_MS / 1000), isSecure);
}

function clearAdminSessionCookie(isSecure) {
  return buildCookieString(ADMIN_COOKIE_NAME, "", 0, isSecure);
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifyToken(cookies[ADMIN_COOKIE_NAME], "admin");
}

function createCustomerSessionCookie(customer, isSecure) {
  const token = signToken({
    role: "customer",
    uid: customer.id,
    phone: customer.phone,
    fullName: customer.full_name,
    exp: Date.now() + SESSION_TTL_MS * 3 // 24 hours
  });
  return buildCookieString(CUSTOMER_COOKIE_NAME, token, Math.floor((SESSION_TTL_MS * 3) / 1000), isSecure);
}

function clearCustomerSessionCookie(isSecure) {
  return buildCookieString(CUSTOMER_COOKIE_NAME, "", 0, isSecure);
}

function getAuthenticatedCustomer(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifyToken(cookies[CUSTOMER_COOKIE_NAME], "customer");
}

module.exports = {
  ADMIN_COOKIE_NAME,
  CUSTOMER_COOKIE_NAME,
  isSessionSecretConfigured,
  createAdminSessionCookie,
  clearAdminSessionCookie,
  getAuthenticatedAdmin,
  createCustomerSessionCookie,
  clearCustomerSessionCookie,
  getAuthenticatedCustomer
};
