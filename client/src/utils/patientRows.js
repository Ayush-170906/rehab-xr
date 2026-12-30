// The therapist's list: who needs attention, and why.
import { amount, EXERCISES } from "./exercises.js";
import { stateText, todayState } from "./programme.js";
import { calendarDaysAgo, redFlags } from "./redFlags.js";

// What a patient's record says about which alerts still count.
export const alertOptions = ({ review, programme }) => ({ review, days: programme?.days, paused: programme?.paused, resumedAt: programme?.resumedAt });

const GAIN = 5; // degrees; a smaller change over a week isn't worth a line

// One line for a patient with nothing flagged.
function progressLine(sessions) {
  const [latest, ...older] = sessions.filter((session) => !session.skipped);
  if (!latest) return "No sessions yet";
  const reach = Math.round(latest.maxAngle);
  const before = older.find((session) => session.exercise === latest.exercise && session.side === latest.side
    && calendarDaysAgo(session.createdAt, latest.createdAt) >= 7);
  const gain = before ? reach - Math.round(before.maxAngle) : 0;
  if (gain >= GAIN) return `Reached ${amount(latest.exercise, reach)}, ${amount(latest.exercise, gain)} more than a week earlier`;
  const reached = `Reached ${amount(latest.exercise, reach)}`;
  return EXERCISES[latest.exercise]?.limited !== false && latest.maxSafeAngle > reach ? `${reached}, under the ${amount(latest.exercise, latest.maxSafeAngle)} limit` : reached;
}

// 0 red flag, 1 couldn't load, 2 reminder only, 3 on track.
const rank = ({ flags, needsAttention }) => {
  if (flags.some((flag) => flag.level === "red")) return 0;
  if (!needsAttention) return 3;
  return flags.length ? 2 : 1;
};

// `sessionsById`: newest first per patient, or null where loading failed.
export function patientRows(patients, sessionsById, now) {
  return patients.map((patient) => {
    const sessions = sessionsById[patient.patientId];
    if (!sessions) return { patient, flags: [], reason: "Couldn't load sessions", needsAttention: true };
    const flags = redFlags(sessions, now, alertOptions(patient));
    const today = patient.programme?.exercises?.length ? stateText(todayState(patient.programme, sessions, now)) : null;
    return { patient, flags, today, reason: flags[0]?.text ?? progressLine(sessions), needsAttention: flags.length > 0 };
  }).sort((a, b) => rank(a) - rank(b) || b.flags.length - a.flags.length);
}
