import mongoose from "mongoose";
import { EXERCISES } from "../../client/src/utils/exercises.js";

// A skipped day ("Not today" because of pain) has no movement numbers.
function moved() {
  return !this.skipped;
}

// A hand's form isn't judged, so it has no score.
function scored() {
  return !this.skipped && EXERCISES[this.exercise]?.scored !== false;
}

const sessionSchema = new mongoose.Schema({
  patientId: { type: String, required: true, trim: true },
  exercise: { type: String, required: true, trim: true },
  maxAngle: { type: Number, required: moved, min: 0, max: 180 },
  repsCompleted: { type: Number, required: moved, min: 0, max: 1000 },
  accuracy: { type: Number, required: scored, min: 0, max: 100 },
  durationSec: { type: Number, required: moved, min: 0, max: 86400 },
  formErrors: { type: Number, default() { return scored.call(this) ? 0 : undefined; }, min: 0, max: 10000 },
  // The plan as it was, so history stays true after the plan changes. Optional for old records.
  side: { type: String, enum: ["left", "right"] },
  targetAngle: { type: Number, min: 30, max: 180 },
  targetReps: { type: Number, min: 1, max: 100 },
  maxSafeAngle: { type: Number, min: 30, max: 180 },
  holdSec: { type: Number, min: 0, max: 10 },
  overLimitCount: { type: Number, min: 0, max: 10000 },
  endedEarly: { type: Boolean },
  startingRange: { type: Number, min: 0, max: 180 }, // best of three reaches before exercising
  painBefore: { type: Number, min: 0, max: 10 },
  painAfter: { type: Number, min: 0, max: 10 },
  skipped: { type: Boolean },
  comment: { type: String, maxlength: 200 }, // the patient's own words about this session
  sample: { type: Boolean }, // set only by the reset command; the API ignores it
}, { timestamps: { createdAt: true, updatedAt: false } });

sessionSchema.index({ patientId: 1, exercise: 1, createdAt: -1 });

export default mongoose.model("Session", sessionSchema);
