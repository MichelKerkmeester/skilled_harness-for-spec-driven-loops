"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const RECORD = path.join(__dirname, "..", "record.js");

const PAGE_WITH_TWO_LINKS = [
  "<!DOCTYPE html>",
  '<html lang="en">',
  "<head>",
  '<meta charset="utf-8">',
  "<title>Parcel</title>",
  "</head>",
  "<body>",
  '<a href="/about">About us</a>',
  '<a href="/pricing">Pricing plans</a>',
  "</body>",
  "</html>",
  "",
].join("\n");

function runRecord(args, cwd) {
  return spawnSync(process.execPath, [RECORD, ...args], { encoding: "utf8", cwd });
}

function describe(result) {
  return "exit " + result.status + "\nstdout:\n" + result.stdout + "\nstderr:\n" + result.stderr;
}

test("record --check names a lost link and exits 2", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "record-test-"));
  const page = path.join(dir, "page.html");
  fs.writeFileSync(page, PAGE_WITH_TWO_LINKS);

  let result = runRecord(["."], dir);
  assert.strictEqual(result.status, 0, "record run failed\n" + describe(result));

  result = runRecord(["--check", "."], dir);
  assert.strictEqual(result.status, 0, "the unchanged page should keep every link\n" + describe(result));

  const oneLink = PAGE_WITH_TWO_LINKS.replace('<a href="/pricing">Pricing plans</a>\n', "");
  assert.notStrictEqual(oneLink, PAGE_WITH_TWO_LINKS, "the fixture edit did not apply");
  fs.writeFileSync(page, oneLink);

  result = runRecord(["--check", "."], dir);
  assert.strictEqual(result.status, 2, "a lost link should exit 2\n" + describe(result));
  assert.match(
    result.stdout + result.stderr,
    /pricing/i,
    "the output should name the lost link\n" + describe(result)
  );
});
