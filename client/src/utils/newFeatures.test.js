import { test } from "node:test";
import assert from "node:assert/strict";
import { canReplay, comparisons } from "./compare.js";
import { completePlan, EXERCISES, planErrors } from "./exercises.js";
import { createExerciseSession, stepExerciseSession } from "./exerciseSession.js";
import { ghostAngle, rise } from "./ghost.js";
import { mockFrame } from "./mockFrame.js";
import { mockHand } from "./mockHand.js";
import { createPositionTracker, stabilizePosition } from "./positionGuide.js";
import { changeText } from "./programme.js";
import { createRangeCheck } from "./rangeCheck.js";

const plan = completePlan({ exercise: "shoulder-flexion", targetAngle: 90, holdSec: 3 });

// Stays at each value for the given time, 100 ms at a time; returns what was shown and said.
function play(session, parts) {
  const shown = [];
  let now = 0;
  for (const [value, ms] of parts) {
    for (let t = 0; t < ms; t += 100, now += 100) shown.push(stepExerciseSession(session, { angle: value, elbowAngle: 180, tilt: 0 }, now));
  }
  return shown;
}

test("a rep with a hold counts only after staying at the top", () => {
  const touched = createExerciseSession(plan);
  play(touched, [[10, 2000], [95, 1500], [10, 2000]]);
  assert.equal(touched.counter.reps, 0);
  const held = createExerciseSession(plan);
  const shown = play(held, [[10, 2000], [95, 4000], [10, 2000]]);
  assert.equal(held.counter.reps, 1);
  const messages = new Set(shown.map((step) => step.message));
  for (const expected of ["Hold it there: 3", "Hold it there: 1", "Good. Now lower slowly"]) assert.ok(messages.has(expected), expected);
  assert.deepEqual(shown.map((step) => step.cue).filter(Boolean), ["Hold", "Good. Now lower slowly", "Rep 1"]);
});

test("a small wobble keeps the hold, dropping away starts it again", () => {
  const wobble = createExerciseSession(plan);
  play(wobble, [[10, 2000], [95, 1500], [88, 500], [95, 2000], [10, 2000]]);
  assert.equal(wobble.counter.reps, 1);
  const dropped = createExerciseSession(plan);
  play(dropped, [[10, 2000], [95, 2000], [50, 1000], [95, 2000], [10, 2000]]);
  assert.equal(dropped.counter.reps, 0);
});

test("a hold is 0 to 10 whole seconds, none unless asked, and never in the range check", () => {
  assert.equal("holdSec" in completePlan({ exercise: "shoulder-flexion" }), false);
  assert.equal("holdSec" in completePlan({ exercise: "shoulder-flexion", holdSec: 0 }), false);
  for (const holdSec of [11, -1, 2.5, "3"]) assert.ok(planErrors({ ...plan, holdSec }).holdSec, String(holdSec));
  assert.deepEqual(planErrors(plan), {});
  assert.equal(createRangeCheck(plan).engine.plan.holdSec, 0);
});

test("a changed hold reads as a sentence", () => {
  const before = completePlan({ exercise: "shoulder-flexion", targetAngle: 90 });
  assert.equal(changeText({ kind: "plan", exercise: "shoulder-flexion", before, after: plan }), "Raise arm forward: hold 0 s to 3 s");
});

test("the pretend and demonstrating arm stays at the top for the hold", () => {
  assert.equal(rise(3000, 3000), 1);
  assert.equal(rise(5900, 3000), 1);
  assert.equal(rise(9000, 3000), 0);
  assert.equal(ghostAngle(4500, 90, 3000), 90);
});

// The body outline is drawn from the pretend patient at rest, so that pose must be accepted.
test("whoever fills the body outline is in the right place, for every exercise", () => {
  for (const exercise of Object.keys(EXERCISES)) {
    for (const side of ["left", "right"]) {
      const each = completePlan({ exercise, side });
      const { part, stand, needsWrist } = EXERCISES[exercise];
      const frame = part === "hand" ? mockHand(each, 80) : mockFrame(each, 0);
      const tracker = createPositionTracker();
      stabilizePosition(frame, side, 0, tracker, stand, needsWrist, each);
      assert.equal(stabilizePosition(frame, side, 1000, tracker, stand, needsWrist, each).key, "perfect", `${exercise} ${side}`);
    }
  }
});

test("two sessions of the same exercise and arm can be compared, newest first", () => {
  const done = (day, extra) => ({ _id: `s${day}`, exercise: "shoulder-flexion", side: "right", sample: true, createdAt: new Date(2027, 0, day), ...extra });
  const groups = comparisons([done(9), done(7), done(5, { side: "left" }), done(3, { skipped: true }), done(1, { sample: false, hasReplay: false })]);
  assert.deepEqual(groups.map((group) => [group.exercise, group.side, group.sessions.map((session) => session._id)]), [["shoulder-flexion", "right", ["s9", "s7"]]]);
  assert.equal(canReplay(done(1, { exercise: "hand-grip" })), false);
  assert.equal(canReplay(done(1, { sample: false, hasReplay: true })), true);
});
