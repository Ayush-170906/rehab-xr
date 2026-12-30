import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import SessionSummary from "./components/SessionSummary.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import { completePlan, EXERCISES } from "./utils/exercises.js";
import { DEFAULT_EXERCISE, PATIENT_ID } from "./utils/patient.js";
import { suggestedTarget } from "./utils/suggestion.js";
import { personalBest } from "./utils/personalBest.js";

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
  const [plan, setPlan] = useState(() => completePlan({ exercise: DEFAULT_EXERCISE }));
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);
  const [best, setBest] = useState(null);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/protocol/active?patientId=${PATIENT_ID}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => { if (active && body?.protocol) setPlan(body.protocol); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setBest(null);
    fetch(`/api/sessions?patientId=${PATIENT_ID}&exercise=${plan.exercise}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => { if (active && body) setBest(personalBest(body.sessions ?? [], plan)); })
      .catch(() => {});
    return () => { active = false; };
  }, [plan.exercise, plan.side, plan.maxSafeAngle, savedCount]);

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
      setSavedCount((count) => count + 1);
      setSuggestion(await loadSuggestion().catch(() => null));
    } catch (error) {
      setSaveState({ status: "error", message: `${error.message}. Check that the API and MongoDB are running.` });
    }
  }

  function startNewSession() {
    setSummary(null);
    setSaveState(idleSave);
    setSuggestion(null);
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
                <p className="muted">Raise your arm to the ring at a pace that feels comfortable.</p>
              </div>
              <div className="session-pill"><span className="status-dot" /> Session ready</div>
            </div>

            <div className="patient-stage">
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
                  onComplete={handleComplete}
                  sessionKey={sessionKey}
                  plan={plan}
                  best={best}
                />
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
