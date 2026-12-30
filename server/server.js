import "dotenv/config";
import { exec } from "node:child_process";
import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";
import apiRoutes from "./routes/api.js";
import { localOnly } from "./localOnly.js";

const app = express();
const port = Number(process.env.PORT) || 5000;
// The database on this laptop, unless server/.env names another. The same default as seed.js.
const database = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/rehabxr";

app.use(localOnly); // no CORS headers either, so other websites can't read anything
// Only a movement replay may be large. The first parser that matches is the one that counts.
app.use("/api/sessions/:id/replay", express.json({ limit: "1mb" }));
app.use(express.json({ limit: "32kb" }));
app.use("/api", apiRoutes);
// The built app, so one process is the whole product. In development Vite serves it instead.
app.use(express.static(fileURLToPath(new URL("../client/dist", import.meta.url))));

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Request is too large" });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ error: error.message });
  }
  console.error("API request failed:", error);
  res.status(500).json({ error: "Internal server error" });
});

// Never the whole network: only this laptop can connect.
const server = app.listen(port, "127.0.0.1", () => {
  console.log(`RehabXR is running at http://127.0.0.1:${port}`);
  if (process.env.OPEN_BROWSER) exec(`start "" http://127.0.0.1:${port}`); // Windows, from start-demo.cmd
});
server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Is the app already running?` : error.message);
  process.exit(1);
});

// Without the database the app still opens, with sample data labelled as sample.
function connect() {
  mongoose.connect(database, { serverSelectionTimeoutMS: 5000 }).catch((error) => {
    console.error("MongoDB connection failed, trying again in 5 s:", error.message);
    setTimeout(connect, 5000);
  });
}
connect();

function shutdown() {
  server.close(() => {
    mongoose.disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
