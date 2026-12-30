import { Router } from "express";
import mongoose from "mongoose";
import Protocol from "../models/Protocol.js";
import Session from "../models/Session.js";
import Patient from "../models/Patient.js";
import Replay from "../models/Replay.js";
import Change from "../models/Change.js";
// One set of exercise rules for the browser and the server.
import { completePlan, EXERCISES, isExercise, planErrors } from "../../client/src/utils/exercises.js";
import { replayError } from "../../client/src/utils/replay.js";
import { planChanged, programmeErrors, programmeFrom } from "../../client/src/utils/programme.js";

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
  comment: (value) => (typeof value === "string" && value.length <= 200 ? null : "comment must be text of at most 200 characters"),
};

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

// A patient as the app uses it: the programme carries each exercise's settings, in order.
async function withProgrammes(patients) {
  const protocols = await Protocol.find({ patientId: { $in: patients.map((patient) => patient.patientId) } }).lean();
  return patients.map((patient) => ({
    ...patient,
    programme: programmeFrom(patient.programme, protocols.filter((plan) => plan.patientId === patient.patientId)),
  }));
}
const oneWithProgramme = async (patient) => (await withProgrammes([patient]))[0];

router.get("/patients", databaseRequired, async (_req, res, next) => {
  try {
    const patients = await withProgrammes(await Patient.find().sort({ _id: 1 }).limit(50).lean());
    res.json({ patients });
  } catch (error) {
    next(error);
  }
});

// Practice patients for demonstrations: marked as sample, and removable with everything of theirs.
// Never real people: there is no login yet.
const PRACTICE = /^practice-[a-f0-9]{24}$/;
const MOST_PRACTICE = 20;

router.post("/patients", databaseRequired, async (req, res, next) => {
  try {
    const { name, age, condition } = req.body;
    const problems = [
      requiredText(name, "name"),
      typeof name === "string" && name.trim().length > 40 ? "name must be at most 40 characters" : null,
      validNumber(age, "age", 18, 100, true),
      Patient.schema.path("condition").enumValues.includes(condition) ? null : "condition is not known",
    ].filter(Boolean);
    if (problems.length) return res.status(400).json({ error: problems.join("; ") });
    if (await Patient.countDocuments({ patientId: PRACTICE }) >= MOST_PRACTICE) {
      return res.status(400).json({ error: `There can be at most ${MOST_PRACTICE} practice patients. Remove one first.` });
    }
    const patientId = `practice-${new mongoose.Types.ObjectId()}`;
    const patient = await Patient.create({ patientId, name: name.trim(), age, condition, sample: true });
    res.status(201).json({ patient: await oneWithProgramme(patient.toObject()) });
  } catch (error) {
    next(error);
  }
});

router.delete("/patients/:id", databaseRequired, async (req, res, next) => {
  try {
    const patientId = req.params.id;
    if (!PRACTICE.test(patientId)) return res.status(403).json({ error: "Only practice patients can be removed" });
    if (!(await Patient.exists({ patientId }))) return res.status(404).json({ error: "Patient not found" });
    // Replays only know their session, so they go first; the patient last, so a failure can be retried.
    await Replay.deleteMany({ sessionId: { $in: await Session.distinct("_id", { patientId }) } });
    await Session.deleteMany({ patientId });
    await Protocol.deleteMany({ patientId });
    await Change.deleteMany({ patientId });
    await Patient.deleteOne({ patientId });
    res.json({ removed: true });
  } catch (error) {
    next(error);
  }
});

// Short text on a patient: the therapist's own notes, or the message the patient reads. Empty
// text clears it.
function patientText(field, length) {
  return async (req, res, next) => {
    try {
      const value = req.body[field];
      if (typeof value !== "string" || value.length > length || value.split("\n").length > 10) {
        return res.status(400).json({ error: `${field} must be text of at most ${length} characters and 10 lines` });
      }
      const text = value.trim();
      const change = text ? { $set: { [field]: text, [`${field}At`]: new Date() } } : { $unset: { [field]: 1, [`${field}At`]: 1 } };
      const patient = await Patient.findOneAndUpdate({ patientId: req.params.id }, change, { new: true }).lean();
      if (!patient) return res.status(404).json({ error: "Patient not found" });
      res.json({ patient: await oneWithProgramme(patient) });
    } catch (error) {
      next(error);
    }
  };
}

