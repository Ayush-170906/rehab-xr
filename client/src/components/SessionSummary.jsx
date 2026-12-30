export default function SessionSummary({ summary, saveState, suggestion, onSave, onNewSession }) {
  const saved = saveState.status === "saved";
  const saving = saveState.status === "saving";
  const { reps, targetReps, endedEarly } = summary;
  const nothingDone = endedEarly && reps === 0;
  let title = "Well done!";
  if (nothingDone) title = "No reps completed.";
  else if (endedEarly) title = `You completed ${reps} of ${targetReps} reps.`;

  let newSessionLabel = "Discard and start new";
  if (saved || summary.mock) newSessionLabel = "Start new session";
  else if (nothingDone) newSessionLabel = "Start again";

  return (
    <div className="modal-backdrop">
      <section className="session-modal" role="dialog" aria-modal="true" aria-labelledby="summary-title">
        <p className="eyebrow">{endedEarly ? "SESSION STOPPED" : "SESSION COMPLETE"}</p>
        <h2 id="summary-title">{title}</h2>
        <dl className="summary-grid">
          <div><dt>Repetitions</dt><dd>{reps} / {targetReps}</dd></div>
          <div><dt>Best reach</dt><dd>{summary.maxAngle}°</dd></div>
          <div><dt>Form accuracy</dt><dd>{summary.accuracy}%</dd></div>
          <div><dt>Form errors</dt><dd>{summary.formErrors}</dd></div>
          <div><dt>Duration</dt><dd>{summary.durationSec} s</dd></div>
          {summary.overLimitCount > 0 && <div><dt>Passed the safe limit</dt><dd>{summary.overLimitCount}×</dd></div>}
        </dl>
        {summary.mock && <p className="form-notice">Mock session: results are not saved.</p>}
        {suggestion && (
          <p className="suggestion-banner">
            Two sessions at 90% or better. Your therapist may raise the target to {suggestion}°.
          </p>
        )}
        {saveState.message && <p className="form-notice" role="status">{saveState.message}</p>}
        <div className="modal-actions">
          {!summary.mock && !saved && !nothingDone && (
            <button type="button" className="primary-button" onClick={onSave} disabled={saving}>
              {saving ? "Saving…" : "Save & finish"}
            </button>
          )}
          <button type="button" className="secondary-button" onClick={onNewSession}>
            {newSessionLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
