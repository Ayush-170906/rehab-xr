// A pretend patient: the same body points the camera would give, with the chosen arm raised
// (or bent) to `value` degrees. Mock mode sends it through the camera path. `fault` shows bad form:
// an elbow bent, or an upper arm moved, by that many degrees.
import { EXERCISES } from "./exercises.js";
import { ARMS } from "./poseMetrics.js";
import { FULL_LIFT } from "./shrug.js";

const WIDTH = 640;
const HEIGHT = 480;
const SHOULDER_Y = 190;
const HIP_Y = 344;
const UPPER_ARM = 90;
const FOREARM = 80;
const STILL_UPPER_ARM = 5; // degrees from the body during an elbow bend

const radians = (degrees) => (degrees * Math.PI) / 180;

const EAR_Y = 125;

// Facing the camera, both shoulders lifted `value` percent of a full shrug. `fault` tips the head.
function mockShrug(value, fault) {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  const put = (index, x, y) => { landmarks[index] = { x: x / WIDTH, y: y / HEIGHT, z: 0, visibility: 1 }; };
  const y = SHOULDER_Y - (SHOULDER_Y - EAR_Y) * FULL_LIFT * (value / 100);
  put(0, WIDTH / 2, 128 + fault / 2);
  // Their left is on the right of the unmirrored picture.
  for (const [ear, arm, out] of [[7, ARMS.left, 1], [8, ARMS.right, -1]]) {
    put(ear, WIDTH / 2 + out * 22, EAR_Y);
    put(arm.shoulder, WIDTH / 2 + out * 51, y);
    put(arm.elbow, WIDTH / 2 + out * 58, y + UPPER_ARM);
    put(arm.wrist, WIDTH / 2 + out * 62, y + UPPER_ARM + FOREARM);
    put(arm.hip, WIDTH / 2 + out * 35, HIP_Y);
  }
  return { landmarks, world: null, width: WIDTH, height: HEIGHT, mock: true };
}

export function mockFrame({ exercise, side }, value, fault = 0) {
  const { stand, needsWrist, backward, upperShare, lift } = EXERCISES[exercise];
  if (lift) return mockShrug(value, fault);
  const facing = stand === "front";
  // In the unmirrored picture: a right side nearest the camera looks right; facing, it is on the left.
  const forward = (side === "right" ? 1 : -1) * (facing ? -1 : 1);
  const other = side === "right" ? "left" : "right";
  const shoulderX = WIDTH / 2 + (facing ? forward * 51 : 0);
  const otherX = WIDTH / 2 + (facing ? -forward * 51 : -forward * 13);

  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  const put = (index, x, y) => { landmarks[index] = { x: x / WIDTH, y: y / HEIGHT, z: 0, visibility: 1 }; };
  const arm = (indexes, x, upper, fore, direction) => {
    const elbowX = x + direction * UPPER_ARM * Math.sin(radians(upper));
    const elbowY = SHOULDER_Y + UPPER_ARM * Math.cos(radians(upper));
    put(indexes.shoulder, x, SHOULDER_Y);
    put(indexes.hip, x, HIP_Y);
    put(indexes.elbow, elbowX, elbowY);
    put(indexes.wrist, elbowX + direction * FOREARM * Math.sin(radians(fore)), elbowY + FOREARM * Math.cos(radians(fore)));
  };

  put(0, facing ? WIDTH / 2 : shoulderX + forward * 36, 128); // nose
  arm(ARMS[other], otherX, 4, 4, -forward);
  const upper = (upperShare ? upperShare * value : STILL_UPPER_ARM) + fault;
  if (needsWrist) arm(ARMS[side], shoulderX, upper, upper + value, forward);
  else arm(ARMS[side], shoulderX, value, value + fault, backward ? -forward : forward);
  return { landmarks, world: null, width: WIDTH, height: HEIGHT, mock: true };
}
