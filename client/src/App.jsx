import { useCallback, useEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import SessionSummary from "./components/SessionSummary.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import XRScene from "./components/XRScene.jsx";
import { completePlan } from "./utils/exercises.js";
import { EXERCISE, PATIENT_ID } from "./utils/patient.js";

const emptyMetrics = { angle: 0, reps: 0, maxAngle: 0, formMessage: "Raise your arm toward the target" };
const idleSave = { status: "idle", message: "" };
const RAISE_STEP = 5;
const PATIENT_QUERY = `patientId=${PATIENT_ID}&exercise=${EXERCISE}`;

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ patientId: PATIENT_ID, exercise: EXERCISE, ...payload }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

export default function App() {
  const [mode, setMode] = useState("patient");
  const [metrics, setMetrics] = useState(emptyMetrics);
  const [protocol, setProtocol] = useState({ targetAngle: 120, targetReps: 8 });
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);
  const angleRef = useRef(0);
  const [side, setSide] = useState("right");

  useEffect(() => {
    let active = true;
    fetch(`/api/protocol?${PATIENT_QUERY}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (active && body?.protocol) {
          setProtocol({ targetAngle: body.protocol.targetAngle, targetReps: body.protocol.targetReps });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleMetrics = useCallback((nextMetrics) => setMetrics(nextMetrics), []);
  const handleComplete = useCallback((result) => {
    setSummary(result);
    setSaveState(idleSave);
    setSuggestion(null);
  }, []);

  // +5° is only a suggestion after two sessions at 90% or better; a person accepts it.
  async function loadSuggestion() {
    const response = await fetch(`/api/sessions?${PATIENT_QUERY}`);
    if (!response.ok) return null;
    const { sessions = [] } = await response.json();
    const lastTwo = sessions.slice(0, 2);
    const ready = lastTwo.length === 2 && lastTwo.every((session) => session.accuracy >= 90);
    const targetAngle = Math.min(180, protocol.targetAngle + RAISE_STEP);
    return ready && targetAngle > protocol.targetAngle ? { targetAngle } : null;
  }

  async function saveSession() {
    setSaveState({ status: "saving", message: "" });
    try {
      await postJson("/api/sessions", {
        maxAngle: summary.maxAngle,
        repsCompleted: summary.reps,
        accuracy: summary.accuracy,
        formErrors: summary.formErrors,
        durationSec: summary.durationSec,
      });
      setSaveState({ status: "saved", message: "Session saved. The therapist chart is updated." });
      setSuggestion(await loadSuggestion().catch(() => null));
    } catch (error) {
      setSaveState({ status: "error", message: `${error.message}. Check that the API and MongoDB are running.` });
    }
  }

  async function applySuggestion() {
    const next = { targetAngle: suggestion.targetAngle, targetReps: protocol.targetReps };
    try {
      await postJson("/api/protocol", next);
      setProtocol(next);
      setSuggestion(null);
      setSaveState({ status: "saved", message: `Target raised to ${next.targetAngle}°.` });
    } catch (error) {
      setSaveState({ status: "saved", message: `${error.message}. The target was not changed.` });
    }
  }

  function startNewSession() {
    setSummary(null);
    setSaveState(idleSave);
    setSuggestion(null);
    setMetrics(emptyMetrics);
    setSessionKey((key) => key + 1);
  }

  function chooseSide(nextSide) {
    setSide(nextSide);
    startNewSession();
  }

  const plan = completePlan({ exercise: EXERCISE, side, ...protocol });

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
                <fieldset className="arm-choice">
                  <legend>Which arm?</legend>
                  {[["left", "Left"], ["right", "Right"]].map(([value, label]) => (
                    <label key={value}>
                      <input type="radio" name="arm" value={value} checked={side === value} onChange={() => chooseSide(value)} />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <PoseTracker
                  onMetrics={handleMetrics}
                  angleRef={angleRef}
                  onComplete={handleComplete}
                  sessionKey={sessionKey}
                  plan={plan}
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
                <XRScene angle={metrics.angle} angleRef={angleRef} targetAngle={protocol.targetAngle} />
                <div className="session-stats">
                  <div><span>Repetitions</span><strong>{metrics.reps} <small>/ {protocol.targetReps}</small></strong></div>
                  <div><span>Best reach</span><strong>{Math.round(metrics.maxAngle)}°</strong></div>
                </div>
                <p className={`cue-text ${metrics.tone ?? ""}`}>{metrics.formMessage}</p>
              </div>
            </div>
            {summary && (
              <SessionSummary
                summary={summary}
                targetReps={protocol.targetReps}
                saveState={saveState}
                suggestion={suggestion}
                onSave={saveSession}
                onApplySuggestion={applySuggestion}
                onNewSession={startNewSession}
              />
            )}
          </section>
        ) : (
          <TherapistDash onProtocolChange={setProtocol} />
        )}
      </main>
      <footer className="app-footer">RehabXR prototype · Movement data stays on this device during pose tracking.</footer>
    </div>
  );
}
