import { useEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";
import { amount, isExercise } from "../utils/exercises.js";
import { DAY_NAMES, nameOf } from "../utils/programme.js";
import { calendarDaysAgo, shortDate } from "../utils/redFlags.js";
import { chartRows } from "../utils/report.js";
import ReachChart, { ChartKey } from "./ReachChart.jsx";

const SHOWN = 20;

// The patient's own history, in plain words. No alerts and no form scores, and a lower reach is
// never pointed out: that is for the therapist.
export default function MyProgress({ sessions, exercises, onBack }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [chosen, setChosen] = useState(null);
  const now = new Date();
  const all = sessions ?? [];
  const done = all.filter((session) => !session.skipped && isExercise(session.exercise));
  const viewable = [...new Set(done.map((session) => session.exercise))];
  const exercise = chosen ?? viewable[0];
  const side = exercises.find((plan) => plan.exercise === exercise)?.side ?? done.find((session) => session.exercise === exercise)?.side;
  // A session stopped before a rep is not drawn: it would look like a fall.
  const chart = exercise ? chartRows(done.filter((session) => session.repsCompleted > 0), { exercise, side }) : [];
  // The last seven days, today last.
  const week = Array.from({ length: 7 }, (_, index) => {
    const ago = 6 - index;
    const date = new Date(now);
    date.setDate(date.getDate() - ago);
    return { ago, name: DAY_NAMES[date.getDay()], exercised: done.some((session) => session.repsCompleted > 0 && calendarDaysAgo(session.createdAt, now) === ago) };
  });

  return (
    <section className="my-progress" aria-labelledby="progress-title">
      <button type="button" className="secondary-button back-button" onClick={onBack}>Back to today</button>
      <h1 id="progress-title" ref={heading} tabIndex={-1}>My progress</h1>

      <div className="panel">
        <h2>The last 7 days</h2>
        <ul className="week-days">
          {week.map(({ ago, name, exercised }) => (
            <li key={ago} className={exercised ? "done" : ""}>
              <span aria-hidden="true">{exercised ? "✓" : "–"}</span> {name}
              <span className="sr-only">{exercised ? ": exercised" : ": no session"}</span>
            </li>
          ))}
        </ul>
      </div>

      {chart.length > 0 && (
        <div className="panel">
          {viewable.length > 1 && (
            <label className="chart-picker">
              Exercise
              <select value={exercise} onChange={(event) => setChosen(event.target.value)}>
                {viewable.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
              </select>
            </label>
          )}
          <h2>{nameOf(exercise)}: how far you reached</h2>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <ReachChart data={chart} exercise={exercise} limit={false} />
            </ResponsiveContainer>
          </div>
          <ChartKey exercise={exercise} limit={false} />
        </div>
      )}

      <div className="panel">
        <h2>Past sessions</h2>
        {sessions === null && <p className="muted">Loading…</p>}
        {sessions !== null && !all.length && <p className="muted">No sessions yet.</p>}
        <ul className="past-sessions">
          {all.slice(0, SHOWN).map((session) => (
            <li key={session._id ?? `${session.createdAt}-${session.exercise}`}>
              <span className="muted">{shortDate(session.createdAt)}</span>
              <span>
                {session.skipped ? "Rested" : session.repsCompleted ? `${nameOf(session.exercise)}: ${session.repsCompleted} reps, reached ${amount(session.exercise, session.maxAngle)}` : `${nameOf(session.exercise)}: stopped before a rep`}
                {session.comment && <span className="comment">You wrote: {session.comment}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
