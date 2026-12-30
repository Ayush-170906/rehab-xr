import mongoose from "mongoose";

// What the therapist changed in a plan. There is no login, so not who.
const changeSchema = new mongoose.Schema({
  patientId: { type: String, required: true, trim: true },
  kind: { type: String, enum: ["plan", "order", "days", "paused"], required: true },
  exercise: { type: String }, // for a "plan" change
  before: { type: mongoose.Schema.Types.Mixed },
  after: { type: mongoose.Schema.Types.Mixed },
}, { timestamps: { createdAt: true, updatedAt: false } });

changeSchema.index({ patientId: 1, createdAt: -1 });

export default mongoose.model("Change", changeSchema);
