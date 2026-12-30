import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { loadPlan, loadSessions, postJson } from "../utils/api.js";
import { COLOURS } from "../utils/colours.js";
import { completePlan, EXERCISES, planErrors } from "../utils/exercises.js";
import { DEFAULT_EXERCISE } from "../utils/patient.js";
import { CONDITIONS } from "../utils/sampleData.js";

const toDraft = (plan) => ({
  side: plan.side,
  targetAngle: String(plan.targetAngle),
  maxSafeAngle: String(plan.maxSafeAngle),
  targetReps: String(plan.targetReps),
});

const day = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// Hollow dot for a sample session, solid for a recorded one.
function Dot({ cx, cy, payload }) {
  return <circle cx={cx} cy={cy} r={5} fill={payload.sample ? COLOURS.surface : COLOURS.brand} stroke={COLOURS.brand} strokeWidth={2} />;
}

// Mounted again for each patient (App gives it a key), so nothing carries over.
export default function TherapistDash({ patient, connected, onBack, onPlanSaved }) {
  const { patientId } = patient;
  const [exercise, setExercise] = useState(null);
  const [draft, setDraft] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  // Open on the exercise the patient is doing now.
  useEffect(() => {
    let active = true;
    loadPlan(patientId).then((plan) => { if (active) setExercise(plan?.exercise ?? DEFAULT_EXERCISE); });
    return () => { active = false; };
  }, [patientId]);

  useEffect(() => {
    if (!exercise) return undefined;
    let active = true; // a slow reply for a previous choice is ignored
    setDraft(null);
    setSessions([]);
    setNotice("");
    Promise.all([loadPlan(patientId, exercise), loadSessions(patientId, exercise)]).then(([plan, history]) => {
      if (!active) return;
      setDraft(toDraft(plan ?? completePlan({ exercise })));
      setSessions(history);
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

  const chartData = sessions.slice(0, 12).reverse().map((session, index) => ({
    key: index,
    date: day(session.createdAt),
    reach: Math.round(session.maxAngle),
    sample: Boolean(session.sample),
  }));
  const latest = chartData.at(-1)?.reach;
  const delta = (latest ?? 0) - (chartData[0]?.reach ?? 0);
  let trend = "No change";
  if (delta > 0) trend = `Up ${delta}°`;
  else if (delta < 0) trend = `Down ${-delta}°`;
  const name = EXERCISES[exercise ?? DEFAULT_EXERCISE].name;

  return (
    <section aria-labelledby="dashboard-title">
      <button type="button" className="secondary-button back-button" onClick={onBack}>Patients</button>
      <div className="page-heading">
        <div>
          <h1 id="dashboard-title">{patient.name}'s progress</h1>
          <p className="muted">Review range of motion and set the next exercise plan.</p>
        </div>
        <div className="patient-chip">
          <strong>{patient.name}, {patient.age}. {CONDITIONS[patient.condition]}</strong>
          {patient.sample && <small>Sample patient for demonstration</small>}
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel chart-panel">
          <h2>{name}: best reach</h2>
          {latest !== undefined && (
            <div className="chart-summary">
              <strong>{latest}°</strong>
              <span>latest, {chartData.length > 1 ? `${trend.toLowerCase()} over ${chartData.length} sessions` : "first session"}</span>
              {!connected && <span className="source-pill sample">Sample data, not connected</span>}
            </div>
          )}
          <div className="chart-area">
            {latest === undefined ? (
              <p className="chart-empty">No sessions yet. They appear here after the patient saves one.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                  <CartesianGrid stroke={COLOURS.rule} vertical={false} />
                  <XAxis dataKey="key" tickFormatter={(key) => chartData[key]?.date} axisLine={false} tickLine={false} tick={{ fill: COLOURS.muted, fontSize: 14 }} />
                  <YAxis domain={[0, 180]} ticks={[0, 45, 90, 135, 180]} axisLine={false} tickLine={false} tick={{ fill: COLOURS.muted, fontSize: 14 }} />
                  <Tooltip labelFormatter={(key) => chartData[key]?.date} formatter={(value) => [`${value}°`, "Best reach"]} contentStyle={{ borderRadius: 6, border: `1px solid ${COLOURS.rule}` }} />
                  <Line type="monotone" dataKey="reach" stroke={COLOURS.brand} strokeWidth={3} dot={<Dot />} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          {latest !== undefined && (
            <p className="chart-key">
              <span className="key-dot sample" /> Sample session <span className="key-dot" /> Recorded session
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
    </section>
  );
}