router.put("/patients/:id/notes", databaseRequired, patientText("notes", 600));
router.put("/patients/:id/message", databaseRequired, patientText("message", 300));

router.put("/patients/:id/programme", databaseRequired, async (req, res, next) => {
  try {
    const { order, days, paused } = req.body;
    const errors = Object.values(programmeErrors({ order, days, paused }));
    if (errors.length) return res.status(400).json({ error: errors.join(" ") });
    const patientId = req.params.id;
    const patient = await Patient.findOne({ patientId }).lean();
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    // Never an exercise the therapist has not set a target and limit for.
    const protocols = await Protocol.find({ patientId }).lean();
    if (!order.every((exercise) => protocols.some((plan) => plan.exercise === exercise))) {
      return res.status(400).json({ error: "Save a plan for each exercise first" });
    }
    const before = programmeFrom(patient.programme, protocols);
    const programme = {
      order,
      days: [...days].sort(),
      paused,
      resumedAt: before.paused && !paused ? new Date() : patient.programme?.resumedAt,
    };
    const saved = await Patient.findOneAndUpdate({ patientId }, { $set: { programme } }, { new: true, runValidators: true }).lean();
    const changes = [
      ["order", before.exercises.map((plan) => plan.exercise), order],
      ["days", before.days, programme.days],
      ["paused", before.paused, paused],
    ].filter(([, was, is]) => JSON.stringify(was) !== JSON.stringify(is));
    if (changes.length) await Change.insertMany(changes.map(([kind, was, is]) => ({ patientId, kind, before: was, after: is })));
    res.json({ patient: await oneWithProgramme(saved) });
  } catch (error) {
    next(error);
  }
});

// "I have seen these alerts": up to the newest session that was on the therapist's screen.
router.post("/patients/:id/review", databaseRequired, async (req, res, next) => {
  try {
    const { upTo, note = "" } = req.body;
    const when = typeof upTo === "string" ? Date.parse(upTo) : NaN;
    const problems = [
      Number.isNaN(when) || when > Date.now() + 60000 ? "upTo must be the date of a saved session" : null,
      typeof note !== "string" || note.length > 200 ? "note must be text of at most 200 characters" : null,
    ].filter(Boolean);
    if (problems.length) return res.status(400).json({ error: problems.join("; ") });
    const review = { upTo: new Date(when), at: new Date(), ...(note.trim() && { note: note.trim() }) };
    const patient = await Patient.findOneAndUpdate({ patientId: req.params.id }, { $set: { review } }, { new: true }).lean();
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    res.json({ patient: await oneWithProgramme(patient) });
  } catch (error) {
    next(error);
  }
});

router.get("/patients/:id/changes", databaseRequired, async (req, res, next) => {
  try {
    const changes = await Change.find({ patientId: req.params.id }).sort({ createdAt: -1, _id: -1 }).limit(50).lean();
    res.json({ changes });
  } catch (error) {
    next(error);
  }
});

