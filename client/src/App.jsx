import { useCallback, useEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import SessionSummary from "./components/SessionSummary.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import XRScene from "./components/XRScene.jsx";
import { completePlan, EXERCISES } from "./utils/exercises.js";
import { DEFAULT_EXERCISE, PATIENT_ID } from "./utils/patient.js";
import { suggestedTarget } from "./utils/suggestion.js";

const emptyMetrics = { angle: 0, reps: 0, maxAngle: 0, formMessage: "Raise your arm toward the target" };
const idleSave = { status: "idle", message: "" };

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ patientId: PATIENT_ID, ...payload }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

export default function App() {
  const [mode, setMode] = useState("patient");
  const [metrics, setMetrics] = useState(emptyMetrics);
  const [plan, setPlan] = useState(() => completePlan({ exercise: DEFAULT_EXERCISE }));
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);
  const angleRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/protocol/active?patientId=${PATIENT_ID}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => { if (active && body?.protocol) setPlan(body.protocol); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleMetrics = useCallback((nextMetrics) => setMetrics(nextMetrics), []);
  const handleComplete = useCallback((result) => {
    setSummary(result);
    setSaveState(idleSave);
    setSuggestion(null);
  }, []);

  // The patient only sees the suggestion; the therapist decides.
  async function loadSuggestion() {
    const response = await fetch(`/api/sessions?patientId=${PATIENT_ID}&exercise=${summary.exercise}`);
    if (!response.ok) return null;
    const { sessions = [] } = await response.json();
    return suggestedTarget(sessions, plan);
  }

  async function saveSession() {
    setSaveState({ status: "saving", message: "" });
    try {
      await postJson("/api/sessions", {
        exercise: summary.exercise,
        maxAngle: summary.maxAngle,
        repsCompleted: summary.reps,
        accuracy: summary.accuracy,
        formErrors: summary.formErrors,
        durationSec: summary.durationSec,
        side: summary.side,
        targetAngle: summary.targetAngle,
        targetReps: summary.targetReps,
        maxSafeAngle: summary.maxSafeAngle,
        overLimitCount: summary.overLimitCount,
        endedEarly: summary.endedEarly,
      });
      setSaveState({ status: "saved", message: "Session saved. The therapist chart is updated." });
      setSuggestion(await loadSuggestion().catch(() => null));
    } catch (error) {
      setSaveState({ status: "error", message: `${error.message}. Check that the API and MongoDB are running.` });
    }
  }

  function startNewSession() {
    setSummary(null);
    setSaveState(idleSave);
    setSuggestion(null);
    setMetrics(emptyMetrics);
    setSessionKey((key) => key + 1);
  }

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
                    <h2>{EXERCISES[plan.exercise].name}</h2>
                    <p className="plan-line">
                      {plan.side === "left" ? "Left" : "Right"} arm. {plan.targetReps} reps to {plan.targetAngle}°. Safe limit {plan.maxSafeAngle}°.
                    </p>
                  </div>
                  <span className="live-tag">LIVE</span>
                </div>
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
                <XRScene angle={metrics.angle} angleRef={angleRef} targetAngle={plan.targetAngle} />
                <div className="session-stats">
                  <div><span>Repetitions</span><strong>{metrics.reps} <small>/ {plan.targetReps}</small></strong></div>
                  <div><span>Best reach</span><strong>{Math.round(metrics.maxAngle)}°</strong></div>
                </div>
                <p className={`cue-text ${metrics.tone ?? ""}`}>{metrics.formMessage}</p>
              </div>
            </div>
            {summary && (
              <SessionSummary
                summary={summary}
                saveState={saveState}
                suggestion={suggestion}
                onSave={saveSession}
                onNewSession={startNewSession}
              />
            )}
          </section>
        ) : (
          <TherapistDash onPlanSaved={setPlan} />
        )}
      </main>
      <footer className="app-footer">RehabXR prototype · Movement data stays on this device during pose tracking.</footer>
    </div>
  );
}
