import { useEffect, useRef, useState } from "react";
import { loadAllSessions } from "../utils/api.js";
import { patientRows } from "../utils/patientRows.js";
import { CONDITIONS } from "../utils/sampleData.js";

// "Who needs me today?" Loaded again every time it is opened.
export default function PatientList({ people, onOpen }) {
  const [sessionsById, setSessionsById] = useState(null);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    let active = true;
    loadAllSessions(people).then((loaded) => { if (active) setSessionsById(loaded); });
    return () => { active = false; };
  }, [people]);

  const rows = sessionsById ? patientRows(people.patients, sessionsById, new Date()) : [];
  const groups = [
    ["Needs attention", "attention", rows.filter((row) => row.needsAttention)],
    ["On track", "", rows.filter((row) => !row.needsAttention)],
  ];

  return (
    <section aria-labelledby="patients-title">
      <h1 id="patients-title" ref={heading} tabIndex={-1}>Patients</h1>
      {!people.connected && <p className="source-pill sample">Sample data, not connected</p>}
      {!sessionsById ? (
        <div className="patient-skeletons" role="status" aria-label="Loading patient sessions">
          {[1, 2, 3].map((item) => <div key={item} className="skeleton skeleton-row" aria-hidden="true" />)}
        </div>
      ) : groups.map(([title, kind, group]) => (
        <section key={title} className="patient-group">
          <h2>{title}</h2>
          {group.length === 0 ? <p className="muted">Nobody right now.</p> : (
            <ul className={`patient-list ${kind}`}>
              {group.map(({ patient, flags, reason }) => (
                <li key={patient.patientId}>
                  <div>
                    <h3>{patient.name}, {patient.age}</h3>
                    <p className="muted">{CONDITIONS[patient.condition]}</p>
                  </div>
                  <div>
                    {(flags.length ? flags.map((flag) => flag.text) : [reason]).map((text) => (
                      <p key={text} className={text.startsWith("Couldn't load") ? "error-text" : undefined} role={text.startsWith("Couldn't load") ? "alert" : undefined}>{text}</p>
                    ))}
                  </div>
                  <button type="button" className="secondary-button" onClick={() => onOpen(patient.patientId)} aria-label={`Open ${patient.name}`}>Open</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {people.patients.length === 0 && <p className="empty-state">No patients are available. Check the API connection or sample data.</p>}
      {people.patients.some((patient) => patient.sample) && <p className="muted patient-note">Sample patients for demonstration</p>}
    </section>
  );
}