// The plan the patient does today: the most recently saved one.
router.get("/protocol/active", databaseRequired, async (req, res, next) => {
  try {
    const { patientId } = req.query;
    if (requiredText(patientId, "patientId")) {
      return res.status(400).json({ error: "patientId query parameter is required" });
    }
    const protocol = await Protocol.findOne({ patientId, exercise: { $in: Object.keys(EXERCISES) } })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ protocol: protocol && completePlan(protocol) });
  } catch (error) {
    next(error);
  }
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
    const { patientId, exercise, side, targetAngle, targetReps, maxSafeAngle } = req.body;
    const plan = { exercise, side, targetAngle, targetReps, maxSafeAngle };
    const errors = [requiredText(patientId, "patientId"), ...Object.values(planErrors(plan))].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });

    const complete = completePlan(plan);
    const id = patientId.trim();
    const patient = await Patient.findOne({ patientId: id }).lean();
    const earlier = await Protocol.find({ patientId: id }).lean();
    const found = earlier.find((other) => other.exercise === exercise);
    const protocol = await Protocol.findOneAndUpdate(
      { patientId: id, exercise },
      { $set: { targetAngle, targetReps, side: complete.side, maxSafeAngle: complete.maxSafeAngle } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    if (!patient) return res.status(200).json({ protocol });

    // Saving a plan also puts its exercise in the programme.
    const stored = programmeFrom(patient.programme, earlier);
    const order = stored.exercises.map((each) => each.exercise);
    const added = !order.includes(exercise);
    const programme = {
      order: added ? [...order, exercise] : order,
      days: stored.days,
      paused: stored.paused,
      resumedAt: patient.programme?.resumedAt,
    };
    const saved = await Patient.findOneAndUpdate({ patientId: id }, { $set: { programme } }, { new: true }).lean();
    const before = found ? completePlan(found) : null;
    const changes = [
      planChanged(before, complete) && { patientId: id, kind: "plan", exercise, before, after: complete },
      // A plan that is new says "added" itself.
      added && before && { patientId: id, kind: "order", before: order, after: programme.order },
    ].filter(Boolean);
    if (changes.length) await Change.insertMany(changes);
    res.status(200).json({ protocol, patient: await oneWithProgramme(saved) });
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
    const recorded = await Replay.distinct("sessionId", { sessionId: { $in: sessions.map((session) => session._id) } });
    const withReplay = new Set(recorded.map(String));
    res.json({ sessions: sessions.map((session) => ({ ...session, hasReplay: withReplay.has(String(session._id)) })) });
  } catch (error) {
    next(error);
  }
});

router.post("/sessions", databaseRequired, async (req, res, next) => {
  try {
    const { patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec, formErrors = 0, skipped } = req.body;
    if (skipped !== undefined && typeof skipped !== "boolean") {
      return res.status(400).json({ error: "skipped must be true or false" });
    }
    // "Not today": only who, which exercise and the pain score are kept.
    if (skipped) {
      const { painBefore } = req.body;
      const problems = [
        requiredText(patientId, "patientId"),
        isExercise(exercise) ? null : "exercise is not known",
        optionalChecks.painBefore(painBefore),
      ].filter(Boolean);
      if (problems.length) return res.status(400).json({ error: problems.join("; ") });
      const session = await Session.create({ patientId: patientId.trim(), exercise, painBefore, skipped });
      return res.status(201).json({ session });
    }
    if (!isExercise(exercise)) return res.status(400).json({ error: "exercise is not known" });
    const { scored, unit } = EXERCISES[exercise];
    const errors = [
      requiredText(patientId, "patientId"),
      validNumber(maxAngle, "maxAngle", 0, unit === "%" ? 100 : 180), // a percentage for a hand
      unit === "%" && req.body.startingRange > 100 ? "startingRange must be a number from 0 to 100" : null,
      validNumber(repsCompleted, "repsCompleted", 0, 1000, true),
      scored ? validNumber(accuracy, "accuracy", 0, 100) : null,
      validNumber(durationSec, "durationSec", 0, 86400),
      scored ? validNumber(formErrors, "formErrors", 0, 10000, true) : null,
      ...Object.entries(optionalChecks).map(([field, check]) => (req.body[field] === undefined ? null : check(req.body[field]))),
    ].filter(Boolean);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });

    const session = await Session.create({
      patientId: patientId.trim(),
      exercise: exercise.trim(),
      maxAngle,
      repsCompleted,
      durationSec,
      ...(scored && { accuracy, formErrors }), // dropped if sent for a hand
      ...Object.fromEntries(Object.keys(optionalChecks).map((field) => [field, req.body[field]])),
      comment: req.body.comment?.trim() || undefined,
    });
    res.status(201).json({ session });
  } catch (error) {
    next(error);
  }
});

router.get("/sessions/:id/replay", databaseRequired, async (req, res, next) => {
  try {
    const replay = await Replay.findOne({ sessionId: req.params.id }).lean();
    if (!replay) return res.status(404).json({ error: "No replay was saved for this session" });
    res.json({ replay });
  } catch (error) {
    next(error);
  }
});

// Sent after the session itself, and only when the patient ticked the box.
router.post("/sessions/:id/replay", databaseRequired, async (req, res, next) => {
  try {
    const { frames } = req.body;
    const problem = replayError(frames);
    if (problem) return res.status(400).json({ error: problem });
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
