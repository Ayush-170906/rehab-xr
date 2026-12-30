import { Router } from "express";
import mongoose from "mongoose";
import Protocol from "../models/Protocol.js";
import Session from "../models/Session.js";
import Patient from "../models/Patient.js";
import Replay from "../models/Replay.js";
// One set of exercise rules for the browser and the server.
import { completePlan, EXERCISES, isExercise, planErrors } from "../../client/src/utils/exercises.js";
import { replayError } from "../../client/src/utils/replay.js";
import { sampleData } from "../../client/src/utils/sampleData.js";

const router = Router();
const sampleFallback = sampleData(new Date());

const databaseConnected = () => mongoose.connection.readyState === 1;

function databaseRequired(req, res, next) {
  if (!databaseConnected()) {
    return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to read saved records." });
  }
  next();
}

function requiredText(value, field) {
  if (typeof value !== "string" || !value.trim()) return `${field} is required`;
  return null;
}

function validPatientId(value) {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value.trim());
}

function isPayload(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function unexpectedFields(body, allowed) {
  return Object.keys(body).some((field) => !allowed.includes(field));
}

function validObjectId(value) {
  return typeof value === "string" && /^[0-9a-f]{24}$/i.test(value);
}

// Fields a session may carry about its plan; each is checked only when sent.
const optionalChecks = {
  side: (value) => (value === "left" || value === "right" ? null : "side must be left or right"),
  targetAngle: (value) => validNumber(value, "targetAngle", 30, 180),
  targetReps: (value) => validNumber(value, "targetReps", 1, 100, true),
  maxSafeAngle: (value) => validNumber(value, "maxSafeAngle", 30, 180),
  overLimitCount: (value) => validNumber(value, "overLimitCount", 0, 10000, true),
  endedEarly: (value) => (typeof value === "boolean" ? null : "endedEarly must be true or false"),
  painBefore: (value) => validNumber(value, "painBefore", 0, 10, true),
  painAfter: (value) => validNumber(value, "painAfter", 0, 10, true),
  startingRange: (value) => validNumber(value, "startingRange", 0, 180),
};

function validExerciseAngle(exercise, value, field) {
  const { min, max } = EXERCISES[exercise];
  return validNumber(value, field, min, max);
}

function validNumber(value, field, min, max, integer = false) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    return `${field} must be ${integer ? "an integer" : "a number"} from ${min} to ${max}`;
  }
  return null;
}

router.get("/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ status: connected ? "ok" : "database-unavailable", database: connected ? "connected" : "disconnected" });
});

router.get("/patients", async (_req, res, next) => {
  try {
    if (!databaseConnected()) return res.json({ patients: sampleFallback.patients, sample: true });
    const patients = await Patient.find().sort({ _id: 1 }).limit(50).lean();
    res.json({ patients });
  } catch (error) {
    next(error);
  }
});

// The plan the patient does today: the most recently saved one.
router.get("/protocol/active", async (req, res, next) => {
  try {
    const { patientId } = req.query;
    if (requiredText(patientId, "patientId") || !validPatientId(patientId)) {
      return res.status(400).json({ error: "patientId query parameter is required" });
    }
    if (!databaseConnected()) {
      const protocol = sampleFallback.protocols.find((item) => item.patientId === patientId);
      return res.json({ protocol: protocol ? completePlan(protocol) : null, sample: true });
    }
    const protocol = await Protocol.findOne({ patientId, exercise: { $in: Object.keys(EXERCISES) } })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ protocol: protocol && completePlan(protocol) });
  } catch (error) {
    next(error);
  }
});

router.get("/protocol", async (req, res, next) => {
  try {
    const { patientId, exercise } = req.query;
    if (requiredText(patientId, "patientId") || !validPatientId(patientId)
      || requiredText(exercise, "exercise") || !isExercise(exercise)) {
      return res.status(400).json({ error: "patientId and exercise query parameters are required" });
    }
    if (!databaseConnected()) {
      const protocol = sampleFallback.protocols.find((item) => item.patientId === patientId && item.exercise === exercise);
      return res.json({ protocol: protocol ?? null, sample: true });
    }
    const protocol = await Protocol.findOne({ patientId, exercise }).lean();
    res.json({ protocol });
  } catch (error) {
    next(error);
  }
});

