import { useEffect, useRef, useState } from "react";
import { advice } from "../utils/advice.js";
import { painWorse } from "../utils/redFlags.js";
import MoveFigure from "./MoveFigure.jsx";
import PainScale from "./PainScale.jsx";

const minutes = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

// The result of one session. Nothing is saved until the patient chooses to.
export default function FinishScreen({ summary, painBefore, saveState, suggestion, onSave, onDone, onRestart }) {
  // Focus the column, so Tab goes to the pain question first.
  const top = useRef(null);
  useEffect(() => { top.current?.focus(); }, []);
  const [painAfter, setPainAfter] = useState(null);

  const { reps, targetReps, maxAngle, mock } = summary;
  const nothingDone = reps === 0;
  const saved = saveState.status === "saved";
  const failed = saveState.status === "error";

  return (
    <section className="today" aria-labelledby="finish-title">
      <div className="today-text finish-text" ref={top} tabIndex={-1}>
        {!mock && (
          <PainScale legend="How much pain do you feel now?" value={painAfter} onChange={setPainAfter} disabled={saveState.status === "saving" || saved} />
        )}
        <h1 id="finish-title">
          {nothingDone ? "No reps completed." : `You completed ${reps} of ${targetReps} reps and reached ${maxAngle}°.`}
        </h1>
        {!nothingDone && (
          <dl className="finish-numbers">
            <div><dt>Form accuracy</dt><dd>{summary.accuracy}%</dd></div>
            <div><dt>Time</dt><dd>{minutes(summary.durationSec)}</dd></div>
          </dl>
        )}
        {(!nothingDone || painWorse(painBefore, painAfter)) && <p role="status">{advice({ ...summary, painBefore, painAfter })}</p>}
        {mock && <p className="muted">Mock session. Results are not saved.</p>}
        {saved && <p role="status"><strong>Session saved.</strong> Your therapist can see it now.</p>}
        {failed && (
          <p className="camera-error" role="alert">Session not saved. Your results are still here. {saveState.message}</p>
        )}
        {suggestion && (
          <p className="suggestion-banner">Two sessions at 90% or better. Your therapist may raise the target to {suggestion}°.</p>
        )}
        <div className="today-actions">
          {!mock && !saved && (
            <button type="button" className="primary-button large" onClick={() => onSave(painAfter)} disabled={painAfter === null || saveState.status === "saving"}>
              {saveState.status === "saving" ? "Saving…" : failed ? "Try again" : "Save session"}
            </button>
          )}
          {(saved || (mock && !nothingDone)) && <button type="button" className="primary-button large" onClick={onDone}>Done</button>}
          {nothingDone && !saved && <button type="button" className={mock ? "primary-button large" : "secondary-button"} onClick={onRestart}>Start again</button>}
          {nothingDone && !saved && <button type="button" className="secondary-button" onClick={onDone}>Back</button>}
          {!nothingDone && !mock && !saved && <button type="button" className="secondary-button" onClick={onDone}>Don't save</button>}
        </div>
        {!mock && !saved && painAfter === null && <p className="muted">Choose a pain score to save.</p>}
      </div>
      {!nothingDone && <MoveFigure plan={summary} value={maxAngle} />}
    </section>
  );
}
