import { test } from "node:test";
import assert from "node:assert/strict";
import { completePlan, EXERCISES } from "./exercises.js";
import { mockFrame } from "./mockFrame.js";
import { armArc, createArcSmoother, placeArc, pointOnArc, videoToOverlay } from "./overlayMath.js";
import { ARMS } from "./poseMetrics.js";

const VIDEO = { width: 640, height: 480 };
const BOXES = [{ width: 640, height: 480 }, { width: 600, height: 300 }, { width: 400, height: 700 }];
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pixels = (point) => ({ x: point.x * VIDEO.width, y: point.y * VIDEO.height });

test("the screen is a mirror: the left of the video is on the right", () => {
  assert.deepEqual(videoToOverlay({ x: 0, y: 0 }, VIDEO, VIDEO), { x: 640, y: 0 });
});

test("a wide box crops top and bottom equally, a tall box crops the sides", () => {
  const wide = BOXES[1];
  assert.equal(videoToOverlay({ x: 0, y: 0 }, VIDEO, wide).y, -75);
  assert.equal(videoToOverlay({ x: 0, y: 480 }, VIDEO, wide).y, 375);
  const tall = BOXES[2];
  const left = videoToOverlay({ x: 0, y: 0 }, VIDEO, tall).x;
  const right = videoToOverlay({ x: 640, y: 0 }, VIDEO, tall).x;
  assert.ok(Math.abs((left - 400) - (0 - right)) < 1e-9);
  assert.ok(left > 400 && right < 0);
});

for (const exercise of Object.keys(EXERCISES).filter((id) => EXERCISES[id].part === "arm")) {
  test(`the arc meets the hand for ${exercise}, both arms, every box shape`, () => {
    for (const side of ["left", "right"]) {
      const plan = completePlan({ exercise, side });
      for (const value of [0, 40, 90, 140]) {
        const frame = mockFrame(plan, value);
        const arc = armArc(frame, plan);
        const wrist = pixels(frame.landmarks[ARMS[side].wrist]);
        for (const box of BOXES) {
          const hand = videoToOverlay(wrist, VIDEO, box);
          assert.ok(apart(videoToOverlay(pointOnArc(arc, value), VIDEO, box), hand) < 1, `${side} ${value}`);
          const placed = placeArc(arc, VIDEO, box);
          const turn = placed.rotation + (placed.flip * value * Math.PI) / 180;
          const drawn = { x: placed.x + placed.length * Math.cos(turn), y: placed.y + placed.length * Math.sin(turn) };
          assert.ok(apart(drawn, hand) < 1, `placed ${side} ${value}`);
        }
      }
    }
  });
}

test("with the nose hidden the chosen arm still decides which way is forward", () => {
  for (const exercise of Object.keys(EXERCISES).filter((id) => EXERCISES[id].part === "arm")) {
    for (const side of ["left", "right"]) {
      const plan = completePlan({ exercise, side });
      const frame = mockFrame(plan, 90);
      const expected = armArc(frame, plan).forward;
      frame.landmarks[0].visibility = 0;
      assert.equal(armArc(frame, plan).forward, expected);
    }
  }
});

test("a hidden wrist uses 1.9 times the upper arm; a hidden elbow gives no arc", () => {
  const plan = completePlan({ exercise: "shoulder-flexion", side: "right" });
  const frame = mockFrame(plan, 90);
  frame.landmarks[ARMS.right.wrist].visibility = 0;
  assert.ok(Math.abs(armArc(frame, plan).length - 1.9 * 90) < 0.01);
  frame.landmarks[ARMS.right.elbow].visibility = 0;
  assert.equal(armArc(frame, plan), null);
});

test("smoothing does not spin the arc when the direction wraps around", () => {
  const smooth = createArcSmoother();
  const at = (rest) => ({ x: 10, y: 10, length: 100, rest, forward: 1 });
  smooth(at(3.13), 0);
  const next = smooth(at(-3.13), 33);
  assert.ok(Math.abs(Math.abs(next.rest) - Math.PI) < 0.05);
  assert.equal(next.forward, 1);
});
