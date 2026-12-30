import { useEffect, useState } from "react";
import { summarizeStats } from "../utils/trackingStats.js";

function graphicsChip() {
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

const show = (value, digits = 0) => (Number.isFinite(value) ? value.toFixed(digits) : "–");

// Developer-only tracking numbers, shown with ?debug=1.
export default function DebugPanel({ statsRef }) {
  const [chip] = useState(graphicsChip);
  const [copied, setCopied] = useState("");
  const [, refresh] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => refresh((count) => count + 1), 250);
    return () => window.clearInterval(timer);
  }, []);

  const { stats, width, height, delegate, raw, smoothed } = statsRef.current;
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
        <div><dt>Model runs on</dt><dd>{delegate ?? "–"}</dd></div>
        <div><dt>Graphics chip</dt><dd>{chip}</dd></div>
        <div><dt>Measured over</dt><dd>{show(Math.min(30, seconds))} s of 30</dd></div>
      </dl>
      <button type="button" className="secondary-button" onClick={copyRow}>Copy row</button>
      <span role="status">{copied}</span>
      <code>{row}</code>
    </section>
  );
}
