export default function Navbar({ mode, onModeChange }) {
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
    </header>
  );
}
