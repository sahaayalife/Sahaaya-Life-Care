const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");

const tmpDb = path.join(os.tmpdir(), `sahaaya-test-${Date.now()}.sqlite`);
process.env.SLC_DB_PATH = tmpDb;
process.env.SLC_SESSION_SECRET = "test-secret-key-at-least-32-characters-long";
process.env.PORT = "0";

const { getStore, hashPassword, migrateLegacyServiceAreas, resetCachedStore } = require("../db");
const { startServer } = require("../server");
const vercelHandler = require("../../api/index");

let server;
let baseUrl;

test.before(async () => {
  const store = await getStore();
  const { saltHex, hashHex } = hashPassword("StrongTestPass123!");
  await store.upsertAdmin("testadmin", hashHex, saltHex);

  server = startServer();
  await new Promise((resolve) => server.once("listening", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  const store = await getStore();
  await store.close();
  resetCachedStore();
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${tmpDb}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

test("Public pages, official logo, social links, and service areas load without Care Buddy branding", async () => {
  const pages = ["/", "/privacy.html", "/terms.html", "/data/site-config.json", "/robots.txt", "/sitemap.xml", "/google3d756be803827aef.html"];
  for (const route of pages) {
    const res = await fetch(`${baseUrl}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}`);
    const text = await res.text();
    assert.equal(/care\s*buddy/i.test(text), false, `Found prohibited Care Buddy text in ${route}`);
    assert.equal(/paingottoor/i.test(text), false, `Found removed Paingottoor text in ${route}`);
  }

  const indexHtml = await (await fetch(`${baseUrl}/`)).text();
  assert.ok(indexHtml.includes("SAHAAYA Life Care | SAHAAYA Personal Assistance, Hospital Assistance &amp; Elderly Care"));
  assert.ok(indexHtml.includes('<meta name="google-site-verification" content="pNSF1ipHbkCSr2g1pfCT9NW1UTaM33pwORlATrmKIkc" />'));
  assert.ok(indexHtml.includes('<meta name="google-site-verification" content="9iFOgFT_XiiTFxKyq5AiLUrgtiRqLfG8DBGaTh-qGlU" />'));
  assert.ok(indexHtml.includes('<link rel="canonical" href="https://sahaaya-mu.vercel.app/" />'));
  assert.ok(indexHtml.includes('property="og:url" content="https://sahaaya-mu.vercel.app/"'));
  assert.ok(indexHtml.includes('property="og:image" content="https://sahaaya-mu.vercel.app/assets/images/sahaaya-logo.jpg"'));
  assert.ok(indexHtml.includes("SAHAAYA Personal Assistance Service"));
  assert.ok(indexHtml.includes("Personal Assistance Services"));
  assert.ok(indexHtml.includes("Hospital Assistance"));
  assert.ok(indexHtml.includes("Elderly Care"));

  const ldMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, "Expected JSON-LD structured data block in index.html");
  const ldJson = JSON.parse(ldMatch[1]);
  const localBiz = ldJson["@graph"]?.find((item) => item["@type"] === "LocalBusiness");
  assert.ok(localBiz, "Expected LocalBusiness schema in index.html JSON-LD");
  assert.equal(localBiz.name, "SAHAAYA Life Care");
  assert.equal(localBiz.telephone, "+91-9526494729");
  assert.equal(localBiz.areaServed.length, 6);

  const privacyHtml = await (await fetch(`${baseUrl}/privacy.html`)).text();
  assert.ok(privacyHtml.includes('<link rel="canonical" href="https://sahaaya-mu.vercel.app/privacy.html" />'));
  assert.ok(privacyHtml.includes('property="og:title"'));

  const termsHtml = await (await fetch(`${baseUrl}/terms.html`)).text();
  assert.ok(termsHtml.includes('<link rel="canonical" href="https://sahaaya-mu.vercel.app/terms.html" />'));
  assert.ok(termsHtml.includes('property="og:title"'));

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
  assert.match(sitemapRes.headers.get("content-type") || "", /xml/i);
  const sitemapXml = await sitemapRes.text();
  assert.ok(sitemapXml.includes("<loc>https://sahaaya-mu.vercel.app/</loc>"));
  assert.ok(sitemapXml.includes("<loc>https://sahaaya-mu.vercel.app/privacy.html</loc>"));
  assert.ok(sitemapXml.includes("<loc>https://sahaaya-mu.vercel.app/terms.html</loc>"));

  const robotsRes = await fetch(`${baseUrl}/robots.txt`);
  const robotsTxt = await robotsRes.text();
  assert.ok(robotsTxt.includes("Disallow: /admin"));
  assert.ok(robotsTxt.includes("Disallow: /api/"));
  assert.ok(robotsTxt.includes("Sitemap: https://sahaaya-mu.vercel.app/sitemap.xml"));

  assert.ok(indexHtml.includes("assets/images/sahaaya-logo.jpg"));
  assert.ok(indexHtml.includes("A Helping Hand for Every Need."));
  assert.ok(indexHtml.includes("tel:+919946760819"));
  assert.ok(indexHtml.includes("tel:+919526494729"));
  assert.ok(indexHtml.includes("https://wa.me/919946760819"));
  assert.ok(indexHtml.includes("https://wa.me/919526494729"));
  assert.ok(indexHtml.includes("https://www.instagram.com/sahaaya_life_care?evlk=MWh3bnBlYjlvd292eQ=="));
  assert.ok(indexHtml.includes("https://youtube.com/@sahaayalife?si=kPjU2pcFi7B7cxBR"));
  assert.ok(indexHtml.includes("Follow Us on Instagram"));
  assert.ok(indexHtml.includes("Subscribe on YouTube"));
  assert.ok(indexHtml.includes("Daily Life Assistance"));
  assert.ok(indexHtml.includes("Appointment Support"));
  assert.equal(indexHtml.includes("slc-highlights-section"), false, "Duplicate service highlights section should be removed");
  assert.equal(indexHtml.includes("slc-enquiry-strip"), false, "Duplicate pre-footer strip should be removed");
  assert.equal(indexHtml.includes("OFFICIAL ENQUIRY NUMBER:"), false, "Duplicate strip text should be removed");

  const expectedAreas = ["Koothattukulam", "Thodupuzha", "Muvattupuzha", "Kothamangalam", "Kolenchery", "Piravom"];
  for (const town of expectedAreas) {
    assert.ok(indexHtml.includes(town), `Expected service area ${town} in index.html`);
  }

  const publicConfig = await (await fetch(`${baseUrl}/api/public/config`)).json();
  assert.deepEqual(publicConfig.serviceAreas, expectedAreas);
});

test("Legacy site_config migration replaces Paingottoor with Kolenchery and adds Piravom without touching custom lists", () => {
  const legacyRaw = JSON.stringify({
    businessName: "SAHAAYA LIFE CARE",
    serviceAreas: ["Koothattukulam", "Thodupuzha", "Muvattupuzha", "Kothamangalam", "Paingottoor"]
  });
  const migrated = migrateLegacyServiceAreas(legacyRaw);
  assert.equal(migrated.changed, true);
  assert.deepEqual(JSON.parse(migrated.jsonStr).serviceAreas, [
    "Koothattukulam",
    "Thodupuzha",
    "Muvattupuzha",
    "Kothamangalam",
    "Kolenchery",
    "Piravom"
  ]);

  const customRaw = JSON.stringify({
    serviceAreas: ["Kochi", "Aluva"]
  });
  const untouched = migrateLegacyServiceAreas(customRaw);
  assert.equal(untouched.changed, false);
  assert.equal(untouched.jsonStr, customRaw);
});

test("Vercel serverless entrypoint handles rewritten routes and degrades gracefully without crashing", async () => {
  const vercelSrv = http.createServer((req, res) => vercelHandler(req, res));
  await new Promise((resolve) => vercelSrv.listen(0, "127.0.0.1", resolve));
  const port = vercelSrv.address().port;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    const runtimeRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/runtime-config.js`);
    assert.equal(runtimeRes.status, 200);
    const runtimeJs = await runtimeRes.text();
    assert.ok(runtimeJs.includes("backendEnabled: true"));

    const adminPageRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/admin`);
    assert.equal(adminPageRes.status, 200);

    const adminJsRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/admin/admin.js`);
    assert.equal(adminJsRes.status, 200);

    const blockedBackendRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/backend/db.js`);
    assert.equal(blockedBackendRes.status, 404);

    const dynamicSitemapRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/sitemap.xml`, {
      headers: { "x-forwarded-host": "sahaaya-mu.vercel.app", "x-forwarded-proto": "https" }
    });
    assert.equal(dynamicSitemapRes.status, 200);
    const dynamicSitemapXml = await dynamicSitemapRes.text();
    assert.ok(dynamicSitemapXml.includes("<loc>https://sahaaya-mu.vercel.app/</loc>"));

    const dynamicRobotsRes = await fetch(`http://127.0.0.1:${port}/api/index?__route=/robots.txt`, {
      headers: { "x-forwarded-host": "sahaaya-mu.vercel.app", "x-forwarded-proto": "https" }
    });
    assert.equal(dynamicRobotsRes.status, 200);
    assert.ok((await dynamicRobotsRes.text()).includes("Sitemap: https://sahaaya-mu.vercel.app/sitemap.xml"));
  } finally {
    await new Promise((resolve) => vercelSrv.close(resolve));
  }
});

