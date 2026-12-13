const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const tmpDb = path.join(os.tmpdir(), `sahaaya-test-${Date.now()}.sqlite`);
process.env.SLC_DB_PATH = tmpDb;
process.env.SLC_SESSION_SECRET = "test-secret-key-at-least-32-characters-long";
process.env.PORT = "0";

const { createDatabase, hashPassword } = require("../db");
const { startServer } = require("../server");

let server;
let baseUrl;

test.before(async () => {
  const db = createDatabase();
  const { saltHex, hashHex } = hashPassword("StrongTestPass123!");
  db.prepare("INSERT INTO admin_users (username, password_hash, password_salt) VALUES (?, ?, ?)").run(
    "testadmin",
    hashHex,
    saltHex
  );
  db.close();

  server = startServer();
  await new Promise((resolve) => server.once("listening", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${tmpDb}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

test("Public pages and assets load without Care Buddy branding", async () => {
  const pages = ["/", "/privacy.html", "/terms.html", "/data/site-config.json"];
  for (const route of pages) {
    const res = await fetch(`${baseUrl}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}`);
    const text = await res.text();
    assert.equal(/care\s*buddy/i.test(text), false, `Found prohibited Care Buddy text in ${route}`);
  }

  const indexHtml = await (await fetch(`${baseUrl}/`)).text();
  assert.ok(indexHtml.includes("Sahaaya Life Care | Personal Assistance &amp; Health Support"));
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
  for (const town of ["Koothattukulam", "Thodupuzha", "Muvattupuzha", "Kothamangalam", "Paingottoor"]) {
    assert.ok(indexHtml.includes(town), `Expected service area ${town} in index.html`);
  }
});

test("Admin API rejects unauthenticated access", async () => {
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

test("Enquiry submission, admin login, status update, and confirmed appointment lifecycle", async () => {
  const todayIst = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

  // 1. Submit valid enquiry
  const createRes = await fetch(`${baseUrl}/api/public/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Lakshmi Nair",
      mobileNumber: "9847012345",
      serviceRequired: "Health Representative",
      district: "Kottayam",
      locationTown: "Pala",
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

  // 2. Public config endpoint never exposes enquiries
  const pubCfg = await (await fetch(`${baseUrl}/api/public/config`)).json();
  assert.equal(pubCfg.enquiries, undefined);
  assert.equal(pubCfg.contacts.primary.displayPhone, "9946760819");
  assert.equal(pubCfg.contacts.official.displayPhone, "9526494729");

  // 3. Admin login
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "testadmin", password: "StrongTestPass123!" })
  });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  // 4. List & update enquiry status
  const listRes = await fetch(`${baseUrl}/api/admin/enquiries`, {
    headers: { Cookie: cookie }
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.enquiries.length, 1);

  const patchRes = await fetch(`${baseUrl}/api/admin/enquiries/${created.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({ status: "Confirmed", adminNotes: "Availability confirmed by team." })
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.enquiry.status, "Confirmed");

  // 5. Create confirmed appointment
  const apptRes = await fetch(`${baseUrl}/api/admin/appointments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({
      enquiryId: created.id,
      customerName: "Lakshmi Nair",
      customerPhone: "+91 9847012345",
      serviceType: "Health Representative",
      appointmentDate: todayIst,
      appointmentTime: "10:30",
      location: "Pala, Kottayam",
      assignedStaff: "Health Coordinator",
      status: "Scheduled",
      notes: "Meet at main reception at 10:15 AM"
    })
  });
  assert.equal(apptRes.status, 201);

  // 6. Update service areas via admin config API
  const cfgRes = await fetch(`${baseUrl}/api/admin/config`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      "X-SLC-Admin-Request": "1"
    },
    body: JSON.stringify({
      serviceAreas: ["Pala", "Ettumanoor"]
    })
  });
  assert.equal(cfgRes.status, 200);
  const updatedCfg = await cfgRes.json();
  assert.deepEqual(updatedCfg.serviceAreas, ["Pala", "Ettumanoor"]);
});
