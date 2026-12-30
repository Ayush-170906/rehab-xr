// Limits how often per-frame values reach React; reps and messages are never delayed.
export function createPublisher(publish, intervalMs = 100) {
  let last = null;
  let lastAt = Number.NEGATIVE_INFINITY;
  return (metrics, now) => {
    const changed = !last || metrics.reps !== last.reps || metrics.formMessage !== last.formMessage;
    if (!changed && now - lastAt < intervalMs) return;
    last = metrics;
    lastAt = now;
    publish(metrics);
  };
}
