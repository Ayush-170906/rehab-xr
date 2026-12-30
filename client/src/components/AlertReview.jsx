import { useState } from "react";
import { sendJson } from "../utils/api.js";
import { shortDate } from "../utils/redFlags.js";

// The alerts, and "I have seen these". Reviewing clears the list only: the sessions stay, the
// report still shows them, and no higher target is suggested while the latest day has one.
// `upTo`: the date of the newest session on screen.
export default function AlertReview({ patient, flags, upTo, connected, onPatientChanged }) {
  const [note, setNote] = useState(null); // null while closed
  const [state, setState] = useState(""); // "" | "saving" | an error message
  const { review } = patient;

  async function save(event) {
    event.preventDefault();
    setState("saving");
    try {
      const answer = await sendJson("POST", `/api/patients/${patient.patientId}/review`, { upTo, note });
      onPatientChanged(answer.patient);
      setNote(null);
      setState("");
    } catch (error) {
      setState(`Not saved. ${error.message}`);
    }
  }

  return (
    <div className="alert-review">
      {flags.length > 0 && (
        <ul className="flag-list" aria-label="Needs attention">
          {flags.map((flag) => <li key={flag.rule}>{flag.text}</li>)}
        </ul>
      )}
      {flags.length > 0 && connected && upTo && (note === null ? (
        <button type="button" className="secondary-button" onClick={() => setNote("")}>Mark as reviewed</button>
      ) : (
        <form className="review-form" onSubmit={save}>
          <label htmlFor="review-note">What did you do? <span>optional</span></label>
          <input id="review-note" value={note} maxLength={200} autoFocus onChange={(event) => setNote(event.target.value)} />
          <div className="row-buttons">
            <button type="submit" className="primary-button" disabled={state === "saving"}>{state === "saving" ? "Saving…" : "Mark as reviewed"}</button>
            <button type="button" className="secondary-button" onClick={() => { setNote(null); setState(""); }}>Cancel</button>
          </div>
          {state && state !== "saving" && <p className="field-error" role="alert">{state}</p>}
        </form>
      ))}
      {review && <p className="muted" role="status">Alerts reviewed {shortDate(review.at)}{review.note ? `: ${review.note}` : "."}</p>}
    </div>
  );
}
