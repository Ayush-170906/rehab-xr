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

export function createRepCounter({ targetAngle = 120, restAngle = 35, initialReps = 0 } = {}) {
  return { targetAngle, restAngle, reps: initialReps, phase: "rest", maxAngle: 0 };
}

/** Counts one repetition after the user reaches the goal and returns to rest. */
export function updateRepCounter(state, angle) {
  if (!Number.isFinite(angle)) return { state, repCompleted: false };

  const maxAngle = Math.max(state.maxAngle, angle);
  if (state.phase === "rest" && angle >= state.targetAngle) {
    return { state: { ...state, phase: "reached", maxAngle }, repCompleted: false };
  }
  if (state.phase === "reached" && angle <= state.restAngle) {
    return {
      state: { ...state, phase: "rest", reps: state.reps + 1, maxAngle: 0 },
      repCompleted: true,
    };
  }
  return { state: { ...state, maxAngle }, repCompleted: false };
}
