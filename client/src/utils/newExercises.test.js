import { test } from "node:test";
import assert from "node:assert/strict";
import { armDirections } from "./demoPose.js";
import { completePlan, planErrors } from "./exercises.js";
import { createExerciseSession, stepExerciseSession } from "./exerciseSession.js";
import { mockFrame } from "./mockFrame.js";
import { mockPinch } from "./mockHand.js";
import { pinchCloseness } from "./handGrip.js";
import { armMetrics } from "./poseMetrics.js";

const back = completePlan({ exercise: "shoulder-extension" });
const pose = (plan, value) => ({ ...armMetrics(mockFrame(plan, value), plan.side, "2d"), tilt: null });

// Reaches `value` and comes back to rest, `times` over, as frames from the pretend patient.
function reps(session, plan, value, times) {
  let step;
  for (let i = 0; i < times * 60; i += 1) {
    const now = i * 100;
    step = stepExerciseSession(session, pose(plan, (value * (1 - Math.cos((2 * Math.PI * i) / 60))) / 2), now);
  }
  return step;
}

test("arm backwards: a valid default plan, never past 60 degrees", () => {
  assert.deepEqual([back.targetAngle, back.maxSafeAngle], [40, 55]);
  assert.deepEqual(planErrors(back), {});
  assert.ok(planErrors({ ...back, targetAngle: 61, maxSafeAngle: 61 }).targetAngle);
});

test("the elbow is behind the body only when the arm goes back, for both arms", () => {
  for (const side of ["left", "right"]) {
    assert.equal(armMetrics(mockFrame({ ...back, side }, 40), side, "2d").behind, true, side);
    assert.equal(armMetrics(mockFrame({ exercise: "shoulder-flexion", side }, 40), side, "2d").behind, false, side);
  }
});

test("arm backwards counts reaches behind the body and ignores reaches in front", () => {
  const counted = createExerciseSession(back);
  reps(counted, back, 45, 3);
  assert.equal(counted.counter.reps, 3);
  const forward = createExerciseSession(back);
  reps(forward, { ...back, exercise: "shoulder-flexion" }, 90, 3);
  assert.equal(forward.counter.reps, 0);
});

test("the demonstration figure takes its arm back", () => {
  assert.ok(armDirections(back, 40).right.upper[2] < 0);
});

const touching = completePlan({ exercise: "finger-touch" });

test("thumb to fingertips: 0 apart, 100 touching, for every finger and both hands", () => {
  for (const side of ["left", "right"]) {
    for (let finger = 0; finger < 4; finger += 1) {
      for (const value of [0, 50, 100]) {
        const frame = mockPinch({ ...touching, side }, value, finger);
        assert.ok(Math.abs(pinchCloseness(frame.hand, frame, finger) - value) < 0.5, `${side} ${finger} ${value}`);
      }
    }
  }
  assert.equal(pinchCloseness(null, { width: 1, height: 1 }, 0), null);
});

test("one rep is one touch, and the next finger is named each time", () => {
  const session = createExerciseSession({ ...touching, targetReps: 5 });
  const cues = [];
  const messages = new Set();
  for (let i = 0; i < 300; i += 1) {
    const value = 50 * (1 - Math.cos((2 * Math.PI * i) / 60));
    const frame = mockPinch(touching, value, session.counter.reps % 4);
    const step = stepExerciseSession(session, { angle: pinchCloseness(frame.hand, frame, session.counter.reps % 4), elbowAngle: null }, i * 100);
    messages.add(step.message);
    if (step.cue) cues.push(step.cue);
  }
  assert.equal(session.counter.reps, 5);
  assert.deepEqual(cues, [
    "Rep 1. Touch your thumb to your middle finger",
    "Rep 2. Touch your thumb to your ring finger",
    "Rep 3. Touch your thumb to your little finger",
    "Rep 4. Touch your thumb to your index finger",
    "Rep 5",
  ]);
  assert.ok(messages.has("Touch your thumb to your little finger"));
});

test("sliding the thumb to the next finger without opening counts nothing", () => {
  const session = createExerciseSession(touching);
  for (let i = 0; i < 60; i += 1) stepExerciseSession(session, { angle: i < 30 ? 100 : 60, elbowAngle: null }, i * 100);
  assert.equal(session.counter.reps, 0);
});

test("a hand is not judged, limited or given a suggestion", () => {
  assert.deepEqual(planErrors(touching), {});
  assert.equal(touching.maxSafeAngle, 100);
});
