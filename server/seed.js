// Resets the three sample patients for the next demonstration: `npm run seed`.
// Only records of those three are touched.
import "dotenv/config";
import mongoose from "mongoose";
import Patient from "./models/Patient.js";
import Protocol from "./models/Protocol.js";
import Replay from "./models/Replay.js";
import Session from "./models/Session.js";
import { isLocalDatabase, sampleData } from "../client/src/utils/sampleData.js";

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error("Set MONGO_URI to a local MongoDB address before resetting sample data.");
  process.exit(1);
}
if (!isLocalDatabase(uri)) {
  console.error("Refusing to reset: the database is not on this computer.");
  process.exit(1);
}

const { patients, protocols, sessions } = sampleData(new Date());
const only = { patientId: { $in: patients.map((patient) => patient.patientId) } };

await mongoose.connect(uri);
try {
  // Replays only know their session, so they go first.
  await Replay.deleteMany({ sessionId: { $in: await Session.distinct("_id", only) } });
  await Promise.all([Patient.deleteMany(only), Protocol.deleteMany(only), Session.deleteMany(only)]);
  await Patient.insertMany(patients);
  await Protocol.insertMany(protocols);
  // Keep the sample dates instead of stamping them "now".
  await Session.insertMany(sessions, { timestamps: false });
  console.log(`Sample patients reset: ${patients.length} patients, ${sessions.length} sessions.`);
} finally {
  await mongoose.disconnect();
}
