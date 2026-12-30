import { test } from "node:test";
import assert from "node:assert/strict";
import { progress } from "./progress.js";

const plan = { exercise: "shoulder-flexion", side: "right" };
const now = new Date(2027, 0, 15, 10);
const session = (daysAgo, extra) => ({
  exercise: "shoulder-flexion", side: "right", maxAngle: 100, accuracy: 90,
  createdAt: new Date(2027, 0, 15 - daysAgo, 10), ...extra,
});
const skip = { exercise: "shoulder-flexion", side: "right", skipped: true, createdAt: now };

test("current reach and average form use the chosen exercise and arm", () => {
  const sessions = [
    session(1, { maxAngle: 118.6, accuracy: 95 }),
    session(2, { side: "left", maxAngle: 150, accuracy: 10 }),
    session(3, { exercise: "elbow-flexion", maxAngle: 140, accuracy: 10 }),
    session(4, { accuracy: 86 }),
  ];
  assert.deepEqual(progress(sessions, plan, now), { range: null, current: 119, averageForm: 91, thisWeek: 4 });
});

test("the average looks at the latest 12", () => {
  const sessions = [...Array(12).fill(session(1)), session(2, { accuracy: 0 })];
  assert.equal(progress(sessions, plan, now).averageForm, 90);
});

test("the week is the last 7 calendar days, every exercise", () => {
  const sessions = [session(0, { exercise: "elbow-flexion" }), session(6), session(7)];
  assert.equal(progress(sessions, plan, now).thisWeek, 2);
  assert.equal(progress([session(30)], plan, now).thisWeek, 0);
});

test("skipped days never count", () => {
  assert.deepEqual(progress([skip, session(1)], plan, now), { range: null, current: 100, averageForm: 90, thisWeek: 1 });
});

test("no sessions gives nothing, not zero", () => {
  assert.deepEqual(progress([skip], plan, now), { range: null, current: null, averageForm: null, thisWeek: null });
});
