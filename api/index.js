const { handleRequest } = require("../backend/app");

module.exports = async function handler(req, res) {
  try {
    return await handleRequest(req, res);
  } catch (err) {
    console.error("[Sahaaya Vercel Handler Error]", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Internal server error." }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
};
