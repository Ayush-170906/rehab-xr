import { Router } from "express";
import mongoose from "mongoose";
import Protocol from "../models/Protocol.js";
import Session from "../models/Session.js";

const router = Router();

function databaseRequired(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "Database unavailable", message: "Connect MongoDB to read or save records." });
  }
  next();
}

function requiredText(value, field) {
  if (typeof value !== "string" || !value.trim()) return `${field} is required`;
  return null;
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

router.get("/protocol", databaseRequired, async (req, res, next) => {
  try {
    const { patientId, exercise } = req.query;
    if (requiredText(patientId, "patientId") || requiredText(exercise, "exercise")) {
      return res.status(400).json({ error: "patientId and exercise query parameters are required" });
    }
    const protocol = await Protocol.findOne({ patientId, exercise }).lean();
    res.json({ protocol });
  } catch (error) {
    next(error);
  }
});

router.post("/protocol", databaseRequired, async (req, res, next) => {
  try {
    const { patientId, exercise, targetAngle, targetReps } = req.body;
    const errors = [
      requiredText(patientId, "patientId"),
      requiredText(exercise, "exercise"),
      validNumber(targetAngle, "targetAngle", 30, 180),
      validNumber(targetReps, "targetReps", 1, 100, true),
    ].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });

    const protocol = await Protocol.findOneAndUpdate(
      { patientId: patientId.trim(), exercise: exercise.trim() },
      { $set: { targetAngle, targetReps } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.status(200).json({ protocol });
  } catch (error) {
    next(error);
  }
});

router.get("/sessions", databaseRequired, async (req, res, next) => {
  try {
    const { patientId, exercise } = req.query;
    if (requiredText(patientId, "patientId")) {
      return res.status(400).json({ error: "patientId query parameter is required" });
    }
    const filter = { patientId };
    if (exercise !== undefined) {
      if (typeof exercise !== "string") return res.status(400).json({ error: "exercise must be a string" });
      filter.exercise = exercise;
    }
    const sessions = await Session.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ sessions });
  } catch (error) {
    next(error);
  }
});

router.post("/sessions", databaseRequired, async (req, res, next) => {
  try {
    const { patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec, formErrors = 0 } = req.body;
    const errors = [
      requiredText(patientId, "patientId"),
      requiredText(exercise, "exercise"),
      validNumber(maxAngle, "maxAngle", 0, 180),
      validNumber(repsCompleted, "repsCompleted", 0, 1000, true),
      validNumber(accuracy, "accuracy", 0, 100),
      validNumber(durationSec, "durationSec", 0, 86400),
      validNumber(formErrors, "formErrors", 0, 10000, true),
    ].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });

    const session = await Session.create({
      patientId: patientId.trim(),
      exercise: exercise.trim(),
      maxAngle,
      repsCompleted,
      accuracy,
      durationSec,
      formErrors,
    });
    res.status(201).json({ session });
  } catch (error) {
    next(error);
  }
});

export default router;
