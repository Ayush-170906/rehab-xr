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
import { EXERCISE, PATIENT_ID } from "../utils/patient.js";

const SAMPLE_ROM = [
  { week: "Week 1", rom: 75 },
  { week: "Week 2", rom: 82 },
  { week: "Week 3", rom: 91 },
  { week: "Week 4", rom: 101 },
  { week: "Week 5", rom: 111 },
  { week: "Week 6", rom: 120 },
];

function parseGoal(draft) {
  const targetAngle = Number(draft.targetAngle);
  const targetReps = Number(draft.targetReps);
  const errors = {};
  if (draft.targetAngle.trim() === "" || !Number.isFinite(targetAngle) || targetAngle < 30 || targetAngle > 180) {
    errors.targetAngle = "Enter an angle from 30 to 180.";
  }
  if (draft.targetReps.trim() === "" || !Number.isInteger(targetReps) || targetReps < 1 || targetReps > 100) {
    errors.targetReps = "Enter a whole number from 1 to 100.";
  }
  return { values: { targetAngle, targetReps }, errors };
}

export default function TherapistDash({ onProtocolChange }) {
  const [draft, setDraft] = useState({ targetAngle: "120", targetReps: "8" });
  const [chartData, setChartData] = useState(SAMPLE_ROM);
  const [dataSource, setDataSource] = useState("sample");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const { values, errors } = parseGoal(draft);
  const valid = Object.keys(errors).length === 0;

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const [protocolResponse, sessionsResponse] = await Promise.all([
          fetch(`/api/protocol?patientId=${PATIENT_ID}&exercise=${EXERCISE}`),
          fetch(`/api/sessions?patientId=${PATIENT_ID}&exercise=${EXERCISE}`),
        ]);
        if (!protocolResponse.ok || !sessionsResponse.ok) throw new Error("API unavailable");
        const [protocolBody, sessionsBody] = await Promise.all([protocolResponse.json(), sessionsResponse.json()]);
        if (!active) return;
        const savedProtocol = protocolBody.protocol;
        if (savedProtocol) {
          const next = { targetAngle: savedProtocol.targetAngle, targetReps: savedProtocol.targetReps };
          setDraft({ targetAngle: String(next.targetAngle), targetReps: String(next.targetReps) });
          onProtocolChange?.(next);
        }
        const sessions = sessionsBody.sessions ?? [];
        if (sessions.length) {
          const recent = sessions.slice(0, 6).reverse();
          setChartData(recent.map((session, index) => ({
            week: `Session ${index + 1}`,
            rom: Math.round(session.maxAngle),
          })));
          setDataSource("live");
        }
      } catch {
        if (active) setDataSource("sample");
      }
    }
    loadDashboard();
    return () => { active = false; };
  }, [onProtocolChange]);

  async function saveProtocol(event) {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: PATIENT_ID, exercise: EXERCISE, ...values }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save protocol");
      onProtocolChange?.(values);
      setNotice("Exercise goals saved. The patient view now uses them.");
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

  const latest = chartData[chartData.length - 1]?.rom ?? 0;
  const delta = latest - (chartData[0]?.rom ?? 0);
  let trend = "No change";
  if (delta > 0) trend = "Improving";
  else if (delta < 0) trend = "Declining";

  return (
    <section aria-labelledby="dashboard-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">THERAPIST WORKSPACE</p>
          <h1 id="dashboard-title">Progress, at a glance.</h1>
          <p className="muted">Review range of motion and tune the next exercise goal.</p>
        </div>
        <div className="patient-chip"><span className="avatar">A</span><div><strong>Alex Morgan</strong><small>Patient · Demo profile</small></div></div>
      </div>

      <div className="dashboard-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">SHOULDER FLEXION</p><h2>Range of motion</h2></div>
            <span className="trend-chip">{delta < 0 ? "↘" : "↗ +"}{delta}° overall</span>
          </div>
          <div className="chart-summary"><strong>{latest}°</strong><span>latest reach</span><span className={`source-pill ${dataSource}`}>{dataSource === "live" ? "LIVE DATA" : "SAMPLE DATA"}</span></div>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                <CartesianGrid stroke="#e9edf2" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                <YAxis domain={[0, 180]} ticks={[0, 45, 90, 135, 180]} axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                <Tooltip formatter={(value) => [`${value}°`, "ROM"]} contentStyle={{ borderRadius: 12, border: "1px solid #e8edf1" }} />
                <Line type="monotone" dataKey="rom" stroke="#16b89a" strokeWidth={3} dot={{ r: 5, fill: "#16b89a", strokeWidth: 3, stroke: "#ffffff" }} activeDot={{ r: 7 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">{trend} over {chartData.length} {dataSource === "live" ? "session(s) · recorded sessions" : "weeks · illustrative sample data"}</p>
        </div>

        <aside className="panel protocol-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">NEXT SESSION</p><h2>Exercise protocol</h2></div>
            <span className="protocol-icon">✳</span>
          </div>
          <p className="protocol-description">Set a comfortable, measurable goal for the patient's next reach-and-return exercise.</p>
          <form onSubmit={saveProtocol} noValidate>
            <label htmlFor="targetAngle">Target angle <span>degrees</span></label>
            <div className="input-with-unit"><input id="targetAngle" name="targetAngle" type="number" min="30" max="180" value={draft.targetAngle} onChange={updateField} /><span>°</span></div>
            {errors.targetAngle && <p className="field-error" role="alert">{errors.targetAngle}</p>}
            <label htmlFor="targetReps">Repetitions <span>per session</span></label>
            <div className="input-with-unit"><input id="targetReps" name="targetReps" type="number" min="1" max="100" value={draft.targetReps} onChange={updateField} /><span>reps</span></div>
            {errors.targetReps && <p className="field-error" role="alert">{errors.targetReps}</p>}
            <button type="submit" className="primary-button" disabled={saving || !valid}>{saving ? "Saving…" : "Save exercise goal"}</button>
          </form>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <div className="protocol-footnote"><span>ⓘ</span> Adjust goals to the patient's comfort and care plan.</div>
        </aside>
      </div>
    </section>
  );
}
