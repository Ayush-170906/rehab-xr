// Which sessions can be played, and which two can be compared.
import { EXERCISES } from "./exercises.js";

// A saved replay, or a sample session's made-up movement. A hand's points are never stored.
export const canReplay = (session) => !session.skipped && EXERCISES[session.exercise]?.part !== "hand" && Boolean(session.sample || session.hasReplay);

export const sessionKey = (session) => session._id ?? `${session.createdAt}-${session.exercise}`;

// Each exercise and arm with at least two movements to play, the one done last first.
// `sessions`: newest first, and so are the ones in each group.
export function comparisons(sessions) {
  const groups = new Map();
  for (const session of sessions.filter(canReplay)) {
    const key = `${session.exercise}|${session.side}`;
    if (!groups.has(key)) groups.set(key, { key, exercise: session.exercise, side: session.side, sessions: [] });
    groups.get(key).sessions.push(session);
  }
  return [...groups.values()].filter((group) => group.sessions.length > 1);
}
