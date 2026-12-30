// The live hand: cyan lines and five fingertips, and a curve showing where the four fingers should
// reach. No words: the canvas is mirrored on screen by CSS, the same as the video under it, so
// points are drawn where the camera saw them.
import { COLOURS } from "./colours.js";
import { targetCurve } from "./handGrip.js";

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];
export const FINGERTIPS = [4, 8, 12, 16, 20]; // thumb first

function line(context, points) {
  context.beginPath();
  points.forEach((point, i) => context[i ? "lineTo" : "moveTo"](point.x, point.y));
}

// `value`: the opening now. `reached`: a flag per finger, thumb first. During a range check there is
// no target, so no curve and no ticks. `touch` (0 index to 3 little) is the finger whose turn it is
// in the touching exercise, where `value` is how close the thumb is to it.
export function drawHand(canvas, frame, { targetAngle }, { value = null, best = null, reached = null, checking = false, touch = null } = {}) {
  const context = canvas.getContext("2d");
  if (!context || !frame.hand) return;
  const unit = Math.max(2.5, canvas.width / 280);
  const points = frame.hand.map((point) => ({ x: point.x * canvas.width, y: point.y * canvas.height }));
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = COLOURS.hand;
  // A wide faint line under a thin one reads as a glow, without the cost of a blurred shadow.
  for (const [width, alpha] of [[unit * 3, 0.25], [unit, 1]]) {
    context.lineWidth = width;
    context.globalAlpha = alpha;
    for (const [from, to] of HAND_CONNECTIONS) {
      line(context, [points[from], points[to]]);
      context.stroke();
    }
  }

  // The curves go under the fingertips, so they never cross out a tick.
  const turn = touch === null ? null : touch + 1; // its place among the fingertips, thumb first
  if (touch !== null) {
    // A dashed line from the thumb to the finger to touch.
    context.setLineDash([unit * 2, unit * 2]);
    context.strokeStyle = COLOURS.surface;
    context.lineWidth = unit;
    line(context, [points[FINGERTIPS[0]], points[FINGERTIPS[turn]]]);
    context.stroke();
    context.setLineDash([]);
  }
  if (!checking && touch === null) {
    const curve = (percent, colour, width, dash) => {
      context.setLineDash(dash);
      context.strokeStyle = colour;
      context.lineWidth = width;
      line(context, targetCurve(frame.hand, canvas, percent));
      context.stroke();
      context.setLineDash([]);
    };
    const there = value !== null && value >= targetAngle;
    curve(targetAngle, there ? COLOURS.good : COLOURS.surface, unit * (there ? 2 : 1.4), []);
    if (best !== null) curve(best, COLOURS.surface, unit * 0.7, [unit * 2, unit * 3]);
  }

  const radius = Math.max(5, canvas.width / 90);
  FINGERTIPS.forEach((index, finger) => {
    const { x, y } = points[index];
    const next = finger === turn;
    const done = !checking && (touch === null ? Boolean(reached?.[finger]) : next && value !== null && value >= targetAngle);
    const size = next ? radius * 1.9 : done ? radius * 1.5 : radius;
    context.fillStyle = done ? COLOURS.good : next ? COLOURS.surface : COLOURS.handTip;
    context.strokeStyle = COLOURS.hand;
    context.lineWidth = unit;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    if (!done) return;
    // Drawn backwards, so the mirrored screen shows an ordinary tick.
    context.strokeStyle = COLOURS.ink;
    line(context, [{ x: x + size * 0.5, y }, { x: x + size * 0.15, y: y + size * 0.4 }, { x: x - size * 0.5, y: y - size * 0.35 }]);
    context.stroke();
  });
}