router.post("/protocol", async (req, res, next) => {
  try {
    if (!isPayload(req.body)) return res.status(400).json({ error: "Request body must be an object" });
    const { patientId, exercise, side, targetAngle, targetReps, maxSafeAngle } = req.body;
    if (unexpectedFields(req.body, ["patientId", "exercise", "side", "targetAngle", "targetReps", "maxSafeAngle"])) {
      return res.status(400).json({ error: "Request contains unsupported fields" });
    }
    const plan = { exercise, side, targetAngle, targetReps, maxSafeAngle };
    const errors = [
      requiredText(patientId, "patientId"),
      validPatientId(patientId) ? null : "patientId contains invalid characters or is too long",
      ...Object.values(planErrors(plan)),
      maxSafeAngle === undefined || !isExercise(exercise) ? null : validExerciseAngle(exercise, maxSafeAngle, "maxSafeAngle"),
    ].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });
    if (!databaseConnected()) {
      return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to save records." });
    }

    const complete = completePlan(plan);
    const protocol = await Protocol.findOneAndUpdate(
      { patientId: patientId.trim(), exercise },
      { $set: { targetAngle, targetReps, side: complete.side, maxSafeAngle: complete.maxSafeAngle } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.status(200).json({ protocol });
  } catch (error) {
    next(error);
  }
});

router.get("/sessions", async (req, res, next) => {
  try {
    const { patientId, exercise } = req.query;
    if (requiredText(patientId, "patientId") || !validPatientId(patientId)) {
      return res.status(400).json({ error: "patientId query parameter is required" });
    }
    const filter = { patientId };
    if (exercise !== undefined) {
      if (!isExercise(exercise)) return res.status(400).json({ error: "exercise is not known" });
      filter.exercise = exercise;
    }
    if (!databaseConnected()) {
      const sessions = sampleFallback.sessions
        .filter((session) => session.patientId === patientId && (!exercise || session.exercise === exercise))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 100)
        .map((session) => ({ ...session, hasReplay: false }));
      return res.json({ sessions, sample: true });
    }
    const sessions = await Session.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const recorded = await Replay.distinct("sessionId", { sessionId: { $in: sessions.map((session) => session._id) } });
    const withReplay = new Set(recorded.map(String));
    res.json({ sessions: sessions.map((session) => ({ ...session, hasReplay: withReplay.has(String(session._id)) })) });
  } catch (error) {
    next(error);
  }
});

