#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Fake Ssh
// ───────────────────────────────────────────────────────────────────
//
// A stand-in for ssh in the end to end cloud test. The last argument
// is the remote command the field transport built, and this stand-in
// reads the one shape that transport makes, a docker exec line whose
// program text rides shell quoted after node -e. It then calls the
// docker stand-in beside it on PATH with that same line split into
// words. Standard input and output pass straight through, because a
// task and a pack ride the same connection.
//
// Usage: copy this file onto PATH as ssh. Exit follows the docker call.
//
//

const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2);
const remote = args[args.length - 1] ?? '';

function readQuoted(text, start) {
  let value = '';
  let index = start + 1;
  while (index < text.length) {
    if (text.startsWith("'\\''", index)) {
      value += "'";
      index += 4;
      continue;
    }
    if (text[index] === "'") return { value, end: index + 1 };
    value += text[index];
    index += 1;
  }
  return null;
}

const marker = ' node -e ';
const at = remote.indexOf(marker);
if (!remote.startsWith('docker exec ') || at < 0) {
  process.stderr.write('fake ssh only answers a docker exec line\n');
  process.exit(255);
}
const quoted = readQuoted(remote, at + marker.length);
if (quoted === null || quoted.value === '') {
  process.stderr.write('fake ssh could not read the program text\n');
  process.exit(255);
}
const head = remote.slice(0, at).trim().split(/\s+/);
const tail = remote.slice(quoted.end).trim() === '' ? [] : remote.slice(quoted.end).trim().split(/\s+/);
const dockerArgs = [...head.slice(1), 'node', '-e', quoted.value, ...tail];
const run = spawnSync('docker', dockerArgs, { stdio: 'inherit', env: process.env });
if (run.error) {
  process.stderr.write(`${run.error.message}\n`);
  process.exit(255);
}
process.exit(run.status ?? 255);
