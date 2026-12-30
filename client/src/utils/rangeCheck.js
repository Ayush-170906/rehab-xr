// Three comfortable reaches before the exercise, to show today's range. It runs through the same
// engine as the exercise, so form and the safe limit are watched in the same way.
import { createExerciseSession, stepExerciseSession } from "./exerciseSession.js";
import { amount, EXERCISES } from "./exercises.js";

export const REACHES = 3;
const LEAST = 15; // above rest; a smaller movement is not a reach

export function createRangeCheck(plan) {
  const { rest } = EXERCISES[plan.exercise];
  return {
    engine: createExerciseSession({ ...plan, targetAngle: rest + LEAST, targetReps: REACHES, holdSec: 0 }),
    peak: 0, // the highest good value of the reach going on
    best: null,
  };
}

// Like stepExerciseSession, plus { reaches, best, done }. It never finishes the session.
export function stepRangeCheck(check, pose, nowMs) {
  const { engine } = check;
  const { exercise, maxSafeAngle } = engine.plan;
  const before = engine.counter.reps;
  const step = stepExerciseSession(engine, pose, nowMs);
  if (!step) return null;
  const reaches = engine.counter.reps;
  const reached = reaches > before;
  const done = reaches >= REACHES;

  if (reached) check.best = Math.max(check.best ?? 0, Math.round(check.peak));
  if (reached || step.phase === "void") check.peak = 0;
  else if (step.tone !== "fix" && step.tone !== "over" && step.value <= maxSafeAngle) check.peak = Math.max(check.peak, step.value);

  let { message, tone, cue } = step;
  // Safety and form messages stay as they are; the rest speak about reaches.
  if (tone !== "over" && done) {
    message = `Your best today is ${amount(exercise, check.best)}. Now the exercise.`;
    tone = "done";
    cue = reached ? message : null;
  } else if (tone !== "over" && tone !== "fix") {
    if (step.phase === "reached") message = EXERCISES[exercise].returnCue;
    else if (step.phase === "void") message = "Go back to rest, then try again";
    else message = EXERCISES[exercise].cueAt?.(reaches) ?? "Go as far as is comfortable";
    tone = "normal";
    cue = reached ? `Reach ${reaches}` : null;
  }
  return { ...step, message, tone, cue, finishedNow: false, reaches, best: check.best, done };
}
