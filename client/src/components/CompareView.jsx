import { useEffect, useRef, useState } from "react";
import { loadReplay } from "../utils/api.js";
import { comparisons, sessionKey } from "../utils/compare.js";
import { amount, EXERCISES } from "../utils/exercises.js";
import { nameOf } from "../utils/programme.js";
import { shortDate } from "../utils/redFlags.js";
import { replayLength } from "../utils/replay.js";
import { ReplayControls, ReplayKey, Stage, Timeline, useClock } from "./ReplayView.jsx";

// Two movements of the same exercise and arm, on one clock. The shorter one stays on its last pose.
function Pair({ sides }) {
  const lengths = sides.map(({ frames }) => replayLength(frames));
  const length = Math.max(...lengths);
  const clock = useClock(length);
  const [turn, setTurn] = useState(0);
  return (
    <>
      <div className="panel replay compare-controls">
        <input type="range" min={0} max={length} step={0.1} value={clock.time} aria-label="Time for both" onChange={(event) => clock.seek(Number(event.target.value))} />
        <ReplayKey />
        <ReplayControls clock={clock} length={length} turn={turn} onTurn={setTurn} />
      </div>
      <div className="compare-grid">
        {sides.map(({ title, session, frames }, index) => {
          const time = Math.min(clock.time, lengths[index]);
          return (
            <div key={title} className="panel replay">
              <h2>{title}: {shortDate(session.createdAt)}, best {amount(session.exercise, session.maxAngle)}</h2>
              {/* Always in view, so a made-up movement is never taken for a real one. */}
              <p className="muted">{session.sample ? "Sample movement, not a recording." : "Joint positions only. No video was recorded."}</p>
              <Stage frames={frames} session={session} time={time} turn={turn} />
              <Timeline frames={frames} session={session} time={time} />
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function CompareView({ sessions, name, onBack }) {
  const groups = comparisons(sessions);
  const [groupKey, setGroupKey] = useState(groups[0].key);
  const group = groups.find((each) => each.key === groupKey) ?? groups[0];
  // Newest first: the last one is the earliest, the first one the latest.
  const [picked, setPicked] = useState({});
  const before = group.sessions.find((each) => sessionKey(each) === picked.before) ?? group.sessions.at(-1);
  const after = group.sessions.find((each) => sessionKey(each) === picked.after) ?? group.sessions[0];
  const [frames, setFrames] = useState(undefined); // undefined: loading, null: couldn't load
  const [attempt, setAttempt] = useState(0);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const wanted = `${sessionKey(before)}|${sessionKey(after)}`;
  useEffect(() => {
    let active = true;
    setFrames(undefined);
    Promise.all([loadReplay(before), loadReplay(after)])
      .then(([first, second]) => { if (active) setFrames({ wanted, first, second }); }, () => { if (active) setFrames(null); });
    return () => { active = false; };
  }, [wanted, attempt]);

  const change = Math.round(after.maxAngle) - Math.round(before.maxAngle);
  const unit = EXERCISES[group.exercise]?.unit ?? "°";
  const choose = (side, label, chosen) => (
    <label>
      {label}
      <select value={sessionKey(chosen)} onChange={(event) => setPicked({ ...picked, [side]: event.target.value })}>
        {group.sessions.map((session) => (
          <option key={sessionKey(session)} value={sessionKey(session)}>{shortDate(session.createdAt)}, best {amount(session.exercise, session.maxAngle)}</option>
        ))}
      </select>
    </label>
  );

  return (
    <section aria-labelledby="compare-title">
      <div className="replay-heading">
        <button type="button" className="secondary-button" onClick={onBack}>Back</button>
        <div>
          <h1 id="compare-title" ref={heading} tabIndex={-1}>{name}: before and after</h1>
          <p className="muted">{nameOf(group.exercise)}, {group.side} {EXERCISES[group.exercise]?.part ?? "arm"}</p>
        </div>
      </div>
      <div className="compare-choices">
        {groups.length > 1 && (
          <label>
            Exercise
            <select value={group.key} onChange={(event) => { setGroupKey(event.target.value); setPicked({}); }}>
              {groups.map((each) => <option key={each.key} value={each.key}>{nameOf(each.exercise)}, {each.side}</option>)}
            </select>
          </label>
        )}
        {choose("before", "Before", before)}
        {choose("after", "After", after)}
      </div>
      <p className="compare-change">
        Best reach {amount(group.exercise, before.maxAngle)} → <strong>{amount(group.exercise, after.maxAngle)}</strong>
        {change !== 0 && ` (${Math.abs(change)}${unit} ${change > 0 ? "more" : "less"})`}
      </p>
      {frames === null ? (
        <div role="alert">
          <p className="camera-error">Couldn't load the replays. Check the API.</p>
          <button type="button" className="secondary-button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </div>
      ) : frames?.wanted !== wanted ? (
        <p className="muted">Loading…</p>
      ) : (
        <Pair key={wanted} sides={[{ title: "Before", session: before, frames: frames.first }, { title: "After", session: after, frames: frames.second }]} />
      )}
    </section>
  );
}
