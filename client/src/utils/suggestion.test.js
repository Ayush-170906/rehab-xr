import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestedTarget } from "./suggestion.js";

const plan = { targetAngle: 120, targetReps: 8, maxSafeAngle: 135 };
const good = { accuracy: 95, endedEarly: false, repsCompleted: 8 };

test("two good sessions suggest 5 degrees more", () => {
  assert.equal(suggestedTarget([good, good], plan), 125);
});

test("one good session, or a weak one, suggests nothing", () => {
  assert.equal(suggestedTarget([good], plan), null);
  assert.equal(suggestedTarget([good, { ...good, accuracy: 80 }], plan), null);
});

test("a session stopped well short does not count", () => {
  assert.equal(suggestedTarget([{ ...good, endedEarly: true, repsCompleted: 5 }, good], plan), null);
  assert.equal(suggestedTarget([{ ...good, endedEarly: true, repsCompleted: 8 }, good], plan), 125);
});

test("never above the safe limit", () => {
  assert.equal(suggestedTarget([good, good], { ...plan, maxSafeAngle: 122 }), 122);
  assert.equal(suggestedTarget([good, good], { ...plan, maxSafeAngle: 120 }), null);
});
