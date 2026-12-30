import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { drawHand } from "./drawHand.js";
import { mockHand } from "./mockHand.js";
import { COLOURS } from "./colours.js";

// A canvas that writes down what was drawn.
function recording() {
  const calls = [];
  const state = {};
  const context = new Proxy(state, {
    get: (target, name) => (name in target ? target[name] : (...args) => calls.push({ name, args, ...target })),
  });
  return { width: 640, height: 480, calls, getContext: () => context };
}
const frame = mockHand({ side: "right" }, [90, 90, 90, 10, 90]);
const plan = { targetAngle: 80 };
const tips = [4, 8, 12, 16, 20].map((i) => ({ x: frame.hand[i].x * 640, y: frame.hand[i].y * 480 }));
const at = (call, point) => Math.hypot(call.args[0] - point.x, call.args[1] - point.y) < 1;
const reached = [true, true, true, false, true];
const draw = (options = {}) => {
  const canvas = recording();
  drawHand(canvas, frame, plan, { reached, ...options });
  return canvas.calls;
};
const ticks = (calls) => calls.filter((call) => call.name === "stroke" && call.strokeStyle === COLOURS.ink);
// The target and the best are the only white or green lines.
const curves = (calls) => calls.filter((call) => call.name === "stroke" && [COLOURS.surface, COLOURS.good].includes(call.strokeStyle));

test("five fingertips are drawn where the camera saw them, not flipped in code", () => {
  const dots = draw().filter((call) => call.name === "arc");
  assert.equal(dots.length, 5);
  tips.forEach((tip, i) => assert.ok(at(dots[i], tip), `fingertip ${i}`));
});

test("only a finger that reached the target gets a tick, a bigger dot and green", () => {
  const dots = draw().filter((call) => call.name === "arc");
  assert.ok(dots[0].args[2] > dots[3].args[2]);
  assert.equal(draw().filter((call) => call.name === "fill" && call.fillStyle === COLOURS.good).length, 4);
  assert.equal(draw().filter((call) => call.name === "fill" && call.fillStyle === COLOURS.handTip).length, 1);
  assert.equal(ticks(draw()).length, 4);
});

test("a tick reads the right way round on the mirrored screen", () => {
  const calls = draw();
  const stroke = calls.indexOf(ticks(calls)[0]);
  const points = calls.slice(0, stroke).filter((call) => call.name === "moveTo" || call.name === "lineTo").slice(-3);
  // On the canvas the short leg is on the right and the long leg goes up to the left.
  assert.ok(points[0].args[0] > points[1].args[0]);
  assert.ok(points[2].args[0] < points[1].args[0]);
  assert.ok(points[2].args[1] < points[0].args[1]);
});

test("a range check shows no target and no ticks", () => {
  const calls = draw({ checking: true, best: 70 });
  assert.equal(ticks(calls).length, 0);
  assert.equal(curves(calls).length, 0);
  assert.equal(calls.filter((call) => call.name === "arc").length, 5);
});

test("the target and the best are curves, the best dashed", () => {
  const calls = draw({ best: 70 });
  assert.equal(curves(calls).length, 2);
  const dashes = calls.filter((call) => call.name === "setLineDash" && call.args[0].length);
  assert.equal(dashes.length, 1);
  assert.ok(calls.indexOf(dashes[0]) > calls.indexOf(curves(calls)[0]), "the second curve is the dashed one");
  assert.equal(curves(draw({ value: 90 }))[0].strokeStyle, COLOURS.good);
});

test("a curve never crosses out a tick: fingertips are drawn last", () => {
  const calls = draw({ best: 70, value: 90 });
  const lastCurve = calls.indexOf(curves(calls).at(-1));
  assert.ok(lastCurve < calls.findIndex((call) => call.name === "arc"));
});

test("nothing is drawn without a hand", () => {
  const canvas = recording();
  drawHand(canvas, { hand: null }, plan, {});
  assert.equal(canvas.calls.length, 0);
});

test("the video and the drawing are flipped together, by one rule", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.camera-video, \.pose-canvas \{[^}]*transform: scaleX\(-1\);[^}]*\}/);
  assert.equal(css.match(/scaleX\(-1\)/g).length, 1);
});
