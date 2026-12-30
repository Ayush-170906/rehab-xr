import { useEffect, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { loadAllSessions, loadPlan, postJson } from "../utils/api.js";
import { COLOURS } from "../utils/colours.js";
import { completePlan, EXERCISES, planErrors } from "../utils/exercises.js";
import { DEFAULT_EXERCISE } from "../utils/patient.js";
import { progress } from "../utils/progress.js";
import { redFlags, shortDate } from "../utils/redFlags.js";
import { CONDITIONS } from "../utils/sampleData.js";
import { suggestedTarget } from "../utils/suggestion.js";
import HistoryTable from "./HistoryTable.jsx";

const toDraft = (plan) => ({
  side: plan.side,
  targetAngle: String(plan.targetAngle),
  maxSafeAngle: String(plan.maxSafeAngle),
  targetReps: String(plan.targetReps),
});

// Hollow dot for a sample session, solid for a recorded one.
function Dot({ cx, cy, payload }) {
  return <circle cx={cx} cy={cy} r={5} fill={payload.sample ? COLOURS.surface : COLOURS.brand} stroke={COLOURS.brand} strokeWidth={2} />;
}

const tick = { fill: COLOURS.muted, fontSize: 14 };

// Mounted again for each patient (App gives it a key), so nothing carries over.
export default function TherapistDash({ patient, connected, onBack, onPlanSaved }) {
  const { patientId } = patient;
  const [exercise, setExercise] = useState(null);
  const [saved, setSaved] = useState(null); // the stored plan, which the suggestion is based on
  const [draft, setDraft] = useState(null);
  const [sessions, setSessions] = useState(undefined); // undefined: loading, null: couldn't load
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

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
  const chartData = all
    .filter((session) => !session.skipped && session.exercise === chosen.exercise && session.side === chosen.side)
    .slice(0, 12)
    .reverse()
    .map((session, index) => ({
      key: index,
      date: shortDate(session.createdAt),
      reach: Math.round(session.maxAngle),
      target: session.targetAngle,
      limit: session.maxSafeAngle,
      sample: Boolean(session.sample),
    }));
  const name = EXERCISES[exercise ?? DEFAULT_EXERCISE].name;
  const show = (value, unit) => (value === null ? "–" : `${value}${unit}`);

  return (
    <section aria-labelledby="dashboard-title">
      <button type="button" className="secondary-button back-button" onClick={onBack}>Patients</button>
      <div className="page-heading">
        <div>
          <h1 id="dashboard-title" ref={heading} tabIndex={-1}>{patient.name}, {patient.age}</h1>
          <p className="muted">{CONDITIONS[patient.condition]}{patient.sample && ". Sample patient for demonstration"}</p>
        </div>
        {!connected && <span className="source-pill sample">Sample data, not connected</span>}
      </div>

      {sessions === null && <p className="camera-error" role="alert">Couldn't load sessions. Check the API, then open this patient again.</p>}
      {flags.length > 0 && (
        <ul className="flag-list" aria-label="Needs attention">
          {flags.map((flag) => <li key={flag.rule}>{flag.text}</li>)}
        </ul>
      )}
      <dl className="finish-numbers key-numbers">
        <div><dt>Current reach</dt><dd>{show(numbers.current, "°")}</dd></div>
        <div><dt>Average form</dt><dd>{show(numbers.averageForm, "%")}</dd></div>
        <div><dt>Sessions in the last 7 days</dt><dd>{show(numbers.thisWeek, "")}</dd></div>
      </dl>

      <div className="dashboard-grid">
        <div className="panel chart-panel">
          <h2>{name}{draft && `, ${draft.side} arm`}: best reach</h2>
          <div className="chart-area">
            {!chartData.length ? (
              <p className="chart-empty">{sessions === undefined ? "Loading…" : "No sessions for this exercise and arm yet."}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                  <CartesianGrid stroke={COLOURS.rule} vertical={false} />
                  <XAxis dataKey="key" tickFormatter={(key) => chartData[key]?.date} axisLine={false} tickLine={false} tick={tick} />
                  <YAxis domain={[0, 180]} ticks={[0, 45, 90, 135, 180]} axisLine={false} tickLine={false} tick={tick} />
                  <Tooltip labelFormatter={(key) => chartData[key]?.date} formatter={(value, label) => [`${value}°`, label]} contentStyle={{ borderRadius: 6, border: `1px solid ${COLOURS.rule}` }} />
                  <Line name="Safe limit" type="stepAfter" dataKey="limit" stroke={COLOURS.fix} strokeWidth={4} dot={false} isAnimationActive={false} />
                  <Line name="Target" type="stepAfter" dataKey="target" stroke={COLOURS.ink} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
                  <Line name="Best reach" type="monotone" dataKey="reach" stroke={COLOURS.brand} strokeWidth={3} dot={<Dot />} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          {chartData.length > 0 && (
            <p className="chart-key">
              <span className="key-line reach" /> Best reach
              <span className="key-line target" /> Target
              <span className="key-line limit" /> Safe limit
              <span className="key-dot sample spaced" /> Sample session <span className="key-dot" /> Recorded session
            </p>
          )}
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
                  <label id="arm-label">Arm</label>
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
                  ["targetAngle", "Target angle", "degrees", "°"],
                  ["maxSafeAngle", "Safe limit", "warn above", "°"],
                  ["targetReps", "Repetitions", "per session", "reps"],
                ].map(([field, label, help, unit]) => (
                  <div key={field}>
                    <label htmlFor={field}>{label} <span>{help}</span></label>
                    <div className="input-with-unit"><input id={field} name={field} type="number" value={draft[field]} onChange={updateField} /><span>{unit}</span></div>
                    {errors[field] && <p className="field-error" role="alert">{errors[field]}</p>}
                  </div>
                ))}
                {tightLimit && <p className="plan-hint">Leave at least 10° to avoid false warnings.</p>}
                {suggestion && (
                  <div className="suggestion-banner">
                    <p>Two sessions at 90% or better. Suggestion: {suggestion}°.</p>
                    <button type="button" className="secondary-button" onClick={() => { setDraft({ ...draft, targetAngle: String(suggestion) }); setNotice(""); }}>Use {suggestion}°</button>
                  </div>
                )}
              </>
            ) : (
              <p className="form-notice">Loading the plan…</p>
            )}
            <button type="submit" className="primary-button" disabled={saving || !valid}>{saving ? "Saving…" : "Save plan"}</button>
          </form>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <p className="protocol-footnote">The safe limit gives a warning. It cannot stop a movement.</p>
        </aside>
      </div>

      {all.length > 0 && <HistoryTable sessions={all} />}
    </section>
  );
}
