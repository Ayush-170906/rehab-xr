// Who needs the therapist, from saved sessions. The thresholds are starting values proposed by
// the team, not clinical guidance (PRD section 8).
import { amount } from "./exercises.js";

export const HIGH_PAIN = 7;
const PAIN_RISE = 3;
const RANGE_DROP = 10; // degrees under the average of the earlier sessions
const EARLIER = 3;
const MISSED_DAYS = 3;
const DAY = 86400000;

const midnight = (date) => new Date(date).setHours(0, 0, 0, 0);
export const calendarDaysAgo = (date, now) => Math.round((midnight(now) - midnight(date)) / DAY);
export const shortDate = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function painWorse(before, after) {
  if (typeof after !== "number") return false;
  return after >= HIGH_PAIN || (typeof before === "number" && after - before >= PAIN_RISE);
}

// Degrees under the average of the three sessions before this one, or 0.
function rangeDrop(session, older) {
  const earlier = older
    .filter((other) => !other.skipped && other.exercise === session.exercise && other.side === session.side)
    .slice(0, EARLIER);
  if (earlier.length < EARLIER) return 0;
  return earlier.reduce((sum, other) => sum + other.maxAngle, 0) / EARLIER - session.maxAngle;
}

// `sessions`: newest first, every exercise. Every record of the latest day is looked at, so a
// later, easier exercise can't hide a bad one.
export function redFlags(sessions, now) {
  const flags = [];
  const red = (rule, text) => flags.push({ level: "red", rule, text });

  if (sessions.length) {
    const ago = calendarDaysAgo(sessions[0].createdAt, now);
    const when = ago === 0 ? "today" : ago === 1 ? "yesterday" : `on ${shortDate(sessions[0].createdAt)}`;
    const latest = sessions.filter((session) => calendarDaysAgo(session.createdAt, now) === ago);
    const done = latest.filter((session) => !session.skipped);

    const sore = done.find((session) => painWorse(session.painBefore, session.painAfter));
    if (sore) {
      const rose = typeof sore.painBefore === "number" && sore.painAfter - sore.painBefore >= PAIN_RISE;
      red("pain", rose
        ? `Pain rose from ${sore.painBefore} to ${sore.painAfter} ${when}`
        : `Pain was ${sore.painAfter} after exercise ${when}`);
    }
    const skip = latest.find((session) => session.skipped);
    if (skip) red("skipped", `Skipped ${when}, pain ${skip.painBefore}`);
    const over = done.reduce((sum, session) => sum + (session.overLimitCount ?? 0), 0);
    if (over) red("limit", `Passed the safe limit ${over} ${over === 1 ? "time" : "times"} ${when}`);
    for (const session of done) {
      const drop = rangeDrop(session, sessions.slice(sessions.indexOf(session) + 1));
      if (drop >= RANGE_DROP) {
        red("range", `Best reach ${amount(session.exercise, session.maxAngle)}, ${amount(session.exercise, drop)} below the last ${EARLIER} sessions, ${when}`);
        break;
      }
    }
  }

  const last = sessions.find((session) => !session.skipped);
  const idle = last ? calendarDaysAgo(last.createdAt, now) : 0;
  if (idle >= MISSED_DAYS) flags.push({ level: "reminder", rule: "missed", text: `No session for ${idle} days` });
  return flags;
}
