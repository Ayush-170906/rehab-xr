// The three key numbers on a patient's page. Null means there is nothing to show yet.
import { calendarDaysAgo } from "./redFlags.js";

const RECENT = 12; // the same sessions the chart shows

// `sessions`: newest first, every exercise.
export function progress(sessions, { exercise, side }, now) {
  const done = sessions.filter((session) => !session.skipped);
  const chosen = done.filter((session) => session.exercise === exercise && session.side === side).slice(0, RECENT);
  const scored = chosen.filter((session) => session.accuracy != null); // a hand has no form score
  return {
    current: chosen.length ? Math.round(chosen[0].maxAngle) : null,
    averageForm: scored.length ? Math.round(scored.reduce((sum, session) => sum + session.accuracy, 0) / scored.length) : null,
    thisWeek: done.length ? done.filter((session) => calendarDaysAgo(session.createdAt, now) < 7).length : null,
  };
}
