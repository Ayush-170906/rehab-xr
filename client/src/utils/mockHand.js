// A pretend hand: the 21 points the hand model would give for a palm facing the camera, opened to
// `value` percent. Used by mock mode and by the drawing on the Today and Finish screens.
import { CLOSED } from "./handGrip.js";

const WIDTH = 640;
const HEIGHT = 480;
const WRIST = { x: WIDTH / 2, y: 380 };
const PALM = 110;
// Degrees from straight up toward the thumb, and knuckle distance in palm lengths: index to little.
const FINGERS = [[21, 0.96], [0, 1], [-18, 0.93], [-36, 0.86]];
const THUMB = [[52, 0.3], [56, 0.6]]; // the two joints that hardly move
const FLAT = [1.85, 1.95, 1.85, 1.55]; // fingertip distance of a flat hand, index to little

// `value`: one opening for the whole hand, or five, thumb first.
export function mockHand({ side }, value) {
  const [thumb, ...others] = Array.isArray(value) ? value : Array(5).fill(value);
  // A right palm facing the camera has its thumb on the right of the raw picture.
  const thumbSide = side === "right" ? 1 : -1;
  const at = (degrees, reach) => ({
    x: (WRIST.x + thumbSide * reach * PALM * Math.sin((degrees * Math.PI) / 180)) / WIDTH,
    y: (WRIST.y - reach * PALM * Math.cos((degrees * Math.PI) / 180)) / HEIGHT,
  });
  const fingers = FINGERS.flatMap(([degrees, knuckle], i) => {
    const tip = CLOSED + (others[i] / 100) * (FLAT[i] - CLOSED);
    return [
      at(degrees, knuckle),
      at(degrees, 1.3), // the middle joint stays out, so a fist looks curled
      at(degrees, (1.3 + tip) / 2),
      at(degrees, tip),
    ];
  });
  // The thumb tip swings out from the little finger's knuckle: 0.5 palm lengths closed, 1.2 open.
  const little = at(...FINGERS[3]);
  const out = at(46, 1.08);
  const across = { x: (out.x - little.x) * WIDTH, y: (out.y - little.y) * HEIGHT };
  const share = ((0.5 + (thumb / 100) * 0.7) * PALM) / Math.hypot(across.x, across.y);
  const tip = { x: little.x + (across.x * share) / WIDTH, y: little.y + (across.y * share) / HEIGHT };
  const [first, second] = THUMB.map(([degrees, reach]) => at(degrees, reach));
  const third = { x: (second.x + tip.x) / 2, y: (second.y + tip.y) / 2 };
  const hand = [at(0, 0), first, second, third, tip, ...fingers];
  return { hand, landmarks: null, world: null, width: WIDTH, height: HEIGHT, mock: true };
}
