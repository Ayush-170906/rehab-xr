import { armArc, pointOnArc } from "./overlayMath.js";
import { ARMS, isSeen } from "./poseMetrics.js";
import { palmLength, palmShown, TIPS, WRIST } from "./handGrip.js";

const SETTLE_MS = 1000;
// Starting values; adjust them after camera checks.
const FACING_RATIO = 0.45; // sideways shoulder distance / torso length
const TORSO_MAX = 0.42; // torso length / picture height
const TORSO_MIN = 0.2;
const EDGE = 0.2;
const MARGIN = 0.03; // the raised hand must stay this far inside the picture
// Palm length / picture height, about 30 to 85 cm from a laptop camera.
const PALM_MAX = 0.32;
const PALM_MIN = 0.12;
// Shoulder width / picture width, for a shrug.
const SPAN_MAX = 0.6;
const SPAN_MIN = 0.12;

const GUIDANCE = {
  not_visible: { text: "Step back so I can see your arm and hip.", tone: "red" },
  turn_side: { text: "Turn sideways, with your {side} arm nearest the camera.", tone: "amber" },
  turn_front: { text: "Turn to face the camera.", tone: "amber" },
  too_close: { text: "Step back a little.", tone: "red" },
  no_room: { text: "Step back so the whole movement fits.", tone: "amber" },
  too_far: { text: "Come a little closer.", tone: "amber" },
  center: { text: "Move to the middle of the picture.", tone: "amber" },
  head_missing: { text: "Keep your head and both shoulders in the picture.", tone: "red" },
  hand_missing: { text: "Hold your {side} hand up in the picture.", tone: "red" },
  hand_back: { text: "Show the palm of your {side} hand.", tone: "amber" },
  hand_closer: { text: "Move your hand a little closer.", tone: "amber" },
  hand_farther: { text: "Move your hand back a little.", tone: "amber" },
  perfect: { text: "Good position. Start when you are ready.", tone: "green" },
};

export function guidanceFor(key, side) {
  return { ...GUIDANCE[key], text: GUIDANCE[key].text.replace("{side}", side) };
}

export function createPositionTracker() {
  return { activeKey: null, candidateKey: null, candidateSince: 0 };
}

// Standing the wrong way: angles can't be trusted, so nothing is measured.
const WRONG = ["turn_side", "turn_front", "not_visible", "head_missing", "hand_missing", "hand_back"];

// Would the hand still be in the picture at the target?
function targetFits(frame, plan) {
  const arc = plan && armArc(frame, plan);
  if (!arc) return true;
  const hand = pointOnArc(arc, plan.targetAngle);
  const inside = (value, size) => value >= MARGIN * size && value <= (1 - MARGIN) * size;
  return inside(hand.x, frame.width) && inside(hand.y, frame.height);
}

function classifyHand(frame, side) {
  const { hand, height } = frame;
  const inside = (point) => Boolean(point) && point.x > 0 && point.x < 1 && point.y > 0 && point.y < 1;
  if (![WRIST, ...TIPS].every((i) => inside(hand?.[i]))) return "hand_missing";
  if (!palmShown(hand, frame, side)) return "hand_back";
  const size = palmLength(hand, frame) / height;
  if (size < PALM_MIN) return "hand_closer";
  return size > PALM_MAX ? "hand_farther" : "perfect";
}

// For a shrug only the head and shoulders matter.
function classifyShoulders({ landmarks }) {
  const points = [0, 7, 8, 11, 12].map((index) => landmarks?.[index]);
  if (!points.every(isSeen)) return "head_missing";
  const [nose, leftEar, rightEar, left, right] = points;
  // Facing the camera, the nose is between the ears.
  if ((nose.x - leftEar.x) * (nose.x - rightEar.x) > 0) return "turn_front";
  const span = Math.abs(left.x - right.x);
  if (span > SPAN_MAX) return "too_close";
  if (span < SPAN_MIN) return "too_far";
  const middle = (left.x + right.x) / 2;
  return middle < EDGE || middle > 1 - EDGE ? "center" : "perfect";
}

function classify(frame, side, stand, needsWrist, plan) {
  if (stand === "hand") return classifyHand(frame, side);
  if (stand === "shoulders") return classifyShoulders(frame);
  const { landmarks, width, height } = frame;
  const shoulder = landmarks?.[ARMS[side].shoulder];
  const hip = landmarks?.[ARMS[side].hip];
  if (!isSeen(shoulder) || !isSeen(hip) || !isSeen(landmarks[ARMS[side].elbow])) return "not_visible";
  if (needsWrist && !isSeen(landmarks[ARMS[side].wrist])) return "not_visible";
  const torso = Math.hypot((hip.x - shoulder.x) * width, (hip.y - shoulder.y) * height);
  // The far shoulder is often hidden when side-on, but its position is still estimated.
  const other = landmarks[ARMS[side === "left" ? "right" : "left"].shoulder];
  const facing = Boolean(other) && (Math.abs(other.x - shoulder.x) * width) / torso > FACING_RATIO;
  if (stand === "side" && facing) return "turn_side";
  if (stand === "front" && !facing) return "turn_front";
  if (torso / height > TORSO_MAX) return "too_close";
  if (!targetFits(frame, plan)) return "no_room";
  if (torso / height < TORSO_MIN) return "too_far";
  if (shoulder.x < EDGE || shoulder.x > 1 - EDGE) return "center";
  return "perfect";
}

// A new message is shown only after the same position has held for a second.
// `stand` is "side", "front", "shoulders" or "hand", as the exercise needs.
export function stabilizePosition(frame, side, now, tracker, stand = "side", needsWrist = false, plan = null) {
  const key = classify(frame, side, stand, needsWrist, plan);
  if (key === tracker.activeKey) {
    tracker.candidateKey = null;
    return { changed: false, key };
  }
  if (key !== tracker.candidateKey) {
    tracker.candidateKey = key;
    tracker.candidateSince = now;
  }
  if (now - tracker.candidateSince < SETTLE_MS) return { changed: false, key: tracker.activeKey };
  tracker.activeKey = key;
  tracker.candidateKey = null;
  return { changed: true, key };
}

// Why nothing may be measured right now, or null. Reacts at once, before the message settles.
export function blockingKey({ activeKey, candidateKey }) {
  const wrong = [candidateKey, activeKey].find((key) => WRONG.includes(key));
  if (wrong) return wrong;
  return activeKey ? null : "settling";
}
