import { test } from "node:test";
import assert from "node:assert/strict";
import { advice } from "./advice.js";

const good = { exercise: "shoulder-flexion", reps: 8, formErrors: 0, overLimitCount: 0, maxSafeAngle: 135, endedEarly: false };

test("the safe limit comes first", () => {
  assert.equal(advice({ ...good, overLimitCount: 2, formErrors: 8, endedEarly: true }), "Stay below 135°. You passed it 2 times.");
  assert.equal(advice({ ...good, overLimitCount: 1 }), "Stay below 135°. You passed it 1 time.");
});

test("then form, when it paused at least every other rep", () => {
  assert.equal(advice({ ...good, formErrors: 4, endedEarly: true }), "Next time, keep your elbow straight.");
  assert.equal(advice({ ...good, exercise: "elbow-flexion", formErrors: 4 }), "Next time, keep your upper arm still.");
  assert.equal(advice({ ...good, formErrors: 3 }), "Smooth and steady. Keep going like this.");
});

test("stopping early is met without blame", () => {
  assert.equal(advice({ ...good, reps: 3, endedEarly: true }), "Rest, then carry on when you feel ready.");
});
