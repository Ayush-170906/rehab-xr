import { useState } from "react";
import { sendJson } from "../utils/api.js";
import { CONDITIONS } from "../utils/sampleData.js";

// A practice patient for demonstrations. No real person's details: there is no login yet.
export default function AddPatient({ onAdded }) {
  const [form, setForm] = useState(null); // null while closed
  const [state, setState] = useState(""); // "" | "saving" | an error message

  if (!form) {
    return <button type="button" className="secondary-button add-open" onClick={() => setForm({ name: "", age: "", condition: "frozen-shoulder" })}>Add practice patient</button>;
  }

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const age = Number(form.age);
  const ready = form.name.trim() && Number.isInteger(age) && age >= 18 && age <= 100;

  async function add(event) {
    event.preventDefault();
    if (!ready) return;
    setState("saving");
    try {
      const { patient } = await sendJson("POST", "/api/patients", { name: form.name, age, condition: form.condition });
      setForm(null);
      setState("");
      onAdded(patient);
    } catch (error) {
      setState(`Not added. ${error.message}`);
    }
  }

  return (
    <form className="panel add-patient" onSubmit={add} noValidate>
      <p><strong>Practice people only.</strong> Don't enter a real patient's name or details.</p>
      <label>Name<input name="name" maxLength={40} value={form.name} onChange={change} autoFocus autoComplete="off" /></label>
      <label>Age, 18 to 100<input name="age" type="number" min={18} max={100} value={form.age} onChange={change} /></label>
      <label>Condition
        <select name="condition" value={form.condition} onChange={change}>
          {Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="submit" className="primary-button" disabled={!ready || state === "saving"}>{state === "saving" ? "Adding…" : "Add"}</button>
      <button type="button" className="secondary-button" onClick={() => { setForm(null); setState(""); }}>Cancel</button>
      {state && state !== "saving" && <p className="field-error" role="alert">{state}</p>}
    </form>
  );
}
