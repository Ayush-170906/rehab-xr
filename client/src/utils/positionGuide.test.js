import { test } from "node:test";
import assert from "node:assert/strict";
import { blockingKey, createPositionTracker, guidanceFor, stabilizePosition } from "./positionGuide.js";

// Right arm chosen, side-on and well placed unless changed.
function frame({ shoulderX = 0.5, hipY = 0.6, otherX = shoulderX + 0.02, hipSeen = 1 } = {}) {
  const landmarks = [];
  landmarks[11] = { x: otherX, y: 0.3, visibility: 0.3 };
  landmarks[12] = { x: shoulderX, y: 0.3, visibility: 1 };
  landmarks[24] = { x: shoulderX, y: hipY, visibility: hipSeen };
  return { landmarks, width: 640, height: 480 };
}

function settle(input) {
  const tracker = createPositionTracker();
  assert.equal(stabilizePosition(input, "right", 0, tracker).changed, false);
  assert.equal(stabilizePosition(input, "right", 999, tracker).changed, false);
  return stabilizePosition(input, "right", 1000, tracker);
}

for (const [key, input] of [
  ["not_visible", frame({ hipSeen: 0.1 })],
  ["not_visible", { landmarks: null, width: 640, height: 480 }],
  ["turn_side", frame({ otherX: 0.66 })],
  ["too_close", frame({ hipY: 0.75 })],
  ["too_far", frame({ hipY: 0.45 })],
  ["center", frame({ shoulderX: 0.1 })],
  ["perfect", frame()],
]) {
  test(`settles on ${key}`, () => {
    assert.deepEqual(settle(input), { changed: true, key });
  });
}

test("a short flicker does not change the message", () => {
  const tracker = createPositionTracker();
  stabilizePosition(frame(), "right", 0, tracker);
  stabilizePosition(frame(), "right", 1000, tracker);
  stabilizePosition(frame({ otherX: 0.66 }), "right", 1100, tracker);
  stabilizePosition(frame(), "right", 1200, tracker);
  assert.deepEqual(stabilizePosition(frame({ otherX: 0.66 }), "right", 2150, tracker), { changed: false, key: "perfect" });
});

test("the text names the chosen arm", () => {
  assert.match(guidanceFor("turn_side", "left").text, /left arm/);
});

test("measuring stops as soon as the person turns, before the message changes", () => {
  const tracker = createPositionTracker();
  stabilizePosition(frame(), "right", 0, tracker);
  stabilizePosition(frame(), "right", 1000, tracker);
  assert.equal(blockingKey(tracker), null);
  stabilizePosition(frame({ otherX: 0.66 }), "right", 1033, tracker);
  assert.equal(blockingKey(tracker), "turn_side");
});

test("nothing is measured until the first position has settled", () => {
  const tracker = createPositionTracker();
  stabilizePosition(frame(), "right", 0, tracker);
  assert.equal(blockingKey(tracker), "settling");
});
