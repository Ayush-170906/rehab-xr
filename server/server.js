import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import apiRoutes from "./routes/api.js";

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: "32kb" }));
app.use("/api", apiRoutes);

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ error: error.message });
  }
  console.error("API request failed:", error);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, () => {
  console.log(`RehabXR API listening on http://localhost:${port}`);
  if (!process.env.MONGO_URI) {
    console.warn("MONGO_URI is not set; API health and data endpoints will report the database as unavailable.");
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
