import { EXERCISES } from "../utils/exercises.js";
import { shortDate } from "../utils/redFlags.js";

function pain({ painBefore, painAfter }) {
  if (painBefore != null && painAfter != null) return `${painBefore} to ${painAfter}`;
  if (painAfter != null) return `${painAfter} after`;
  return painBefore ?? "–";
}

const times = (count) => `${count} ${count === 1 ? "time" : "times"}`;

// Every exercise, newest first. Also the chart in words.
export default function HistoryTable({ sessions, caption = "History" }) {
  return (
    <div className="panel history-panel">
      <table className="history">
        <caption>{caption}</caption>
        <thead>
          <tr>{["Date", "Exercise", "Reach", "Reps", "Form", "Pain"].map((title) => <th key={title} scope="col">{title}</th>)}</tr>
        </thead>
        <tbody>
          {sessions.map((session) => (
            <tr key={session._id ?? `${session.createdAt}-${session.exercise}`}>
              <td>{shortDate(session.createdAt)}</td>
              <td>{EXERCISES[session.exercise]?.name ?? session.exercise}</td>
              {session.skipped ? <td colSpan={3}>Skipped</td> : (
                <>
                  <td>
                    {Math.round(session.maxAngle)}°
                    {session.overLimitCount > 0 && <span className="over-note">, passed limit {times(session.overLimitCount)}</span>}
                  </td>
                  <td>{session.targetReps ? `${session.repsCompleted}/${session.targetReps}` : session.repsCompleted}</td>
                  <td>{session.accuracy}%</td>
                </>
              )}
              <td>{pain(session)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
