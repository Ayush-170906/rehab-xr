import mongoose from "mongoose";

// A skipped day ("Not today" because of pain) has no movement numbers.
function moved() {
  return !this.skipped;
}

const sessionSchema = new mongoose.Schema({
  patientId: { type: String, required: true, trim: true },
  exercise: { type: String, required: true, trim: true },
  maxAngle: { type: Number, required: moved, min: 0, max: 180 },
  repsCompleted: { type: Number, required: moved, min: 0, max: 1000 },
  accuracy: { type: Number, required: moved, min: 0, max: 100 },
  durationSec: { type: Number, required: moved, min: 0, max: 86400 },
  formErrors: { type: Number, default() { return this.skipped ? undefined : 0; }, min: 0, max: 10000 },
  // The plan as it was, so history stays true after the plan changes. Optional for old records.
  side: { type: String, enum: ["left", "right"] },
  targetAngle: { type: Number, min: 30, max: 180 },
  targetReps: { type: Number, min: 1, max: 100 },
  maxSafeAngle: { type: Number, min: 30, max: 180 },
  overLimitCount: { type: Number, min: 0, max: 10000 },
  endedEarly: { type: Boolean },
  painBefore: { type: Number, min: 0, max: 10 },
  painAfter: { type: Number, min: 0, max: 10 },
  skipped: { type: Boolean },
  sample: { type: Boolean }, // set only by the reset command; the API ignores it
}, { timestamps: { createdAt: true, updatedAt: false } });

sessionSchema.index({ patientId: 1, exercise: 1, createdAt: -1 });

export default mongoose.model("Session", sessionSchema);
