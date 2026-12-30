// What the one-page report and the dashboard chart show, from saved sessions (newest first).
import { progress } from "./progress.js";
import { redFlags, shortDate } from "./redFlags.js";

const ROWS = 10;
const CHART_POINTS = 12;

// The chart of one exercise and arm, oldest first.
export const chartRows = (sessions, { exercise, side }) => sessions
  .filter((session) => !session.skipped && session.exercise === exercise && session.side === side)
  .slice(0, CHART_POINTS)
  .reverse()
  .map((session, index) => ({
    key: index,
    date: shortDate(session.createdAt),
    reach: Math.round(session.maxAngle),
    target: session.targetAngle,
    limit: session.maxSafeAngle,
    sample: Boolean(session.sample),
  }));

// The table and chart cover the last 10 records; alerts and key numbers match the dashboard.
// `schedule` ({ days, paused, resumedAt }) affects only the missed-days reminder.
export function reportData(sessions, plan, now, schedule) {
  const rows = sessions.slice(0, ROWS);
  return {
    rows,
    from: rows.at(-1)?.createdAt ?? null,
    to: rows[0]?.createdAt ?? null,
    flags: redFlags(sessions, now, schedule),
    numbers: progress(sessions, plan, now),
    chart: chartRows(rows, plan),
  };
}
