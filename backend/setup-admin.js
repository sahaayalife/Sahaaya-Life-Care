#!/usr/bin/env node
/**
 * CLI script to create or update an authorized Sahaaya Life Care administrator account.
 * Works with local SQLite or production PostgreSQL (when DATABASE_URL is set).
 *
 * Usage:
 *   node backend/setup-admin.js <username>
 */
const readline = require("node:readline");
const { getStore, hashPassword } = require("./db");

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = function (str) {
      if (rl.stdoutMuted) {
        rl.output.write("*");
      } else {
        origWrite.call(rl, str);
      }
    };
    rl.stdoutMuted = false;
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    if (question.toLowerCase().includes("password")) {
      rl.stdoutMuted = true;
    }
  });
}

async function main() {
  const store = await getStore();
  if (!store.isConfigured) {
    console.error("Error: No database configured.");
    process.exit(1);
  }

  const argUser = process.argv[2];
  const username = (argUser || process.env.SLC_ADMIN_USERNAME || (await promptHidden("Admin username: "))).trim();
  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) {
    console.error("Error: Username must be 3-40 characters (letters, numbers, _, ., -).");
    process.exit(1);
  }

  const password = process.env.SLC_ADMIN_PASSWORD || (await promptHidden("Admin password (min 10 chars): "));
  if (!password || password.length < 10) {
    console.error("Error: Password must be at least 10 characters.");
    process.exit(1);
  }

  const { saltHex, hashHex } = hashPassword(password);
  const existing = await store.findAdminByUsername(username);
  await store.upsertAdmin(username, hashHex, saltHex);
  console.log(
    `${existing ? "Updated" : "Created"} administrator account "${username}" in ${store.mode} database.`
  );
  console.log(`For Vercel env ADMIN_PASSWORD_HASH (optional backup): ${saltHex}:${hashHex}`);
  await store.close();
}

main().catch((err) => {
  console.error("Failed to configure admin:", err.message);
  process.exit(1);
});
