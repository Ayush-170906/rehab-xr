import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  patientId: { type: String, required: true, trim: true },
  exercise: { type: String, required: true, trim: true },
  maxAngle: { type: Number, required: true, min: 0, max: 180 },
  repsCompleted: { type: Number, required: true, min: 0, max: 1000 },
  accuracy: { type: Number, required: true, min: 0, max: 100 },
  durationSec: { type: Number, required: true, min: 0, max: 86400 },
  formErrors: { type: Number, default: 0, min: 0, max: 10000 },
}, { timestamps: { createdAt: true, updatedAt: false } });

sessionSchema.index({ patientId: 1, exercise: 1, createdAt: -1 });

export default mongoose.model("Session", sessionSchema);
