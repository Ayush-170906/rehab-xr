import mongoose from "mongoose";

// Which exercises and when; each exercise's settings are its Protocol.
const programmeSchema = new mongoose.Schema({
  order: { type: [String], required: true },
  days: { type: [Number], required: true },
  paused: { type: Boolean, default: false },
  resumedAt: { type: Date }, // missed days are counted from here
}, { _id: false });

// The therapist has seen every alert from sessions up to `upTo`.
const reviewSchema = new mongoose.Schema({
  upTo: { type: Date, required: true },
  note: { type: String, maxlength: 200 },
  at: { type: Date, required: true },
}, { _id: false });

const patientSchema = new mongoose.Schema({
  patientId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  age: { type: Number, min: 0, max: 130 },
  condition: { type: String, enum: ["frozen-shoulder", "stroke", "post-surgery"], required: true },
  sample: { type: Boolean, default: false },
  notes: { type: String, maxlength: 600 }, // the therapist's own words, never shown to the patient
  notesAt: { type: Date },
  message: { type: String, maxlength: 300 }, // shown to the patient
  messageAt: { type: Date },
  programme: { type: programmeSchema, default: undefined },
  review: { type: reviewSchema, default: undefined },
});

export default mongoose.model("Patient", patientSchema);
