import { test } from "node:test";
import assert from "node:assert/strict";
import { personalBest } from "./personalBest.js";

const plan = { exercise: "shoulder-flexion", side: "right", maxSafeAngle: 135 };
const session = (maxAngle, extra) => ({ exercise: "shoulder-flexion", side: "right", maxAngle, overLimitCount: 0, ...extra });

test("the highest reach for the same exercise and arm", () => {
  assert.equal(personalBest([session(100), session(118), session(90)], plan), 118);
  assert.equal(personalBest([session(100), session(130, { side: "left" }), session(130, { exercise: "elbow-flexion" })], plan), 100);
});

test("a session that passed the safe limit is ignored", () => {
  assert.equal(personalBest([session(110), session(150, { overLimitCount: 1 })], plan), 110);
});

test("a skipped day is not a reach", () => {
  assert.equal(personalBest([session(110), session(undefined, { skipped: true })], plan), 110);
});

test("never above the current safe limit", () => {
  assert.equal(personalBest([session(150)], plan), 135);
});

test("no sessions means no mark", () => {
  assert.equal(personalBest([], plan), null);
  assert.equal(personalBest([session(150, { overLimitCount: 2 })], plan), null);
});
