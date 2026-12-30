import mongoose from "mongoose";

// How one session was moved, kept apart so session lists stay small. Saved only when the patient
// asks for it. Frames are described and checked in client/src/utils/replay.js.
const replaySchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true, unique: true },
  frames: { type: [[Number]], required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

export default mongoose.model("Replay", replaySchema);
