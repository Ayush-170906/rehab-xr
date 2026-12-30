import { test } from "node:test";
import assert from "node:assert/strict";
import { createRepCounter, jointAngle, updateRepCounter } from "./angleMath.js";
import { createSession, recordFrame, summarize } from "./sessionSummary.js";

const p = (x, y, z = 0) => ({ x, y, z });

test("joint angle: right angle and straight line", () => {
  assert.equal(Math.round(jointAngle(p(1, 0), p(0, 0), p(0, 1))), 90);
  assert.equal(Math.round(jointAngle(p(-1, 0), p(0, 0), p(1, 0))), 180);
});

test("a rep counts after reaching target and returning to rest", () => {
  let state = createRepCounter({ targetAngle: 120 });
  for (const angle of [20, 125, 20]) state = updateRepCounter(state, angle).state;
  assert.equal(state.reps, 1);
});

test("no rep counts when the target is never reached", () => {
  let state = createRepCounter({ targetAngle: 120 });
  for (const angle of [20, 80, 20]) state = updateRepCounter(state, angle).state;
  assert.equal(state.reps, 0);
});

test("bent elbow pauses rep credit and lowers accuracy", () => {
  const session = createSession();
  assert.equal(recordFrame(session, { angle: 10, badForm: false, now: 0 }), false); // rest
  assert.equal(recordFrame(session, { angle: 60, badForm: false, now: 1000 }), false); // active, straight
  assert.equal(recordFrame(session, { angle: 70, badForm: true, now: 2000 }), true); // active, bent
  assert.equal(recordFrame(session, { angle: 80, badForm: true, now: 3000 }), true); // still bent
  assert.equal(recordFrame(session, { angle: 90, badForm: false, now: 4000 }), false); // straight again
  assert.equal(session.formErrors, 1);
  assert.equal(session.maxAngle, 90);

  const summary = summarize(session, 1, 5000);
  assert.deepEqual(summary, {
    reps: 1, maxAngle: 90, accuracy: 50, formErrors: 1, overLimitCount: 0, durationSec: 5,
  });
});

test("an empty session summarises to zero", () => {
  assert.deepEqual(summarize(createSession(), 0, 1000), {
    reps: 0, maxAngle: 0, accuracy: 0, formErrors: 0, overLimitCount: 0, durationSec: 0,
  });
});
