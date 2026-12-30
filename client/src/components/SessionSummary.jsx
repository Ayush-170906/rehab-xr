export default function SessionSummary({
  summary, targetReps, saveState, suggestion, onSave, onApplySuggestion, onNewSession,
}) {
  const saved = saveState.status === "saved";
  const saving = saveState.status === "saving";

  return (
    <div className="modal-backdrop">
      <section className="session-modal" role="dialog" aria-modal="true" aria-labelledby="summary-title">
        <p className="eyebrow">SESSION COMPLETE</p>
        <h2 id="summary-title">Well done!</h2>
        <dl className="summary-grid">
          <div><dt>Repetitions</dt><dd>{summary.reps} / {targetReps}</dd></div>
          <div><dt>Best reach</dt><dd>{summary.maxAngle}°</dd></div>
          <div><dt>Form accuracy</dt><dd>{summary.accuracy}%</dd></div>
          <div><dt>Form errors</dt><dd>{summary.formErrors}</dd></div>
          <div><dt>Duration</dt><dd>{summary.durationSec} s</dd></div>
        </dl>
        {summary.mock && <p className="form-notice">Mock session: results are not saved.</p>}
        {suggestion && (
          <div className="suggestion-banner">
            Two sessions at 90% or better. Suggested for the therapist: raise the target to {suggestion.targetAngle}°.
            <button type="button" className="secondary-button" onClick={onApplySuggestion}>Apply to protocol</button>
          </div>
        )}
        {saveState.message && <p className="form-notice" role="status">{saveState.message}</p>}
        <div className="modal-actions">
          {!summary.mock && !saved && (
            <button type="button" className="primary-button" onClick={onSave} disabled={saving}>
              {saving ? "Saving…" : "Save & finish"}
            </button>
          )}
          <button type="button" className="secondary-button" onClick={onNewSession}>
            {saved || summary.mock ? "Start new session" : "Discard and start new"}
          </button>
        </div>
      </section>
    </div>
  );
}
