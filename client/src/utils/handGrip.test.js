import test from "node:test";
import assert from "node:assert/strict";
import { fingerOpenings, handOpening, palmShown, reachedFingers, targetCurve } from "./handGrip.js";
import { mockHand } from "./mockHand.js";
import { completePlan, planErrors } from "./exercises.js";
import { createExerciseSession, stepExerciseSession } from "./exerciseSession.js";
import { createRecorder, record } from "./replay.js";

const size = { width: 640, height: 480 };
const plan = (side = "right", extra = {}) => completePlan({ exercise: "hand-grip", side, targetReps: 6, ...extra });
const near = (actual, expected, by = 1) => assert.ok(Math.abs(actual - expected) <= by, `${actual} is not ${expected}`);

// The same hand, moved in the picture: scaled and turned around the wrist, in pixels.
function moved(hand, { scale = 1, turn = 0, width = 640, height = 480 }) {
  const wrist = { x: hand[0].x * size.width, y: hand[0].y * size.height };
  const cos = Math.cos((turn * Math.PI) / 180);
  const sin = Math.sin((turn * Math.PI) / 180);
  return hand.map((point) => {
    const x = (point.x * size.width - wrist.x) * scale;
    const y = (point.y * size.height - wrist.y) * scale;
    return { x: (wrist.x + x * cos - y * sin) / width, y: (wrist.y + x * sin + y * cos) / height };
  });
}

test("opening runs from a fist to a flat hand", () => {
  for (const side of ["left", "right"]) {
    for (const value of [0, 25, 50, 75, 100]) near(handOpening(mockHand(plan(side), value).hand, size), value);
  }
});

test("opening doesn't depend on distance, tilt or picture shape", () => {
  const { hand } = mockHand(plan(), 60);
  near(handOpening(moved(hand, { scale: 0.5 }), size), 60);
  near(handOpening(moved(hand, { turn: 45 }), size), 60);
  near(handOpening(moved(hand, { width: 1280 }), { width: 1280, height: 480 }), 60);
});

test("a missing point gives no opening", () => {
  const { hand } = mockHand(plan(), 60);
  assert.equal(handOpening(hand.slice(0, 12), size), null);
  assert.equal(handOpening(null, size), null);
});

test("the palm must be the chosen hand's", () => {
  for (const value of [0, 100]) {
    for (const turn of [0, 40, -40]) {
      const right = moved(mockHand(plan("right"), value).hand, { turn });
      assert.equal(palmShown(right, size, "right"), true);
      assert.equal(palmShown(right, size, "left"), false);
      // The back of a right hand is its mirror image.
      const back = right.map((point) => ({ ...point, x: 1 - point.x }));
      assert.equal(palmShown(back, size, "right"), false);
    }
  }
});

test("a right palm facing the camera has its index finger on the right of the raw picture", () => {
  const { hand } = mockHand(plan("right"), 100);
  assert.ok(hand[5].x > hand[17].x);
});

test("each finger is measured on its own", () => {
  for (const side of ["left", "right"]) {
    for (const value of [0, 50, 100]) {
      for (const opening of fingerOpenings(mockHand(plan(side), value).hand, size)) near(opening, value);
    }
    // Thumb, index, middle, ring, little: only the ring finger stays bent.
    const openings = fingerOpenings(mockHand(plan(side), [90, 90, 90, 10, 90]).hand, size);
    openings.forEach((opening, finger) => near(opening, finger === 3 ? 10 : 90));
  }
});

test("a finger's opening doesn't depend on distance, tilt or picture shape", () => {
  const { hand } = mockHand(plan(), [70, 40, 90, 20, 60]);
  const expected = [70, 40, 90, 20, 60];
  for (const [changed, shape] of [
    [moved(hand, { scale: 0.5 }), size],
    [moved(hand, { turn: 45 }), size],
    [moved(hand, { width: 1280 }), { width: 1280, height: 480 }],
  ]) fingerOpenings(changed, shape).forEach((opening, finger) => near(opening, expected[finger]));
  assert.equal(fingerOpenings(hand.slice(0, 18), size), null);
  assert.equal(fingerOpenings(null, size), null);
});

test("a finger's tick doesn't flicker around the target", () => {
  const reached = (value, before) => reachedFingers([value, value, value, value, value], 80, before)[0];
  assert.equal(reached(79, null), false);
  assert.equal(reached(80, null), true);
  assert.equal(reached(76, [true, true, true, true, true]), true);
  assert.equal(reached(74, [true, true, true, true, true]), false);
});

test("a fingertip meets the target curve when the hand is that far open", () => {
  const { hand } = mockHand(plan(), 80);
  targetCurve(hand, size, 80).forEach((point, i) => {
    const tip = hand[[8, 12, 16, 20][i]];
    near(point.x, tip.x * size.width);
    near(point.y, tip.y * size.height);
  });
});

test("a hand plan has no safe limit of its own", () => {
  assert.equal(plan().targetAngle, 80);
  assert.equal(plan("left", { maxSafeAngle: 60 }).maxSafeAngle, 100);
  assert.deepEqual(planErrors(plan()), {});
  assert.equal(planErrors(plan("left", { targetAngle: 40 })).targetAngle, "Enter a number from 50 to 100.");
});

// Plays openings through the engine, slowly enough for the smoothing to follow.
function play(values) {
  const session = createExerciseSession(plan());
  let now = 0;
  let step = null;
  for (const value of values) {
    for (let i = 0; i < 30; i++) {
      now += 100;
      step = stepExerciseSession(session, { angle: value, elbowAngle: null }, now);
      assert.notEqual(step.tone, "over");
    }
  }
  return step;
}
const cycles = (open, closed, count) => Array.from({ length: count }, () => [open, closed]).flat();

test("six openings count six reps", () => {
  assert.equal(play([10, ...cycles(85, 10, 6)]).reps, 6);
});

test("a short opening or a half-closed hand counts nothing", () => {
  assert.equal(play([10, ...cycles(70, 10, 3)]).reps, 0);
  assert.equal(play([10, ...cycles(85, 40, 3)]).reps, 0);
});

test("a hand opened fully never warns", () => {
  assert.equal(play([10, 100, 10]).reps, 1);
});

test("a hand frame adds nothing to a movement replay", () => {
  const recorder = createRecorder();
  record(recorder, mockHand(plan(), 80).world, { value: 80, tone: "normal" }, 0);
  assert.equal(recorder.frames.length, 0);
});
