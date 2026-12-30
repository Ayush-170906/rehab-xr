const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * Returns the angle at joint B for points A-B-C, in degrees.
 * Points must be objects with finite x, y, and z coordinates.
 */
export function jointAngle(a, b, c) {
  if (![a, b, c].every((point) => point && [point.x, point.y, point.z].every(Number.isFinite))) {
    return null;
  }

  const ba = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  const bc = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
  const magnitudeA = Math.hypot(ba.x, ba.y, ba.z);
  const magnitudeC = Math.hypot(bc.x, bc.y, bc.z);
  if (magnitudeA === 0 || magnitudeC === 0) return null;

  const dot = ba.x * bc.x + ba.y * bc.y + ba.z * bc.z;
  return (Math.acos(clamp(dot / (magnitudeA * magnitudeC), -1, 1)) * 180) / Math.PI;
}

/**
 * Estimates shoulder flexion from normalized pose landmarks.
 * The torso-to-shoulder and shoulder-to-elbow vectors form the angle.
 */
export function shoulderFlexion(hip, shoulder, elbow) {
  return jointAngle(hip, shoulder, elbow);
}

// Readings in a row above the safe limit before it counts, so one bad reading raises no alarm.
const OVER_LIMIT_READINGS = 3;

export function createRepCounter({
  targetAngle = 120, restAngle = 35, initialReps = 0, maxSafeAngle = Infinity,
} = {}) {
  return { targetAngle, restAngle, maxSafeAngle, reps: initialReps, phase: "rest", maxAngle: 0, overStreak: 0 };
}

/**
 * Counts one repetition after the user reaches the goal and returns to rest.
 * Passing the safe limit is checked first, whatever the form, and spoils that rep.
 */
export function updateRepCounter(state, angle, { formOk = true } = {}) {
  if (!Number.isFinite(angle)) return { state, repCompleted: false, overLimit: false, overStarted: false };

  const overStreak = angle > state.maxSafeAngle ? state.overStreak + 1 : 0;
  const next = { ...state, overStreak, maxAngle: Math.max(state.maxAngle, angle) };
  const overLimit = overStreak >= OVER_LIMIT_READINGS;
  let repCompleted = false;

  if (overLimit) {
    next.phase = "void";
  } else if (state.phase === "void") {
    if (angle <= state.restAngle) next.phase = "rest";
  } else if (formOk && state.phase === "rest" && angle >= state.targetAngle) {
    next.phase = "reached";
  } else if (formOk && state.phase === "reached" && angle <= state.restAngle) {
    next.phase = "rest";
    next.reps += 1;
    next.maxAngle = 0;
    repCompleted = true;
  }
  return { state: next, repCompleted, overLimit, overStarted: overStreak === OVER_LIMIT_READINGS };
}
