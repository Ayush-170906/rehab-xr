// What the patient reads about their own progress: at most two short, encouraging sentences.
// A lower reach is for the therapist, not for this screen.
import { amount } from "./exercises.js";
import { calendarDaysAgo } from "./redFlags.js";

const GAIN = 5; // degrees or percent; less than this isn't worth a line
const AWAY = 3; // days

// `sessions`: newest first, every exercise. `plan`: today's exercise and side.
export function patientProgress(sessions, { exercise, side }, now) {
  const done = sessions.filter((session) => !session.skipped);
  if (!done.length) return ["This is your first session."];

  const same = done.filter((session) => session.exercise === exercise && session.side === side)
    .map((session) => ({ ...session, ago: calendarDaysAgo(session.createdAt, now) }));
  const best = (list) => Math.max(...list.filter((session) => !session.overLimitCount).map((session) => Math.round(session.maxAngle)));
  const week = same.filter((session) => session.ago < 7);
  const top = best(week);
  const gain = top - best(same.filter((session) => session.ago >= 7 && session.ago < 14));

  const lines = [];
  const away = calendarDaysAgo(done[0].createdAt, now);
  if (away >= AWAY) lines.push(`Welcome back. Your last session was ${away} days ago.`);
  if (week.length) {
    const count = `${week.length} ${week.length === 1 ? "session" : "sessions"}`;
    lines.push(Number.isFinite(top) ? `This week: ${count}, best ${amount(exercise, top)}.` : `This week: ${count}.`);
  }
  if (Number.isFinite(gain) && gain >= GAIN) lines.push(`That is ${amount(exercise, gain)} more than the week before.`);
  return lines.slice(0, 2);
}