router.post("/sessions", async (req, res, next) => {
  try {
    if (!isPayload(req.body)) return res.status(400).json({ error: "Request body must be an object" });
    const { patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec, formErrors = 0, skipped } = req.body;
    const allowedFields = ["patientId", "exercise", "maxAngle", "repsCompleted", "accuracy", "durationSec", "formErrors",
      "skipped", ...Object.keys(optionalChecks)];
    if (unexpectedFields(req.body, allowedFields)) {
      return res.status(400).json({ error: "Request contains unsupported fields" });
    }
    if (skipped !== undefined && typeof skipped !== "boolean") {
      return res.status(400).json({ error: "skipped must be true or false" });
    }
    // "Not today": only who, which exercise and the pain score are kept.
    if (skipped) {
      if (unexpectedFields(req.body, ["patientId", "exercise", "painBefore", "skipped"])) {
        return res.status(400).json({ error: "A skipped day may contain only patient, exercise and pain score" });
      }
      const { painBefore } = req.body;
      const problems = [
        requiredText(patientId, "patientId"),
        validPatientId(patientId) ? null : "patientId contains invalid characters or is too long",
        isExercise(exercise) ? null : "exercise is not known",
        optionalChecks.painBefore(painBefore),
      ].filter(Boolean);
      if (problems.length) return res.status(400).json({ error: problems.join("; ") });
      if (!databaseConnected()) {
        return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to save records." });
      }
      const session = await Session.create({ patientId: patientId.trim(), exercise, painBefore, skipped });
      return res.status(201).json({ session });
    }
    if (!isExercise(exercise)) return res.status(400).json({ error: "exercise is not known" });
    const { scored, unit } = EXERCISES[exercise];
    const exerciseMax = EXERCISES[exercise].max;
    const errors = [
      requiredText(patientId, "patientId"),
      validPatientId(patientId) ? null : "patientId contains invalid characters or is too long",
      validNumber(maxAngle, "maxAngle", 0, EXERCISES[exercise].max), // a percentage for a hand
      unit === "%" && req.body.startingRange > 100 ? "startingRange must be a number from 0 to 100" : null,
      validNumber(repsCompleted, "repsCompleted", 0, 1000, true),
      scored ? validNumber(accuracy, "accuracy", 0, 100) : null,
      validNumber(durationSec, "durationSec", 0, 86400),
      scored ? validNumber(formErrors, "formErrors", 0, 10000, true) : null,
      !scored && (req.body.accuracy !== undefined || req.body.formErrors !== undefined)
        ? "Hand sessions do not accept form scores" : null,
      ...Object.entries(optionalChecks).map(([field, check]) => (req.body[field] === undefined ? null : check(req.body[field]))),
      req.body.targetAngle === undefined ? null : validExerciseAngle(exercise, req.body.targetAngle, "targetAngle"),
      req.body.maxSafeAngle === undefined ? null : validExerciseAngle(exercise, req.body.maxSafeAngle, "maxSafeAngle"),
      req.body.maxSafeAngle !== undefined && req.body.maxSafeAngle > exerciseMax ? "maxSafeAngle exceeds the exercise limit" : null,
      req.body.targetAngle !== undefined && req.body.maxSafeAngle !== undefined && req.body.targetAngle > req.body.maxSafeAngle
        ? "targetAngle must not exceed maxSafeAngle" : null,
      req.body.startingRange === undefined ? null : validNumber(req.body.startingRange, "startingRange", 0, unit === "%" ? 100 : 180),
    ].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });
    if (!databaseConnected()) {
      return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to save records." });
    }

    const session = await Session.create({
      patientId: patientId.trim(),
      exercise: exercise.trim(),
      maxAngle,
      repsCompleted,
      durationSec,
      ...(scored && { accuracy, formErrors }), // dropped if sent for a hand
      ...Object.fromEntries(Object.keys(optionalChecks).map((field) => [field, req.body[field]])),
    });
    res.status(201).json({ session });
  } catch (error) {
    next(error);
  }
});

router.get("/sessions/:id/replay", databaseRequired, async (req, res, next) => {
  try {
    if (!validObjectId(req.params.id)) return res.status(400).json({ error: "Invalid session id" });
    const replay = await Replay.findOne({ sessionId: req.params.id }).lean();
    if (!replay) return res.status(404).json({ error: "No replay was saved for this session" });
    res.json({ replay });
  } catch (error) {
    next(error);
  }
});

// Sent after the session itself, and only when the patient ticked the box.
router.post("/sessions/:id/replay", async (req, res, next) => {
  try {
    if (!validObjectId(req.params.id)) return res.status(400).json({ error: "Invalid session id" });
    if (!isPayload(req.body) || unexpectedFields(req.body, ["frames"])) {
      return res.status(400).json({ error: "Request body must contain only frames" });
    }
    const { frames } = req.body;
    const problem = replayError(frames);
    if (problem) return res.status(400).json({ error: problem });
    if (!databaseConnected()) {
      return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to save records." });
    }
    const session = await Session.findById(req.params.id).lean();
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.skipped) return res.status(400).json({ error: "A skipped day has no movement" });
    // Finger positions are never stored.
    if (EXERCISES[session.exercise]?.part === "hand") return res.status(400).json({ error: "A hand session has no movement replay" });
    // The first one stays, so sending it again after a lost answer is safe.
    await Replay.updateOne({ sessionId: session._id }, { $setOnInsert: { frames } }, { upsert: true });
    res.status(201).json({ saved: true });
  } catch (error) {
    next(error);
  }
});

export default router;
