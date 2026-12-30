import { useEffect, useRef, useState } from "react";
import { amount, EXERCISES, standText } from "../utils/exercises.js";
import { nameOf, nextExerciseDay } from "../utils/programme.js";
import { HIGH_PAIN } from "../utils/redFlags.js";
import MoveFigure from "./MoveFigure.jsx";
import PainScale from "./PainScale.jsx";

function greeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// What to do today. The camera is not switched on until Start is pressed.
export default function TodayScreen({ patient, plan, best, progress, today, days, picked, carriedPain, onPick, onStart, onSkip, onProgress }) {
  const [pain, setPain] = useState(carriedPain ?? null);
  // The sessions may arrive after the screen; a score already chosen is kept.
  useEffect(() => { if (carriedPain != null) setPain((chosen) => chosen ?? carriedPain); }, [carriedPain]);
  const [anyway, setAnyway] = useState(false); // exercising on a rest day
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
  const { status, items, done } = today;
  const paused = status === "paused";
  // Start is offered when there is something to do, or the patient asked for it.
  const offer = !paused && (status === "next" || picked !== null || anyway);
  const mockButton = <button type="button" className="secondary-button" onClick={() => onStart(true)}>Use mock mode</button>;

  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today-text">
        <div className="today-heading">
          <h1 id="today-title" ref={heading} tabIndex={-1}>{greeting(new Date().getHours())}, {patient.name}</h1>
          <button type="button" className="secondary-button" onClick={onProgress}>My progress</button>
        </div>
        {patient.message && <p className="today-message"><strong>Message from your therapist:</strong> {patient.message}</p>}
        {paused && <p className="today-state" role="status">Your therapist has paused your plan.</p>}
        {status === "done" && <p className="today-state" role="status">You have done today's exercises. Well done.</p>}
        {status === "rest" && !offer && <p className="today-state" role="status">Rest day. Your next exercise day is {nextExerciseDay(days, new Date())}.</p>}

        {!paused && (items.length > 1 || status === "done") && (
          <div className="today-list">
            <p><strong>Today: {done} of {items.length} done</strong></p>
            <ol aria-label="Today's exercises">
              {items.map(({ plan: each, session }) => {
                const current = offer && each.exercise === plan.exercise;
                const state = current ? "Now" : session ? `${session.repsCompleted} of ${session.targetReps ?? each.targetReps} reps. Do again` : "To do";
                return (
                  <li key={each.exercise}>
                    <button type="button" className={current ? "current" : ""} aria-current={current ? "step" : undefined} onClick={() => onPick(each.exercise)}>
                      <span aria-hidden="true">{current ? "→" : session ? "✓" : "○"}</span> {nameOf(each.exercise)} <small>{state}</small>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {offer && (
          <>
            <h2>{EXERCISES[plan.exercise].name}, {which}</h2>
            <p className="today-plan">{EXERCISES[plan.exercise].touch ? `${plan.targetReps} touches: thumb to each fingertip in turn.` : EXERCISES[plan.exercise].lift ? `${plan.targetReps} shrugs: lift your shoulders, then let them down.` : `${plan.targetReps} reps to ${amount(plan.exercise, plan.targetAngle)}${limited ? `. Don't pass ${amount(plan.exercise, plan.maxSafeAngle)}.` : " open."}`}</p>
            {plan.holdSec > 0 && <p><strong>Hold each one for {plan.holdSec} {plan.holdSec === 1 ? "second" : "seconds"}.</strong></p>}
            {progress.length > 0 && <p className="today-progress">{progress.join(" ")}</p>}
            <p>{standText(plan)}</p>
            <PainScale legend="How much pain do you feel right now?" value={pain} onChange={setPain} disabled={skip === "saving" || skip === "saved"} />
            {carriedPain != null && pain === carriedPain && <p className="muted">From after your last exercise. Change it if it feels different.</p>}
          </>
        )}

        {offer && (skip === "saved" ? (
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
              {mockButton}
            </div>
            {pain === null && <p className="muted">Choose a pain score to start.</p>}
          </>
        ))}

        {!offer && (
          <div className="today-actions">
            {status === "rest" && <button type="button" className="secondary-button" onClick={() => setAnyway(true)}>Exercise anyway</button>}
            {mockButton}
          </div>
        )}
        {patient.sample && <p className="muted">{patient.patientId.startsWith("practice-") ? "Practice patient." : "Sample patient for demonstration."}</p>}
      </div>
      <MoveFigure plan={plan} value={plan.targetAngle} best={best} />
    </section>
  );
}
