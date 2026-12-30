import { useEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";
import { loadAllSessions, sendJson } from "../utils/api.js";
import { amount, EXERCISES, isExercise } from "../utils/exercises.js";
import { DEFAULT_EXERCISE } from "../utils/patient.js";
import { alertOptions } from "../utils/patientRows.js";
import { comparisons } from "../utils/compare.js";
import { nameOf } from "../utils/programme.js";
import { progress } from "../utils/progress.js";
import { redFlags, shortDate } from "../utils/redFlags.js";
import { chartRows } from "../utils/report.js";
import { CONDITIONS } from "../utils/sampleData.js";
import AlertReview from "./AlertReview.jsx";
import CompareView from "./CompareView.jsx";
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
  // The notes and the message, kept while the report or a replay is open.
  const [texts, setTexts] = useState({ notes: patient.notes ?? "", message: patient.message ?? "" });
  const [textStates, setTextStates] = useState({}); // "saving" or an error message, per field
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
  async function saveText(field) {
    const report = (state) => setTextStates((now) => ({ ...now, [field]: state }));
    report("saving");
    try {
      const { patient: saved } = await sendJson("PUT", `/api/patients/${patientId}/${field}`, { [field]: texts[field] });
      setTexts((now) => ({ ...now, [field]: saved[field] ?? "" }));
      onPatientChanged(saved);
      report("");
    } catch (error) {
      report(`Not saved. ${error.message}`);
    }
  }
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  // The report or a replay, instead of this page, which keeps its unsaved edits.
  const [view, setView] = useState(null); // null | "report" | "compare" | session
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

  const panel = (id) => ({ role: "tabpanel", id: `panel-${id}`, "aria-labelledby": `tab-${id}`, hidden: tab !== id });

  // The page stays mounted behind the report and the replay, so unsaved edits are not lost.
  return (
    <>
    {view === "report" && <Report patient={patient} connected={connected} sessions={all} plan={plan} exercise={exercise} side={side} onBack={() => setView(null)} />}
    {view === "compare" && <CompareView sessions={all} name={patient.name} onBack={() => setView(null)} />}
    {view && typeof view === "object" && <ReplayView session={view} name={patient.name} onBack={() => setView(null)} />}
    <section aria-labelledby="dashboard-title" hidden={Boolean(view)}>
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
            ) : tab === "overview" && !view && (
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
        {comparisons(all).length > 0 && <button type="button" id="open-compare" className="secondary-button compare-open" onClick={() => open("compare", "open-compare")}>Compare two sessions</button>}
        {all.length > 0 ? <HistoryTable sessions={all} onPlay={open} comments /> : <p className="muted">{sessions === undefined ? "Loading…" : "No sessions yet."}</p>}
      </div>

      <div {...panel("notes")}>
        {[
          ["message", "Message to the patient", "the patient sees this", 300, 3],
          ["notes", "Notes", "only for the therapist", 600, 4],
        ].map(([field, label, hint, maxLength, rows]) => {
          const state = textStates[field];
          const savedText = patient[field] ?? "";
          const savedAt = patient[`${field}At`];
          return (
            <div className="panel notes-panel" key={field}>
              <label htmlFor={field}>{label} <span>{hint}</span></label>
              <textarea id={field} rows={rows} maxLength={maxLength} value={texts[field]} disabled={!connected} onChange={(event) => { setTexts({ ...texts, [field]: event.target.value }); setTextStates({ ...textStates, [field]: "" }); }} />
              <div className="notes-actions">
                <button type="button" className="secondary-button" disabled={!connected || state === "saving" || texts[field].trim() === savedText} onClick={() => saveText(field)}>{state === "saving" ? "Saving…" : `Save ${field}`}</button>
                <p role="status">
                  {!connected ? "Needs the database." : state && state !== "saving" ? state : savedAt && texts[field].trim() === savedText ? `Saved ${shortDate(savedAt)}` : ""}
                </p>
              </div>
            </div>
          );
        })}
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
    </>
  );
}
