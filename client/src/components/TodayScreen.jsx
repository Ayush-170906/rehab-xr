import { useEffect, useRef } from "react";
import { EXERCISES, standText } from "../utils/exercises.js";
import MoveFigure from "./MoveFigure.jsx";

function greeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// What to do today. The camera is not switched on until Start is pressed.
export default function TodayScreen({ patient, plan, best, onStart }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const arm = plan.side === "left" ? "left arm" : "right arm";

  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today-text">
        <h1 id="today-title" ref={heading} tabIndex={-1}>{greeting(new Date().getHours())}, {patient.name}</h1>
        <h2>{EXERCISES[plan.exercise].name}, {arm}</h2>
        <p className="today-plan">{plan.targetReps} reps to {plan.targetAngle}°. Don't pass {plan.maxSafeAngle}°.</p>
        <p>{standText(plan)}</p>
        <div className="today-actions">
          <button type="button" className="primary-button large" onClick={() => onStart(false)}>Start exercise</button>
          <button type="button" className="secondary-button" onClick={() => onStart(true)}>Use mock mode</button>
        </div>
        {patient.sample && <p className="muted">Sample patient for demonstration.</p>}
      </div>
      <MoveFigure plan={plan} value={plan.targetAngle} best={best} />
    </section>
  );
}
