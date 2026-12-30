const RAISE_STEP = 5;
const GOOD_ACCURACY = 90;
const ENOUGH_REPS = 0.9;

// A higher target to show after two good sessions (newest first), or null. Never above the safe limit.
export function suggestedTarget(sessions, { targetAngle, targetReps, maxSafeAngle }) {
  const good = (session) => (
    session.accuracy >= GOOD_ACCURACY
    && (!session.endedEarly || session.repsCompleted >= ENOUGH_REPS * targetReps)
  );
  const lastTwo = sessions.slice(0, 2);
  const next = Math.min(maxSafeAngle, targetAngle + RAISE_STEP);
  return lastTwo.length === 2 && lastTwo.every(good) && next > targetAngle ? next : null;
}
