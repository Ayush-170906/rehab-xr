// The best reach to show on the arc. Sessions that passed the safe limit don't count, so the
// mark never rewards an unsafe movement.
export function personalBest(sessions, { exercise, side, maxSafeAngle }) {
  const reaches = sessions
    .filter((session) => session.exercise === exercise && session.side === side && !session.skipped && !session.overLimitCount)
    .map((session) => session.maxAngle);
  return reaches.length ? Math.min(maxSafeAngle, Math.max(...reaches)) : null;
}
