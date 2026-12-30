import { useEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";
import { loadAllSessions, sendJson } from "../utils/api.js";
import { amount, EXERCISES, isExercise } from "../utils/exercises.js";
import { DEFAULT_EXERCISE } from "../utils/patient.js";
import { alertOptions } from "../utils/patientRows.js";
import { nameOf } from "../utils/programme.js";
import { progress } from "../utils/progress.js";
import { redFlags, shortDate } from "../utils/redFlags.js";
import { chartRows } from "../utils/report.js";
import { CONDITIONS } from "../utils/sampleData.js";
import AlertReview from "./AlertReview.jsx";
import HistoryTable from "./HistoryTable.jsx";
import PlanTab from "./PlanTab.jsx";
import ReachChart, { ChartKey } from "./ReachChart.jsx";
import ReplayView from "./ReplayView.jsx";
import Report from "./Report.jsx";
import Tabs from "./Tabs.jsx";

const TABS = [["overview", "Overview"], ["plan", "Plan"], ["history", "History"], ["notes", "Notes"]];

// Mounted again for each patient (App gives it a key), so nothing carries over.
export default function TherapistDash({ patient, connected, onBack, onPatientChanged, onRemoved }) {
  const { patientId } = patient;
  const [tab, setTab] = useState("overview");
  const [chartExercise, setChartExercise] = useState(null); // null: the one done last
  const [sessions, setSessions] = useState(undefined); // undefined: loading, null: couldn't load
  const [notes, setNotes] = useState(patient.notes ?? ""); // kept while the report or a replay is open
  const [notesState, setNotesState] = useState(""); // "" | "saving" | an error message
  const practice = patientId.startsWith("practice-");
  const [removing, setRemoving] = useState(""); // "" | "ask" | "busy" | an error message
  async function removePatient() {
    setRemoving("busy");
    try {
      await sendJson("DELETE", `/api/patients/${patientId}`);
      onRemoved(patientId);
    } catch (error) {
      setRemoving(`Not removed. ${error.message}`);
    }
  }
  async function saveNotes() {
    setNotesState("saving");
    try {
      const { patient: saved } = await sendJson("PUT", `/api/patients/${patientId}/notes`, { notes });
      setNotes(saved.notes ?? "");
      onPatientChanged({ ...patient, notes: saved.notes, notesAt: saved.notesAt });
      setNotesState("");
    } catch (error) {
      setNotesState(`Not saved. ${error.message}`);
    }
  }
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  // The report or one session's replay, instead of this page, which keeps its unsaved edits.
  const [view, setView] = useState(null); // null | "report" | session
  const cameFrom = useRef(null);
  useEffect(() => { if (!view && cameFrom.current) document.getElementById(cameFrom.current)?.focus(); }, [view]);
  function open(next, buttonId) {
    cameFrom.current = buttonId;
    setView(next);
  }

  useEffect(() => {
    let active = true;
    loadAllSessions({ patients: [patient], connected }).then((loaded) => { if (active) setSessions(loaded[patientId]); });
    return () => { active = false; };
  }, [patientId]);

  const now = new Date();
  const all = sessions ?? [];
  const planned = patient.programme?.exercises ?? [];
  // Exercises in the plan, then any other one the patient has done.
  const viewable = [...new Set([...planned.map((each) => each.exercise), ...all.filter((session) => !session.skipped && isExercise(session.exercise)).map((session) => session.exercise)])];
  // Opens on the exercise done last, so the chart is not empty while another one is new.
  const exercise = chartExercise ?? all.find((session) => !session.skipped && isExercise(session.exercise))?.exercise ?? viewable[0] ?? DEFAULT_EXERCISE;
  const plan = planned.find((each) => each.exercise === exercise) ?? null;
  const side = plan?.side ?? all.find((session) => session.exercise === exercise && session.side)?.side ?? "right";
  const chosen = { exercise, side };
  const numbers = progress(all, chosen, now);
  const flags = redFlags(all, now, alertOptions(patient));
  const chartData = chartRows(all, chosen);
  const { part, unit } = EXERCISES[exercise];
  const show = (value, unit) => (value === null ? "–" : `${value}${unit}`);

  if (view === "report") {
    return (
      <Report patient={patient} connected={connected} sessions={all} plan={plan} exercise={exercise} side={side} onBack={() => setView(null)} />
    );
  }
  if (view) return <ReplayView session={view} name={patient.name} onBack={() => setView(null)} />;

  const panel = (id) => ({ role: "tabpanel", id: `panel-${id}`, "aria-labelledby": `tab-${id}`, hidden: tab !== id });

  return (
    <section aria-labelledby="dashboard-title">
      <button type="button" className="secondary-button back-button" onClick={onBack}>Patients</button>
      <div className="page-heading">
        <div>
          <h1 id="dashboard-title" ref={heading} tabIndex={-1}>{patient.name}, {patient.age}</h1>
          <p className="muted">{CONDITIONS[patient.condition]}{patient.sample && (practice ? ". Practice patient" : ". Sample patient for demonstration")}</p>
        </div>
        {!connected && <span className="source-pill sample">Sample data, not connected</span>}
        <button type="button" id="open-report" className="secondary-button" disabled={!sessions} onClick={() => open("report", "open-report")}>Open report</button>
      </div>

      {sessions === null && <p className="camera-error" role="alert">Couldn't load sessions. Check the API, then open this patient again.</p>}
      <AlertReview patient={patient} flags={flags} upTo={all[0]?.createdAt} connected={connected} onPatientChanged={onPatientChanged} />
      <Tabs label="Patient sections" tabs={TABS} chosen={tab} onChoose={setTab} />

      <div {...panel("overview")}>
        {viewable.length > 1 && (
          <label className="chart-picker">
            Exercise
            <select value={exercise} onChange={(event) => setChartExercise(event.target.value)}>
              {viewable.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
            </select>
          </label>
        )}
        <dl className="finish-numbers key-numbers">
          <div><dt>Current reach</dt><dd>{show(numbers.current, unit)}</dd></div>
          <div><dt>Average form</dt><dd>{show(numbers.averageForm, "%")}</dd></div>
          <div><dt>Sessions in the last 7 days</dt><dd>{show(numbers.thisWeek, "")}</dd></div>
        </dl>

        {numbers.range && <p className="range-line">Last range check <strong>{amount(exercise, numbers.range.value)}</strong>, {shortDate(numbers.range.date)}</p>}

        <div className="panel chart-panel">
          <h2>{nameOf(exercise)}, {side} {part}: best reach</h2>
          <div className="chart-area">
            {!chartData.length ? (
              <p className="chart-empty">{sessions === undefined ? "Loading…" : "No sessions for this exercise and arm yet."}</p>
            ) : tab === "overview" && (
              <ResponsiveContainer width="100%" height="100%">
                <ReachChart data={chartData} exercise={exercise} />
              </ResponsiveContainer>
            )}
          </div>
          {chartData.length > 0 && <ChartKey exercise={exercise} />}
        </div>
      </div>

      <div {...panel("plan")}>
        <PlanTab patient={patient} connected={connected} sessions={all} onPatientChanged={onPatientChanged} />
      </div>

      <div {...panel("history")}>
        {all.length > 0 ? <HistoryTable sessions={all} onPlay={open} /> : <p className="muted">{sessions === undefined ? "Loading…" : "No sessions yet."}</p>}
      </div>

      <div {...panel("notes")}>
        <div className="panel notes-panel">
          <label htmlFor="notes">Notes <span>only for the therapist</span></label>
          <textarea id="notes" rows={4} maxLength={600} value={notes} disabled={!connected} onChange={(event) => { setNotes(event.target.value); setNotesState(""); }} />
          <div className="notes-actions">
            <button type="button" className="secondary-button" disabled={!connected || notesState === "saving" || notes.trim() === (patient.notes ?? "")} onClick={saveNotes}>{notesState === "saving" ? "Saving…" : "Save notes"}</button>
            <p role="status">
              {!connected ? "Notes need the database." : notesState && notesState !== "saving" ? notesState : patient.notesAt && notes.trim() === patient.notes ? `Saved ${shortDate(patient.notesAt)}` : ""}
            </p>
          </div>
        </div>
      </div>

      {practice && connected && (
        <div className="remove-patient">
          {removing === "" ? (
            <button type="button" className="secondary-button" onClick={() => setRemoving("ask")}>Remove patient</button>
          ) : (
            <>
              <p role="alert">Remove {patient.name}, with their plan and every session? This can't be undone.</p>
              <div className="notes-actions">
                <button type="button" className="secondary-button danger" disabled={removing === "busy"} onClick={removePatient}>{removing === "busy" ? "Removing…" : `Remove ${patient.name}`}</button>
                <button type="button" className="secondary-button" disabled={removing === "busy"} onClick={() => setRemoving("")}>Cancel</button>
                {removing !== "ask" && removing !== "busy" && <p>{removing}</p>}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
