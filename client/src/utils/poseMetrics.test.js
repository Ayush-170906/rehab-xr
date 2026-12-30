import { test } from "node:test";
import assert from "node:assert/strict";
import { armMetrics, torsoTilt } from "./poseMetrics.js";

const W = 1280;
const H = 720;
const point = (px, py, visibility = 1) => ({ x: px / W, y: py / H, z: 0, visibility });

// Right arm raised by `degrees` from hanging, seen side-on; shoulder at (640, 300).
function frame(degrees, override = {}) {
  const r = (degrees * Math.PI) / 180;
  const at = (length) => point(640 + length * Math.sin(r), 300 + length * Math.cos(r));
  const landmarks = [];
  landmarks[12] = point(640, 300);
  landmarks[24] = point(640, 500);
  landmarks[14] = at(150);
  landmarks[16] = at(280);
  for (const [index, value] of Object.entries(override)) landmarks[index] = value;
  return { landmarks, world: null, width: W, height: H };
}

test("measures a 120 degree raise in a wide picture", () => {
  const result = armMetrics(frame(120), "right", "2d");
  assert.ok(Math.abs(result.angle - 120) < 0.5);
  assert.ok(Math.abs(result.elbowAngle - 180) < 0.5);
});

test("ignores the other arm", () => {
  const busy = frame(120, { 11: point(400, 300), 13: point(300, 200), 15: point(250, 100), 23: point(420, 500) });
  assert.deepEqual(armMetrics(busy, "right", "2d"), armMetrics(frame(120), "right", "2d"));
});

test("needs the shoulder, elbow and hip", () => {
  assert.equal(armMetrics(frame(90, { 14: point(790, 300, 0.1) }), "right", "2d"), null);
  assert.equal(armMetrics(frame(90, { 24: point(640, 500, 0.1) }), "right", "2d"), null);
});

test("a hidden wrist gives no elbow angle", () => {
  assert.equal(armMetrics(frame(90, { 16: point(900, 300, 0.1) }), "right", "2d").elbowAngle, null);
});

test("3d uses world points and returns null without them", () => {
  assert.equal(armMetrics(frame(90), "right", "3d"), null);
});

// Hip-to-shoulder line tilted by `degrees` in a wide picture.
function leaning(degrees) {
  const r = (degrees * Math.PI) / 180;
  return frame(90, { 12: point(640 + 200 * Math.sin(r), 500 - 200 * Math.cos(r)) });
}

test("measures how far the trunk is tilted", () => {
  assert.ok(Math.abs(torsoTilt(leaning(0), "right")) < 0.5);
  assert.ok(Math.abs(torsoTilt(leaning(20), "right") - 20) < 0.5);
  assert.equal(torsoTilt(frame(90, { 24: point(640, 500, 0.1) }), "right"), null);
});
