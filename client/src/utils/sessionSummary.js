// Per-session bookkeeping for the patient view. Pure functions, so they are unit tested.

// Arm angles above this count as active movement.
export const ACTIVE_ANGLE = 30;

export function createSession() {
  return {
    startedAt: null,
    maxAngle: 0,
    activeFrames: 0,
    badFrames: 0,
    formErrors: 0,
    elbowBent: false,
    finished: false,
  };
}

// Records one tracked frame. Returns true when the elbow is bent during active movement,
// which pauses rep credit. Accuracy = share of active frames with an acceptable elbow.
export function recordFrame(session, { angle, elbowBent, now }) {
  if (session.startedAt === null) session.startedAt = now;
  session.maxAngle = Math.max(session.maxAngle, angle);
  const bent = Boolean(elbowBent) && angle > ACTIVE_ANGLE;
  if (angle > ACTIVE_ANGLE) {
    session.activeFrames += 1;
    if (bent) session.badFrames += 1;
  }
  if (bent && !session.elbowBent) session.formErrors += 1;
  session.elbowBent = bent;
  return bent;
}

export function summarize(session, reps, now) {
  const accuracy = session.activeFrames === 0
    ? 0
    : Math.round((100 * (session.activeFrames - session.badFrames)) / session.activeFrames);
  const durationSec = session.startedAt === null
    ? 0
    : Math.max(0, Math.round((now - session.startedAt) / 1000));
  return {
    reps,
    maxAngle: Math.round(session.maxAngle),
    accuracy,
    formErrors: session.formErrors,
    durationSec,
  };
}
