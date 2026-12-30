import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import apiRoutes from "./routes/api.js";

const app = express();
const configuredPort = Number(process.env.PORT);
const port = Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort <= 65535 ? configuredPort : 5000;
const host = "127.0.0.1";
const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  });
  next();
});
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || origin === allowedOrigin);
  },
  methods: ["GET", "POST"],
}));

const requestWindows = new Map();
let requestsSincePrune = 0;
app.use("/api", (req, res, next) => {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const limit = 120;
  const key = req.ip;
  let window = requestWindows.get(key);
  if (!window || now >= window.resetAt) {
    window = { count: 0, resetAt: now + windowMs };
    requestWindows.set(key, window);
  }
  window.count += 1;
  res.set("RateLimit-Limit", String(limit));
  res.set("RateLimit-Remaining", String(Math.max(0, limit - window.count)));
  if (window.count > limit) {
    res.set("Retry-After", String(Math.ceil((window.resetAt - now) / 1000)));
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }
  requestsSincePrune += 1;
  if (requestsSincePrune >= 100) {
    requestsSincePrune = 0;
    for (const [address, entry] of requestWindows) {
      if (now >= entry.resetAt) requestWindows.delete(address);
    }
  }
  next();
});
// Only a movement replay may be large. The first parser that matches is the one that counts.
app.use("/api/sessions/:id/replay", express.json({ limit: "1mb" }));
app.use(express.json({ limit: "32kb" }));
app.use("/api", apiRoutes);

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Request is too large" });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      error: process.env.NODE_ENV === "production" ? "Invalid request" : error.message,
    });
  }
  console.error("API request failed:", error.name || "Error");
  res.status(500).json({
    error: process.env.NODE_ENV === "production" ? "Internal server error" : error.message,
  });
});

const server = app.listen(port, host, () => {
  console.log(`RehabXR API listening on http://${host}:${port}`);
  if (!process.env.MONGO_URI) {
    console.warn("MONGO_URI is not set; read routes use labeled sample data, health is unavailable, and writes are disabled.");
  }
});

if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI).catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    server.close(() => process.exit(1));
  });
}

function shutdown() {
  server.close(() => {
    mongoose.disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
