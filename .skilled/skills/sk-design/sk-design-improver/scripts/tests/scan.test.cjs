"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SCAN = path.join(__dirname, "..", "scan.cjs");
const SAMPLES = path.join(__dirname, "samples");
const WEAK_RULE = "oops-error";

const STACKS = [
  { folder: "web", weak: "weak.html", clean: "clean.html", platform: "web" },
  { folder: "react-native", weak: "weak.js", clean: "clean.js", platform: "mobile" },
  { folder: "swift", weak: "weak.swift", clean: "clean.swift", platform: "mobile" },
  { folder: "android", weak: "weak.kt", clean: "clean.kt", platform: "mobile" },
];

function runScan(args) {
  return spawnSync(process.execPath, [SCAN, ...args], { encoding: "utf8" });
}

// A folder scan skips test and fixture folders, so each fixture is copied
// to a temp folder first and passed as a file path.
function copyStack(folder) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "scan-samples-"));
  const target = path.join(parent, folder);
  fs.cpSync(path.join(SAMPLES, folder), target, { recursive: true });
  return target;
}

function describe(result) {
  return "exit " + result.status + "\nstdout:\n" + result.stdout + "\nstderr:\n" + result.stderr;
}

for (const stack of STACKS) {
  test("weak " + stack.folder + " fixture exits 2 with " + WEAK_RULE, () => {
    const dir = copyStack(stack.folder);
    const result = runScan(["--platform", stack.platform, path.join(dir, stack.weak)]);
    assert.strictEqual(result.status, 2, describe(result));
    assert.ok(
      (result.stdout + result.stderr).includes(WEAK_RULE),
      "output should name " + WEAK_RULE + "\n" + describe(result)
    );
  });

  test("clean " + stack.folder + " fixture exits 0", () => {
    const dir = copyStack(stack.folder);
    const result = runScan(["--platform", stack.platform, path.join(dir, stack.clean)]);
    assert.strictEqual(result.status, 0, describe(result));
  });
}

test("a path inside a folder named sk-design-chart exits 1", () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "scan-refused-"));
  const refused = path.join(parent, "sk-design-chart");
  fs.mkdirSync(refused);
  const file = path.join(refused, "page.html");
  fs.copyFileSync(path.join(SAMPLES, "web", "clean.html"), file);
  const result = runScan([file]);
  assert.strictEqual(result.status, 1, describe(result));
  assert.match(result.stdout + result.stderr, /sk-design-chart/);
});

test("no path exits 1", () => {
  const result = runScan([]);
  assert.strictEqual(result.status, 1, describe(result));
  assert.match(result.stdout + result.stderr, /no path/i);
});
