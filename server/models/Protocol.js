import mongoose from "mongoose";

const protocolSchema = new mongoose.Schema({
  patientId: { type: String, required: true, trim: true },
  exercise: { type: String, required: true, trim: true },
  targetAngle: { type: Number, required: true, min: 30, max: 180 },
  targetReps: { type: Number, required: true, min: 1, max: 100 },
  side: { type: String, enum: ["left", "right"] },
  maxSafeAngle: { type: Number, min: 30, max: 180 },
  holdSec: { type: Number, min: 0, max: 10 },
}, { timestamps: { createdAt: false, updatedAt: true } });

protocolSchema.index({ patientId: 1, exercise: 1 }, { unique: true });

export default mongoose.model("Protocol", protocolSchema);
