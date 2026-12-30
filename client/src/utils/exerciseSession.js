// All rep and form rules for one session. Camera and mock mode both run through it.
import { createRepCounter, updateRepCounter } from "./angleMath.js";
import { EXERCISES, exerciseReading } from "./exercises.js";
import { createOneEuro } from "./oneEuro.js";
import { createSession, recordFrame, summarize } from "./sessionSummary.js";

export function createExerciseSession(plan) {
  return {
    plan,
    counter: createRepCounter({ targetAngle: plan.targetAngle, restAngle: EXERCISES[plan.exercise].rest }),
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
    const message = session.summary.endedEarly ? "Session stopped." : "Session complete — well done!";
    return { ...state(), message, tone: "done", cue: null, finishedNow: false };
  }

  const badForm = recordFrame(session.stats, { angle: value, badForm: !reading.formOk, now: nowMs });
  let repCompleted = false;
  if (!badForm) {
    const counted = updateRepCounter(session.counter, value);
    session.counter = counted.state;
    repCompleted = counted.repCompleted;
  }
  const finishedNow = repCompleted && session.counter.reps >= session.plan.targetReps;
  if (finishedNow) finishExerciseSession(session, nowMs);

  let message = exercise.startCue;
  let tone = "normal";
  let cue = null;
  if (finishedNow) {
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
