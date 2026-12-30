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
    badForm: false,
    overLimitCount: 0,
  };
}

// Records one tracked frame. Returns true for bad form during active movement,
// which pauses rep credit. Accuracy = share of active frames with an acceptable form.
export function recordFrame(session, { angle, badForm, now }) {
  if (session.startedAt === null) session.startedAt = now;
  session.maxAngle = Math.max(session.maxAngle, angle);
  const bent = Boolean(badForm) && angle > ACTIVE_ANGLE;
  if (angle > ACTIVE_ANGLE) {
    session.activeFrames += 1;
    if (bent) session.badFrames += 1;
  }
  if (bent && !session.badForm) session.formErrors += 1;
  session.badForm = bent;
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
    overLimitCount: session.overLimitCount,
    durationSec,
  };
}
