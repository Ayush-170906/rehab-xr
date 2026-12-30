import { useEffect, useRef, useState } from "react";
import { advice } from "../utils/advice.js";
import { amount, EXERCISES } from "../utils/exercises.js";
import { nameOf } from "../utils/programme.js";
import { HIGH_PAIN, painWorse } from "../utils/redFlags.js";
import MoveFigure from "./MoveFigure.jsx";
import PainScale from "./PainScale.jsx";

const minutes = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

// The result of one session. Nothing is saved until the patient chooses to.
export default function FinishScreen({ summary, painBefore, saveState, suggestion, next, onSave, onRetryReplay, onDone, onRestart, onNext }) {
  // Focus the column, so Tab goes to the pain question first.
  const top = useRef(null);
  useEffect(() => { top.current?.focus(); }, []);
  const [painAfter, setPainAfter] = useState(null);
  const [keepReplay, setKeepReplay] = useState(false); // always the patient's own choice
  const [comment, setComment] = useState("");

  const { reps, targetReps, maxAngle, mock } = summary;
  const nothingDone = reps === 0;
  const saving = saveState.status === "saving";
  const saved = saveState.status === "saved";
  const failed = saveState.status === "error";
  // The next exercise of the day is offered once this one is saved, unless the pain is high.
  const high = painAfter !== null && painAfter >= HIGH_PAIN;
  const offerNext = saved && next && !high;

  return (
    <section className="today" aria-labelledby="finish-title">
      <div className="today-text finish-text" ref={top} tabIndex={-1}>
        {!mock && (
          <PainScale legend="How much pain do you feel now?" value={painAfter} onChange={setPainAfter} disabled={saving || saved} />
        )}
        <h1 id="finish-title">
          {nothingDone ? "No reps completed."
            : EXERCISES[summary.exercise].touch ? `You completed ${reps} of ${targetReps} touches.`
              : `You completed ${reps} of ${targetReps} reps and ${EXERCISES[summary.exercise].part === "hand" ? "opened your hand to" : "reached"} ${amount(summary.exercise, maxAngle)}.`}
        </h1>
        {summary.startingRange != null && <p>Range check: {amount(summary.exercise, summary.startingRange)}</p>}
        {!nothingDone && (
          <dl className="finish-numbers">
            {EXERCISES[summary.exercise].scored && <div><dt>Form accuracy</dt><dd>{summary.accuracy}%</dd></div>}
            <div><dt>Time</dt><dd>{minutes(summary.durationSec)}</dd></div>
          </dl>
        )}
        {(!nothingDone || painWorse(painBefore, painAfter)) && <p role="status">{advice({ ...summary, painBefore, painAfter })}</p>}
        {mock && <p className="muted">Mock session. Results are not saved.</p>}
        {saved && (
          <p role="status">
            <strong>Session saved.</strong> {saveState.replay && saveState.replay !== "saved" ? "The movement replay was not saved." : "Your therapist can see it now."}
          </p>
        )}
        {failed && (
          <p className="camera-error" role="alert">Session not saved. Your results are still here. {saveState.message}</p>
        )}
        {suggestion && (
          <p className="suggestion-banner">Two sessions at 90% or better. Your therapist may raise the target to {amount(summary.exercise, suggestion)}.</p>
        )}
        {!mock && !saved && summary.frames.length > 0 && (
          <label className="replay-choice">
            <input type="checkbox" checked={keepReplay} onChange={(event) => setKeepReplay(event.target.checked)} disabled={saving} />
            Save movement replay (joint positions, no video)
          </label>
        )}
        {saved && next && high && <p className="pain-warning" role="alert">Your pain is high. Stop here for today or contact your physiotherapist.</p>}
        {!mock && !saved && (
          <label className="comment-box">
            Anything to tell your therapist? <span className="muted">optional</span>
            <input value={comment} maxLength={200} onChange={(event) => setComment(event.target.value)} disabled={saving} />
          </label>
        )}
        <div className="today-actions">
          {offerNext && <button type="button" className="primary-button large" onClick={() => onNext(painAfter, next.exercise)}>Next: {nameOf(next.exercise)}</button>}
          {!mock && !saved && (
            <button type="button" className="primary-button large" onClick={() => onSave(painAfter, keepReplay, comment)} disabled={painAfter === null || saving}>
              {saving ? "Saving…" : failed ? "Try again" : "Save session"}
            </button>
          )}
          {saved && saveState.replay && saveState.replay !== "saved" && (
            <button type="button" className="secondary-button" onClick={onRetryReplay} disabled={saveState.replay === "saving"}>{saveState.replay === "saving" ? "Saving…" : "Try again"}</button>
          )}
          {(saved || (mock && !nothingDone)) && <button type="button" className={offerNext ? "secondary-button" : "primary-button large"} onClick={onDone}>Done</button>}
          {nothingDone && !saved && <button type="button" className={mock ? "primary-button large" : "secondary-button"} onClick={onRestart} disabled={saving}>Start again</button>}
          {nothingDone && !saved && <button type="button" className="secondary-button" onClick={onDone} disabled={saving}>Back</button>}
          {!nothingDone && !mock && !saved && <button type="button" className="secondary-button" onClick={onDone} disabled={saving}>Don't save</button>}
        </div>
        {!mock && !saved && painAfter === null && <p className="muted">Choose a pain score to save.</p>}
      </div>
      {!nothingDone && <MoveFigure plan={summary} value={maxAngle} />}
    </section>
  );
}
