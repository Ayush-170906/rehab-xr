import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import SessionSummary from "./components/SessionSummary.jsx";
import TodayScreen from "./components/TodayScreen.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import { completePlan, EXERCISES } from "./utils/exercises.js";
import { DEFAULT_EXERCISE, PATIENT_KEY } from "./utils/patient.js";
import { loadPatients, loadPlan, loadSessions, postJson, samplePlan } from "./utils/api.js";
import { suggestedTarget } from "./utils/suggestion.js";
import { personalBest } from "./utils/personalBest.js";

const idleSave = { status: "idle", message: "" };

export default function App() {
  const [mode, setMode] = useState("patient");
  const [screen, setScreen] = useState("today"); // "today" | "exercise" | "finish"
  const [startInMock, setStartInMock] = useState(false);
  const [people, setPeople] = useState({ patients: [], connected: true });
  const [chosenId, setChosenId] = useState(() => localStorage.getItem(PATIENT_KEY));
  const patient = people.patients.find((person) => person.patientId === chosenId) ?? people.patients[0] ?? null;
  const patientId = patient?.patientId;
  const [plan, setPlan] = useState(() => completePlan({ exercise: DEFAULT_EXERCISE }));
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);
  const [best, setBest] = useState(null);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    let active = true;
    loadPatients().then((loaded) => { if (active) setPeople(loaded); });
    return () => { active = false; };
  }, []);

  // A late answer for the previous patient is ignored.
  useEffect(() => {
    if (!patientId) return undefined;
    let active = true;
    loadPlan(patientId).then((loaded) => {
      if (active) setPlan(loaded ?? samplePlan(patientId) ?? completePlan({ exercise: DEFAULT_EXERCISE }));
    });
    return () => { active = false; };
  }, [patientId]);

  useEffect(() => {
    if (!patientId) return undefined;
    let active = true;
    setBest(null);
    loadSessions(patientId, plan.exercise).then((sessions) => { if (active) setBest(personalBest(sessions, plan)); });
    return () => { active = false; };
  }, [patientId, plan.exercise, plan.side, plan.maxSafeAngle, savedCount]);

  const handleComplete = useCallback((result) => {
    setSummary(result);
    setSaveState(idleSave);
    setSuggestion(null);
  }, []);

  async function saveSession() {
    setSaveState({ status: "saving", message: "" });
    try {
      await postJson("/api/sessions", {
        patientId,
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
      // The patient only sees the suggestion; the therapist decides.
      setSuggestion(suggestedTarget(await loadSessions(patientId, summary.exercise), plan));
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

  function startExercise(mock) {
    setStartInMock(mock);
    startNewSession();
    setScreen("exercise");
  }

  // Leaving the exercise, by any route, unmounts the camera and switches it off.
  function leaveExercise() {
    startNewSession();
    setScreen("today");
  }

  function changeMode(nextMode) {
    leaveExercise();
    setMode(nextMode);
  }

  function choosePatient(nextId) {
    localStorage.setItem(PATIENT_KEY, nextId);
    setChosenId(nextId);
    setPlan(samplePlan(nextId) ?? completePlan({ exercise: DEFAULT_EXERCISE }));
    leaveExercise();
  }

  return (
    <div className="app-shell">
      <Navbar mode={mode} onModeChange={changeMode} patients={people.patients} patient={patient} onPatientChange={choosePatient} />
      <main className="page-container">
        {!patient ? (
          <p className="muted">Loading…</p>
        ) : mode === "patient" && screen === "today" ? (
          <TodayScreen key={patientId} patient={patient} plan={plan} best={best} onStart={startExercise} />
        ) : mode === "patient" ? (
          <section aria-label="Exercise">
            <div className="panel tracking-panel">
              <div className="panel-heading">
                <h2>{EXERCISES[plan.exercise].name}</h2>
                <button type="button" className="secondary-button" onClick={leaveExercise}>Back</button>
              </div>
              <PoseTracker
                key={patientId}
                startInMock={startInMock}
                onComplete={handleComplete}
                sessionKey={sessionKey}
                plan={plan}
                best={best}
              />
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
          <TherapistDash key={patientId} patient={patient} connected={people.connected} onPlanSaved={setPlan} />
        )}
      </main>
      <footer className="app-footer">RehabXR prototype. Movement data stays on this device during pose tracking.</footer>
    </div>
  );
}
