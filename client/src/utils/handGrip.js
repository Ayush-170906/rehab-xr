// How far a hand is open, from the 21 points of the hand model. Pure maths, unit tested.

// Fingertip distance from the wrist, in palm lengths, for a fist and a flat hand. One scale for
// everybody, so days can be compared. Starting values; adjust them after camera checks.
export const CLOSED = 1.0;
export const OPEN = 1.8;

export const WRIST = 0;
export const TIPS = [8, 12, 16, 20]; // index to little finger; the thumb moves sideways
const MIDDLE_KNUCKLE = 9;

// Each finger on its own, thumb first. Fingers differ in length, so each has its own flat value;
// the four average OPEN. The thumb is measured from the little finger's knuckle, as it moves
// across the palm. Starting values; adjust them after camera checks.
const FINGERS = [
  { tip: 4, from: 17, closed: 0.5, open: 1.2 },
  { tip: 8, from: WRIST, knuckle: 5, closed: CLOSED, open: 1.85 },
  { tip: 12, from: WRIST, knuckle: 9, closed: CLOSED, open: 1.95 },
  { tip: 16, from: WRIST, knuckle: 13, closed: CLOSED, open: 1.85 },
  { tip: 20, from: WRIST, knuckle: 17, closed: CLOSED, open: 1.55 },
];
const LET_GO = 5; // percent below the target before a tick goes, so it doesn't flicker

const pixel = (point, { width, height }) => ({ x: point.x * width, y: point.y * height });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const palmLength = (hand, size) => distance(pixel(hand[WRIST], size), pixel(hand[MIDDLE_KNUCKLE], size));

// Null when a needed point is missing.
export function fingerRatio(hand, size) {
  if (![WRIST, MIDDLE_KNUCKLE, ...TIPS].every((i) => Number.isFinite(hand?.[i]?.x) && Number.isFinite(hand[i].y))) return null;
  const wrist = pixel(hand[WRIST], size);
  const palm = palmLength(hand, size);
  if (!palm) return null;
  return TIPS.reduce((sum, i) => sum + distance(wrist, pixel(hand[i], size)), 0) / TIPS.length / palm;
}

const percent = (ratio, closed, open) => Math.min(Math.max(((ratio - closed) / (open - closed)) * 100, 0), 100);

export function handOpening(hand, size) {
  const ratio = fingerRatio(hand, size);
  return ratio === null ? null : percent(ratio, CLOSED, OPEN);
}

// Each finger's length in palm lengths, thumb first. Null when a needed point is missing.
export function fingerRatios(hand, size) {
  if (fingerRatio(hand, size) === null || ![4, 17].every((i) => Number.isFinite(hand[i]?.x) && Number.isFinite(hand[i].y))) return null;
  const palm = palmLength(hand, size);
  return FINGERS.map(({ tip, from }) => distance(pixel(hand[from], size), pixel(hand[tip], size)) / palm);
}

export function fingerOpenings(hand, size) {
  return fingerRatios(hand, size)?.map((ratio, i) => percent(ratio, FINGERS[i].closed, FINGERS[i].open)) ?? null;
}

// Thumb tip to a fingertip, in palm lengths: touching, and clearly apart. Starting values; adjust
// them after camera checks.
export const TOUCHING = 0.25;
export const APART = 0.9;
export const THUMB_TIP = 4;

// `finger`: 0 index to 3 little. 100 is touching. Null when a needed point is missing.
export function pinchCloseness(hand, size, finger) {
  const tip = TIPS[finger];
  if (![WRIST, MIDDLE_KNUCKLE, THUMB_TIP, tip].every((i) => Number.isFinite(hand?.[i]?.x) && Number.isFinite(hand[i].y))) return null;
  const palm = palmLength(hand, size);
  return palm ? percent(distance(pixel(hand[THUMB_TIP], size), pixel(hand[tip], size)) / palm, APART, TOUCHING) : null;
}

// Which fingers have reached the target. `before` is the last answer, or null.
export function reachedFingers(openings, target, before) {
  return openings.map((opening, i) => opening >= target - (before?.[i] ? LET_GO : 0));
}

// In the unmirrored picture the knuckles of a right palm run anticlockwise around the wrist.
// shortcut: the back of the other hand looks the same; use the model's depth if that matters.
export function palmShown(hand, size, side) {
  const wrist = pixel(hand[WRIST], size);
  const [index, little] = [hand[5], hand[17]].map((point) => pixel(point, size));
  const turn = (index.x - wrist.x) * (little.y - wrist.y) - (index.y - wrist.y) * (little.x - wrist.x);
  return side === "right" ? turn < 0 : turn > 0;
}

// Where each of the four fingertips is at `opening` percent, in picture pixels: a curve to reach.
export function targetCurve(hand, size, opening) {
  const wrist = pixel(hand[WRIST], size);
  const palm = palmLength(hand, size);
  return FINGERS.slice(1).map(({ tip, knuckle, closed, open }) => {
    // Along the finger as it points now; a finger curled onto the wrist points along its knuckle.
    const end = distance(wrist, pixel(hand[tip], size)) > palm / 2 ? pixel(hand[tip], size) : pixel(hand[knuckle], size);
    const reach = palm * (closed + (opening / 100) * (open - closed));
    const length = distance(wrist, end) || 1;
    return { x: wrist.x + ((end.x - wrist.x) / length) * reach, y: wrist.y + ((end.y - wrist.y) / length) * reach };
  });
}
