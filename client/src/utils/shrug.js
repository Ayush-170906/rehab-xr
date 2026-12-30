// A shoulder shrug, facing the camera: how far the ear is above the shoulder. Pure maths.
import { ARMS, isSeen } from "./poseMetrics.js";

export const FULL_LIFT = 0.3; // of the relaxed gap counts as 100%. A starting value; adjust after camera checks.
const EARS = { left: 7, right: 8 };

// The chosen ear and shoulder and the shoulder width, in picture pixels. Null if one is hidden.
function parts({ landmarks, width, height }, side) {
  const other = ARMS[side === "left" ? "right" : "left"].shoulder;
  const points = [0, EARS[side], ARMS[side].shoulder, other].map((index) => landmarks?.[index]);
  if (!points.every(isSeen)) return null;
  const [nose, ear, shoulder, far] = points.map((point) => ({ x: point.x * width, y: point.y * height }));
  const span = Math.hypot(far.x - shoulder.x, far.y - shoulder.y);
  return span ? { nose, ear, shoulder, span } : null;
}

// `angle` is the ear-to-shoulder gap and `nod` how far the nose is below the ear, both in percent of
// the shoulder width, so distance from the camera doesn't matter.
export function shrugMetrics(frame, side) {
  const found = parts(frame, side);
  if (!found) return null;
  const { nose, ear, shoulder, span } = found;
  return { angle: ((shoulder.y - ear.y) / span) * 100, nod: ((nose.y - ear.y) / span) * 100, elbowAngle: null };
}

// The relaxed shoulders are the widest gap seen so far, so it corrects itself when the patient
// starts with them raised. Returns the lift in percent and how far the head has tipped since.
export function liftFrom(session, gap, nod) {
  if (!session.relaxed || gap > session.relaxed.gap) session.relaxed = { gap, nod };
  const { relaxed } = session;
  const lift = ((relaxed.gap - gap) / (relaxed.gap * FULL_LIFT)) * 100;
  return { angle: Math.min(Math.max(lift, 0), 100), nod: nod - relaxed.nod };
}

// Where the shoulder has to come up to for `percent`, in picture pixels.
export function shrugGoal(frame, side, relaxedGap, percent) {
  const found = parts(frame, side);
  if (!found || !(relaxedGap > 0)) return null;
  const { ear, shoulder, span } = found;
  return { x: shoulder.x, y: ear.y + (relaxedGap / 100) * (1 - (FULL_LIFT * percent) / 100) * span, half: span * 0.3 };
}
