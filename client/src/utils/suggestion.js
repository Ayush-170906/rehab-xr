import { EXERCISES } from "./exercises.js";
import { redFlags } from "./redFlags.js";

const RAISE_STEP = 5;
const GOOD_ACCURACY = 90;
const ENOUGH_REPS = 0.9;

// A higher target to offer the therapist after two good sessions at the current one, or null.
// `sessions`: newest first, every exercise. Never above the safe limit, never while something is wrong.
export function suggestedTarget(sessions, { exercise, side, targetAngle, targetReps, maxSafeAngle }, now = new Date()) {
  if (!EXERCISES[exercise].scored) return null; // "two good sessions" means good form
  if (redFlags(sessions, now).some((flag) => flag.level === "red")) return null;
  const good = (session) => (
    session.targetAngle === targetAngle
    && session.accuracy >= GOOD_ACCURACY
    && (!session.endedEarly || session.repsCompleted >= ENOUGH_REPS * targetReps)
  );
  const lastTwo = sessions
    .filter((session) => !session.skipped && session.exercise === exercise && session.side === side)
    .slice(0, 2);
  const next = Math.min(maxSafeAngle, targetAngle + RAISE_STEP);
  return lastTwo.length === 2 && lastTwo.every(good) && next > targetAngle ? next : null;
}
