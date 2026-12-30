// All rep and form rules for one session. Camera and mock mode both run through it.
import { createRepCounter, updateRepCounter } from "./angleMath.js";
import { EXERCISES, exerciseReading } from "./exercises.js";
import { createOneEuro } from "./oneEuro.js";
import { createSession, recordFrame, summarize } from "./sessionSummary.js";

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
    filters: { angle: createOneEuro(), elbow: createOneEuro() },
    summary: null,
  };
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
export function stepExerciseSession(session, { angle, elbowAngle }, nowMs) {
  const exercise = EXERCISES[session.plan.exercise];
  const smooth = (filter, value) => (value === null ? null : filter(value, nowMs));
  const reading = exerciseReading(session.plan.exercise, {
    angle: smooth(session.filters.angle, angle),
    elbowAngle: smooth(session.filters.elbow, elbowAngle),
  });
  if (!reading) return null;
  const { value } = reading;
  const state = () => ({ value, reps: session.counter.reps, maxAngle: session.stats.maxAngle });

  if (session.summary) {
    // Nothing more is counted, but the safe limit is still watched.
    const { state: watched, overLimit } = updateRepCounter(session.counter, value, { formOk: false });
    session.counter = { ...session.counter, overStreak: watched.overStreak };
    if (overLimit) return { ...state(), ...overWarning(exercise), finishedNow: false };
    const message = session.summary.endedEarly ? "Session stopped." : "Session complete — well done!";
    return { ...state(), message, tone: "done", cue: null, finishedNow: false };
  }

  const badForm = recordFrame(session.stats, { angle: value, badForm: !reading.formOk, now: nowMs });
  const counted = updateRepCounter(session.counter, value, { formOk: !badForm });
  session.counter = counted.state;
  if (counted.overStarted) session.stats.overLimitCount += 1;
  const { repCompleted, overLimit } = counted;
  const finishedNow = repCompleted && session.counter.reps >= session.plan.targetReps;
  if (finishedNow) finishExerciseSession(session, nowMs);

  let message = exercise.startCue;
  let tone = "normal";
  let cue = null;
  if (overLimit) {
    ({ message, tone, cue } = overWarning(exercise));
  } else if (finishedNow) {
    message = "Session complete — well done!";
    tone = "done";
    cue = "Rep completed";
  } else if (badForm) {
    message = `${exercise.formCue} — rep paused`;
    tone = "fix";
    cue = exercise.formCue;
  } else if (repCompleted) {
    message = "Rep completed — nice work!";
    cue = "Rep completed";
  }
  return { ...state(), message, tone, cue, finishedNow };
}
