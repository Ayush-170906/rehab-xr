import { useEffect, useRef } from "react";
import { amount, EXERCISES } from "../utils/exercises.js";
import { alertOptions } from "../utils/patientRows.js";
import { reportData } from "../utils/report.js";
import { CONDITIONS } from "../utils/sampleData.js";
import HistoryTable from "./HistoryTable.jsx";
import ReachChart, { ChartKey } from "./ReachChart.jsx";

const longDate = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const show = (value, unit) => (value === null ? "–" : `${value}${unit}`);

// One A4 page for the therapist. `plan` is the saved plan, or null when there is none.
export default function Report({ patient, connected, sessions, plan, exercise, side, onBack }) {
  const now = new Date();
  // Every alert is printed, reviewed or not.
  const { rows, from, to, flags, numbers, chart } = reportData(sessions, { exercise, side }, now, { ...alertOptions(patient), review: undefined });
  const name = `${EXERCISES[exercise].name}, ${side} ${EXERCISES[exercise].part}`;
  const heading = useRef(null);

  // The browser suggests the page title as the PDF's name.
  useEffect(() => {
    heading.current?.focus();
    const before = document.title;
    document.title = `RehabXR report ${patient.name} ${new Date().toLocaleDateString("en-CA")}`;
    return () => { document.title = before; };
  }, [patient.name]);

  return (
    <section aria-labelledby="report-title">
      <div className="report-actions">
        <button type="button" className="secondary-button" onClick={onBack}>Back</button>
        <button type="button" className="primary-button" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article className="report">
        <header>
          <div>
            <h1 id="report-title" ref={heading} tabIndex={-1}>{patient.name}, {patient.age}</h1>
            <p>{CONDITIONS[patient.condition]}</p>
          </div>
          <div className="report-meta">
            {(patient.sample || !connected) && <p><strong>{connected ? "Sample data" : "Sample data, not connected"}</strong></p>}
            <p>Report of {longDate(now)}</p>
            {rows.length > 0 && <p>Sessions from {longDate(from)} to {longDate(to)}</p>}
          </div>
        </header>

        <h2>Needs attention</h2>
        {flags.length ? <ul className="report-flags">{flags.map((flag) => <li key={flag.rule}>{flag.text}</li>)}</ul> : <p>No alerts.</p>}
        {patient.review && <p>Reviewed {longDate(patient.review.at)}, sessions up to {longDate(patient.review.upTo)}{patient.review.note ? `: ${patient.review.note}` : "."}</p>}

        <h2>{name}</h2>
        <p>
          {plan
            ? `Plan: target ${amount(exercise, plan.targetAngle)}, ${EXERCISES[exercise].limited ? `safe limit ${amount(exercise, plan.maxSafeAngle)}, ` : ""}${plan.targetReps} reps per session${plan.holdSec ? `, held ${plan.holdSec} s each` : ""}.`
            : "Not in the current plan."}
        </p>
        <p>
          Current reach <strong>{show(numbers.current, EXERCISES[exercise].unit)}</strong>. Average form <strong>{show(numbers.averageForm, "%")}</strong>.
          {" "}Sessions in the last 7 days, all exercises: <strong>{show(numbers.thisWeek, "")}</strong>.
          {numbers.range && <>{" "}Last range check: <strong>{amount(exercise, numbers.range.value)}</strong>, {longDate(numbers.range.date)}.</>}
        </p>
        {/* A fixed size: a chart that resizes itself is cut off when printing. */}
        {chart.length ? <><ReachChart data={chart} exercise={exercise} width={700} height={190} /><ChartKey exercise={exercise} /></> : <p>No sessions for this exercise and arm in this period.</p>}

        {rows.length > 0 && <HistoryTable sessions={rows} caption={rows.length === 1 ? "Last session" : `Last ${rows.length} sessions`} />}

        <h2>Therapist's notes</h2>
        {patient.notes && <p className="report-note-text">{patient.notes}</p>}
        <div className="report-notes" />
        <footer>Prototype measurements from a webcam. Not a clinical assessment.</footer>
      </article>
    </section>
  );
}
