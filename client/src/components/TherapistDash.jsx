import { useEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";
import { loadAllSessions, loadPlan, postJson, sendJson } from "../utils/api.js";
import { amount, completePlan, EXERCISES, planErrors } from "../utils/exercises.js";
import { DEFAULT_EXERCISE } from "../utils/patient.js";
import { progress } from "../utils/progress.js";
import { redFlags, shortDate } from "../utils/redFlags.js";
import { chartRows } from "../utils/report.js";
import { CONDITIONS } from "../utils/sampleData.js";
import { suggestedTarget } from "../utils/suggestion.js";
import HistoryTable from "./HistoryTable.jsx";
import ReachChart, { ChartKey } from "./ReachChart.jsx";
import ReplayView from "./ReplayView.jsx";
import Report from "./Report.jsx";

const toDraft = (plan) => ({
  side: plan.side,
  targetAngle: String(plan.targetAngle),
  maxSafeAngle: String(plan.maxSafeAngle),
  targetReps: String(plan.targetReps),
});

// Mounted again for each patient (App gives it a key), so nothing carries over.
export default function TherapistDash({ patient, connected, onBack, onPlanSaved, onPatientChanged, onRemoved }) {
  const { patientId } = patient;
  const [exercise, setExercise] = useState(null);
  const [saved, setSaved] = useState(null); // the stored plan, which the suggestion is based on
  const [draft, setDraft] = useState(null);
  const [sessions, setSessions] = useState(undefined); // undefined: loading, null: couldn't load
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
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

  // Open on the exercise the patient is doing now.
  useEffect(() => {
    let active = true;
    loadPlan(patientId).then((plan) => { if (active) setExercise(plan?.exercise ?? DEFAULT_EXERCISE); });
    loadAllSessions({ patients: [patient], connected }).then((loaded) => { if (active) setSessions(loaded[patientId]); });
    return () => { active = false; };
  }, [patientId]);

  useEffect(() => {
    if (!exercise) return undefined;
    let active = true; // a slow reply for a previous choice is ignored
    setDraft(null);
    setSaved(null);
    setNotice("");
    loadPlan(patientId, exercise).then((plan) => {
      if (!active) return;
      setSaved(plan);
      setDraft(toDraft(plan ?? completePlan({ exercise })));
    });
    return () => { active = false; };
  }, [patientId, exercise]);

  const values = draft && {
    exercise,
    side: draft.side,
    targetAngle: Number(draft.targetAngle),
    maxSafeAngle: Number(draft.maxSafeAngle),
    targetReps: Number(draft.targetReps),
  };
  const errors = values ? planErrors(values) : {};
  const valid = Boolean(values) && Object.keys(errors).length === 0;
  const tightLimit = valid && values.maxSafeAngle - values.targetAngle < 10;

  async function savePlan(event) {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    setNotice("");
    try {
      await postJson("/api/protocol", { patientId, ...values });
      setSaved(values);
      onPlanSaved?.(values);
      setNotice("Plan saved. The patient view now uses it.");
    } catch (error) {
      setNotice(`${error.message}. Start the API and connect MongoDB to save changes.`);
    } finally {
      setSaving(false);
    }
  }

  function updateField(event) {
    setDraft({ ...draft, [event.target.name]: event.target.value });
    setNotice("");
  }

  const now = new Date();
  const all = sessions ?? [];
  const chosen = { exercise, side: draft?.side };
  const numbers = progress(all, chosen, now);
  const flags = redFlags(all, now);
  const suggestion = saved && draft?.side === saved.side ? suggestedTarget(all, saved, now) : null;
  const chartData = chartRows(all, chosen);
  const shown = exercise ?? DEFAULT_EXERCISE;
  const { name, part, limited, unit } = EXERCISES[shown];
  const hand = part === "hand";
  const show = (value, unit) => (value === null ? "–" : `${value}${unit}`);

  if (view === "report") {
    return (
      <Report patient={patient} connected={connected} sessions={all} plan={saved} exercise={exercise} side={saved?.side ?? draft.side} onBack={() => setView(null)} />
    );
  }
  if (view) return <ReplayView session={view} name={patient.name} onBack={() => setView(null)} />;

  return (
    <section aria-labelledby="dashboard-title">
      <button type="button" className="secondary-button back-button" onClick={onBack}>Patients</button>
      <div className="page-heading">
        <div>
          <h1 id="dashboard-title" ref={heading} tabIndex={-1}>{patient.name}, {patient.age}</h1>
          <p className="muted">{CONDITIONS[patient.condition]}{patient.sample && (practice ? ". Practice patient" : ". Sample patient for demonstration")}</p>
        </div>
        {!connected && <span className="source-pill sample">Sample data, not connected</span>}
        <button type="button" id="open-report" className="secondary-button" disabled={!sessions || !draft} onClick={() => open("report", "open-report")}>Open report</button>
      </div>

      {sessions === null && <p className="camera-error" role="alert">Couldn't load sessions. Check the API, then open this patient again.</p>}
      {flags.length > 0 && (
        <ul className="flag-list" aria-label="Needs attention">
          {flags.map((flag) => <li key={flag.rule}>{flag.text}</li>)}
        </ul>
      )}
      <dl className="finish-numbers key-numbers">
        <div><dt>Current reach</dt><dd>{show(numbers.current, unit)}</dd></div>
        <div><dt>Average form</dt><dd>{show(numbers.averageForm, "%")}</dd></div>
        <div><dt>Sessions in the last 7 days</dt><dd>{show(numbers.thisWeek, "")}</dd></div>
      </dl>

      {numbers.range && <p className="range-line">Last range check <strong>{amount(shown, numbers.range.value)}</strong>, {shortDate(numbers.range.date)}</p>}

      <div className="dashboard-grid">
        <div className="panel chart-panel">
          <h2>{name}{draft && `, ${draft.side} ${part}`}: best reach</h2>
          <div className="chart-area">
            {!chartData.length ? (
              <p className="chart-empty">{sessions === undefined ? "Loading…" : "No sessions for this exercise and arm yet."}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ReachChart data={chartData} exercise={shown} />
              </ResponsiveContainer>
            )}
          </div>
          {chartData.length > 0 && <ChartKey exercise={shown} />}
        </div>

        <aside className="panel protocol-panel">
          <h2>Exercise plan</h2>
          <form onSubmit={savePlan} noValidate>
            <div>
              <label htmlFor="exercise">Exercise</label>
              <select id="exercise" value={exercise ?? DEFAULT_EXERCISE} onChange={(event) => setExercise(event.target.value)}>
                {Object.entries(EXERCISES).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
              </select>
            </div>
            {draft ? (
              <>
                <div>
                  <label id="arm-label">{hand ? "Hand" : "Arm"}</label>
                  <fieldset className="arm-buttons" aria-labelledby="arm-label">
                    {[["left", "Left"], ["right", "Right"]].map(([value, label]) => (
                      <label key={value}>
                        <input type="radio" name="side" value={value} checked={draft.side === value} onChange={updateField} />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                </div>
                {[
                  hand ? ["targetAngle", "Target opening", "percent", unit] : ["targetAngle", "Target angle", "degrees", unit],
                  limited && ["maxSafeAngle", "Safe limit", "warn above", unit],
                  ["targetReps", "Repetitions", "per session", "reps"],
                ].filter(Boolean).map(([field, label, help, unit]) => (
                  <div key={field}>
                    <label htmlFor={field}>{label} <span>{help}</span></label>
                    <div className="input-with-unit"><input id={field} name={field} type="number" value={draft[field]} onChange={updateField} /><span>{unit}</span></div>
                    {errors[field] && <p className="field-error" role="alert">{errors[field]}</p>}
                  </div>
                ))}
                {tightLimit && limited && <p className="plan-hint">Leave at least 10° to avoid false warnings.</p>}
                {suggestion && (
                  <div className="suggestion-banner">
                    <p>Two sessions at 90% or better. Suggestion: {amount(exercise, suggestion)}.</p>
                    <button type="button" className="secondary-button" onClick={() => { setDraft({ ...draft, targetAngle: String(suggestion) }); setNotice(""); }}>Use {amount(exercise, suggestion)}</button>
                  </div>
                )}
              </>
            ) : (
              <p className="form-notice">Loading the plan…</p>
            )}
            <button type="submit" className="primary-button" disabled={saving || !valid}>{saving ? "Saving…" : "Save plan"}</button>
          </form>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          {limited && <p className="protocol-footnote">The safe limit gives a warning. It cannot stop a movement.</p>}
        </aside>
      </div>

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

      {all.length > 0 && <HistoryTable sessions={all} onPlay={open} />}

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
