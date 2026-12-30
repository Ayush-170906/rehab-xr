import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import FinishScreen from "./components/FinishScreen.jsx";
import TodayScreen from "./components/TodayScreen.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import PatientList from "./components/PatientList.jsx";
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
  const [rangeFirst, setRangeFirst] = useState(false);
  const [painBefore, setPainBefore] = useState(undefined); // asked on Today, saved with the session
  const [people, setPeople] = useState({ patients: [], connected: true });
  const [peopleLoading, setPeopleLoading] = useState(true);
  const [openId, setOpenId] = useState(null); // the therapist's open patient; null shows the list
  const [chosenId, setChosenId] = useState(() => localStorage.getItem(PATIENT_KEY));
  const patient = people.patients.find((person) => person.patientId === chosenId) ?? people.patients[0] ?? null;
  const patientId = patient?.patientId;
  const openPatient = people.patients.find((person) => person.patientId === openId);
  const [plan, setPlan] = useState(() => completePlan({ exercise: DEFAULT_EXERCISE }));
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);
  const [best, setBest] = useState(null);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    let active = true;
    loadPatients().then((loaded) => {
      if (active) {
        setPeople(loaded);
        setPeopleLoading(false);
      }
    });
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
    setScreen("finish"); // leaving the exercise screen switches the camera off
    setSaveState(idleSave);
    setSuggestion(null);
  }, []);

  // The session is saved first, so a failed replay never loses it.
  async function saveReplay(sessionId) {
    try {
      await postJson(`/api/sessions/${sessionId}/replay`, { frames: summary.frames });
      return "saved";
    } catch {
      return "failed";
    }
  }

  async function retryReplay() {
    const { sessionId } = saveState;
    setSaveState({ ...saveState, replay: "saving" });
    const replay = await saveReplay(sessionId);
    setSaveState((state) => (state.sessionId === sessionId ? { ...state, replay } : state)); // unless they left
  }

  async function saveSession(painAfter, keepReplay) {
    setSaveState({ status: "saving", message: "" });
    try {
      const { session } = await postJson("/api/sessions", {
        patientId,
        exercise: summary.exercise,
        maxAngle: summary.maxAngle,
        repsCompleted: summary.reps,
        // Nothing about a hand's form is judged, so no score is stored for it.
        ...(EXERCISES[summary.exercise].scored && { accuracy: summary.accuracy, formErrors: summary.formErrors }),
        durationSec: summary.durationSec,
        side: summary.side,
        targetAngle: summary.targetAngle,
        targetReps: summary.targetReps,
        maxSafeAngle: summary.maxSafeAngle,
        overLimitCount: summary.overLimitCount,
        endedEarly: summary.endedEarly,
        startingRange: summary.startingRange,
        painBefore,
        painAfter,
      });
      const replay = keepReplay ? await saveReplay(session._id) : undefined;
      setSaveState({ status: "saved", message: "", sessionId: session._id, replay });
      setSavedCount((count) => count + 1);
      // The patient only sees the suggestion; the therapist decides.
      setSuggestion(suggestedTarget(await loadSessions(patientId), plan));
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

  const skipToday = (pain) => postJson("/api/sessions", { patientId, exercise: plan.exercise, painBefore: pain, skipped: true });

  function startExercise(mock, pain, range = false) {
    setRangeFirst(range);
    setStartInMock(mock);
    setPainBefore(pain);
    startNewSession();
    setScreen("exercise");
  }

  // Leaving the exercise, by any route, unmounts the camera and switches it off.
  function leaveExercise() {
    startNewSession();
    setPainBefore(undefined);
    setScreen("today");
  }

  function changeMode(nextMode) {
    leaveExercise();
    setOpenId(null);
    setMode(nextMode);
  }

  function choosePatient(nextId) {
    localStorage.setItem(PATIENT_KEY, nextId);
    setChosenId(nextId);
    setPlan(samplePlan(nextId) ?? completePlan({ exercise: DEFAULT_EXERCISE }));
    leaveExercise();
  }

  const notFound = window.location.pathname !== "/";

  return (
    <div className="app-shell">
      {/* No header while exercising or deciding whether to save: nothing to leave by accident. */}
      {!notFound && !(mode === "patient" && screen !== "today") && <Navbar mode={mode} onModeChange={changeMode} patients={people.patients} patient={patient} onPatientChange={choosePatient} />}
      <main className={`page-container${notFound ? " not-found-page" : ""}`}>
        {notFound ? (
          <section aria-labelledby="not-found-title">
            <h1 id="not-found-title">Page not found</h1>
            <p className="muted">That page isn't part of RehabXR.</p>
            <a className="primary-button link-button" href="/">Return to patient start</a>
          </section>
        ) : !patient ? (
          <section aria-labelledby="loading-title" aria-busy={peopleLoading}>
            <h1 id="loading-title">Loading patient workspace</h1>
            <div className="skeleton skeleton-block" aria-hidden="true" />
          </section>
        ) : mode === "patient" && screen === "today" ? (
          <TodayScreen key={patientId} patient={patient} plan={plan} best={best} onStart={startExercise} onSkip={skipToday} />
        ) : mode === "patient" && screen === "finish" && summary ? (
          <FinishScreen
            summary={summary}
            painBefore={painBefore}
            saveState={saveState}
            suggestion={suggestion}
            onSave={saveSession}
            onRetryReplay={retryReplay}
            onDone={leaveExercise}
            onRestart={() => startExercise(summary.mock, painBefore)}
          />
        ) : mode === "patient" ? (
          <section aria-label="Exercise">
            <PoseTracker
              key={patientId}
              startInMock={startInMock}
              rangeFirst={rangeFirst}
              onBack={leaveExercise}
              onComplete={handleComplete}
              sessionKey={sessionKey}
              plan={plan}
              best={best}
            />
          </section>
        ) : openPatient ? (
          <TherapistDash
            key={openId}
            patient={openPatient}
            connected={people.connected}
            onBack={() => setOpenId(null)}
            // The patient screen holds the chosen patient's plan; another patient's must not land there.
            onPlanSaved={openId === patientId ? setPlan : undefined}
          />
        ) : (
          <PatientList people={people} onOpen={setOpenId} />
        )}
      </main>
      <footer className="app-footer">
        <p>© 2026 RehabXR. Webcam pose estimates are for demonstration only—not medical advice.</p>
        <nav className="footer-links" aria-label="Legal information">
          <button type="button" onClick={() => document.getElementById("privacy-policy").showModal()}>Privacy policy</button>
          <button type="button" onClick={() => document.getElementById("terms-of-service").showModal()}>Terms of service</button>
        </nav>
        <dialog id="privacy-policy" className="policy-dialog" aria-labelledby="privacy-title">
          <h2 id="privacy-title">Privacy policy</h2>
          <p>Camera frames are processed on this device and are not uploaded or saved. Session records, including joint-angle measurements, pain scores, exercise plans and repetition counts, are stored in the local database.</p>
          <p>Movement replay is optional and off by default. When selected, the app stores joint positions with the angle and form mark shown during the session; it does not store video.</p>
          <form method="dialog"><button className="secondary-button">Close</button></form>
        </dialog>
        <dialog id="terms-of-service" className="policy-dialog" aria-labelledby="terms-title">
          <h2 id="terms-title">Terms of service</h2>
          <p>RehabXR is a demonstration prototype for sample data. Webcam estimates can be inaccurate and are not medical advice, diagnosis or treatment. Use the app only with a physiotherapist's guidance.</p>
          <form method="dialog"><button className="secondary-button">Close</button></form>
        </dialog>
      </footer>
    </div>
  );
}
