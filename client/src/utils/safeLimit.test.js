import { test } from "node:test";
import assert from "node:assert/strict";
import { createRepCounter, updateRepCounter } from "./angleMath.js";

const fresh = () => createRepCounter({ targetAngle: 120, maxSafeAngle: 135 });

// Feeds angles and returns the final state and how many over-limit events started.
function feed(angles, options, state = fresh()) {
  let events = 0;
  let over = false;
  for (const angle of angles) {
    const result = updateRepCounter(state, angle, options);
    state = result.state;
    if (result.overStarted) events += 1;
    over = result.overLimit;
  }
  return { state, events, over };
}

test("three readings in a row above the limit start one event", () => {
  const { events, over } = feed([20, 130, 140, 141, 142, 143]);
  assert.equal(events, 1);
  assert.equal(over, true);
});

test("two readings above the limit are treated as noise", () => {
  const { events, state } = feed([20, 130, 140, 141, 130, 20]);
  assert.equal(events, 0);
  assert.equal(state.reps, 1);
});

test("a rep that passed the limit earns nothing; the next good rep counts", () => {
  const spoiled = feed([20, 125, 140, 140, 140, 125, 20]);
  assert.equal(spoiled.state.reps, 0);
  assert.equal(feed([125, 20], undefined, spoiled.state).state.reps, 1);
});

test("bad form does not switch the limit check off", () => {
  const { events, over } = feed([20, 140, 140, 140], { formOk: false });
  assert.equal(events, 1);
  assert.equal(over, true);
});

test("bad form earns no rep", () => {
  assert.equal(feed([20, 125, 20], { formOk: false }).state.reps, 0);
});

test("10 reps peaking at 125 count 10 with no events", () => {
  const { state, events } = feed(Array.from({ length: 10 }, () => [20, 80, 125, 80, 20]).flat());
  assert.equal(state.reps, 10);
  assert.equal(events, 0);
});
