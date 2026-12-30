import { test } from "node:test";
import assert from "node:assert/strict";
import { errorStarts, replayError } from "./replay.js";
import { sampleData } from "./sampleData.js";
import { sampleReplay } from "./sampleReplay.js";

const { sessions } = sampleData(new Date());

test("every sample session moves the way its numbers say", () => {
  assert.equal(sessions.length, 24);
  for (const session of sessions) {
    const name = `${session.patientId} ${session.maxAngle}`;
    const frames = sampleReplay(session);
    const angles = frames.map((frame) => frame[24]);
    assert.equal(replayError(frames), null, name);
    assert.equal(frames.length, session.durationSec * 10, name);
    assert.equal(Math.max(...angles), session.maxAngle, name);
    const reached = angles.filter((angle, i) => angle >= session.targetAngle && !(angles[i - 1] >= session.targetAngle));
    assert.equal(reached.length, session.repsCompleted, name);
    assert.deepEqual(errorStarts(frames).map(({ mark }) => mark), Array(session.formErrors).fill(1), name);
  }
});
