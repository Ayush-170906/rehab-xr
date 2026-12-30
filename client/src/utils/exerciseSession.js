// All rep and form rules for one session. Camera and mock mode both run through it.
import { createRepCounter, updateRepCounter } from "./angleMath.js";
import { EXERCISES, exerciseReading } from "./exercises.js";
import { createOneEuro } from "./oneEuro.js";
import { createSession, recordFrame, summarize } from "./sessionSummary.js";
import { liftFrom } from "./shrug.js";

const LEAN_LIMIT = 15; // degrees away from the person's own upright
const BASELINE_READINGS = 10;
const FAULT_MS = 300; // bad form shorter than this is tracking flicker
const NEAR = 15; // degrees short of the target that count as "almost there"
const HOLD_SLACK = 5; // degrees or percent of wobble allowed while holding at the top

// The safety warning wins over every other message.
const overWarning = (exercise) => ({ message: exercise.overCue, tone: "over", cue: exercise.overCue });

export function createExerciseSession(plan) {
  return {
    plan,
    counter: createRepCounter({
      targetAngle: plan.targetAngle,
      restAngle: EXERCISES[plan.exercise].rest,
      maxSafeAngle: plan.maxSafeAngle,
    }),
    stats: createSession(),
    filters: { angle: createOneEuro(), elbow: createOneEuro(), tilt: createOneEuro(), nod: createOneEuro() },
    upright: { total: 0, readings: 0 },
    since: { form: null, lean: null },
    holdSince: null, // when the top was reached, for a plan with a hold
    summary: null,
  };
}

// Normal posture is learned from the first readings at rest, then stays fixed.
function isLeaning({ upright }, tilt, atRest) {
  if (tilt === null) return false;
  if (upright.readings < BASELINE_READINGS) {
    if (atRest) {
      upright.total += tilt;
      upright.readings += 1;
    }
    return false;
  }
  return Math.abs(tilt - upright.total / upright.readings) > LEAN_LIMIT;
}

// True once a fault has lasted long enough to be real.
function held(session, fault, present, nowMs) {
  if (!present) session.since[fault] = null;
  else session.since[fault] ??= nowMs;
  return present && nowMs - session.since[fault] >= FAULT_MS;
}

export function finishExerciseSession(session, nowMs, { early = false } = {}) {
  session.summary ??= {
    ...summarize(session.stats, session.counter.reps, nowMs),
    ...session.plan,
    endedEarly: early,
  };
  return session.summary;
}

// One reading from the camera or mock mode. Returns null when a needed joint is hidden.
export function stepExerciseSession(session, { angle, elbowAngle, behind, atMouth, nod = null, tilt = null }, nowMs) {
  const exercise = EXERCISES[session.plan.exercise];
  const smooth = (filter, value) => (value === null ? null : filter(value, nowMs));
  let measured = { angle: smooth(session.filters.angle, angle) };
  // A shrug is read against the patient's own relaxed shoulders.
  if (exercise.lift && measured.angle !== null) measured = liftFrom(session, measured.angle, smooth(session.filters.nod, nod));
  const reading = exerciseReading(session.plan.exercise, {
    ...measured,
    elbowAngle: smooth(session.filters.elbow, elbowAngle),
    behind,
    atMouth,
    target: session.plan.targetAngle,
  });
  if (!reading) return null;
  const { value } = reading;
  const state = () => ({
    value, reps: session.counter.reps, maxAngle: session.stats.maxAngle, phase: session.counter.phase, fixAt: null,
    relaxedGap: session.relaxed?.gap,
  });

  if (session.summary) {
    // Nothing more is counted, but the safe limit is still watched.
    const { state: watched, overLimit } = updateRepCounter(session.counter, value, { formOk: false });
    session.counter = { ...session.counter, overStreak: watched.overStreak };
    if (overLimit) return { ...state(), ...overWarning(exercise), finishedNow: false };
    const message = session.summary.endedEarly ? "Session stopped." : "Session complete — well done!";
    return { ...state(), message, tone: "done", cue: null, finishedNow: false };
  }

  const smoothTilt = smooth(session.filters.tilt, tilt);
  const tilted = exercise.checksLean && isLeaning(session, smoothTilt, value <= exercise.rest);
  const badJoint = held(session, "form", !reading.formOk, nowMs);
  const leaning = held(session, "lean", tilted, nowMs);
  const badForm = recordFrame(session.stats, { angle: value, badForm: badJoint || leaning, now: nowMs });
  const holdMs = (session.plan.holdSec ?? 0) * 1000;
  // With a hold, the top is reached by staying there, not by touching it.
  const counted = updateRepCounter(session.counter, value, { formOk: !badForm && !(holdMs && session.counter.phase === "rest") });
  let secondsLeft = 0;
  let holdDone = false;
  let holdStarted = false;
  if (holdMs && counted.state.phase === "rest") {
    if (badForm || value < session.plan.targetAngle - HOLD_SLACK) session.holdSince = null;
    else if (value >= session.plan.targetAngle && session.holdSince === null) {
      session.holdSince = nowMs;
      holdStarted = true;
    }
    if (session.holdSince !== null && nowMs - session.holdSince >= holdMs) {
      counted.state.phase = "reached";
      session.holdSince = null;
      holdDone = true;
    } else if (session.holdSince !== null) secondsLeft = Math.ceil((holdMs - (nowMs - session.holdSince)) / 1000);
  } else session.holdSince = null;
  session.counter = counted.state;
  if (counted.overStarted) session.stats.overLimitCount += 1;
  const { repCompleted, overLimit } = counted;
  const finishedNow = repCompleted && session.counter.reps >= session.plan.targetReps;
  if (finishedNow) finishExerciseSession(session, nowMs);

  let message = exercise.cueAt?.(session.counter.reps) ?? exercise.startCue;
  let tone = "normal";
  let cue = null;
  let fixAt = null;
  if (overLimit) {
    ({ message, tone, cue } = overWarning(exercise));
  } else if (finishedNow) {
    message = "Session complete — well done!";
    tone = "done";
    cue = `Rep ${session.counter.reps}`;
  } else if (badForm) {
    const fix = badJoint ? exercise.formCue : "Stand tall";
    message = `${fix} — rep paused`;
    tone = "fix";
    cue = fix;
    fixAt = badJoint ? exercise.fixAt : "shoulder";
  } else if (repCompleted) {
    message = "Rep completed — nice work!";
    // Where the finger changes each time, the voice names the next one.
    cue = exercise.cueAt ? `Rep ${session.counter.reps}. ${exercise.cueAt(session.counter.reps)}` : `Rep ${session.counter.reps}`;
  } else if (session.counter.phase === "void") {
    message = "Go back to rest, then try again";
  } else if (secondsLeft) {
    message = `Hold it there: ${secondsLeft}`;
    tone = "near";
    cue = holdStarted ? "Hold" : null;
  } else if (session.counter.phase === "reached") {
    message = exercise.returnCue;
    tone = "good";
    cue = holdDone ? exercise.returnCue : null; // after a hold the patient needs to know to let go
  } else if (value >= session.plan.targetAngle - NEAR) {
    message = "Almost there";
    tone = "near";
  }
  return { ...state(), message, tone, cue, finishedNow, fixAt };
}
