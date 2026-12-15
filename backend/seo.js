const fs = require("node:fs");
const path = require("node:path");

const PUBLIC_ROOT = path.resolve(__dirname, "..");
const DEFAULT_PUBLIC_ORIGIN = "https://sahaaya-mu.vercel.app";

const PUBLIC_SITEMAP_PAGES = [
  { path: "/", file: "index.html", changefreq: "weekly", priority: "1.0" },
  { path: "/privacy.html", file: "privacy.html", changefreq: "monthly", priority: "0.5" },
  { path: "/terms.html", file: "terms.html", changefreq: "monthly", priority: "0.5" }
];

function normalizeOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "";
  }
}

/**
 * Resolve the canonical public HTTPS origin for sitemap.xml and robots.txt.
 * Uses SLC_SITE_URL when set, otherwise the public request Host when non-local.
 */
function resolveSiteOrigin(req) {
  const configured = normalizeOrigin(process.env.SLC_SITE_URL);
  if (configured) return configured;

  if (req && req.headers) {
    const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim();
    const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(rawHost);
    if (rawHost && !isLocalHost && /^[a-z0-9.-]+(?::\d+)?$/i.test(rawHost)) {
      const proto = req.headers["x-forwarded-proto"] === "http" && process.env.VERCEL !== "1" ? "http" : "https";
      return `${proto}://${rawHost}`;
    }
  }

  return DEFAULT_PUBLIC_ORIGIN;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getFileLastModIso(relFile) {
  try {
    const fullPath = path.join(PUBLIC_ROOT, relFile);
    const stats = fs.statSync(fullPath);
    return stats.mtime.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Generate a standards-compliant sitemap.xml for all public crawlable pages.
 */
function buildSitemapXml(origin = DEFAULT_PUBLIC_ORIGIN) {
  const cleanOrigin = normalizeOrigin(origin) || DEFAULT_PUBLIC_ORIGIN;
  const entries = PUBLIC_SITEMAP_PAGES.map((page) => {
    const loc = `${cleanOrigin}${page.path}`;
    const lastmod = getFileLastModIso(page.file);
    return [
      "  <url>",
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
      `    <changefreq>${escapeXml(page.changefreq)}</changefreq>`,
      `    <priority>${escapeXml(page.priority)}</priority>`,
      "  </url>"
    ].join("\n");
  }).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    "</urlset>",
    ""
  ].join("\n");
}

/**
 * Generate robots.txt allowing public pages and assets while blocking admin and API routes.
 */
function buildRobotsTxt(origin = DEFAULT_PUBLIC_ORIGIN) {
  const cleanOrigin = normalizeOrigin(origin) || DEFAULT_PUBLIC_ORIGIN;
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "Disallow: /api/",
    "Disallow: /backend/",
    "Disallow: /runtime-config.js",
    "",
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    ""
  ].join("\n");
}

module.exports = {
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_SITEMAP_PAGES,
  resolveSiteOrigin,
  buildSitemapXml,
  buildRobotsTxt
};
