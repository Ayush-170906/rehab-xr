// A pretend hand: the 21 points the hand model would give for a palm facing the camera, opened to
// `value` percent. Used by mock mode and by the drawing on the Today and Finish screens.
import { CLOSED, OPEN } from "./handGrip.js";

const WIDTH = 640;
const HEIGHT = 480;
const WRIST = { x: WIDTH / 2, y: 380 };
const PALM = 110;
// Degrees from straight up toward the thumb, and knuckle distance in palm lengths: index to little.
const FINGERS = [[21, 0.96], [0, 1], [-18, 0.93], [-36, 0.86]];
const THUMB = [[52, 0.3], [56, 0.6], [52, 0.85], [46, 1.08]];

export function mockHand({ side }, value) {
  // A right palm facing the camera has its thumb on the right of the raw picture.
  const thumbSide = side === "right" ? 1 : -1;
  const at = (degrees, reach) => ({
    x: (WRIST.x + thumbSide * reach * PALM * Math.sin((degrees * Math.PI) / 180)) / WIDTH,
    y: (WRIST.y - reach * PALM * Math.cos((degrees * Math.PI) / 180)) / HEIGHT,
  });
  const tip = CLOSED + (value / 100) * (OPEN - CLOSED);
  const fingers = FINGERS.flatMap(([degrees, knuckle]) => [
    at(degrees, knuckle),
    at(degrees, 1.3), // the middle joint stays out, so a fist looks curled
    at(degrees, (1.3 + tip) / 2),
    at(degrees, tip),
  ]);
  const hand = [at(0, 0), ...THUMB.map(([degrees, reach]) => at(degrees, reach)), ...fingers];
  return { hand, landmarks: null, world: null, width: WIDTH, height: HEIGHT, mock: true };
}
