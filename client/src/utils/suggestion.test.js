import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestedTarget } from "./suggestion.js";

const plan = { exercise: "shoulder-flexion", side: "right", targetAngle: 120, targetReps: 8, maxSafeAngle: 135 };
const now = new Date(2027, 0, 15, 10);
const good = {
  ...plan, maxAngle: 122, accuracy: 95, endedEarly: false, repsCompleted: 8, painBefore: 3, painAfter: 3,
  createdAt: new Date(2027, 0, 14, 10),
};
const suggest = (sessions, changes) => suggestedTarget(sessions, { ...plan, ...changes }, now);

test("two good sessions suggest 5 degrees more", () => {
  assert.equal(suggest([good, good]), 125);
});

test("one good session, or a weak one, suggests nothing", () => {
  assert.equal(suggest([good]), null);
  assert.equal(suggest([good, { ...good, accuracy: 80 }]), null);
});

test("a session stopped well short does not count", () => {
  assert.equal(suggest([{ ...good, endedEarly: true, repsCompleted: 5 }, good]), null);
  assert.equal(suggest([{ ...good, endedEarly: true, repsCompleted: 8 }, good]), 125);
});

test("never above the safe limit", () => {
  assert.equal(suggest([good, good], { maxSafeAngle: 122 }), 122);
  assert.equal(suggest([good, good], { maxSafeAngle: 120 }), null);
});

test("only sessions at the current target, exercise and arm count", () => {
  assert.equal(suggest([good, { ...good, targetAngle: 110 }]), null);
  assert.equal(suggest([good, { ...good, side: "left" }]), null);
  assert.equal(suggest([good, { ...good, exercise: "shoulder-abduction" }]), null);
  // Another exercise in between doesn't get in the way.
  assert.equal(suggest([good, { ...good, exercise: "elbow-flexion" }, good]), 125);
});

test("a skipped day is not a session", () => {
  const skip = { exercise: "shoulder-flexion", skipped: true, painBefore: 8, createdAt: new Date(2027, 0, 10) };
  assert.equal(suggest([good, skip]), null);
});

test("nothing is suggested while there is a red flag", () => {
  assert.equal(suggest([{ ...good, painBefore: 2, painAfter: 7 }, good]), null);
});
