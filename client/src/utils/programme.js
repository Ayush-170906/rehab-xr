// A patient's programme: which exercises, on which days, and what is left today. The browser and
// the server both use it, so keep it free of browser code.
import { amount, completePlan, EXERCISES, isExercise } from "./exercises.js";
import { calendarDaysAgo } from "./redFlags.js";

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]; // as Date#getDay: 0 is Sunday
export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first, for showing
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const nameOf = (id) => EXERCISES[id]?.name ?? id;
export const daysText = (days) => (days.length === 7 ? "every day" : WEEK.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day]).join(", "));

// `stored`: what the patient record holds ({ order, days, paused, resumedAt }), or nothing for a
// record made before programmes, which keeps doing the exercise saved last, every day.
export function programmeFrom(stored, protocols) {
  const saved = new Map(protocols.filter((plan) => isExercise(plan.exercise)).map((plan) => [plan.exercise, plan]));
  const [latest] = [...saved.values()].sort((a, b) => new Date(b.updatedAt ?? 0) - new Date(a.updatedAt ?? 0));
  const order = stored?.order?.length ? stored.order : latest ? [latest.exercise] : [];
  return {
    exercises: order.filter((id) => saved.has(id)).map((id) => completePlan(saved.get(id))),
    days: stored?.days?.length ? [...stored.days] : ALL_DAYS,
    paused: Boolean(stored?.paused),
    ...(stored?.resumedAt && { resumedAt: stored.resumedAt }),
  };
}

const unique = (list) => new Set(list).size === list.length;

// { field: message }; empty when the programme is valid.
export function programmeErrors({ order, days, paused } = {}) {
  const errors = {};
  if (!Array.isArray(order) || !order.length || !order.every(isExercise) || !unique(order)) errors.order = "Choose at least one exercise, each one once.";
  if (!Array.isArray(days) || !days.length || !days.every((day) => ALL_DAYS.includes(day)) || !unique(days)) errors.days = "Choose at least one day.";
  if (typeof paused !== "boolean") errors.paused = "Paused must be true or false.";
  return errors;
}

// What the patient has left to do today. `sessions`: newest first. A session with no reps leaves
// the exercise still to do.
export function todayState(programme, sessions, now) {
  const today = sessions.filter((session) => !session.skipped && session.repsCompleted > 0 && calendarDaysAgo(session.createdAt, now) === 0);
  const items = programme.exercises.map((plan) => ({
    plan,
    session: today.find((session) => session.exercise === plan.exercise && (session.side ?? plan.side) === plan.side) ?? null,
  }));
  const left = items.filter((item) => !item.session);
  const rest = !programme.days.includes(new Date(now).getDay());
  const status = programme.paused ? "paused" : items.length && !left.length ? "done" : rest ? "rest" : "next";
  return { status, items, next: left[0]?.plan ?? null, done: items.length - left.length };
}

// The pain after one exercise is the pain before the next one of the same day.
export function painCarried(sessions, now) {
  const [latest] = sessions;
  if (!latest || latest.skipped || calendarDaysAgo(latest.createdAt, now) !== 0) return undefined;
  return latest.painAfter;
}

// The same, in a few words for the therapist's list.
export function stateText({ status, done, items }) {
  if (status === "paused") return "Paused";
  if (status === "rest" && !done) return "Rest day";
  return `${done} of ${items.length} done today`;
}

export function nextExerciseDay(days, now) {
  for (let ahead = 1; ahead <= 7; ahead += 1) {
    const date = new Date(now);
    date.setDate(date.getDate() + ahead);
    if (days.includes(date.getDay())) return ahead === 1 ? "tomorrow" : `on ${date.toLocaleDateString("en-GB", { weekday: "long" })}`;
  }
  return null;
}

const PLAN_FIELDS = ["side", "targetAngle", "maxSafeAngle", "targetReps", "holdSec"];

export const planChanged = (before, after) => !before || PLAN_FIELDS.some((field) => before[field] !== after[field]);

// One line of the change history.
export function changeText({ kind, exercise, before, after }) {
  if (kind === "paused") return after ? "Plan paused" : "Plan resumed";
  if (kind === "days") return `Exercise days: ${daysText(after)} (was ${daysText(before)})`;
  if (kind === "order") {
    const added = after.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !after.includes(id));
    const parts = [
      added.length && `Added ${added.map(nameOf).join(", ")}`,
      removed.length && `Removed ${removed.map(nameOf).join(", ")}`,
    ].filter(Boolean);
    return parts.length ? parts.join(". ") : `New order: ${after.map(nameOf).join(", ")}`;
  }
  const limited = EXERCISES[exercise]?.limited;
  const show = (field, value) => (field === "holdSec" ? `${value ?? 0} s` : field === "side" || field === "targetReps" ? value : amount(exercise, value));
  const labels = { side: EXERCISES[exercise]?.part ?? "arm", targetAngle: "target", maxSafeAngle: "safe limit", targetReps: "reps", holdSec: "hold" };
  if (!before) {
    const limit = limited ? `, safe limit ${show("maxSafeAngle", after.maxSafeAngle)}` : "";
    const hold = after.holdSec ? `, hold ${after.holdSec} s` : "";
    return `${nameOf(exercise)} added: ${after.side} ${labels.side}, target ${show("targetAngle", after.targetAngle)}${limit}, ${after.targetReps} reps${hold}`;
  }
  const changed = PLAN_FIELDS
    .filter((field) => before[field] !== after[field] && (field !== "maxSafeAngle" || limited))
    .map((field) => `${labels[field]} ${show(field, before[field])} to ${show(field, after[field])}`);
  return `${nameOf(exercise)}: ${changed.join(", ")}`;
}
