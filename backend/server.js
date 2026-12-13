const http = require("node:http");
const { getStore } = require("./db");
const { handleRequest } = require("./app");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";

function startServer() {
  const server = http.createServer((req, res) => {
    handleRequest(req, res);
  });

  server.on("close", () => {
    getStore()
      .then((store) => store.close())
      .catch(() => {});
  });

  server.listen(PORT, HOST, () => {
    console.log(`Sahaaya Life Care server listening on http://${HOST}:${PORT}`);
    console.log(`Public website: http://${HOST}:${PORT}/`);
    console.log(`Admin dashboard: http://${HOST}:${PORT}/admin`);
  });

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
      startServer();
    })
    .catch((err) => {
      console.error("[Sahaaya Backend] Startup failed:", err.message);
      process.exit(1);
    });
}

// Export serverless handler cleanly in case a platform loads backend/server.js directly
module.exports = (req, res) => handleRequest(req, res);
module.exports.startServer = startServer;
