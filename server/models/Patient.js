import mongoose from "mongoose";

const patientSchema = new mongoose.Schema({
  patientId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  age: { type: Number, min: 0, max: 130 },
  condition: { type: String, enum: ["frozen-shoulder", "stroke", "post-surgery"], required: true },
  sample: { type: Boolean, default: false },
  notes: { type: String, maxlength: 600 }, // the therapist's own words, never shown to the patient
  notesAt: { type: Date },
});

export default mongoose.model("Patient", patientSchema);