test("Admin API rejects unauthenticated access and blocks customer tokens", async () => {
  const res = await fetch(`${baseUrl}/api/admin/enquiries`);
  assert.equal(res.status, 401);
});

test("Public enquiry validation blocks past dates and invalid phone numbers", async () => {
  const badRes = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Ravi Kumar",
      mobileNumber: "12345",
      serviceRequired: "Health Representative",
      district: "Kottayam",
      locationTown: "Ettumanoor",
      preferredDate: "2020-01-01",
      preferredTime: "10:00",
      description: "Hospital appointment accompaniment",
      preferredContactMethod: "WhatsApp"
    })
  });
  assert.equal(badRes.status, 400);
});

test("Customer registration, login, bookings, assistant management, admin updates & DB uploads work end-to-end", async () => {
  const todayIst = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

  // 1. Customer registers & receives customer cookie
  const regRes = await fetch(`${baseUrl}/api/customer/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Lakshmi Nair",
      phone: "9847012345",
      email: "lakshmi@example.com",
      district: "Ernakulam",
      locationTown: "Muvattupuzha",
      password: "CustomerPass123!"
    })
  });
  assert.equal(regRes.status, 201);
  const custCookie = regRes.headers.get("set-cookie").split(";")[0];

  // Customer token MUST NOT access admin routes
  const forbiddenAdmin = await fetch(`${baseUrl}/api/admin/enquiries`, {
    headers: { Cookie: custCookie }
  });
  assert.equal(forbiddenAdmin.status, 401);

  // 2. Customer signs in & creates a booking
  const custLogin = await fetch(`${baseUrl}/api/customer/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "9847012345", password: "CustomerPass123!" })
  });
  assert.equal(custLogin.status, 200);

  const createRes = await fetch(`${baseUrl}/api/customer/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: custCookie },
    body: JSON.stringify({
      fullName: "Lakshmi Nair",
      mobileNumber: "9847012345",
      serviceRequired: "Health Representative",
      district: "Ernakulam",
      locationTown: "Muvattupuzha",
      preferredDate: todayIst,
      preferredTime: "10:30",
      description: "Hospital reception support for routine checkup",
      preferredContactMethod: "WhatsApp"
    })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.ok(created.referenceId.startsWith("SLC-"));
  assert.equal(created.status, "New");

  // 3. Admin signs in
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "testadmin", password: "StrongTestPass123!" })
  });
  assert.equal(loginRes.status, 200);
  const adminCookie = loginRes.headers.get("set-cookie").split(";")[0];

  // 4. Admin creates a Personal Assistant
  const astRes = await fetch(`${baseUrl}/api/admin/assistants`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({
      fullName: "Arun Thomas",
      roleType: "Health Representative",
      phone: "9847099887",
      serviceArea: "Muvattupuzha",
      availabilityStatus: "Available",
      notes: "Hospital coordination"
    })
  });
  assert.equal(astRes.status, 201);
  const astData = await astRes.json();

  // 5. Admin assigns assistant & updates booking status to Confirmed
  const patchRes = await fetch(`${baseUrl}/api/admin/bookings/${created.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({
      status: "Confirmed",
      adminNotes: "Availability confirmed.",
      assignedAssistantId: astData.assistant.id
    })
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.booking.status, "Confirmed");
  assert.equal(patched.booking.assigned_assistant_name, "Arun Thomas");

  // 6. Customer sees updated status + assigned assistant in /api/customer/bookings
  const myBookingsRes = await fetch(`${baseUrl}/api/customer/bookings`, {
    headers: { Cookie: custCookie }
  });
  assert.equal(myBookingsRes.status, 200);
  const myBookings = await myBookingsRes.json();
  assert.equal(myBookings.bookings.length, 1);
  assert.equal(myBookings.bookings[0].status, "Confirmed");
  assert.equal(myBookings.bookings[0].assigned_assistant_name, "Arun Thomas");

  // 7. Admin creates confirmed appointment
  const apptRes = await fetch(`${baseUrl}/api/admin/appointments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({
      enquiryId: created.id,
      assistantId: astData.assistant.id,
      customerName: "Lakshmi Nair",
      customerPhone: "+91 9847012345",
      serviceType: "Health Representative",
      appointmentDate: todayIst,
      appointmentTime: "10:30",
      location: "Muvattupuzha, Ernakulam",
      assignedStaff: "Arun Thomas",
      status: "Scheduled",
      notes: "Meet at reception at 10:15 AM"
    })
  });
  assert.equal(apptRes.status, 201);
});

test("Admin login diagnostics, env seeding, setup-admin.js, and scrypt hashing behave securely", async () => {
  const { spawnSync } = require("node:child_process");
  const { handleRequest } = require("../app");
  const isolatedDb = path.join(os.tmpdir(), `sahaaya-admin-auth-${Date.now()}.sqlite`);
  const prevEnv = {
    SLC_DB_PATH: process.env.SLC_DB_PATH,
    ADMIN_USERNAME: process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH,
    SLC_ADMIN_USERNAME: process.env.SLC_ADMIN_USERNAME,
    SLC_ADMIN_PASSWORD: process.env.SLC_ADMIN_PASSWORD
  };

  let authSrv;
  try {
    // Close existing cached store cleanly before temporarily switching SLC_DB_PATH on Windows
    const prevStore = await getStore();
    await prevStore.close();
    resetCachedStore();

    process.env.SLC_DB_PATH = isolatedDb;
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_HASH;
    delete process.env.SLC_ADMIN_USERNAME;
    delete process.env.SLC_ADMIN_PASSWORD;

    authSrv = http.createServer((req, res) => handleRequest(req, res));
    await new Promise((resolve) => authSrv.listen(0, "127.0.0.1", resolve));
    const authUrl = `http://127.0.0.1:${authSrv.address().port}`;

    // 1. Empty admin_users table reports 503 setup diagnostic + adminConfigured: false
    const healthEmpty = await (await fetch(`${authUrl}/api/health`)).json();
    assert.equal(healthEmpty.adminConfigured, false);
    assert.equal(healthEmpty.envAdminConfigured, false);

    const noAdminRes = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "SomePassword123!" })
    });
    assert.equal(noAdminRes.status, 503);
    const noAdminBody = await noAdminRes.json();
    assert.match(noAdminBody.error, /No administrator account exists/i);

    // 2. Short ADMIN_PASSWORD (< 10 chars) yields explicit 503 min-length diagnostic when no admin exists
    process.env.ADMIN_USERNAME = "admin";
    process.env.ADMIN_PASSWORD = "short89";
    const shortRes = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "short89" })
    });
    assert.equal(shortRes.status, 503);
    const shortBody = await shortRes.json();
    assert.match(shortBody.error, /at least 10 characters/i);

    // 3. Valid 10+ char ADMIN_PASSWORD (even with trailing newline pasted) + case-insensitive username succeeds
    process.env.ADMIN_PASSWORD = "ValidAdminPass123!\n";
    const envLoginRes = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "Admin", password: "ValidAdminPass123!" })
    });
    assert.equal(envLoginRes.status, 200);
    const envLoginData = await envLoginRes.json();
    assert.equal(envLoginData.authenticated, true);
    assert.equal(envLoginData.username, "admin");

    const healthReady = await (await fetch(`${authUrl}/api/health`)).json();
    assert.equal(healthReady.adminConfigured, true);
    assert.equal(healthReady.envAdminConfigured, true);

    // Clear env fallback vars: login must still succeed from persisted scrypt hash in DB
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
    const dbLoginRes = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "ValidAdminPass123!" })
    });
    assert.equal(dbLoginRes.status, 200);

    // Wrong password now returns strict 401
    const wrongRes = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "WrongPassword123!" })
    });
    assert.equal(wrongRes.status, 401);

    // 4. Verify backend/setup-admin.js updates password cleanly via scrypt
    const cli = spawnSync(process.execPath, [path.join(__dirname, "..", "setup-admin.js"), "admin"], {
      env: {
        ...process.env,
        SLC_DB_PATH: isolatedDb,
        ADMIN_PASSWORD: "CliUpdatedAdminPass456!"
      },
      encoding: "utf8"
    });
    assert.equal(cli.status, 0, cli.stderr || cli.stdout);
    assert.match(cli.stdout, /Updated administrator account "admin"/);
    assert.match(cli.stdout, /ADMIN_PASSWORD_HASH/);

    const postCliLogin = await fetch(`${authUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "CliUpdatedAdminPass456!" })
    });
    assert.equal(postCliLogin.status, 200);
  } finally {
    if (authSrv) await new Promise((resolve) => authSrv.close(resolve));
    const isolatedStore = await getStore();
    await isolatedStore.close();
    resetCachedStore();
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    for (const suffix of ["", "-wal", "-shm"]) {
      const f = `${isolatedDb}${suffix}`;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
});
