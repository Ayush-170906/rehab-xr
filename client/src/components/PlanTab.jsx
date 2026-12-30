import { useEffect, useState } from "react";
import { loadChanges, loadPlan, postJson, sendJson } from "../utils/api.js";
import { amount, completePlan, EXERCISES, planErrors } from "../utils/exercises.js";
import { ALL_DAYS, changeText, DAY_NAMES, daysText, nameOf, WEEK } from "../utils/programme.js";
import { shortDate } from "../utils/redFlags.js";
import { suggestedTarget } from "../utils/suggestion.js";

const RECENT = 4; // changes shown before "Show all"

const toDraft = (plan) => ({
  exercise: plan.exercise,
  side: plan.side,
  targetAngle: String(plan.targetAngle),
  maxSafeAngle: String(plan.maxSafeAngle),
  targetReps: String(plan.targetReps),
  holdSec: String(plan.holdSec ?? 0),
});

const toPlan = (draft) => ({
  exercise: draft.exercise,
  side: draft.side,
  targetAngle: Number(draft.targetAngle),
  maxSafeAngle: Number(draft.maxSafeAngle),
  targetReps: Number(draft.targetReps),
  holdSec: draft.holdSec === "" ? 0 : Number(draft.holdSec),
});

function describe(plan) {
  const { part, limited } = EXERCISES[plan.exercise];
  const limit = limited ? `, safe limit ${amount(plan.exercise, plan.maxSafeAngle)}` : "";
  const hold = plan.holdSec ? `, hold ${plan.holdSec} s` : "";
  return `${plan.side === "left" ? "Left" : "Right"} ${part}: ${plan.targetReps} reps to ${amount(plan.exercise, plan.targetAngle)}${limit}${hold}`;
}

