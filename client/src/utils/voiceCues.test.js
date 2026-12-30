import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { cancelVoiceCues, isVoiceMuted, setVoiceMuted, speakCue } from "./voiceCues.js";

// A stand-in for the browser's speech engine.
const speech = {
  spoken: [],
  speaking: false,
  pending: false,
  speak(utterance) { this.spoken.push(utterance.text); this.speaking = true; },
  cancel() { this.speaking = false; },
};
globalThis.window = { speechSynthesis: speech };
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };

let now = 0;
mock.method(Date, "now", () => now);

beforeEach(() => {
  cancelVoiceCues();
  speech.spoken = [];
  now = 100000;
});

const later = (ms) => { now += ms; };

test("a safety cue is not held back and interrupts other cues", () => {
  speakCue("Step back", { priority: "critical" });
  later(100);
  speakCue("Lower your arm", { priority: "safety" });
  assert.deepEqual(speech.spoken, ["Step back", "Lower your arm"]);
});

test("the same safety cue still waits 5 seconds", () => {
  speakCue("Lower your arm", { priority: "safety" });
  speech.speaking = false;
  later(3000);
  speakCue("Lower your arm", { priority: "safety" });
  assert.equal(speech.spoken.length, 1);
  later(2100);
  speakCue("Lower your arm", { priority: "safety" });
  assert.equal(speech.spoken.length, 2);
});

test("ordinary cues keep the 2.5 second gap", () => {
  speakCue("Rep completed");
  speech.speaking = false;
  later(1000);
  speakCue("Keep your elbow straight");
  assert.deepEqual(speech.spoken, ["Rep completed"]);
  later(1600);
  speakCue("Keep your elbow straight");
  assert.equal(speech.spoken.length, 2);
});

test("nothing but safety interrupts a safety cue", () => {
  speakCue("Lower your arm", { priority: "safety" });
  later(3000);
  speakCue("Step back", { priority: "critical" });
  assert.deepEqual(speech.spoken, ["Lower your arm"]);
});

test("nothing is spoken while muted, and muting stops the current cue", () => {
  speakCue("Step back", { priority: "critical" });
  setVoiceMuted(true);
  assert.equal(speech.speaking, false);
  later(6000);
  speakCue("Lower your arm", { priority: "safety" });
  assert.deepEqual(speech.spoken, ["Step back"]);
  assert.equal(isVoiceMuted(), true);
  setVoiceMuted(false);
  speakCue("Lower your arm", { priority: "safety" });
  assert.equal(speech.spoken.length, 2);
});
