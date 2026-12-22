#!/usr/bin/env node
'use strict';

// Drives ci-report.cjs in a throwaway repository with a stand-in gh, so no case reaches
// GitHub. The stand-in answers each look with the next list of runs and repeats the last.

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, test } = require('node:test');

const SCRIPT = path.resolve(__dirname, '..', 'ci-report.cjs');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-report-'));
after(() => fs.rmSync(WORK, { recursive: true, force: true }));

// A run started from a git hook carries GIT_DIR, which would aim git at that repository.
const BASE_ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
const git = (...args) => execFileSync('git', ['-C', WORK, ...args], { encoding: 'utf8', env: BASE_ENV }).trim();
git('init', '-q');
git('-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '--allow-empty', '-m', 'one');
const SHA = git('rev-parse', 'HEAD');

const run = (workflowName, status, conclusion = '') => ({
  databaseId: 1, workflowName, status, conclusion, url: `https://example.com/${workflowName}`,
});

/** A bin folder with git and, unless `gh` is null, a stand-in gh made of that shell body. */
function binFolder(gh) {
  const dir = fs.mkdtempSync(path.join(WORK, 'bin-'));
  const realGit = execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(dir, 'git'), `#!/bin/sh\nexec '${realGit}' "$@"\n`, { mode: 0o755 });
  if (gh !== null) fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh\n${gh}\n`, { mode: 0o755 });
  return dir;
}

function report(gh, ...args) {
  const dir = binFolder(gh);
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: WORK, encoding: 'utf8', timeout: 60000, env: { ...BASE_ENV, PATH: dir, STUB: dir },
  });
  const calls = path.join(dir, 'calls');
  return {
    code: result.status,
    out: result.stdout + result.stderr,
    calls: fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : [],
  };
}

/** A gh that answers each look with the next list of runs. */
function answers(...looks) {
  const cases = looks.map((runs, index) => {
    const pattern = index === looks.length - 1 ? '*' : String(index + 1);
    return `${pattern}) printf '%s' '${JSON.stringify(runs)}' ;;`;
  });
  return [
    'echo "$*" >> "$STUB/calls"',
    'n=0; while read -r _; do n=$((n + 1)); done < "$STUB/calls"',
    `case "$n" in ${cases.join(' ')} esac`,
  ].join('\n');
}

test('every run passed: a total, exit 0 and one look for the full commit id', () => {
  const got = report(answers([run('A', 'completed', 'success'), run('B', 'completed', 'skipped')]), SHA.slice(0, 9));
  assert.equal(got.code, 0, got.out);
  assert.match(got.out, /has 2 runs: 2 passed, 0 failed, 0 unfinished/);
  assert.equal(got.calls.length, 1);
  assert.match(got.calls[0], new RegExp(`^run list --commit ${SHA} `));
});

test('one line per failed and unfinished run, and a failure outranks an open run', () => {
  const got = report(answers([
    run('A', 'completed', 'success'), run('B', 'completed', 'failure'), run('C', 'in_progress'),
  ]), '--wait', '0');
  assert.equal(got.code, 1, got.out);
  assert.match(got.out, /^FAILED +B \(failure\) https:\/\/example\.com\/B$/m);
  assert.match(got.out, /^UNFINISHED +C \(in_progress\) https:\/\/example\.com\/C$/m);
  assert.doesNotMatch(got.out, /^\w+ +A /m);
  assert.match(got.out, /has 3 runs: 1 passed, 1 failed, 1 unfinished/);
});

test('it waits for a first run and then for that run to end', () => {
  const got = report(answers([], [run('A', 'queued')], [run('A', 'completed', 'success')]), '--poll', '1', '--wait', '30');
  assert.equal(got.code, 0, got.out);
  assert.equal(got.calls.length, 3);
});

test('a run that never ends stops at the time limit without a verdict', () => {
  const got = report(answers([run('A', 'in_progress')]), '--poll', '1', '--wait', '2');
  assert.equal(got.code, 3, got.out);
  assert.match(got.out, /0 passed, 0 failed, 1 unfinished/);
  assert.ok(got.calls.length >= 2, `looked ${got.calls.length} times`);
});

test('a commit with no runs says so and gives no verdict', () => {
  const got = report(answers([]), '--appear', '1', '--poll', '1', '--wait', '30');
  assert.equal(got.code, 3, got.out);
  assert.match(got.out, /GitHub has no runs for/);
});

test('a missing gh is a message, not a crash', () => {
  const got = report(null);
  assert.equal(got.code, 3, got.out);
  assert.match(got.out, /gh is not installed/);
  assert.doesNotMatch(got.out, /\bat .*\.cjs:\d+/);
});

test('no network and an unreadable answer are messages, not crashes', () => {
  const offline = report('echo "error connecting to api.github.com" >&2; exit 1', '--wait', '0');
  assert.equal(offline.code, 3, offline.out);
  assert.match(offline.out, /error connecting to api\.github\.com/);
  const garbled = report('echo "<html>"', '--wait', '0');
  assert.equal(garbled.code, 3, garbled.out);
  assert.match(garbled.out, /not a list of runs/);
});

test('a dropped connection after a good look never reads as green', () => {
  const stub = [
    'echo "$*" >> "$STUB/calls"',
    'n=0; while read -r _; do n=$((n + 1)); done < "$STUB/calls"',
    `if [ "$n" = 1 ]; then printf '%s' '${JSON.stringify([run('A', 'in_progress')])}'; else echo offline >&2; exit 1; fi`,
  ].join('\n');
  const got = report(stub, '--poll', '1', '--wait', '2');
  assert.equal(got.code, 3, got.out);
  assert.match(got.out, /no current answer from GitHub.*offline/);
  assert.match(got.out, /1 unfinished/);
});

test('a gh that hangs is stopped', () => {
  // The loop uses only shell builtins, so no child outlives the stopped shell.
  const got = report('while :; do :; done', '--wait', '0');
  assert.equal(got.code, 3, got.out);
  assert.match(got.out, /did not answer in time/);
});

test('a bad argument and an unknown commit exit 2 before any look', () => {
  for (const args of [['--wait', 'soon'], ['--wait'], ['--forever'], [SHA, SHA], ['no-such-commit']]) {
    const got = report(answers([]), ...args);
    assert.equal(got.code, 2, `${args.join(' ')}: ${got.out}`);
    assert.equal(got.calls.length, 0);
  }
});
