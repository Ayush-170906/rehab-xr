import { amount, EXERCISES } from "../utils/exercises.js";
import { shortDate } from "../utils/redFlags.js";

function pain({ painBefore, painAfter }) {
  if (painBefore != null && painAfter != null) return `${painBefore} to ${painAfter}`;
  if (painAfter != null) return `${painAfter} after`;
  return painBefore ?? "–";
}

const times = (count) => `${count} ${count === 1 ? "time" : "times"}`;

// Every exercise, newest first. Also the chart in words. Without `onPlay` there is no replay column.
export default function HistoryTable({ sessions, caption = "History", onPlay, comments = false }) {
  return (
    <div className="panel history-panel">
      <table className="history">
        <caption>{caption}</caption>
        <thead>
          <tr>{["Date", "Exercise", "Reach", "Reps", "Form", "Pain", ...(onPlay ? ["Replay"] : [])].map((title) => <th key={title} scope="col">{title}</th>)}</tr>
        </thead>
        <tbody>
          {sessions.map((session, index) => (
            <tr key={session._id ?? `${session.createdAt}-${session.exercise}`}>
              <td data-label="Date"><span>{shortDate(session.createdAt)}</span></td>
              <td data-label="Exercise">
                <span>
                  {EXERCISES[session.exercise]?.name ?? session.exercise}
                  {comments && session.comment && <span className="comment">Patient: {session.comment}</span>}
                </span>
              </td>
              {session.skipped ? <td data-label="Result" colSpan={3}><span>Skipped</span></td> : (
                <>
                  <td data-label="Reach">
                    <span>
                      {amount(session.exercise, session.maxAngle)}
                      {session.overLimitCount > 0 && <span className="over-note">, passed limit {times(session.overLimitCount)}</span>}
                    </span>
                  </td>
                  <td data-label="Reps"><span>{session.targetReps ? `${session.repsCompleted}/${session.targetReps}` : session.repsCompleted}</span></td>
                  <td data-label="Form"><span>{session.accuracy == null ? "–" : `${session.accuracy}%`}</span></td>
                </>
              )}
              <td data-label="Pain"><span>{pain(session)}</span></td>
              {onPlay && (
                <td data-label="Replay">
                  {!session.skipped && EXERCISES[session.exercise]?.part !== "hand" && (session.sample || session.hasReplay) ? (
                    <button type="button" id={`play-${index}`} className="play-button" onClick={() => onPlay(session, `play-${index}`)} aria-label={`Play ${shortDate(session.createdAt)}, ${EXERCISES[session.exercise]?.name ?? session.exercise}`}>Play</button>
                  ) : <span>–</span>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
