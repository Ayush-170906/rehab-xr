import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import PoseTracker from "./components/PoseTracker.jsx";
import FinishScreen from "./components/FinishScreen.jsx";
import MyProgress from "./components/MyProgress.jsx";
import TodayScreen from "./components/TodayScreen.jsx";
import TherapistDash from "./components/TherapistDash.jsx";
import PatientList from "./components/PatientList.jsx";
import { completePlan, EXERCISES } from "./utils/exercises.js";
import { DEFAULT_EXERCISE, PATIENT_KEY } from "./utils/patient.js";
import { loadPatients, loadSessions, postJson } from "./utils/api.js";
import { suggestedTarget } from "./utils/suggestion.js";
import { personalBest } from "./utils/personalBest.js";
import { patientProgress } from "./utils/patientProgress.js";
import { ALL_DAYS, painCarried, todayState } from "./utils/programme.js";

const idleSave = { status: "idle", message: "" };
const DEFAULT_PLAN = completePlan({ exercise: DEFAULT_EXERCISE });

export default function App() {
  const [mode, setMode] = useState("patient");
  const [screen, setScreen] = useState("today"); // "today" | "progress" | "exercise" | "finish"
  const [startInMock, setStartInMock] = useState(false);
  const [rangeFirst, setRangeFirst] = useState(false);
  const [painBefore, setPainBefore] = useState(undefined); // asked on Today, saved with the session
  const [people, setPeople] = useState({ patients: [], connected: true });
  const [openId, setOpenId] = useState(null); // the therapist's open patient; null shows the list
  const [chosenId, setChosenId] = useState(() => localStorage.getItem(PATIENT_KEY));
  const patient = people.patients.find((person) => person.patientId === chosenId) ?? people.patients[0] ?? null;
  const patientId = patient?.patientId;
  const openPatient = people.patients.find((person) => person.patientId === openId);
  const [history, setHistory] = useState(null); // this patient's sessions, newest first; null while loading
  const [picked, setPicked] = useState(null); // an exercise the patient chose; null: the next one
  const stored = patient?.programme;
  const programme = {
    exercises: stored?.exercises?.length ? stored.exercises : [DEFAULT_PLAN],
    days: stored?.days ?? ALL_DAYS,
    paused: stored?.paused ?? false,
  };
  const now = new Date();
  const today = todayState(programme, history ?? [], now);
  const plan = programme.exercises.find((each) => each.exercise === picked) ?? today.next ?? programme.exercises[0];
  const best = personalBest(history ?? [], plan);
  const progressLines = history ? patientProgress(history, plan, now) : [];
  const carriedPain = painCarried(history ?? [], now);
  const [sessionKey, setSessionKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [saveState, setSaveState] = useState(idleSave);
  const [suggestion, setSuggestion] = useState(null);

  useEffect(() => {
    let active = true;
    loadPatients().then((loaded) => { if (active) setPeople(loaded); });
    return () => { active = false; };
  }, []);

  // A late answer for the previous patient is ignored.
  useEffect(() => {
    if (!patientId) return undefined;
    let active = true;
    setHistory(null);
    loadSessions(patientId).then((sessions) => { if (active) setHistory(sessions); });
    return () => { active = false; };
  }, [patientId]);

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

  async function saveSession(painAfter, keepReplay, comment) {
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
        holdSec: summary.holdSec,
        overLimitCount: summary.overLimitCount,
        endedEarly: summary.endedEarly,
        startingRange: summary.startingRange,
        painBefore,
        painAfter,
        comment,
      });
      const replay = keepReplay ? await saveReplay(session._id) : undefined;
      setSaveState({ status: "saved", message: "", sessionId: session._id, replay });
      setHistory((sessions) => [session, ...(sessions ?? [])]);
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

  async function skipToday(pain) {
    const { session } = await postJson("/api/sessions", { patientId, exercise: plan.exercise, painBefore: pain, skipped: true });
    setHistory((sessions) => [session, ...(sessions ?? [])]);
  }

  function startExercise(mock, pain, range = false, exercise = plan.exercise) {
    setPicked(exercise); // stays put while its session is saved
    setRangeFirst(range);
    setStartInMock(mock);
    setPainBefore(pain);
    startNewSession();
    setScreen("exercise");
  }

  // Leaving the exercise, by any route, unmounts the camera and switches it off.
  function leaveExercise() {
    setPicked(null);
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
    leaveExercise();
  }

  return (
    <div className="app-shell">
      {/* No header while exercising or deciding whether to save: nothing to leave by accident. */}
      {!(mode === "patient" && (screen === "exercise" || screen === "finish")) && <Navbar mode={mode} onModeChange={changeMode} patients={people.patients} patient={patient} onPatientChange={choosePatient} />}
      <main className="page-container">
        {!patient ? (
          <p className="muted">Loading…</p>
        ) : mode === "patient" && screen === "today" ? (
          <TodayScreen key={patientId} patient={patient} plan={plan} best={best} progress={progressLines} today={today} days={programme.days} picked={picked} carriedPain={carriedPain} onPick={setPicked} onStart={startExercise} onSkip={skipToday} onProgress={() => setScreen("progress")} />
        ) : mode === "patient" && screen === "progress" ? (
          <MyProgress key={patientId} sessions={history} exercises={programme.exercises} onBack={() => setScreen("today")} />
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
            next={programme.paused ? null : today.items.find((item) => !item.session && item.plan.exercise !== summary.exercise)?.plan ?? null}
            onNext={(painAfter, exercise) => startExercise(false, painAfter, false, exercise)}
          />
        ) : mode === "patient" ? (
          <section aria-label="Exercise">
            <PoseTracker
              key={patientId}
              startInMock={startInMock}
              rangeFirst={rangeFirst}
              patientId={patientId}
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
            onPatientChanged={(changed) => setPeople((now) => ({ ...now, patients: now.patients.map((person) => (person.patientId === changed.patientId ? changed : person)) }))}
            onRemoved={(gone) => { setOpenId(null); setPeople((now) => ({ ...now, patients: now.patients.filter((person) => person.patientId !== gone) })); }}
          />
        ) : (
          <PatientList people={people} onOpen={setOpenId} onAdded={(added) => setPeople((now) => ({ ...now, patients: [...now.patients, added] }))} />
        )}
      </main>
      <footer className="app-footer">RehabXR prototype. Movement data stays on this device during pose tracking.</footer>
    </div>
  );
}
