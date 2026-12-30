// Where the arc belongs on the body, in video pixels, and where that is on screen.
import { EXERCISES } from "./exercises.js";
import { createOneEuro } from "./oneEuro.js";
import { ARMS, isSeen } from "./poseMetrics.js";

const HIDDEN_WRIST = 1.9; // arm length as a multiple of the upper arm
const HIDDEN_FOREARM = 0.9;

const radians = (degrees) => (degrees * Math.PI) / 180;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const direction = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);

// The screen shows the video mirrored and cropped to fill the box (object-fit: cover).
export function videoToOverlay({ x, y }, video, box) {
  const scale = Math.max(box.width / video.width, box.height / video.height);
  const left = (box.width - video.width * scale) / 2;
  const top = (box.height - video.height * scale) / 2;
  return { x: box.width - (x * scale + left), y: y * scale + top };
}

// +1 or -1: the direction in the unmirrored picture that the arm moves toward.
function forwardOf(points, side, stand) {
  const shoulder = points[ARMS[side].shoulder];
  if (stand === "front") {
    const other = points[ARMS[side === "left" ? "right" : "left"].shoulder];
    if (other && other.x !== shoulder.x) return Math.sign(shoulder.x - other.x);
    return side === "right" ? -1 : 1;
  }
  const nose = points[0];
  if (isSeen(nose) && nose.x !== shoulder.x) return Math.sign(nose.x - shoulder.x);
  return side === "right" ? 1 : -1;
}

// { x, y, length, rest, forward }: the joint, the reach, the direction of 0 degrees.
export function armArc(frame, plan) {
  const { stand, pivot, backward } = EXERCISES[plan.exercise];
  const points = frame.landmarks;
  if (!points) return null;
  const arm = ARMS[plan.side];
  if (![arm.shoulder, arm.elbow, arm.hip].every((index) => isSeen(points[index]))) return null;
  const pixel = (index) => ({ x: points[index].x * frame.width, y: points[index].y * frame.height });
  const shoulder = pixel(arm.shoulder);
  const elbow = pixel(arm.elbow);
  const wrist = isSeen(points[arm.wrist]) ? pixel(arm.wrist) : null;
  const upperArm = distance(shoulder, elbow);
  const forward = forwardOf(points, plan.side, stand) * (backward ? -1 : 1);

  if (pivot === "elbow") {
    const length = wrist ? distance(elbow, wrist) : HIDDEN_FOREARM * upperArm;
    return { x: elbow.x, y: elbow.y, length, rest: direction(shoulder, elbow), forward };
  }
  const length = wrist ? upperArm + distance(elbow, wrist) : HIDDEN_WRIST * upperArm;
  return { x: shoulder.x, y: shoulder.y, length, rest: direction(shoulder, pixel(arm.hip)), forward };
}

export function pointOnArc({ x, y, length, rest, forward }, degrees) {
  const turn = rest - forward * radians(degrees);
  return { x: x + length * Math.cos(turn), y: y + length * Math.sin(turn) };
}

// The arc on screen: `rotation` is 0 degrees, clockwise from the right; `flip` +1 turns clockwise.
export function placeArc({ x, y, length, rest, forward }, video, box) {
  const scale = Math.max(box.width / video.width, box.height / video.height);
  const pivot = videoToOverlay({ x, y }, video, box);
  const along = videoToOverlay({ x: x + Math.cos(rest), y: y + Math.sin(rest) }, video, box);
  return { x: pivot.x, y: pivot.y, length: length * scale, rotation: direction(pivot, along), flip: forward };
}

// Steadies the joint, reach and direction. The direction is smoothed as a point on a circle,
// so passing from +180 to -180 degrees doesn't spin the arc.
export function createArcSmoother() {
  const [x, y, length, cos, sin] = Array.from({ length: 5 }, () => createOneEuro());
  return (arc, now) => ({
    x: x(arc.x, now),
    y: y(arc.y, now),
    length: length(arc.length, now),
    rest: Math.atan2(sin(Math.sin(arc.rest), now), cos(Math.cos(arc.rest), now)),
    forward: arc.forward,
  });
}
