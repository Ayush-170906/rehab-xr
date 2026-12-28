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

const PATIENT_ID = "demo-patient";
const EXERCISE = "shoulder-flexion";
const SAMPLE_ROM = [
  { week: "Week 1", rom: 75 },
  { week: "Week 2", rom: 82 },
  { week: "Week 3", rom: 91 },
  { week: "Week 4", rom: 101 },
  { week: "Week 5", rom: 111 },
  { week: "Week 6", rom: 120 },
];

export default function TherapistDash({ onProtocolChange }) {
  const [protocol, setProtocol] = useState({ targetAngle: 120, targetReps: 8 });
  const [chartData, setChartData] = useState(SAMPLE_ROM);
  const [dataSource, setDataSource] = useState("sample");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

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
          setProtocol(next);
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
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: PATIENT_ID, exercise: EXERCISE, ...protocol }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save protocol");
      onProtocolChange?.(protocol);
      setNotice("Exercise goals saved.");
    } catch (error) {
      setNotice(`${error.message}. Start the API and connect MongoDB to save changes.`);
    } finally {
      setSaving(false);
    }
  }

  function updateField(event) {
    const next = { ...protocol, [event.target.name]: Number(event.target.value) };
    setProtocol(next);
    onProtocolChange?.(next);
  }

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
            <span className="trend-chip">↗ +45° overall</span>
          </div>
          <div className="chart-summary"><strong>{chartData[chartData.length - 1]?.rom ?? 120}°</strong><span>latest reach</span><span className={`source-pill ${dataSource}`}>{dataSource === "live" ? "LIVE DATA" : "SAMPLE DATA"}</span></div>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                <CartesianGrid stroke="#e9edf2" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                <YAxis domain={[60, 130]} ticks={[60, 80, 100, 120]} axisLine={false} tickLine={false} tick={{ fill: "#82909b", fontSize: 12 }} />
                <Tooltip formatter={(value) => [`${value}°`, "ROM"]} contentStyle={{ borderRadius: 12, border: "1px solid #e8edf1" }} />
                <Line type="monotone" dataKey="rom" stroke="#16b89a" strokeWidth={3} dot={{ r: 5, fill: "#16b89a", strokeWidth: 3, stroke: "#ffffff" }} activeDot={{ r: 7 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">Steady improvement across six weeks · {dataSource === "sample" ? "illustrative sample data" : "recorded sessions"}</p>
        </div>

        <aside className="panel protocol-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">NEXT SESSION</p><h2>Exercise protocol</h2></div>
            <span className="protocol-icon">✳</span>
          </div>
          <p className="protocol-description">Set a comfortable, measurable goal for the patient's next reach-and-return exercise.</p>
          <form onSubmit={saveProtocol}>
            <label htmlFor="targetAngle">Target angle <span>degrees</span></label>
            <div className="input-with-unit"><input id="targetAngle" name="targetAngle" type="number" min="30" max="180" required value={protocol.targetAngle} onChange={updateField} /><span>°</span></div>
            <label htmlFor="targetReps">Repetitions <span>per session</span></label>
            <div className="input-with-unit"><input id="targetReps" name="targetReps" type="number" min="1" max="100" required value={protocol.targetReps} onChange={updateField} /><span>reps</span></div>
            <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save exercise goal"}</button>
          </form>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <div className="protocol-footnote"><span>ⓘ</span> Adjust goals to the patient's comfort and care plan.</div>
        </aside>
      </div>
    </section>
  );
}
