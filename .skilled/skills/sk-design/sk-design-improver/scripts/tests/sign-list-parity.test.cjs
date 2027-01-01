"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

// Walk up from start and return the first folder named skills, or null.
function findSkillsFolder(start) {
  let dir = path.resolve(start);
  while (true) {
    if (path.basename(dir) === "skills") {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return null;
    }
    dir = parent;
  }
}

// Return null when the two files are identical, else a short report of the
// first line that differs.
function compareSignLists(fileA, fileB) {
  const textA = fs.readFileSync(fileA, "utf8");
  const textB = fs.readFileSync(fileB, "utf8");
  if (textA === textB) {
    return null;
  }
  const linesA = textA.split("\n");
  const linesB = textB.split("\n");
  const count = Math.max(linesA.length, linesB.length);
  for (let i = 0; i < count; i++) {
    if (linesA[i] !== linesB[i]) {
      return "line " + (i + 1) + " differs: " + JSON.stringify(linesA[i]) + " vs " + JSON.stringify(linesB[i]);
    }
  }
  return "the files differ";
}

test("the two sign lists are identical", () => {
  const skills = findSkillsFolder(__dirname);
  assert.ok(skills, "no folder named skills found above " + __dirname);
  const own = path.resolve(__dirname, "..", "..", "references", "generic-design-signs.md");
  const shared = path.join(skills, "sk-code", "sk-code-frontend", "references", "generic-design-signs.md");
  const report = compareSignLists(own, shared);
  assert.strictEqual(report, null, "the sign lists differ: " + report);
});

test("compareSignLists reports a one-word change", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sign-list-"));
  const fileA = path.join(dir, "a.md");
  const fileB = path.join(dir, "b.md");
  fs.writeFileSync(fileA, "Use a flat surface.\nKeep one container level.\n");
  fs.writeFileSync(fileB, "Use a flat surface.\nKeep one container level.\n");
  assert.strictEqual(compareSignLists(fileA, fileB), null);
  fs.writeFileSync(fileB, "Use a flat surface.\nKeep one container levels.\n");
  const report = compareSignLists(fileA, fileB);
  assert.ok(report, "a one-word change should be reported");
  assert.match(report, /line 2/);
});
