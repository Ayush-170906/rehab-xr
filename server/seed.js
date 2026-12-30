// Resets the three sample patients for the next demonstration: `npm run seed`.
// Only records of those three are touched.
import "dotenv/config";
import mongoose from "mongoose";
import Change from "./models/Change.js";
import Patient from "./models/Patient.js";
import Protocol from "./models/Protocol.js";
import Replay from "./models/Replay.js";
import Session from "./models/Session.js";
import { isLocalDatabase, sampleData } from "../client/src/utils/sampleData.js";

const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/rehabxr";
if (!isLocalDatabase(uri)) {
  console.error("Refusing to reset: the database is not on this computer.");
  process.exit(1);
}

const { patients, protocols, sessions, changes } = sampleData(new Date());
const only = { patientId: { $in: patients.map((patient) => patient.patientId) } };

await mongoose.connect(uri);
try {
  // Replays only know their session, so they go first.
  await Replay.deleteMany({ sessionId: { $in: await Session.distinct("_id", only) } });
  await Promise.all([Patient.deleteMany(only), Protocol.deleteMany(only), Session.deleteMany(only), Change.deleteMany(only)]);
  await Patient.insertMany(patients);
  await Protocol.insertMany(protocols);
  // Keep the sample dates instead of stamping them "now".
  await Session.insertMany(sessions, { timestamps: false });
  await Change.insertMany(changes, { timestamps: false });
  console.log(`Sample patients reset: ${patients.length} patients, ${sessions.length} sessions.`);
} finally {
  await mongoose.disconnect();
}
