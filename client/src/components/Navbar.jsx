export default function Navbar({ mode, onModeChange }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => event.preventDefault()} aria-label="RehabXR home">
        <span className="brand-mark">R</span>
        <span>rehab<span className="brand-accent">xr</span></span>
      </a>
      <nav className="mode-switch" aria-label="Application mode">
        <button
          type="button"
          className={mode === "patient" ? "mode-button active" : "mode-button"}
          aria-pressed={mode === "patient"}
          onClick={() => onModeChange("patient")}
        >
          Patient XR Mode
        </button>
        <button
          type="button"
          className={mode === "therapist" ? "mode-button active" : "mode-button"}
          aria-pressed={mode === "therapist"}
          onClick={() => onModeChange("therapist")}
        >
          Therapist Dashboard
        </button>
      </nav>
      <div className="profile-chip"><span className="avatar">A</span><span>Alex Morgan</span></div>
    </header>
  );
}