// The form for one exercise. `choices` is given only while adding, to pick which.
function PlanForm({ draft, setDraft, choices, onChoose, onSave, onCancel, busy }) {
  const { part, limited, unit } = EXERCISES[draft.exercise];
  const hand = part === "hand";
  const { touch, lift } = EXERCISES[draft.exercise];
  const ready = !draft.loading;
  const errors = ready ? planErrors(toPlan(draft)) : {};
  const valid = ready && Object.keys(errors).length === 0;
  const tightLimit = valid && limited && Number(draft.maxSafeAngle) - Number(draft.targetAngle) < 10;
  const update = (event) => setDraft({ ...draft, [event.target.name]: event.target.value });

  return (
    <div className="protocol-panel plan-form">
      <form onSubmit={(event) => { event.preventDefault(); if (valid) onSave(toPlan(draft)); }} noValidate>
        {choices && (
          <div>
            <label htmlFor="exercise">Exercise</label>
            <select id="exercise" value={draft.exercise} onChange={(event) => onChoose(event.target.value)}>
              {choices.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
            </select>
          </div>
        )}
        {ready ? (
          <>
            <div>
              <label id="arm-label">{part[0].toUpperCase() + part.slice(1)}</label>
              <fieldset className="arm-buttons" aria-labelledby="arm-label">
                {[["left", "Left"], ["right", "Right"]].map(([value, label]) => (
                  <label key={value}>
                    <input type="radio" name="side" value={value} checked={draft.side === value} onChange={update} />
                    {label}
                  </label>
                ))}
              </fieldset>
            </div>
            {[
              hand ? ["targetAngle", touch ? "Target closeness" : "Target opening", touch ? "100 is touching" : "percent", unit] : lift ? ["targetAngle", "Target lift", "100 is a full shrug", unit] : ["targetAngle", "Target angle", "degrees", unit],
              limited && ["maxSafeAngle", "Safe limit", "warn above", unit],
              ["targetReps", "Repetitions", "per session", "reps"],
              ["holdSec", "Hold at the top", "0 for none", "s"],
            ].filter(Boolean).map(([field, label, help, suffix]) => (
              <div key={field}>
                <label htmlFor={field}>{label} <span>{help}</span></label>
                <div className="input-with-unit"><input id={field} name={field} type="number" value={draft[field]} onChange={update} /><span>{suffix}</span></div>
                {errors[field] && <p className="field-error" role="alert">{errors[field]}</p>}
              </div>
            ))}
            {tightLimit && <p className="plan-hint">Leave at least 10° to avoid false warnings.</p>}
          </>
        ) : (
          <p className="form-notice">Loading the plan…</p>
        )}
        <div className="row-buttons">
          <button type="submit" className="primary-button" disabled={busy || !valid}>{busy ? "Saving…" : "Save plan"}</button>
          <button type="button" className="secondary-button" onClick={onCancel}>Cancel</button>
        </div>
      </form>
      {limited && <p className="protocol-footnote">The safe limit gives a warning. It cannot stop a movement.</p>}
    </div>
  );
}

// Which exercises, in what order, on which days, and whether the plan is paused. Stays mounted
// while another tab is open, so an unsaved form is not lost.
export default function PlanTab({ patient, connected, sessions, onPatientChanged }) {
  const { patientId } = patient;
  const { exercises = [], days = ALL_DAYS, paused = false } = patient.programme ?? {};
  const [draft, setDraft] = useState(null); // the open form; null while closed
  const [adding, setAdding] = useState(false);
  const [ticked, setTicked] = useState(null); // days ticked but not saved
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [changes, setChanges] = useState([]);
  const [allShown, setAllShown] = useState(false);
  const [saves, setSaves] = useState(0); // the history is read again after each one
  useEffect(() => {
    let active = true;
    loadChanges(patientId, connected).then((found) => { if (active) setChanges(found); });
    return () => { active = false; };
  }, [patientId, connected, saves]);
  const order = exercises.map((plan) => plan.exercise);
  const missing = Object.keys(EXERCISES).filter((id) => !order.includes(id));
  const chosenDays = ticked ?? days;
  const daysChanged = WEEK.some((day) => chosenDays.includes(day) !== days.includes(day));

  async function send(work, done) {
    setBusy(true);
    setNotice("");
    try {
      await work();
      setSaves((count) => count + 1);
      setNotice(done);
      return true;
    } catch (error) {
      setNotice(`Not saved. ${error.message}. Start the API and connect MongoDB to save changes.`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const saveProgramme = (change, done) => send(async () => {
    const answer = await sendJson("PUT", `/api/patients/${patientId}/programme`, { order, days, paused, ...change });
    onPatientChanged(answer.patient);
  }, done);

  async function savePlan(plan) {
    const saved = await send(async () => {
      const answer = await postJson("/api/protocol", { patientId, ...plan });
      // A sample patient shown from an empty database has no record to send back.
      const complete = completePlan(plan);
      const next = order.includes(plan.exercise)
        ? exercises.map((each) => (each.exercise === plan.exercise ? complete : each))
        : [...exercises, complete];
      onPatientChanged(answer.patient ?? { ...patient, programme: { days, paused, exercises: next } });
    }, "Plan saved. The patient view now uses it.");
    if (saved) close();
  }

  function close() {
    setDraft(null);
    setAdding(false);
  }

  function edit(plan) {
    setAdding(false);
    setDraft(toDraft(plan));
    setNotice("");
  }

  // Settings of an exercise that was removed earlier are remembered.
  function add(id) {
    setAdding(true);
    setDraft({ exercise: id, loading: true });
    setNotice("");
    loadPlan(patientId, id).then((found) => {
      setDraft((current) => (current?.exercise === id && current.loading ? toDraft(found ?? completePlan({ exercise: id })) : current));
    });
  }

  function move(index, by) {
    const next = [...order];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    saveProgramme({ order: next }, "Order saved.");
  }

  function toggleDay(day) {
    setTicked(chosenDays.includes(day) ? chosenDays.filter((other) => other !== day) : [...chosenDays, day]);
    setNotice("");
  }

  const form = draft && (
    <PlanForm draft={draft} setDraft={setDraft} choices={adding ? missing : null} onChoose={add} onSave={savePlan} onCancel={close} busy={busy} />
  );

  return (
    <div className="plan-tab">
      {exercises.length > 0 && (
        <div className="panel plan-status">
          <p><strong>{paused ? "Plan paused." : "Plan active."}</strong> {paused ? "The patient can't start an exercise." : `Exercise days: ${daysText(days)}.`}</p>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => saveProgramme({ paused: !paused }, paused ? "Plan resumed." : "Plan paused.")}>
            {paused ? "Resume plan" : "Pause plan"}
          </button>
        </div>
      )}

      {notice && <p className="form-notice" role="status">{notice}</p>}

      <div className="panel">
        <h2>Exercises, in order</h2>
        {exercises.length === 0 && <p className="muted">No exercise saved yet. The patient sees Raise arm forward until you save one.</p>}
        <ol className="exercise-list">
          {exercises.map((plan, index) => {
            const suggestion = suggestedTarget(sessions, plan, new Date());
            const name = nameOf(plan.exercise);
            const open = !adding && draft?.exercise === plan.exercise;
            return (
              <li key={plan.exercise}>
                <div>
                  <h3>{index + 1}. {name}</h3>
                  <p>{describe(plan)}</p>
                </div>
                <div className="row-buttons">
                  <button type="button" className="secondary-button" aria-label={`Edit ${name}`} aria-expanded={open} onClick={() => (open ? close() : edit(plan))}>Edit</button>
                  <button type="button" className="secondary-button" aria-label={`Move ${name} up`} disabled={busy || index === 0} onClick={() => move(index, -1)}>Up</button>
                  <button type="button" className="secondary-button" aria-label={`Move ${name} down`} disabled={busy || index === order.length - 1} onClick={() => move(index, 1)}>Down</button>
                  <button type="button" className="secondary-button" aria-label={`Remove ${name}`} disabled={busy || order.length === 1} onClick={() => { if (draft?.exercise === plan.exercise) close(); saveProgramme({ order: order.filter((id) => id !== plan.exercise) }, `${name} removed. Its settings are kept.`); }}>Remove</button>
                </div>
                {suggestion && !open && (
                  <div className="suggestion-banner">
                    <p>Two sessions at 90% or better. Suggestion: {amount(plan.exercise, suggestion)}.</p>
                    <button type="button" className="secondary-button" onClick={() => edit({ ...plan, targetAngle: suggestion })}>Use {amount(plan.exercise, suggestion)}</button>
                  </div>
                )}
                {open && form}
              </li>
            );
          })}
        </ol>
        {order.length === 1 && <p className="muted">A plan needs one exercise. To stop it, pause the plan.</p>}
        {adding && form}
        {!adding && missing.length > 0 && <button type="button" className="secondary-button" onClick={() => add(missing[0])}>Add exercise</button>}
      </div>

      {exercises.length > 0 && (
        <div className="panel">
          <fieldset className="day-boxes">
            <legend>Exercise days</legend>
            {WEEK.map((day) => (
              <label key={day}>
                <input type="checkbox" checked={chosenDays.includes(day)} onChange={() => toggleDay(day)} />
                <span aria-hidden="true">{chosenDays.includes(day) ? "✓ " : ""}</span>{DAY_NAMES[day]}
              </label>
            ))}
          </fieldset>
          {chosenDays.length === 0 && <p className="field-error" role="alert">Choose at least one day. To stop the plan, pause it.</p>}
          <button type="button" className="secondary-button" disabled={busy || !daysChanged || !chosenDays.length} onClick={async () => { if (await saveProgramme({ days: chosenDays }, "Days saved.")) setTicked(null); }}>Save days</button>
        </div>
      )}

      {changes.length > 0 && (
        <div className="panel">
          <h2>Changes</h2>
          <ul className="change-list">
            {changes.slice(0, allShown ? changes.length : RECENT).map((change, index) => (
              <li key={change._id ?? index}><span className="muted">{shortDate(change.createdAt)}</span> {changeText(change)}</li>
            ))}
          </ul>
          {changes.length > RECENT && !allShown && <button type="button" className="secondary-button" onClick={() => setAllShown(true)}>Show all {changes.length}</button>}
        </div>
      )}
    </div>
  );
}
