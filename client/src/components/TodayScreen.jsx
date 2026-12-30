import { useEffect, useRef, useState } from "react";
import { amount, EXERCISES, standText } from "../utils/exercises.js";
import { HIGH_PAIN } from "../utils/redFlags.js";
import MoveFigure from "./MoveFigure.jsx";
import PainScale from "./PainScale.jsx";

function greeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// What to do today. The camera is not switched on until Start is pressed.
export default function TodayScreen({ patient, plan, best, progress, onStart, onSkip }) {
  const [pain, setPain] = useState(null);
  const [skip, setSkip] = useState("idle"); // "idle" | "saving" | "saved" | "error"
  const high = pain !== null && pain >= HIGH_PAIN;

  async function notToday() {
    setSkip("saving");
    try {
      await onSkip(pain);
      setSkip("saved");
    } catch {
      setSkip("error");
    }
  }

  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const { part, limited } = EXERCISES[plan.exercise];
  const which = `${plan.side === "left" ? "left" : "right"} ${part}`;

  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today-text">
        <h1 id="today-title" ref={heading} tabIndex={-1}>{greeting(new Date().getHours())}, {patient.name}</h1>
        <h2>{EXERCISES[plan.exercise].name}, {which}</h2>
        <p className="today-plan">{plan.targetReps} reps to {amount(plan.exercise, plan.targetAngle)}{limited ? `. Don't pass ${amount(plan.exercise, plan.maxSafeAngle)}.` : " open."}</p>
        {progress.length > 0 && <p className="today-progress">{progress.join(" ")}</p>}
        <p>{standText(plan)}</p>
        <PainScale legend="How much pain do you feel right now?" value={pain} onChange={setPain} disabled={skip === "saving" || skip === "saved"} />
        {skip === "saved" ? (
          <p role="status"><strong>Saved.</strong> Your therapist can see this. Rest today.</p>
        ) : high ? (
          <>
            <p className="pain-warning" role="alert">Your pain is high today. Consider resting and contacting your physiotherapist.</p>
            {skip === "error" && <p className="camera-error" role="alert">Not saved. Please contact your physiotherapist yourself.</p>}
            <div className="today-actions">
              <button type="button" className="primary-button large" onClick={notToday} disabled={skip === "saving"}>
                {skip === "saving" ? "Saving…" : skip === "error" ? "Try again" : "Not today"}
              </button>
              <button type="button" className="secondary-button" onClick={() => onStart(false, pain)} disabled={skip === "saving"}>Continue anyway</button>
            </div>
          </>
        ) : (
          <>
            <div className="today-actions">
              <button type="button" className="primary-button large" onClick={() => onStart(false, pain)} disabled={pain === null}>Start exercise</button>
              <button type="button" className="secondary-button" onClick={() => onStart(false, pain, true)} disabled={pain === null}>Check my range first</button>
              <button type="button" className="secondary-button" onClick={() => onStart(true)}>Use mock mode</button>
            </div>
            {pain === null && <p className="muted">Choose a pain score to start.</p>}
          </>
        )}
        {patient.sample && <p className="muted">{patient.patientId.startsWith("practice-") ? "Practice patient." : "Sample patient for demonstration."}</p>}
      </div>
      <MoveFigure plan={plan} value={plan.targetAngle} best={best} />
    </section>
  );
}
