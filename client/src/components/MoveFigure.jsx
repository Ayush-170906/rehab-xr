import { EXERCISES } from "../utils/exercises.js";
import { mockFrame } from "../utils/mockFrame.js";
import { mockHand, mockPinch } from "../utils/mockHand.js";
import { targetCurve } from "../utils/handGrip.js";
import { FINGERTIPS } from "../utils/drawHand.js";
import { armArc, pointOnArc, videoToOverlay } from "../utils/overlayMath.js";
import { shrugGoal, shrugMetrics } from "../utils/shrug.js";

const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [23, 24], [24, 12]];
const HEAD = 30;
const SHOULDERS = [[11, 12], [11, 13], [12, 14]]; // the shrug is drawn from the elbows up
const PAD = 44;

// The movement as a drawing, with the same marks as the live arc: shown before the exercise
// with the arm at the target, and afterwards with the arm at the best reach.
export default function MoveFigure(props) {
  const { part, lift } = EXERCISES[props.plan.exercise];
  if (lift) return <ShrugFigure {...props} />;
  return part === "hand" ? <HandFigure {...props} /> : <ArmFigure {...props} />;
}

// Head and shoulders from the front, with a line where the shoulder has to come up to.
function ShrugFigure({ plan, value }) {
  const frame = mockFrame(plan, value);
  const size = { width: frame.width, height: frame.height };
  const mirror = (point) => videoToOverlay(point, size, size);
  const at = (index) => mirror({ x: frame.landmarks[index].x * size.width, y: frame.landmarks[index].y * size.height });
  const relaxed = shrugMetrics(mockFrame(plan, 0), plan.side).angle;
  const goal = shrugGoal(frame, plan.side, relaxed, plan.targetAngle);
  const from = mirror({ x: goal.x - goal.half, y: goal.y });
  const to = mirror({ x: goal.x + goal.half, y: goal.y });
  const head = at(0);
  const middle = { x: (at(11).x + at(12).x) / 2, y: (at(11).y + at(12).y) / 2 };
  const line = (a, b) => <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="figure-bone" />;

  return (
    <svg
      className="move-figure"
      viewBox={`${head.x - 130} ${head.y - 80} 260 230`}
      role="img"
      aria-label={`${EXERCISES[plan.exercise].name}: ${plan.side} shoulder lifted ${Math.round(value)} percent. Target ${plan.targetAngle} percent.`}
    >
      {SHOULDERS.map(([a, b]) => <g key={`${a}-${b}`}>{line(at(a), at(b))}</g>)}
      {line({ x: head.x, y: head.y + HEAD }, middle)}
      <circle cx={head.x} cy={head.y} r={HEAD} className="figure-bone" />
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="figure-reach" strokeDasharray="10 12" />
      <text x={head.x} y={head.y - 52} className="figure-label" textAnchor="middle">Lift to the line</text>
    </svg>
  );
}

// The palm's outline, then the thumb and four fingers from their knuckles.
const LINES = [[0, 1, 5, 9, 13, 17, 0], [1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

function HandFigure({ plan, value, best = null }) {
  const { touch } = EXERCISES[plan.exercise];
  const frame = touch ? mockPinch(plan, value, 0) : mockHand(plan, value);
  const size = { width: frame.width, height: frame.height };
  const mirror = (point) => videoToOverlay(point, size, size);
  const at = (index) => mirror({ x: frame.hand[index].x * size.width, y: frame.hand[index].y * size.height });
  const arc = (percent) => targetCurve(frame.hand, size, percent).map(mirror)
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const wrist = at(0);
  const top = Math.min(...targetCurve(frame.hand, size, 100).map((p) => p.y)) - PAD;
  const viewBox = `${wrist.x - 190} ${top} 380 ${wrist.y + PAD - top}`;

  return (
    <svg
      className="move-figure"
      viewBox={viewBox}
      role="img"
      aria-label={`${EXERCISES[plan.exercise].name}: ${plan.side} hand ${Math.round(value)} percent ${touch ? "of the way to touching" : "open"}. Target ${plan.targetAngle} percent.`}
    >
      {LINES.map((line) => <path key={line[1]} d={line.map((i, n) => `${n ? "L" : "M"}${at(i).x} ${at(i).y}`).join(" ")} className="figure-bone" />)}
      {FINGERTIPS.map((i) => <circle key={i} cx={at(i).x} cy={at(i).y} r={8} className="figure-tip" />)}
      {touch ? (
        <circle cx={at(8).x} cy={at(8).y} r={22} className="figure-touch" />
      ) : (
        <>
          <path d={arc(plan.targetAngle)} className="figure-track" />
          <path d={arc(value)} className="figure-reach" />
          {best !== null && <path d={arc(best)} className="figure-best" strokeDasharray="4 8" />}
        </>
      )}
      <text x={wrist.x} y={top + PAD / 2} className="figure-label" textAnchor="middle" dominantBaseline="middle">{touch ? "Each finger in turn" : `${plan.targetAngle}%`}</text>
    </svg>
  );
}

function ArmFigure({ plan, value, best = null }) {
  const frame = mockFrame(plan, value);
  const size = { width: frame.width, height: frame.height };
  const mirror = (point) => videoToOverlay(point, size, size); // drawn as in the camera view
  const at = (index) => mirror({ x: frame.landmarks[index].x * size.width, y: frame.landmarks[index].y * size.height });
  const arc = armArc(frame, plan);
  const onArc = (degrees, reach = 1) => mirror(pointOnArc({ ...arc, length: arc.length * reach }, degrees));
  const path = (from, to) => Array.from({ length: 41 }, (_, i) => onArc(from + ((to - from) * i) / 40))
    .map((point, i) => `${i ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");

  const head = at(0);
  const target = onArc(plan.targetAngle);
  // A fixed distance beyond the ring, so a short forearm doesn't leave the number on it.
  const label = mirror(pointOnArc({ ...arc, length: arc.length + 46 }, plan.targetAngle));
  const points = [label, ...BONES.flat().map(at), head, ...[0, 45, 90, 135, plan.maxSafeAngle].map((d) => onArc(Math.min(d, plan.maxSafeAngle), 1.2))];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs) - PAD;
  const top = Math.min(...ys) - PAD;
  const viewBox = `${left} ${top} ${Math.max(...xs) + PAD - left} ${Math.max(...ys) + PAD - top}`;
  const line = (from, to, className) => <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={className} />;

  return (
    <svg
      className="move-figure"
      viewBox={viewBox}
      role="img"
      aria-label={`${EXERCISES[plan.exercise].name}: ${plan.side} arm to ${Math.round(value)} degrees. Target ${plan.targetAngle} degrees, safe limit ${plan.maxSafeAngle} degrees.`}
    >
      {BONES.map(([from, to]) => <g key={`${from}-${to}`}>{line(at(from), at(to), "figure-bone")}</g>)}
      <circle cx={head.x} cy={head.y} r={HEAD} className="figure-bone" />
      <path d={path(0, plan.maxSafeAngle)} className="figure-track" />
      <path d={path(0, Math.min(value, plan.maxSafeAngle))} className="figure-reach" />
      <circle cx={target.x} cy={target.y} r={14} className="figure-target" />
      {line(onArc(plan.maxSafeAngle, 0.88), onArc(plan.maxSafeAngle, 1.12), "figure-limit")}
      {best !== null && line(onArc(best, 0.93), onArc(best, 1.07), "figure-best")}
      <text x={label.x} y={label.y} className="figure-label" textAnchor="middle" dominantBaseline="middle">{plan.targetAngle}°</text>
    </svg>
  );
}
