// Speed numbers for the developer panel (?debug=1).
const KEEP_MS = 30000;

export function createStats() {
  return { samples: [] };
}

export function addSample(stats, { now, processMs, latencyMs = null }) {
  stats.samples.push({ now, processMs, latencyMs });
  while (now - stats.samples[0].now > KEEP_MS) stats.samples.shift();
}

function percentile(values, share) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

export function summarizeStats({ samples }, now) {
  const processTimes = samples.map((sample) => sample.processMs);
  const latencies = samples.map((sample) => sample.latencyMs).filter(Number.isFinite);
  const elapsed = samples.length ? now - samples[0].now : 0;
  return {
    posesPerSec: elapsed > 0 ? ((samples.length - 1) * 1000) / elapsed : 0,
    processMs: percentile(processTimes, 0.5) ?? 0,
    processP95: percentile(processTimes, 0.95) ?? 0,
    latencyMs: percentile(latencies, 0.5),
  };
}
