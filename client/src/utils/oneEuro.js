// One Euro filter: heavy smoothing when the value is still, light when it moves fast.
const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

export function createOneEuro({ minCutoff = 1, beta = 0.05, dCutoff = 1, maxGapMs = 300 } = {}) {
  let x = null;
  let speed = 0;
  let lastMs = 0;
  return (value, nowMs) => {
    if (x === null || nowMs - lastMs > maxGapMs) {
      x = value;
      speed = 0;
      lastMs = nowMs;
      return x;
    }
    const dt = (nowMs - lastMs) / 1000;
    if (dt <= 0) return x;
    lastMs = nowMs;
    speed += alpha(dCutoff, dt) * ((value - x) / dt - speed);
    x += alpha(minCutoff + beta * Math.abs(speed), dt) * (value - x);
    return x;
  };
}
