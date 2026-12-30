import { jointAngle } from "./angleMath.js";

export const VISIBILITY_THRESHOLD = 0.45;
export const ARMS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24 },
};

export const isSeen = (point) => Boolean(point) && (point.visibility ?? 0) >= VISIBILITY_THRESHOLD;

// Side-on, is the elbow behind the line of the body? The nose shows which way the person faces.
function isBehind({ landmarks, width, height }, side) {
  const arm = ARMS[side];
  const shoulder = landmarks[arm.shoulder];
  const hip = landmarks[arm.hip];
  // Which side of the shoulder-to-hip line a point is on: +1, -1 or 0.
  const sideOf = (point) => Math.sign((hip.x - shoulder.x) * width * (point.y - shoulder.y) * height - (hip.y - shoulder.y) * height * (point.x - shoulder.x) * width);
  const nose = landmarks[0];
  // Without the nose: a right side nearest the camera faces right in the unmirrored picture.
  const facing = (isSeen(nose) && sideOf(nose)) || (side === "right" ? -1 : 1);
  return sideOf(landmarks[arm.elbow]) === -facing;
}

const MOUTH_REACH = 0.55; // of the shoulder-to-hip length. A starting value; adjust after camera checks.

// Is the hand up at the mouth, as the camera sees it?
function isAtMouth({ landmarks, width, height }, side) {
  const arm = ARMS[side];
  const [nose, wrist, shoulder, hip] = [0, arm.wrist, arm.shoulder, arm.hip].map((index) => landmarks[index]);
  if (![nose, wrist, shoulder, hip].every(isSeen)) return false;
  const apart = (a, b) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
  return apart(nose, wrist) < MOUTH_REACH * apart(shoulder, hip);
}

// Shoulder and elbow angle of one arm, whether the elbow is behind the body and the hand at the mouth.
// "2d" uses the picture, corrected for its shape; "3d" uses MediaPipe's estimated depth.
export function armMetrics(frame, side, method) {
  const points = method === "3d" ? frame.world : frame.landmarks;
  if (!points) return null;
  const flat = (point) => (method === "3d" ? point : { x: point.x * frame.width, y: point.y * frame.height, z: 0 });
  const arm = ARMS[side];
  const shoulder = points[arm.shoulder];
  const elbow = points[arm.elbow];
  const wrist = points[arm.wrist];
  const hip = points[arm.hip];
  if (![shoulder, elbow, hip].every(isSeen)) return null;
  const angle = jointAngle(flat(hip), flat(shoulder), flat(elbow));
  if (angle === null) return null;
  const behind = Boolean(frame.landmarks) && isBehind(frame, side);
  const atMouth = Boolean(frame.landmarks) && isAtMouth(frame, side);
  return { angle, behind, atMouth, elbowAngle: isSeen(wrist) ? jointAngle(flat(shoulder), flat(elbow), flat(wrist)) : null };
}

// Tilt of the hip-to-shoulder line from upright, in degrees, in the picture. Null if hidden.
export function torsoTilt({ landmarks, width, height }, side) {
  const shoulder = landmarks?.[ARMS[side].shoulder];
  const hip = landmarks?.[ARMS[side].hip];
  if (!isSeen(shoulder) || !isSeen(hip)) return null;
  return (Math.atan2((shoulder.x - hip.x) * width, (hip.y - shoulder.y) * height) * 180) / Math.PI;
}
