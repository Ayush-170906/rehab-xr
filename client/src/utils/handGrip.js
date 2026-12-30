// How far a hand is open, from the 21 points of the hand model. Pure maths, unit tested.

// Fingertip distance from the wrist, in palm lengths, for a fist and a flat hand. One scale for
// everybody, so days can be compared. Starting values; adjust them after camera checks.
export const CLOSED = 1.0;
export const OPEN = 1.8;

export const WRIST = 0;
export const TIPS = [8, 12, 16, 20]; // index to little finger; the thumb moves sideways
const MIDDLE_KNUCKLE = 9;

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

export function handOpening(hand, size) {
  const ratio = fingerRatio(hand, size);
  return ratio === null ? null : Math.min(Math.max(((ratio - CLOSED) / (OPEN - CLOSED)) * 100, 0), 100);
}

// In the unmirrored picture the knuckles of a right palm run anticlockwise around the wrist.
// shortcut: the back of the other hand looks the same; use the model's depth if that matters.
export function palmShown(hand, size, side) {
  const wrist = pixel(hand[WRIST], size);
  const [index, little] = [hand[5], hand[17]].map((point) => pixel(point, size));
  const turn = (index.x - wrist.x) * (little.y - wrist.y) - (index.y - wrist.y) * (little.x - wrist.x);
  return side === "right" ? turn < 0 : turn > 0;
}

// Where the fingertips are at `percent`: an arc around the wrist, in picture pixels.
export function gripArc(hand, size, percent) {
  const wrist = pixel(hand[WRIST], size);
  const knuckle = pixel(hand[MIDDLE_KNUCKLE], size);
  return {
    x: wrist.x,
    y: wrist.y,
    radius: palmLength(hand, size) * (CLOSED + (percent / 100) * (OPEN - CLOSED)),
    direction: Math.atan2(knuckle.y - wrist.y, knuckle.x - wrist.x),
  };
}
