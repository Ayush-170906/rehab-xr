import { jointAngle } from "./angleMath.js";

export const VISIBILITY_THRESHOLD = 0.45;
export const ARMS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24 },
};

export const isSeen = (point) => Boolean(point) && (point.visibility ?? 0) >= VISIBILITY_THRESHOLD;

// Shoulder and elbow angle of one arm.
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
  return { angle, elbowAngle: isSeen(wrist) ? jointAngle(flat(shoulder), flat(elbow), flat(wrist)) : null };
}

// Tilt of the hip-to-shoulder line from upright, in degrees, in the picture. Null if hidden.
export function torsoTilt({ landmarks, width, height }, side) {
  const shoulder = landmarks?.[ARMS[side].shoulder];
  const hip = landmarks?.[ARMS[side].hip];
  if (!isSeen(shoulder) || !isSeen(hip)) return null;
  return (Math.atan2((shoulder.x - hip.x) * width, (hip.y - shoulder.y) * height) * 180) / Math.PI;
}
