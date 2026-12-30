// What the demonstration figure does, as plain numbers. Directions are in the model's own space:
// forward +z, up +y, its own right side -x. The screen mirrors the figure, as the camera picture is.
import { EXERCISES } from "./exercises.js";
import { CYCLE_MS, ghostAngle } from "./ghost.js";

const radians = (degrees) => (degrees * Math.PI) / 180;
const TOWARD_VIEWER = 15; // degrees a side-on figure turns, so both arms can be seen

// The opening or angle now: up and down with the ghost arm's clock, never past the target.
export const demoValue = (ms, { targetAngle, holdSec = 0 }) => Math.min(ghostAngle(ms, targetAngle, holdSec * 1000), targetAngle);

// The touching exercise takes the next finger each time the hand is open again.
export const demoFinger = (ms, { holdSec = 0 } = {}) => Math.floor(ms / (CYCLE_MS + holdSec * 1000)) % 4;

export function demoYaw({ exercise, side }) {
  if (EXERCISES[exercise].stand !== "side") return 0;
  return radians(90 - TOWARD_VIEWER) * (side === "right" ? 1 : -1);
}

const normal = (x, y, z) => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

// { left: { upper, fore }, right: { upper, fore } } for an arm exercise.
export function armDirections({ exercise, side }, value) {
  const still = (out) => ({ upper: normal(out * 0.15, -1, 0), fore: normal(out * 0.08, -1, 0.1) });
  const out = side === "right" ? -1 : 1;
  const sin = Math.sin(radians(value));
  const down = -Math.cos(radians(value));
  const working = {
    "shoulder-flexion": () => ({ upper: [0, down, sin], fore: [0, down, sin] }),
    "shoulder-extension": () => ({ upper: [0, down, -sin], fore: [0, down, -sin] }),
    "shoulder-abduction": () => ({ upper: [out * sin, down, 0], fore: [out * sin, down, 0] }),
    "elbow-flexion": () => ({ upper: [0, -1, 0], fore: [0, down, sin] }),
    "hand-to-mouth": () => {
      const upper = radians(value * EXERCISES[exercise].upperShare);
      const fore = upper + radians(value);
      return { upper: [0, -Math.cos(upper), Math.sin(upper)], fore: [0, -Math.cos(fore), Math.sin(fore)] };
    },
  }[exercise]();
  return side === "right" ? { right: working, left: still(1) } : { left: working, right: still(-1) };
}
