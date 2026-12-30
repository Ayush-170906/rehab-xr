import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_DAYS, changeText, nextExerciseDay, painCarried, programmeErrors, programmeFrom, stateText, todayState } from "./programme.js";
import { redFlags } from "./redFlags.js";

const now = new Date(2027, 0, 15, 10); // a Friday
const at = (daysAgo, hour = 10) => new Date(2027, 0, 15 - daysAgo, hour);
const plan = (exercise, extra) => ({ exercise, side: "right", targetAngle: 90, targetReps: 8, ...extra });
const session = (daysAgo, extra) => ({
  exercise: "shoulder-flexion", side: "right", maxAngle: 100, repsCompleted: 8, overLimitCount: 0,
  painBefore: 3, painAfter: 3, createdAt: at(daysAgo), ...extra,
});
const programme = (extra) => ({
  exercises: [plan("shoulder-flexion"), plan("elbow-flexion")], days: ALL_DAYS, paused: false, ...extra,
});

test("a record without a programme keeps the exercise saved last, every day", () => {
  const protocols = [plan("elbow-flexion", { updatedAt: at(1) }), plan("shoulder-flexion", { updatedAt: at(3) })];
  const found = programmeFrom(undefined, protocols);
  assert.deepEqual(found.exercises.map((p) => p.exercise), ["elbow-flexion"]);
  assert.deepEqual(found.days, ALL_DAYS);
  assert.equal(found.paused, false);
  assert.deepEqual(programmeFrom(undefined, []).exercises, []);
});

test("the stored order is kept, and an exercise without a saved plan is left out", () => {
  const found = programmeFrom({ order: ["hand-grip", "elbow-flexion", "shoulder-flexion"], days: [1], paused: true }, [plan("shoulder-flexion"), plan("elbow-flexion")]);
  assert.deepEqual(found.exercises.map((p) => p.exercise), ["elbow-flexion", "shoulder-flexion"]);
  assert.deepEqual([found.days, found.paused], [[1], true]);
});

test("a programme needs known exercises once each, a day and a yes or no for paused", () => {
  assert.deepEqual(programmeErrors({ order: ["elbow-flexion"], days: [1, 3], paused: false }), {});
  for (const order of [[], ["x"], ["elbow-flexion", "elbow-flexion"], "elbow-flexion"]) {
    assert.ok(programmeErrors({ order, days: [1], paused: false }).order, JSON.stringify(order));
  }
  for (const days of [[], [7], [-1], ["1"], [1, 1]]) assert.ok(programmeErrors({ order: ["elbow-flexion"], days, paused: false }).days, JSON.stringify(days));
  assert.ok(programmeErrors({ order: ["elbow-flexion"], days: [1], paused: "no" }).paused);
  assert.equal(Object.keys(programmeErrors(undefined)).length, 3);
});

test("today: what is done, what is next", () => {
  const state = todayState(programme(), [session(0), session(1, { exercise: "elbow-flexion" })], now);
  assert.equal(state.status, "next");
  assert.equal(state.next.exercise, "elbow-flexion");
  assert.equal(stateText(state), "1 of 2 done today");
  const all = todayState(programme(), [session(0), session(0, { exercise: "elbow-flexion" })], now);
  assert.equal(all.status, "done");
  assert.equal(all.next, null);
});

test("no reps, a skipped day or the other arm leave the exercise to do", () => {
  for (const extra of [{ repsCompleted: 0 }, { skipped: true }, { side: "left" }]) {
    assert.equal(todayState(programme(), [session(0, extra)], now).done, 0, JSON.stringify(extra));
  }
});

test("pain is carried from the last session of today, not from a skip or yesterday", () => {
  assert.equal(painCarried([session(0, { painAfter: 6 }), session(0, { painAfter: 2 })], now), 6);
  assert.equal(painCarried([session(0, { skipped: true, painAfter: 6 })], now), undefined);
  assert.equal(painCarried([session(1)], now), undefined);
  assert.equal(painCarried([], now), undefined);
});

test("a rest day and a pause", () => {
  const rest = todayState(programme({ days: [1] }), [], now);
  assert.equal(rest.status, "rest");
  assert.equal(stateText(rest), "Rest day");
  assert.equal(rest.next.exercise, "shoulder-flexion");
  assert.equal(stateText(todayState(programme({ paused: true }), [], now)), "Paused");
  assert.equal(nextExerciseDay([1], now), "on Monday");
  assert.equal(nextExerciseDay([6], now), "tomorrow");
  assert.equal(nextExerciseDay(ALL_DAYS, now), "tomorrow");
});

test("changes read as sentences", () => {
  const before = plan("elbow-flexion", { maxSafeAngle: 120 });
  assert.equal(changeText({ kind: "plan", exercise: "elbow-flexion", before, after: { ...before, targetAngle: 95, targetReps: 10 } }), "Bend elbow: target 90° to 95°, reps 8 to 10");
  assert.equal(changeText({ kind: "plan", exercise: "elbow-flexion", before: null, after: before }), "Bend elbow added: right arm, target 90°, safe limit 120°, 8 reps");
  assert.equal(changeText({ kind: "order", before: ["elbow-flexion", "hand-grip"], after: ["hand-grip"] }), "Removed Bend elbow");
  assert.equal(changeText({ kind: "order", before: ["elbow-flexion", "hand-grip"], after: ["hand-grip", "elbow-flexion"] }), "New order: Open and close hand, Bend elbow");
  assert.equal(changeText({ kind: "days", before: ALL_DAYS, after: [5, 1] }), "Exercise days: Mon, Fri (was every day)");
  assert.equal(changeText({ kind: "paused", before: false, after: true }), "Plan paused");
});

test("a review clears what was seen, not what was saved after it", () => {
  const bad = session(0, { painAfter: 8, createdAt: at(0, 8) });
  const review = { upTo: bad.createdAt, at: at(0, 9) };
  assert.deepEqual(redFlags([bad], now, { review }), []);
  const newer = session(0, { exercise: "elbow-flexion", painAfter: 9, createdAt: at(0, 9) });
  assert.deepEqual(redFlags([newer, bad], now, { review }).map((flag) => flag.text), ["Pain rose from 3 to 9 today"]);
});

test("missed days are exercise days, and none while paused", () => {
  const rules = (options, ago = 7) => redFlags([session(ago)], now, options).map((flag) => flag.rule);
  assert.deepEqual(rules({ days: [1, 5] }), []); // Monday and today: two exercise days
  assert.deepEqual(rules({ days: [1, 3, 5] }), ["missed"]);
  assert.deepEqual(rules({ paused: true }), []);
  assert.deepEqual(rules({ resumedAt: at(2) }), []);
  assert.deepEqual(rules({ resumedAt: at(3) }), ["missed"]);
  assert.deepEqual(rules({ review: { upTo: at(7), at: at(1) } }), []);
});
