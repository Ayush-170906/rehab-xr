import { test } from "node:test";
import assert from "node:assert/strict";
import { createPublisher } from "./publisher.js";

function collect() {
  const sent = [];
  return { sent, publish: createPublisher((metrics) => sent.push(metrics.angle)) };
}
const frame = (angle, extra) => ({ angle, reps: 0, formMessage: "go", ...extra });

test("sends angle changes at most every 100 ms", () => {
  const { sent, publish } = collect();
  for (let i = 0; i <= 6; i += 1) publish(frame(i), i * 33);
  assert.deepEqual(sent, [0, 4]);
});

test("sends at once when reps or the message change", () => {
  const { sent, publish } = collect();
  publish(frame(1), 0);
  publish(frame(2, { reps: 1 }), 10);
  publish(frame(3, { reps: 1, formMessage: "stop" }), 20);
  assert.deepEqual(sent, [1, 2, 3]);
});
