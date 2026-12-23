#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: OpenCode Setup Classifier Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// The setup helper's classifier is a shell function inside a larger script, so
// the test extracts it and runs it against the shared corpus. The install mode
// runs whole, in a throwaway HOME with a stub npm.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS AND PATHS
// ─────────────────────────────────────────────────────────────────────────────

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const SCRIPT = path.resolve(__dirname, '..', 'opencode-setup.sh');
const CORPUS = path.resolve(
  __dirname, '..', '..', '..', '..', '..',
  'hooks', 'cli-dispatch', 'lib', 'opencode-version-corpus.json',
);
const BATTERY_WORKFLOW = path.resolve(
  __dirname, '..', '..', '..', '..', '..', '..',
  '.github', 'workflows', 'opencode-v2-battery.yml',
);
const CORPUS_ENTRIES = JSON.parse(fs.readFileSync(CORPUS, 'utf8'));
const CLASSIFY_VERSION = execFileSync(
  'sed', ['-n', '/^classify_version()/,/^}/p', SCRIPT], { encoding: 'utf8' },
);
const PIN = fs.readFileSync(SCRIPT, 'utf8').match(/^readonly V2_PKG="@opencode\/cli@([^"]+)"$/m)[1];
const [PIN_MAJOR, PIN_MINOR, PIN_PATCH] = PIN.split('.').map(Number);

// ─────────────────────────────────────────────────────────────────────────────
// 2. FIXTURE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function shellQuote(value) {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

function writeExecutable(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
}

// The stub npm records its arguments and leaves a binary that reports the pin, so
// a run that installs is told apart from a run that leaves the binary alone.
function runInstallOver(t, installedOutput) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode-setup-test-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const binary = path.join(home, '.local', 'bin', 'opencode');
  const npmLog = path.join(home, 'npm.log');
  writeExecutable(binary, `echo '${installedOutput}'`);
  writeExecutable(path.join(home, 'stubs', 'npm'), [
    `echo "$*" >> ${shellQuote(npmLog)}`,
    `printf '#!/bin/sh\\necho %s\\n' ${shellQuote(PIN)} > ${shellQuote(binary)}`,
  ].join('\n'));
  const before = fs.readFileSync(binary, 'utf8');
  const result = spawnSync('bash', [SCRIPT, 'v2'], {
    encoding: 'utf8',
    env: { HOME: home, TMPDIR: home, PATH: `${path.join(home, 'stubs')}:/usr/bin:/bin` },
  });
  return {
    result,
    npmCalls: fs.existsSync(npmLog) ? fs.readFileSync(npmLog, 'utf8') : '',
    unchanged: fs.readFileSync(binary, 'utf8') === before,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. TESTS
// ─────────────────────────────────────────────────────────────────────────────

test('the setup helper defines classify_version', () => {
  assert.match(CLASSIFY_VERSION, /^classify_version\(\) \{/m);
});

test('classify_version reads every shared corpus entry', () => {
  assert.ok(CORPUS_ENTRIES.length >= 12);
  for (const { output, family } of CORPUS_ENTRIES) {
    const script = `${CLASSIFY_VERSION}\nset -euo pipefail\nprintf '%s' ${shellQuote(output)} | classify_version`;
    const result = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${JSON.stringify(output)}: ${result.stderr}`);
    assert.equal(result.stdout, `${family}\n`, JSON.stringify(output));
  }
});

test('the helper offers only the v2 and check modes', () => {
  const result = spawnSync('bash', [SCRIPT], { encoding: 'utf8' });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Usage: opencode-setup\.sh <v2\|check>/);
  const modes = result.stderr.split('Modes:')[1].split('Exit Codes:')[0]
    .split('\n').map((line) => line.trim().split(/\s+/)[0]).filter(Boolean);
  assert.deepEqual(modes, ['v2', 'check']);
});

test('the CI battery installs the version the helper pins', () => {
  const installed = fs.readFileSync(BATTERY_WORKFLOW, 'utf8')
    .match(/^\s*OPENCODE_PACKAGE: '@opencode\/cli@([^']+)'$/m);
  assert.ok(installed, 'the workflow names an OpenCode package');
  assert.equal(installed[1], PIN);
});

test('v2 leaves a newer OpenCode 2 alone and names both versions', (t) => {
  // The two-digit minor sorts below the pin as text, so only a numeric comparison passes.
  const newer = [
    `${PIN_MAJOR}.${PIN_MINOR}.${PIN_PATCH + 1}`,
    `${PIN_MAJOR}.${PIN_MINOR + 1}.0`,
    `${PIN_MAJOR}.${PIN_MINOR + 10}.0`,
  ];
  for (const version of newer) {
    const { result, npmCalls, unchanged } = runInstallOver(t, `opencode v${version}`);
    assert.equal(result.status, 0, `${version}: ${result.stderr}`);
    assert.equal(npmCalls, '', version);
    assert.ok(unchanged, version);
    assert.ok(result.stdout.includes(version), result.stdout);
    assert.ok(result.stdout.includes(PIN), result.stdout);
    assert.match(result.stdout, /nothing was changed/);
  }
});

test('v2 still installs the pin over an older or an unknown version', (t) => {
  for (const output of ['opencode v2.0.32', '1.17.0', 'no version here']) {
    const { result, npmCalls } = runInstallOver(t, output);
    assert.equal(result.status, 0, `${output}: ${result.stderr}`);
    assert.ok(npmCalls.includes(`@opencode/cli@${PIN}`), `${output}: ${npmCalls}`);
  }
});
