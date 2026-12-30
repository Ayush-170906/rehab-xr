import { HAND_CONNECTIONS } from "../utils/drawHand.js";
import { EXERCISES } from "../utils/exercises.js";
import { mockFrame } from "../utils/mockFrame.js";
import { mockHand } from "../utils/mockHand.js";

// Where to stand, as a faint body over the picture. It is built from the pretend patient, whom the
// position guide accepts, so a person who fills it is accepted too. `aspect`: the camera picture's
// width over height; the body keeps its shape and stays in the middle.
export default function BodyOutline({ plan, good, aspect }) {
  const { part, stand } = EXERCISES[plan.exercise];
  const hand = part === "hand";
  const frame = hand ? mockHand(plan, 80) : mockFrame(plan, 0);
  const points = (hand ? frame.hand : frame.landmarks).map((point) => ({ x: point.x * frame.width, y: point.y * frame.height }));
  const width = frame.height * aspect;
  const line = (ids, thickness, key = ids.join("-")) => (
    <polyline key={key} points={ids.map((id) => `${points[id].x},${points[id].y}`).join(" ")} fill="none" strokeWidth={thickness} />
  );
  const leg = (id, thickness) => <line x1={points[id].x} y1={points[id].y} x2={points[id].x} y2={frame.height} strokeWidth={thickness} />;

  function body() {
    if (hand) {
      return (
        <>
          <polygon points={[0, 5, 9, 13, 17].map((id) => `${points[id].x},${points[id].y}`).join(" ")} strokeWidth={24} />
          {HAND_CONNECTIONS.map((ids) => line(ids, 24))}
        </>
      );
    }
    const nose = points[0];
    if (stand === "side") {
      const [shoulder, elbow, wrist, hip] = plan.side === "left" ? [11, 13, 15, 23] : [12, 14, 16, 24];
      const forward = Math.sign(nose.x - points[shoulder].x) || 1;
      const head = points[shoulder].x + forward * 10;
      return (
        <>
          <circle cx={head} cy={nose.y} r={30} />
          {/* The nose shows which way to face. */}
          <circle cx={head + forward * 32} cy={nose.y + 4} r={9} />
          {line([shoulder, hip], 56)}
          {line([shoulder, elbow, wrist], 22)}
          {leg(hip, 40)}
        </>
      );
    }
    const middle = (points[11].x + points[12].x) / 2;
    return (
      <>
        <circle cx={nose.x} cy={nose.y} r={34} />
        <line x1={nose.x} y1={nose.y} x2={middle} y2={points[11].y} strokeWidth={26} />
        <polygon points={[11, 12, 24, 23].map((id) => `${points[id].x},${points[id].y}`).join(" ")} strokeWidth={30} />
        {line([11, 13, 15], 24)}
        {line([12, 14, 16], 24)}
        {leg(23, 34)}
        {leg(24, 34)}
      </>
    );
  }

  return (
    <svg className={good ? "body-outline good" : "body-outline"} viewBox={`${frame.width / 2 - width / 2} 0 ${width} ${frame.height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* One group, so overlapping parts don't show darker; mirrored, as the picture under it is. */}
      <g opacity={0.35} transform={`matrix(-1 0 0 1 ${frame.width} 0)`} fill="currentColor" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">{body()}</g>
    </svg>
  );
}
