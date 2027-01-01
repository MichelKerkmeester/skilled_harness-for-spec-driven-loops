#!/usr/bin/env node
"use strict";
// scan.cjs runs the vendored detect.js on the paths and flags it is given.
// It adds --json, carries the detector's stdout and stderr through and exits
// with the detector's code. It resolves each path to its real path first and
// refuses paths inside folders that belong to other modes.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const REFUSED_FOLDERS = ["sk-design-chart", "sk-design-diagram", "sk-design-loop-artifact"];
// Flags that take their value as the next argument, so the value is not a path.
const VALUE_FLAGS = new Set(["--platform", "--fail-on", "--file", "--sarif"]);

function fail(message) {
  fs.writeSync(2, "scan: " + message + "\n");
  process.exit(1);
}

function collectArgs(argv) {
  const entries = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      entries.push({ flag: arg });
      const next = argv[i + 1];
      if (VALUE_FLAGS.has(arg) && next !== undefined && !next.startsWith("--")) {
        entries.push({ value: next });
        i++;
      }
    } else {
      entries.push({ target: arg });
    }
  }
  return entries;
}

function resolveTarget(given) {
  let real = given;
  try {
    real = fs.realpathSync(given);
  } catch (error) {
    // Keep the path as given. The detector reports what it cannot read.
  }
  const refused = real.split(path.sep).find((segment) => REFUSED_FOLDERS.includes(segment));
  if (refused) {
    fail("refusing to scan " + given + ": it lies inside a folder named " + refused + ", which this mode never scans.");
  }
  return real;
}

function main() {
  const entries = collectArgs(process.argv.slice(2));
  const targets = entries.filter((entry) => entry.target !== undefined);
  if (targets.length === 0) {
    fail("no path given. Pass at least one file or folder to scan.");
  }
  const forward = [];
  for (const entry of entries) {
    if (entry.flag !== undefined) {
      forward.push(entry.flag);
    } else if (entry.value !== undefined) {
      forward.push(entry.value);
    } else {
      forward.push(resolveTarget(entry.target));
    }
  }
  if (!forward.includes("--json")) {
    forward.push("--json");
  }
  const detector = path.join(__dirname, "detect.js");
  const result = spawnSync(process.execPath, [detector, ...forward], { stdio: "inherit" });
  if (result.error) {
    fail("could not run detect.js: " + result.error.message);
  }
  process.exit(result.status === null ? 1 : result.status);
}

main();
