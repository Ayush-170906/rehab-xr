import test from "node:test";
import assert from "node:assert/strict";
import { gripArc, handOpening, palmShown } from "./handGrip.js";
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

test("the target arc sits where the fingertips are at the target", () => {
  const { hand } = mockHand(plan(), 80);
  const arc = gripArc(hand, size, 80);
  const tip = hand[12];
  near(Math.hypot(tip.x * size.width - arc.x, tip.y * size.height - arc.y), arc.radius);
  near(arc.direction, -Math.PI / 2, 0.01); // fingers point up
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
