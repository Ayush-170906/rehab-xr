import test from "node:test";
import assert from "node:assert/strict";
import { createRangeCheck, stepRangeCheck } from "./rangeCheck.js";
import { completePlan } from "./exercises.js";
import { progress } from "./progress.js";

const arm = completePlan({ exercise: "shoulder-flexion", side: "right", targetAngle: 120, maxSafeAngle: 135 });

// Holds each angle long enough for the smoothing to follow. Returns every step.
function play(check, angles, { elbow = () => 175 } = {}) {
  const steps = [];
  let now = 0;
  for (const [index, angle] of angles.entries()) {
    for (let i = 0; i < 30; i++) {
      now += 100;
      steps.push(stepRangeCheck(check, { angle, elbowAngle: elbow(index) }, now));
    }
  }
  return steps;
}

test("the best of three reaches is today's range", () => {
  const check = createRangeCheck(arm);
  const steps = play(check, [10, 80, 10, 96, 10, 90, 10]);
  const last = steps.at(-1);
  assert.equal(last.done, true);
  assert.equal(last.reaches, 3);
  assert.equal(last.best, 96);
  assert.equal(last.message, "Your best today is 96°. Now the exercise.");
  assert.ok(steps.every((step) => step.finishedNow === false), "a range check never finishes the session");
  assert.equal(steps.filter((step) => step.cue === last.message).length, 1);
});

test("a small wobble is not a reach", () => {
  assert.equal(play(createRangeCheck(arm), [10, 40, 10, 45, 10]).at(-1).reaches, 0);
});

test("a reach with bad form is not counted", () => {
  const check = createRangeCheck(arm);
  const last = play(check, [10, 150, 10], { elbow: (index) => (index === 1 ? 100 : 175) }).at(-1);
  assert.equal(last.reaches, 0);
  assert.equal(last.best, null);
});

test("passing the safe limit warns, and that reach is not counted", () => {
  const check = createRangeCheck(arm);
  const steps = play(check, [10, 150, 10, 90, 10]);
  assert.ok(steps.some((step) => step.tone === "over" && step.message === "Lower your arm"));
  assert.equal(steps.at(-1).reaches, 1);
  assert.equal(steps.at(-1).best, 90);
  assert.equal(check.engine.stats.overLimitCount, 1);
});

test("a hand can be checked too", () => {
  const check = createRangeCheck(completePlan({ exercise: "hand-grip", side: "left" }));
  const last = play(check, [10, 60, 10, 75, 10, 70, 10]).at(-1);
  assert.equal(last.best, 75);
  assert.equal(last.message, "Your best today is 75%. Now the exercise.");
});

test("the latest range check is reported for the chosen exercise and arm", () => {
  const session = (startingRange, createdAt, extra = {}) => ({ exercise: "shoulder-flexion", side: "right", maxAngle: 100, accuracy: 90, startingRange, createdAt, ...extra });
  const sessions = [session(undefined, "2026-12-30"), session(96, "2026-12-28"), session(80, "2026-12-26"), session(60, "2026-12-29", { side: "left" })];
  const chosen = { exercise: "shoulder-flexion", side: "right" };
  assert.deepEqual(progress(sessions, chosen, new Date("2026-12-30")).range, { value: 96, date: "2026-12-28" });
  assert.equal(progress([], chosen, new Date("2026-12-30")).range, null);
});
