const fs = require("node:fs");
const path = require("node:path");
const { DEFAULT_PUBLIC_ORIGIN, resolveSiteOrigin, buildSitemapXml, buildRobotsTxt } = require("../backend/seo");

const ROOT_DIR = path.resolve(__dirname, "..");
const origin = resolveSiteOrigin() || DEFAULT_PUBLIC_ORIGIN;

fs.writeFileSync(path.join(ROOT_DIR, "sitemap.xml"), buildSitemapXml(origin), "utf8");
fs.writeFileSync(path.join(ROOT_DIR, "robots.txt"), buildRobotsTxt(origin), "utf8");

console.log(`Generated sitemap.xml and robots.txt for ${origin}`);
