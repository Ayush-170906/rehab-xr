import { useEffect, useRef, useState } from "react";
import { summarizeStats } from "../utils/trackingStats.js";

function graphicsChip() {
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

const show = (value, digits = 0) => (Number.isFinite(value) ? value.toFixed(digits) : "–");
const readAngles = ({ flat, depth } = {}) => [flat?.angle, depth?.angle, flat?.elbowAngle, depth?.elbowAngle];
const describeAngles = ([shoulder2d, shoulder3d, elbow2d, elbow3d]) => (
  `shoulder 2D ${show(shoulder2d)}°, 3D ${show(shoulder3d)}° · elbow 2D ${show(elbow2d)}°, 3D ${show(elbow3d)}°`
);
const WAIT_MS = 5000;
const AVERAGE_MS = 3000;

// Developer-only tracking numbers, shown with ?debug=1.
export default function DebugPanel({ statsRef }) {
  const [chip] = useState(graphicsChip);
  const [copied, setCopied] = useState("");
  const [, refresh] = useState(0);
  const [measured, setMeasured] = useState("");
  const timerRef = useRef(null);

  useEffect(() => () => window.clearInterval(timerRef.current), []);

  // Time to take position, then average 3 seconds while holding still.
  function measureAngles() {
    window.clearInterval(timerRef.current);
    const startedAt = performance.now();
    const samples = [];
    setMeasured("Get into position…");
    timerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      if (elapsed < WAIT_MS) return;
      if (elapsed < WAIT_MS + AVERAGE_MS) {
        samples.push(readAngles(statsRef.current.angles));
        setMeasured("Hold still…");
        return;
      }
      window.clearInterval(timerRef.current);
      const averages = [0, 1, 2, 3].map((column) => {
        const values = samples.map((sample) => sample[column]).filter(Number.isFinite);
        return values.reduce((sum, value) => sum + value, 0) / values.length;
      });
      setMeasured(`Done: ${describeAngles(averages)}`);
    }, 100);
  }

  useEffect(() => {
    const timer = window.setInterval(() => refresh((count) => count + 1), 250);
    return () => window.clearInterval(timer);
  }, []);

  const { stats, width, height, delegate, raw, smoothed, ratio, fingers } = statsRef.current;
  const view = summarizeStats(stats, performance.now());
  const seconds = stats.samples.length ? (performance.now() - stats.samples[0].now) / 1000 : 0;
  const row = `| ${new Date().toISOString().slice(0, 10)} | CHANGE | ${width}×${height} | ${show(view.posesPerSec, 1)} | ${show(view.processMs)} (p95 ${show(view.processP95)}) | ${show(view.latencyMs)} |`;

  async function copyRow() {
    try {
      await navigator.clipboard.writeText(row);
      setCopied("Copied");
    } catch {
      setCopied("Copy blocked. Select the row below.");
    }
  }

  return (
    <section className="debug-panel" aria-label="Developer tracking numbers">
      <dl>
        <div><dt>Poses per second</dt><dd>{show(view.posesPerSec, 1)}</dd></div>
        <div><dt>Processing</dt><dd>{show(view.processMs)} ms, p95 {show(view.processP95)} ms</dd></div>
        <div><dt>Movement to screen</dt><dd>{show(view.latencyMs)} ms</dd></div>
        <div><dt>Camera</dt><dd>{width}×{height}</dd></div>
        <div><dt>Angle raw / smoothed</dt><dd>{show(raw)}° / {show(smoothed)}°</dd></div>
        {/* Finger length in palm lengths: what a flat hand and a fist read sets the 0 to 100 scale. */}
        {ratio != null && <div><dt>Hand ratio</dt><dd>{show(ratio, 2)}</dd></div>}
        {fingers && <div><dt>Finger ratios, thumb to little</dt><dd>{fingers.map((value) => show(value, 2)).join(" · ")}</dd></div>}
        <div><dt>Model runs on</dt><dd>{delegate ?? "–"}</dd></div>
        <div><dt>Graphics chip</dt><dd>{chip}</dd></div>
        <div><dt>Measured over</dt><dd>{show(Math.min(30, seconds))} s of 30</dd></div>
      </dl>
      <button type="button" className="secondary-button" onClick={copyRow}>Copy row</button>
      <span role="status">{copied}</span>
      <code>{row}</code>
      <p>Live: {describeAngles(readAngles(statsRef.current.angles))}</p>
      <button type="button" className="secondary-button" onClick={measureAngles}>Measure in 5 seconds</button>
      <span role="status">{measured}</span>
    </section>
  );
}
