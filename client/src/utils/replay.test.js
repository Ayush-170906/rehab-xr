import { test } from "node:test";
import assert from "node:assert/strict";
import { angleLines, createRecorder, errorStarts, JOINTS, MAX_FRAMES, poseAt, record, replayError, replayLength } from "./replay.js";

// 33 body points; each carries its own index in x, so a wrong joint is easy to see.
const world = (shift = 0) => Array.from({ length: 33 }, (_, i) => ({ x: i / 100 + shift, y: 0.12345, z: -0.5, visibility: 1 }));
const step = (value = 90, tone = "normal") => ({ value, tone });
const frame = (changes = {}) => Object.assign(Array(24).fill(0.1).concat([90, 0]), changes);

test("a 30-a-second camera gives 10 frames a second", () => {
  const recorder = createRecorder();
  for (let i = 0; i < 90; i++) record(recorder, world(), step(), 1000 + i * (1000 / 30));
  assert.equal(recorder.frames.length, 30);
});

test("a frame is the 8 joints, the angle and the mark; never the face", () => {
  const recorder = createRecorder();
  record(recorder, world(), step(95.678, "fix"), 0);
  const [first] = recorder.frames;
  assert.equal(first.length, 26);
  assert.deepEqual(first.filter((_, i) => i < 24 && i % 3 === 0), JOINTS.map((joint) => joint / 100));
  assert.deepEqual(first.slice(1, 3), [0.123, -0.5]);
  assert.deepEqual(first.slice(24), [95.7, 1]);
});

test("marks: 1 for a form error, 2 above the safe limit", () => {
  const recorder = createRecorder();
  ["normal", "near", "good", "done", "fix", "over"].forEach((tone, i) => record(recorder, world(), step(90, tone), i * 100));
  assert.deepEqual(recorder.frames.map((item) => item[25]), [0, 0, 0, 0, 1, 2]);
});

test("lost tracking keeps its time: a short gap repeats, a long one is empty", () => {
  const recorder = createRecorder();
  record(recorder, world(), step(10), 0);
  record(recorder, world(), step(20), 300);
  record(recorder, world(), step(30), 1300);
  assert.deepEqual(recorder.frames.slice(0, 4).map((item) => item[24]), [10, 10, 10, 20]);
  assert.deepEqual(recorder.frames.slice(4, 13), Array(9).fill([]));
  assert.equal(recorder.frames[13][24], 30);
  assert.equal(recorder.frames.length, 14);
});

test("recording stops after 3 minutes, also after a long break", () => {
  const recorder = createRecorder();
  record(recorder, world(), step(), 0);
  record(recorder, world(), step(), 3600000);
  assert.ok(recorder.frames.length <= MAX_FRAMES);
  const steady = createRecorder();
  for (let i = 0; i < MAX_FRAMES + 50; i++) record(steady, world(), step(), i * 100);
  assert.equal(steady.frames.length, MAX_FRAMES);
  assert.equal(replayError(steady.frames), null);
});

test("without 3D points nothing is recorded", () => {
  const recorder = createRecorder();
  record(recorder, null, step(), 0);
  assert.deepEqual(recorder.frames, []);
});

test("what the server accepts", () => {
  assert.equal(replayError([frame()]), null);
  assert.equal(replayError([[], frame({ 25: 2 }), []]), null);
});

test("what the server refuses", () => {
  const refused = {
    missing: undefined,
    "not a list": { length: 1 },
    "no frames": [],
    "only empty frames": [[], []],
    "too many": Array(MAX_FRAMES + 1).fill(frame()),
    "25 numbers": [frame().slice(1)],
    "a frame that is text": ["x".repeat(26)],
    text: [frame({ 3: "0.1" })],
    NaN: [frame({ 3: NaN })],
    null: [frame({ 3: null })],
    "too far away": [frame({ 3: 3.1 })],
    "angle over 180": [frame({ 24: 181 })],
    "angle under 0": [frame({ 24: -1 })],
    "unknown mark": [frame({ 25: 3 })],
    "half a mark": [frame({ 25: 0.5 })],
  };
  for (const [name, frames] of Object.entries(refused)) assert.equal(typeof replayError(frames), "string", name);
});

const at = (x, angle, mark = 0) => [...Array(24).fill(x), angle, mark];

test("between two frames the pose is in between", () => {
  const pose = poseAt([at(0, 80), at(1, 90, 1)], 0.05);
  assert.deepEqual(pose.joints[11], [0.5, 0.5, 0.5]);
  assert.deepEqual(Object.keys(pose.joints).map(Number), JOINTS);
  assert.deepEqual([pose.angle, pose.mark], [85, 0]);
});

test("lost tracking is never blended", () => {
  const frames = [at(0, 80), [], at(1, 90)];
  assert.equal(poseAt(frames, 0.05).angle, 80);
  assert.equal(poseAt(frames, 0.15), null);
  assert.equal(poseAt(frames, 0.2).angle, 90);
});

test("before the start is the first frame, after the end the last", () => {
  const frames = [at(0, 80), at(1, 90)];
  assert.equal(poseAt(frames, -1).angle, 80);
  assert.equal(poseAt(frames, 99).angle, 90);
  assert.equal(replayLength(frames), 0.1);
});

test("the angle line breaks where nothing was tracked", () => {
  assert.deepEqual(angleLines([[], at(0, 5), at(0, 6), [], at(0, 7)]), [[[1, 5], [2, 6]], [[4, 7]]]);
});

test("each error is marked once, where it starts", () => {
  const frames = [0, 1, 1, 0, 2, 1, 1].map((mark, i) => at(0, i, mark)).concat([[]], [at(0, 9, 1)]);
  assert.deepEqual(errorStarts(frames), [
    { index: 1, mark: 1, angle: 1 }, { index: 4, mark: 2, angle: 4 }, { index: 5, mark: 1, angle: 5 }, { index: 8, mark: 1, angle: 9 },
  ]);
});
