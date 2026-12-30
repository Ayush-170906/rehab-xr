import { test } from "node:test";
import assert from "node:assert/strict";
import { ghostAngle, ghostShown } from "./ghost.js";

test("rises for 3 seconds and lowers for 3 seconds, never past the target", () => {
  assert.equal(ghostAngle(0, 120), 5);
  assert.equal(ghostAngle(3000, 120), 120);
  assert.equal(ghostAngle(6000, 120), 5);
  for (let ms = 0; ms <= 12000; ms += 100) assert.ok(ghostAngle(ms, 90) <= 90);
});

test("shown before the first rep, while the arm rests", () => {
  assert.equal(ghostShown({ reps: 0, value: 10, rest: 35, restingMs: 0 }), true);
});

test("hidden once the patient follows it", () => {
  assert.equal(ghostShown({ reps: 0, value: 51, rest: 35, restingMs: 0 }), false);
});

test("after a rep it returns only when the patient has rested 6 seconds", () => {
  assert.equal(ghostShown({ reps: 2, value: 10, rest: 35, restingMs: 3000 }), false);
  assert.equal(ghostShown({ reps: 2, value: 10, rest: 35, restingMs: 6000 }), true);
});
