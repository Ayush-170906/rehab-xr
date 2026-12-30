import mongoose from "mongoose";

const patientSchema = new mongoose.Schema({
  patientId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  age: { type: Number, min: 0, max: 130 },
  condition: { type: String, enum: ["frozen-shoulder", "stroke", "post-surgery"], required: true },
  sample: { type: Boolean, default: false },
});

export default mongoose.model("Patient", patientSchema);
