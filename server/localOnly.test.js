import test from "node:test";
import assert from "node:assert/strict";
import { localOnly } from "./localOnly.js";

function answer(host) {
  let status = 200;
  let passed = false;
  const res = { status(code) { status = code; return this; }, json() { return this; } };
  localOnly({ headers: host === undefined ? {} : { host } }, res, () => { passed = true; });
  return passed ? "passed" : status;
}

test("this laptop's own names get through", () => {
  for (const host of ["127.0.0.1:5000", "localhost:5173", "localhost", "127.0.0.1", "[::1]:5000", "LocalHost:5000"]) {
    assert.equal(answer(host), "passed", host);
  }
});

test("any other host name is refused", () => {
  for (const host of ["evil.example", "localhost.evil.example", "127.0.0.1.evil.example", "evil.example:5000", "192.168.1.5:5000", "", undefined]) {
    assert.equal(answer(host), 403, String(host));
  }
});
