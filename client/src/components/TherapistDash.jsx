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
import { completePlan, EXERCISES, planErrors } from "../utils/exercises.js";
import { DEFAULT_EXERCISE, PATIENT_ID } from "../utils/patient.js";

const SAMPLE_ROM = [
  { week: "Week 1", rom: 75 },
  { week: "Week 2", rom: 82 },
  { week: "Week 3", rom: 91 },
  { week: "Week 4", rom: 101 },
  { week: "Week 5", rom: 111 },
  { week: "Week 6", rom: 120 },
];

const toDraft = (plan) => ({
  side: plan.side,
  targetAngle: String(plan.targetAngle),
  maxSafeAngle: String(plan.maxSafeAngle),
  targetReps: String(plan.targetReps),
});

export default function TherapistDash({ onPlanSaved }) {
  const [exercise, setExercise] = useState(null);
  const [draft, setDraft] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  // Open on the exercise the patient is doing now.
  useEffect(() => {
    let active = true;
    fetch(`/api/protocol/active?patientId=${PATIENT_ID}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((body) => { if (active) setExercise(body?.protocol?.exercise ?? DEFAULT_EXERCISE); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!exercise) return undefined;
    let active = true; // a slow reply for a previous choice is ignored
    setDraft(null);
    setSessions([]);
    setNotice("");
    async function load() {
      const query = `patientId=${PATIENT_ID}&exercise=${exercise}`;
      let saved = null;
      let history = [];
      try {
        const [protocolResponse, sessionsResponse] = await Promise.all([
          fetch(`/api/protocol?${query}`),
          fetch(`/api/sessions?${query}`),
        ]);
        if (protocolResponse.ok) saved = (await protocolResponse.json()).protocol;
        if (sessionsResponse.ok) history = (await sessionsResponse.json()).sessions ?? [];
      } catch {
        // No API: show the defaults, and sample data for shoulder flexion.
      }
      if (!active) return;
      setDraft(toDraft(completePlan(saved ?? { exercise })));
      setSessions(history);
    }
    load();
    return () => { active = false; };
  }, [exercise]);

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
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: PATIENT_ID, ...values }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save the plan");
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

  const recent = sessions.slice(0, 6).reverse().map((session, index) => ({
    week: `Session ${index + 1}`,
    rom: Math.round(session.maxAngle),
  }));
  const sample = recent.length === 0 && exercise === DEFAULT_EXERCISE;
  const chartData = sample ? SAMPLE_ROM : recent;
  const latest = chartData.at(-1)?.rom;
  const delta = (latest ?? 0) - (chartData[0]?.rom ?? 0);
  let trend = "No change";
  if (delta > 0) trend = "Improving";
  else if (delta < 0) trend = "Declining";
  const name = EXERCISES[exercise ?? DEFAULT_EXERCISE].name;

  return (
    <section aria-labelledby="dashboard-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">THERAPIST WORKSPACE</p>
          <h1 id="dashboard-title">Progress, at a glance.</h1>
          <p className="muted">Review range of motion and set the next exercise plan.</p>
        </div>
        <div className="patient-chip"><span className="avatar">A</span><div><strong>Alex Morgan</strong><small>Patient · Demo profile</small></div></div>
      </div>

      <div className="dashboard-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">{name}</p><h2>Range of motion</h2></div>
            {latest !== undefined && <span className="trend-chip">{delta < 0 ? "↘" : "↗ +"}{delta}° overall</span>}
          </div>
          {latest !== undefined && (
            <div className="chart-summary"><strong>{latest}°</strong><span>latest reach</span><span className={`source-pill ${sample ? "sample" : "live"}`}>{sample ? "SAMPLE DATA" : "LIVE DATA"}</span></div>
          )}
          <div className="chart-area">
            {latest === undefined ? (
              <p className="chart-empty">No sessions yet. They appear here after the patient saves one.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                  <CartesianGrid stroke="#e9edf2" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                  <YAxis domain={[0, 180]} ticks={[0, 45, 90, 135, 180]} axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                  <Tooltip formatter={(value) => [`${value}°`, "ROM"]} contentStyle={{ borderRadius: 12, border: "1px solid #e8edf1" }} />
                  <Line type="monotone" dataKey="rom" stroke="#16b89a" strokeWidth={3} dot={{ r: 5, fill: "#16b89a", strokeWidth: 3, stroke: "#ffffff" }} activeDot={{ r: 7 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          {latest !== undefined && (
            <p className="chart-caption">{trend} over {chartData.length} {sample ? "weeks · illustrative sample data" : "session(s) · recorded sessions"}</p>
          )}
        </div>

        <aside className="panel protocol-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">NEXT SESSION</p><h2>Exercise plan</h2></div>
          </div>
          <form onSubmit={savePlan} noValidate>
            <label htmlFor="exercise">Exercise</label>
            <select id="exercise" value={exercise ?? DEFAULT_EXERCISE} onChange={(event) => setExercise(event.target.value)}>
              {Object.entries(EXERCISES).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
            </select>
            {draft ? (
              <>
                <label id="arm-label">Arm</label>
                <fieldset className="arm-buttons" aria-labelledby="arm-label">
                  {[["left", "Left"], ["right", "Right"]].map(([value, label]) => (
                    <label key={value}>
                      <input type="radio" name="side" value={value} checked={draft.side === value} onChange={updateField} />
                      {label}
                    </label>
                  ))}
                </fieldset>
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
          <div className="protocol-footnote"><span>ⓘ</span> The safe limit gives a warning; it cannot stop a movement.</div>
        </aside>
      </div>
    </section>
  );
}
