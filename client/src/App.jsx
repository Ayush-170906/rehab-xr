import { useCallback, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import XRScene from "./components/XRScene.jsx";

const initialMetrics = { angle: 75, reps: 0, maxAngle: 75, formMessage: "Raise your arm toward the target" };

export default function App() {
  const [mode, setMode] = useState("patient");
  const [metrics, setMetrics] = useState(initialMetrics);
  const [protocol, setProtocol] = useState({ targetAngle: 120, targetReps: 8 });

  const handleMetrics = useCallback((nextMetrics) => {
    setMetrics((current) => ({ ...nextMetrics, maxAngle: Math.max(current.maxAngle, nextMetrics.maxAngle) }));
  }, []);

  return (
    <div className="app-shell">
      <Navbar mode={mode} onModeChange={setMode} />
      <main className="page-container">
        {mode === "patient" ? (
          <section aria-labelledby="patient-title">
            <div className="page-heading">
              <div>
                <p className="eyebrow">YOUR MOVEMENT SESSION</p>
                <h1 id="patient-title">Small moves. Strong progress.</h1>
                <p className="muted">Reach toward the floating ring at a pace that feels comfortable.</p>
              </div>
              <div className="session-pill"><span className="status-dot" /> Session ready</div>
            </div>

            <div className="patient-grid">
              <div className="panel tracking-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">CAMERA TRACKING</p>
                    <h2>Upper-limb movement</h2>
                  </div>
                  <span className="live-tag">LIVE</span>
                </div>
                <PoseTracker
                  onMetrics={handleMetrics}
                  targetAngle={protocol.targetAngle}
                  targetReps={protocol.targetReps}
                />
              </div>
              <div className="panel scene-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">YOUR TARGET</p>
                    <h2>Reach &amp; return</h2>
                  </div>
                  <span className="metric-chip">{Math.round(metrics.angle)}°</span>
                </div>
                <XRScene angle={metrics.angle} targetAngle={protocol.targetAngle} />
                <div className="session-stats">
                  <div><span>Repetitions</span><strong>{metrics.reps} <small>/ {protocol.targetReps}</small></strong></div>
                  <div><span>Best reach</span><strong>{Math.round(metrics.maxAngle)}°</strong></div>
                </div>
                <p className="cue-text">{metrics.formMessage}</p>
              </div>
            </div>
          </section>
        ) : (
          <TherapistDash onProtocolChange={setProtocol} />
        )}
      </main>
      <footer className="app-footer">RehabXR prototype · Movement data stays on this device during pose tracking.</footer>
    </div>
  );
}
