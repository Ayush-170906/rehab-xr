export default function Navbar({ mode, onModeChange, patients, patient, onPatientChange }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => event.preventDefault()} aria-label="RehabXR home">
        RehabXR
      </a>
      <nav className="mode-switch" aria-label="Application mode">
        <button
          type="button"
          className={mode === "patient" ? "mode-button active" : "mode-button"}
          aria-pressed={mode === "patient"}
          onClick={() => onModeChange("patient")}
        >
          Patient
        </button>
        <button
          type="button"
          className={mode === "therapist" ? "mode-button active" : "mode-button"}
          aria-pressed={mode === "therapist"}
          onClick={() => onModeChange("therapist")}
        >
          Therapist
        </button>
      </nav>
      {mode === "patient" && patient && (
        <label className="patient-picker">
          Patient
          <select value={patient.patientId} onChange={(event) => onPatientChange(event.target.value)}>
            {patients.map((person) => <option key={person.patientId} value={person.patientId}>{person.name}</option>)}
          </select>
        </label>
      )}
    </header>
  );
}
