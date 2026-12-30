// The tracking engine is served by the app itself, so it works without internet. Copied from the
// installed package before each build, so its version always matches the code.
import { cpSync } from "node:fs";

const from = new URL("../node_modules/@mediapipe/tasks-vision/wasm", import.meta.url);
cpSync(from, new URL("../public/wasm", import.meta.url), { recursive: true });
