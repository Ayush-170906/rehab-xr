import { useEffect, useRef } from "react";
import { advice } from "../utils/advice.js";
import MoveFigure from "./MoveFigure.jsx";

const minutes = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

// The result of one session. Nothing is saved until the patient chooses to.
export default function FinishScreen({ summary, saveState, suggestion, onSave, onDone, onRestart }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const { reps, targetReps, maxAngle, mock } = summary;
  const nothingDone = reps === 0;
  const saved = saveState.status === "saved";
  const failed = saveState.status === "error";

  return (
    <section className="today" aria-labelledby="finish-title">
      <div className="today-text">
        <h1 id="finish-title" ref={heading} tabIndex={-1}>
          {nothingDone ? "No reps completed." : `You completed ${reps} of ${targetReps} reps and reached ${maxAngle}°.`}
        </h1>
        {!nothingDone && (
          <>
            <dl className="finish-numbers">
              <div><dt>Form accuracy</dt><dd>{summary.accuracy}%</dd></div>
              <div><dt>Time</dt><dd>{minutes(summary.durationSec)}</dd></div>
            </dl>
            <p>{advice(summary)}</p>
          </>
        )}
        {mock && <p className="muted">Mock session. Results are not saved.</p>}
        {saved && <p role="status"><strong>Session saved.</strong> Your therapist can see it now.</p>}
        {failed && (
          <p className="camera-error" role="alert">Session not saved. Your results are still here. {saveState.message}</p>
        )}
        {suggestion && (
          <p className="suggestion-banner">Two sessions at 90% or better. Your therapist may raise the target to {suggestion}°.</p>
        )}
        <div className="today-actions">
          {nothingDone && <button type="button" className="primary-button large" onClick={onRestart}>Start again</button>}
          {!nothingDone && !mock && !saved && (
            <button type="button" className="primary-button large" onClick={onSave} disabled={saveState.status === "saving"}>
              {saveState.status === "saving" ? "Saving…" : failed ? "Try again" : "Save session"}
            </button>
          )}
          {(mock || saved) && !nothingDone && <button type="button" className="primary-button large" onClick={onDone}>Done</button>}
          {nothingDone && <button type="button" className="secondary-button" onClick={onDone}>Back</button>}
          {!nothingDone && !mock && !saved && <button type="button" className="secondary-button" onClick={onDone}>Don't save</button>}
        </div>
      </div>
      {!nothingDone && <MoveFigure plan={summary} value={maxAngle} />}
    </section>
  );
}
