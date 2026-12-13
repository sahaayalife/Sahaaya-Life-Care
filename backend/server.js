const http = require("node:http");
const { getStore } = require("./db");
const { handleRequest } = require("./app");

const PORT = Number(process.env.PORT || 3000);
const HOST =
  process.env.HOST !== undefined
    ? process.env.HOST
    : process.env.VERCEL === "1" || process.env.RENDER === "true" || (process.env.PORT && process.env.PORT !== "0" && process.env.PORT !== "3000")
      ? ""
      : "127.0.0.1";

function startServer() {
  const server = http.createServer((req, res) => {
    handleRequest(req, res);
  });

  server.on("close", () => {
    getStore()
      .then((store) => store.close())
      .catch(() => {});
  });

  const onListening = () => {
    const labelHost = HOST || "0.0.0.0";
    console.log(`Sahaaya Life Care server listening on http://${labelHost}:${PORT}`);
    console.log(`Public website: http://${labelHost}:${PORT}/`);
    console.log(`Admin dashboard: http://${labelHost}:${PORT}/admin`);
  };

  if (HOST) {
    server.listen(PORT, HOST, onListening);
  } else {
    server.listen(PORT, onListening);
  }

  return server;
}

if (require.main === module) {
  getStore()
    .then(async (store) => {
      if (store.isConfigured) {
        const count = await store.countAdmins();
        if (count === 0) {
          console.warn(
            "[Sahaaya Backend] No administrator accounts exist yet. Run `node backend/setup-admin.js <username>` before logging into /admin."
          );
        }
      }
      if (process.env.VERCEL !== "1") {
        startServer();
      }
    })
    .catch((err) => {
      console.error("[Sahaaya Backend] Startup failed:", err.message);
      if (process.env.VERCEL !== "1") {
        process.exit(1);
      }
    });
}

if (process.env.VERCEL === "1") {
  // Support Vercel Zero-Configuration Node server runtime (server.listen intercepted)
  // while still exporting a (req, res) handler for serverless compatibility.
  startServer();
}

// Export serverless handler cleanly in case a platform loads backend/server.js directly
module.exports = (req, res) => handleRequest(req, res);
module.exports.startServer = startServer;
