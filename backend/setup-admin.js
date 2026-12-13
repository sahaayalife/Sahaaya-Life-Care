#!/usr/bin/env node
/**
 * CLI script to create or update an authorized Sahaaya Life Care administrator account.
 * Usage:
 *   node backend/setup-admin.js <username>
 *   (or with SLC_ADMIN_PASSWORD environment variable, or interactive hidden prompt)
 */
const readline = require("node:readline");
const { createDatabase, hashPassword } = require("./db");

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
  const db = createDatabase();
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
  const existing = db.prepare("SELECT id FROM admin_users WHERE username = ?").get(username);
  if (existing) {
    db.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ? WHERE id = ?").run(
      hashHex,
      saltHex,
      existing.id
    );
    console.log(`Updated administrator account "${username}".`);
  } else {
    db.prepare("INSERT INTO admin_users (username, password_hash, password_salt) VALUES (?, ?, ?)").run(
      username,
      hashHex,
      saltHex
    );
    console.log(`Created administrator account "${username}".`);
  }
}

main().catch((err) => {
  console.error("Failed to configure admin:", err.message);
  process.exit(1);
});
