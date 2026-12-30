import { test } from "node:test";
import assert from "node:assert/strict";
import { cameraProblem } from "./cameraProblem.js";

test("says how to fix a blocked, busy or missing camera", () => {
  assert.match(cameraProblem("NotAllowedError: Permission denied"), /blocking the camera.*address bar/);
  assert.match(cameraProblem("NotReadableError: Could not start video source"), /Another app is using the camera/);
  assert.match(cameraProblem("NotFoundError: Requested device not found"), /No camera was found/);
  assert.match(cameraProblem("TypeError: model failed"), /could not start/);
});

test("says what to do when the camera is unplugged", () => {
  assert.match(cameraProblem("CameraLost: the camera stopped"), /camera stopped.*cable/i);
});
