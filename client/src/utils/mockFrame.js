// A pretend patient: the same body points the camera would give, with the chosen arm raised
// (or bent) to `value` degrees. Mock mode sends it through the camera path. `fault` shows bad form:
// an elbow bent, or an upper arm moved, by that many degrees.
import { EXERCISES } from "./exercises.js";
import { ARMS } from "./poseMetrics.js";

const WIDTH = 640;
const HEIGHT = 480;
const SHOULDER_Y = 190;
const HIP_Y = 344;
const UPPER_ARM = 90;
const FOREARM = 80;
const STILL_UPPER_ARM = 5; // degrees from the body during an elbow bend

const radians = (degrees) => (degrees * Math.PI) / 180;

export function mockFrame({ exercise, side }, value, fault = 0) {
  const { stand, needsWrist, backward } = EXERCISES[exercise];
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
  if (needsWrist) arm(ARMS[side], shoulderX, STILL_UPPER_ARM + fault, STILL_UPPER_ARM + fault + value, forward);
  else arm(ARMS[side], shoulderX, value, value + fault, backward ? -forward : forward);
  return { landmarks, world: null, width: WIDTH, height: HEIGHT, mock: true };
}
