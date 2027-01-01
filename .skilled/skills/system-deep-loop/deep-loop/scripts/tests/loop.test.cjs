// ───────────────────────────────────────────────────────────────────
// MODULE: Loop contract tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const SCRIPT_PATH = path.join(__dirname, '..', 'loop.cjs');
const WORKFLOW_PATH = path.resolve(__dirname, '../../../../../commands/deep/assets/deep-loop.yaml');
const COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify'];

function makeGoal(shape, cap, options = {}) {
  const includeExit = options.includeExit !== false;
  const decision = shape
    ? 'Loop: ' + shape + '. ' + (cap ? 'Cap: ' + cap + '. ' : '') + (includeExit ? (options.exitText || 'No-progress exit: stop and report if no fix is produced. ') : '')
    : 'This phase has no loop decision.';
  return [
    '### Decisions',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | ' + decision + '|',
    '',
  ].join('\n');
}

function makeLoop(rows, options = {}) {
  const columns = options.columns || COLUMNS;
  const header = '| ' + columns.join(' | ') + ' |';
  const separator = '| ' + columns.map(() => '---').join(' | ') + ' |';
  const fixtureRows = options.allowAlwaysTrueVerify
    ? rows
    : rows.map((row) => row.map((cell, index) => index === 5 && cell.trim() === 'true' ? 'test -e .git' : cell));
  const body = fixtureRows.map((row) => '| ' + row.join(' | ') + ' |');
  return [header, separator, ...body, '', ...(options.extraLines || []), ...(options.repeatLines || [])].join('\n');
}

function createPacket(t, goalText, loopText, options = {}) {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'goal.md'), goalText, 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), loopText, 'utf8');
  if (options.git) {
    childProcess.execFileSync('git', ['init', '-q'], { cwd: packetDir, stdio: 'ignore' });
  }
  return packetDir;
}

// A run that reaches a terminal stop appends to the run index, so every spawn
// points at one throwaway file rather than the operator's own index.
let runIndexFile = null;

function testRunIndexFile() {
  if (runIndexFile === null) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-run-index-'));
    process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
    runIndexFile = path.join(dir, 'run-index.jsonl');
  }
  return runIndexFile;
}

function runCli(args, options = {}) {
  return childProcess.spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: 'utf8',
    ...options,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: testRunIndexFile(), ...(options.env || {}) },
  });
}

function runnerRow(packetDir, values) {
  return {
    ts: '2026-01-01T00:00:00.000Z',
    packet_path: '.',
    worktree: fs.realpathSync(packetDir),
    round: 1,
    item: values.item,
    area: values.area === undefined ? null : values.area,
    status: values.status,
    verify: values.verify || { cmd: null, exit: null },
    findings: values.findings === undefined ? null : values.findings,
    repair: values.repair === undefined ? null : values.repair,
    note: null,
    ...values,
  };
}

function writeState(packetDir, rows) {
  fs.writeFileSync(path.join(packetDir, 'loop-state.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
}

// A rollback row pins the physical text of the line it names, so a fixture that
// builds one by hand hashes the same JSON text writeState emits for that row.
function stateLineSha256(row) {
  return crypto.createHash('sha256').update(JSON.stringify(row)).digest('hex');
}

function readJsonResult(result) {
  assert.notEqual(result.stdout.trim(), '');
  return JSON.parse(result.stdout.trim());
}

// A run verify keeps its command result and adds the timing and source fields,
// so the exact shape stays asserted instead of loosening to a subset match.
function assertRunVerify(verify, expected) {
  const { duration_ms: durationMs, source, ...rest } = verify;
  assert.deepEqual(Object.keys(verify).sort(), ['cmd', 'duration_ms', 'exit', 'output_tail', 'source', 'timed_out']);
  assert.deepEqual(rest, expected);
  assert.ok(Number.isInteger(durationMs) && durationMs >= 0);
  assert.deepEqual(source, { from: 'loop.md', approved_line: null });
}

function fileDigest(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function repeatPacket(t, cap = '3 rotations', options = {}) {
  return createPacket(t, makeGoal('rotation', cap), makeLoop(options.rows || [
    ['inspect', '', 'local agent', 'no', 'finding is recorded', 'true'],
  ], {
    extraLines: options.extraLines || [],
    repeatLines: options.repeatLines || ['repeat: inspect over source files, test files'],
  }), { git: true });
}

function listPacket(t, rows, options = {}) {
  return createPacket(t, makeGoal('list', options.cap || '3 rounds'), makeLoop(rows, options), { git: true });
}

function recordArgs(packetDir, item, status, extra = []) {
  return ['record', '--packet', packetDir, '--item', item, '--status', status, ...extra];
}

function runRecordArgs(packetDir, item, extra = []) {
  return ['record', '--packet', packetDir, '--item', item, '--run', ...extra];
}

function writeReviewAnswer(packetDir, lines) {
  const answerPath = path.join(packetDir, 'review-answer.txt');
  fs.writeFileSync(answerPath, lines.length > 0 ? lines.join('\n') + '\n' : '', 'utf8');
  return answerPath;
}

function reviewArgs(packetDir, answerPath, extra = []) {
  return ['review', '--packet', packetDir, '--executor', 'cli-codex', '--output', answerPath, ...extra];
}

function assertRecordRefusalUnchanged(packetDir, args, expectedError) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);
  const result = runCli(['record', '--packet', packetDir, ...args]);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  if (expectedError !== undefined) assert.deepEqual(output.errors, [expectedError]);
  assert.deepEqual(fs.readFileSync(statePath), before);
}

function assertContractError(packetDir, expectedText) {
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes(expectedText)), result.errors.join('\n'));
}

test('accepts a list loop and converts a number word cap', (t) => {
  const packetDir = createPacket(t, makeGoal('list', 'three rounds'), makeLoop([
    ['inspect-input', '', 'local agent', 'no', 'input summary is present', 'test -s summary.md'],
    ['review-output', '', 'local agent', 'no', 'each claim has a source', 'node check-output.cjs'],
  ]));
  assert.deepEqual(require('../loop.cjs').checkPacket(packetDir), {
    ok: true,
    shape: 'list',
    cap: 3,
    items: [
      { id: 'inspect-input', after: [], executor: 'local agent', mutates: false, evidenceBar: 'input summary is present', verify: 'test -s summary.md' },
      { id: 'review-output', after: [], executor: 'local agent', mutates: false, evidenceBar: 'each claim has a source', verify: 'node check-output.cjs' },
    ],
    repeat: null,
  });
});

test('accepts a loop.md that opens with a frontmatter block', (t) => {
  const frontmatter = [
    '---',
    'title: "Loop: inspect the input"',
    'description: "Items and verify commands for this packet loop."',
    'trigger_phrases:',
    '  - "inspect input loop"',
    'importance_tier: "normal"',
    'contextType: "general"',
    '---',
    '',
  ].join('\n');
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), frontmatter + makeLoop([
    ['inspect-input', '', 'local agent', 'no', 'input summary is present', 'test -s summary.md'],
  ]));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.deepEqual(result.items.map((item) => item.id), ['inspect-input']);
});

test('accepts a rotation loop with ordered items and areas', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '2 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'each file has a finding', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'git diff --check'],
  ], { repeatLines: ['repeat: inspect, repair over source files, test files'] }));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.equal(result.shape, 'rotation');
  assert.equal(result.cap, 2);
  assert.deepEqual(result.repeat, { items: ['inspect', 'repair'], areas: ['source files', 'test files'] });
});

test('accepts a trailing comma in the repeat area list', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '2 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'each file has a finding', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files,'] }));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.deepEqual(result.repeat, { items: ['inspect'], areas: ['source files'] });
});

test('accepts a graph loop with a digit cap and dependency edges', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '12 generations'), makeLoop([
    ['define-contract', '', 'local agent', 'no', 'contract fields are listed', 'node check-contract.cjs'],
    ['implement-check', 'define-contract', 'local agent', 'yes', 'checker emits a result', 'node --test'],
    ['review-result', 'define-contract, implement-check', 'local agent', 'no', 'result matches the contract', 'node review-result.cjs'],
  ]));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.equal(result.shape, 'graph');
  assert.equal(result.cap, 12);
  assert.equal(result.repeat, null);
});

test('accepts the goal lint exit wording when the row says stops and reports', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds', { exitText: 'If progress stops, it stops and reports the remaining findings. ' }), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]));
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 0);
  assert.equal(readJsonResult(result).ok, true);
});

test('ignores Decisions rows that mention Loop: without declaring a shape', (t) => {
  const goalText = [
    '### Decisions',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report if no fix is produced. |',
    '| D2 | A loop\'s bounds live in a goal.md `Loop:` row and its items in loop.md. |',
    '| D3 | Never write `Loop: rotation` without a cap. |',
    '',
  ].join('\n');
  const packetDir = createPacket(t, goalText, makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects duplicate ids', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['inspect', '', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assertContractError(packetDir, 'is duplicated');
});

test('rejects ids outside the kebab-case pattern', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['Bad_id', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must match ^[a-z0-9][a-z0-9-]*$');
});

test('rejects an unknown after id', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', 'missing-item', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'unknown after id');
});

test('rejects dependency cycles', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', 'repair', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assertContractError(packetDir, 'must not form a cycle');
});

test('rejects mutates values other than yes or no', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'sometimes', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'mutates value must be yes or no');
});

test('rejects an empty executor', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', '', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has an empty executor');
});

test('rejects an empty evidence bar', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', '', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has an empty evidence bar');
});

test('rejects an empty verify value', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', ''],
  ]));
  assertContractError(packetDir, 'has an empty verify value');
});

test('rejects the wrong table columns', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'node inspect.cjs'],
  ], { columns: ['id', 'after', 'executor', 'mutates', 'verify'] }));
  assertContractError(packetDir, 'table columns must be exactly');
});

test('rejects a repeat line that names an unknown item id', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: missing over source files'] }));
  assertContractError(packetDir, 'repeat line names unknown item id');
});

test('rejects a repeat line with an empty area list', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over'] }));
  assertContractError(packetDir, 'must name a non-empty area list');
});

test('rejects a repeat line that names an item id more than once', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect, inspect over source files'] }));
  assertContractError(packetDir, 'repeat line names item id "inspect" more than once');
});

test('rejects a repeat line that names an area more than once', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files, source files'] }));
  assertContractError(packetDir, 'repeat line names area "source files" more than once');
});

test('requires a repeat line for rotation shape', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'rotation shape requires a repeat line');
});

test('accepts after edges for list shape', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects a repeat line for list shape', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files'] }));
  assertContractError(packetDir, 'list shape does not allow a repeat line');
});

test('accepts a graph shape without after edges', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects a repeat line for graph shape', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ], { repeatLines: ['repeat: inspect over source files'] }));
  assertContractError(packetDir, 'graph shape does not allow a repeat line');
});

test('rejects a missing Loop decision row', (t) => {
  const goalText = [
    '### Decisions',
    '',
    'Loop: list. Cap: 3 rounds. No-progress exit: stop and report if no fix is produced.',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | This phase has no loop decision. |',
  ].join('\n');
  const packetDir = createPacket(t, goalText, makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has no Loop row');
});

test('rejects a missing cap', (t) => {
  const packetDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must include a cap');
});

test('rejects a missing no-progress exit', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds', { includeExit: false }), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must name a no-progress exit');
});

test('reports the expected exit code for valid and broken contracts', (t) => {
  const validDir = createPacket(t, makeGoal('list', 'three rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  const brokenDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));

  const validResult = runCli(['check', '--packet', validDir]);
  assert.equal(validResult.status, 0);
  assert.equal(JSON.parse(validResult.stdout).ok, true);

  const brokenResult = runCli(['check', '--packet', brokenDir]);
  assert.equal(brokenResult.status, 1);
  assert.equal(JSON.parse(brokenResult.stdout).ok, false);
});

test('exits with code 2 for an unknown subcommand', () => {
  const result = runCli(['unknown']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when --packet is missing', () => {
  const result = runCli(['check']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when check gets an unknown flag', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const result = runCli(['check', '--packet', packetDir, '--unknown']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when the --packet directory is missing', () => {
  const missingDir = path.join(os.tmpdir(), 'missing-loop-packet-' + process.pid);
  const result = runCli(['check', '--packet', missingDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when goal.md is missing', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]), 'utf8');
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when loop.md is missing', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('protected files are hashed with the approved contract and matching records', (t) => {
  const protectedFile = 'scorer.cjs';
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['protected: ' + protectedFile] }), { git: true });
  fs.writeFileSync(path.join(packetDir, protectedFile), 'module.exports = 1;\n', 'utf8');

  const checked = runCli(['check', '--packet', packetDir]);
  assert.equal(checked.status, 0, checked.stderr);
  assert.deepEqual(readJsonResult(checked).protectedFiles, [protectedFile]);

  const rebound = readJsonResult(runCli(['rebind', '--packet', packetDir]));
  const expectedContract = {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
    protected_sha256: { [protectedFile]: fileDigest(path.join(packetDir, protectedFile)) },
  };
  assert.deepEqual(rebound.contract, expectedContract);

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.deepEqual(readJsonResult(recorded).contract, expectedContract);
});

test('changed protected files refuse runner commands until rebind', (t) => {
  const protectedFile = 'scorer.cjs';
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['protected: ' + protectedFile] }), { git: true });
  fs.writeFileSync(path.join(packetDir, protectedFile), 'module.exports = 1;\n', 'utf8');
  const initialRebind = runCli(['rebind', '--packet', packetDir]);
  assert.equal(initialRebind.status, 0, initialRebind.stderr);
  fs.writeFileSync(path.join(packetDir, protectedFile), 'module.exports = 2;\n', 'utf8');

  for (const command of ['next', 'status']) {
    const result = runCli([command, '--packet', packetDir]);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors[0].includes('protected file "' + protectedFile + '" changed'));
  }
  assertRecordRefusalUnchanged(
    packetDir,
    ['--item', 'inspect', '--status', 'failed'],
    'protected file "' + protectedFile + '" changed since the loop was approved; run rebind to re-approve',
  );

  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'continue');
});

test('check refuses a missing protected file and names its path', (t) => {
  const protectedFile = 'missing-scorer.cjs';
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['protected: ' + protectedFile] }), { git: true });

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('protected file "' + protectedFile + '"')));
});

test('protected declarations reject empty paths, directories and pipes', (t) => {
  const cases = [
    { line: 'protected:', expected: 'empty path' },
    { line: 'protected: folder', directory: 'folder', expected: 'not a file' },
    { line: 'protected: scorer.cjs | extra', expected: 'must not contain a pipe' },
  ];
  for (const testCase of cases) {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
    ], { extraLines: [testCase.line] }), { git: true });
    if (testCase.directory) fs.mkdirSync(path.join(packetDir, testCase.directory));

    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes(testCase.expected)));
  }
});

test('check refuses empty and whitespace-only verify commands', (t) => {
  for (const verify of ['', '   ']) {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'finding is listed', verify],
    ]));
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes('empty verify value')));
  }
});

test('check refuses always-true verify commands and accepts meaningful commands', (t) => {
  const alwaysTrueCommands = ['true', ':', 'exit 0', 'exit 0 ', 'true; true', 'echo done', 'false || true'];
  for (const verify of alwaysTrueCommands) {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'finding is listed', verify.replace(/\|/g, '\\|')],
    ], { allowAlwaysTrueVerify: true }));
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, verify);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes(verify.trim())), verify);
  }

  for (const verify of ['node --test', 'rg -n approved decision-record.md']) {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'finding is listed', verify],
    ]));
    assert.equal(runCli(['check', '--packet', packetDir]).status, 0, verify);
  }
});

test('check accepts a final verify with a pipe and refuses an always-true one', (t) => {
  const rows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ];
  const piped = listPacket(t, rows, {
    extraLines: ['final verify: node --test tests/ | tee final.log'],
  });
  const accepted = runCli(['check', '--packet', piped]);
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.equal(readJsonResult(accepted).finalVerify, 'node --test tests/ | tee final.log');

  const plain = listPacket(t, rows);
  const without = readJsonResult(runCli(['check', '--packet', plain]));
  assert.equal(Object.prototype.hasOwnProperty.call(without, 'finalVerify'), false);

  const refused = listPacket(t, rows, { extraLines: ['final verify: true'] });
  const statePath = path.join(refused, 'loop-state.jsonl');
  writeState(refused, [runnerRow(refused, { item: 'inspect', status: 'failed' })]);
  const before = fs.readFileSync(statePath);

  const rejected = runCli(['check', '--packet', refused]);
  assert.equal(rejected.status, 1);
  assert.ok(readJsonResult(rejected).errors.some((error) => error.includes('final verify command "true" is always true')));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('check refuses repeated and empty final verify lines without changing state', (t) => {
  const rows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ];
  const cases = [
    {
      lines: ['final verify: node --test tests/', 'final verify: node --test tests/'],
      error: 'may contain only one final verify line',
    },
    { lines: ['final verify:'], error: 'final verify must include a non-empty command' },
    { lines: ['final verify:   '], error: 'final verify must include a non-empty command' },
  ];
  for (const testCase of cases) {
    const packetDir = listPacket(t, rows, { extraLines: testCase.lines });
    const statePath = path.join(packetDir, 'loop-state.jsonl');
    writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
    const before = fs.readFileSync(statePath);

    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, testCase.error);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes(testCase.error)), testCase.error);
    assert.deepEqual(fs.readFileSync(statePath), before);
  }
});

test('repaired records refuse empty, always-true and swapped verifies without changing state', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node check.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const alwaysTrueVerify = 'true';
  const invalidCommands = [
    { command: '', error: 'repaired verify command must not be empty' },
    { command: '   ', error: 'repaired verify command must not be empty' },
    { command: alwaysTrueVerify, error: 'repaired verify command "true" is always true and could not fail' },
    { command: 'node other.cjs', error: 'repair verify for inspect differs from loop.md; edit the verify cell in loop.md, then run rebind' },
  ];

  for (const invalid of invalidCommands) {
    assertRecordRefusalUnchanged(packetDir, [
      '--item', 'inspect', '--status', 'repaired',
      '--old-cmd', 'node check.cjs', '--reason', 'repair the check', '--new-cmd', invalid.command,
    ], invalid.error);
  }
});

test('a stored verify swap stays refused until the verify cell is rebound', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node check.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, {
    item: 'inspect',
    status: 'repaired',
    repair: { old_cmd: 'node check.cjs', reason: 'replace the check', new_cmd: 'node other.cjs' },
  })]);

  for (const command of ['next', 'status']) {
    const result = runCli([command, '--packet', packetDir]);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors[0].includes('repair verify for inspect differs from loop.md; edit the verify cell in loop.md, then run rebind'));
  }

  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node other.cjs'],
  ]), 'utf8');
  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'continue');
});

test('next baselines a mutating unit before offering it and a failed baseline permits a pass', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-baseline-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const markerPath = path.join(markerDir, 'ready.flag');
  const verifyCommand = 'test -f ' + JSON.stringify(markerPath);
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', verifyCommand],
  ]);

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  assert.equal(readJsonResult(next).ready[0].id, 'inspect');
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  assert.equal(baseline.kind, 'baseline');
  assert.equal(baseline.status, 'baseline');
  assert.equal(baseline.verify.cmd, verifyCommand);
  assert.equal(baseline.verify.exit, 1);
  assert.equal(typeof baseline.verify.output_tail, 'string');

  fs.writeFileSync(markerPath, 'ready\n', 'utf8');
  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(readJsonResult(verified).status, 'verified');
});

test('a passed baseline is recorded and refuses a later verified row', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ]);
  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, 'baseline');
  assert.equal(rows[0].verify.exit, 0);

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 1);
  assert.ok(readJsonResult(verified).errors[0].includes('baseline already passed'));
  assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').length, 1);
});

test('a documented baseline skip creates no baseline row and permits verification', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ], { extraLines: ['baseline: skip inspect because the verify needs external state'] });

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  assert.equal(readJsonResult(next).ready[0].id, 'inspect');
  assert.equal(fs.existsSync(path.join(packetDir, 'loop-state.jsonl')), false);

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(readJsonResult(verified).status, 'verified');
  assert.equal(readJsonResult(verified).kind, undefined);
});

test('check rejects a baseline skip for an unknown item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ], { extraLines: ['baseline: skip missing because no verify is available'] });
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  assert.ok(readJsonResult(result).errors.some((error) => error.includes('unknown item id "missing"')));
});

test('check rejects a baseline skip without a reason', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ], { extraLines: ['baseline: skip inspect because'] });
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  assert.ok(readJsonResult(result).errors.some((error) => error.includes('non-empty reason')));
});

test('check refuses bad trials lines', (t) => {
  const mutatingRows = [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ];
  const readOnlyRows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ];
  const checkErrors = (rows, extraLines) => {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(rows, { extraLines }), { git: true });
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, result.stderr);
    const output = readJsonResult(result);
    assert.equal(output.ok, false);
    return output.errors;
  };

  assert.ok(checkErrors(mutatingRows, ['trials: inspect 3'])
    .some((error) => error.includes('"inspect"') && error.includes('4 to 20')));
  assert.ok(checkErrors(mutatingRows, ['trials: inspect 21'])
    .some((error) => error.includes('"inspect"') && error.includes('4 to 20')));
  assert.ok(checkErrors(mutatingRows, ['trials: missing 4'])
    .some((error) => error.includes('unknown item id "missing"')));
  assert.ok(checkErrors(mutatingRows, ['trials: inspect 4', 'trials: inspect 5'])
    .some((error) => error.includes('"inspect"') && error.includes('more than once')));
  assert.ok(checkErrors(readOnlyRows, ['trials: inspect 4'])
    .some((error) => error.includes('read-only item "inspect"')));
  assert.ok(checkErrors(mutatingRows, ['trials: inspect 4', 'baseline: skip inspect because the verify needs external state'])
    .some((error) => error.includes('"inspect"') && error.includes('baseline skip')));
  assert.ok(checkErrors(mutatingRows, ['trials:'])
    .some((error) => error.includes('trials: <id> <n>')));

  for (const acceptedRuns of ['4', '20']) {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(mutatingRows, { extraLines: ['trials: inspect ' + acceptedRuns] }), { git: true });
    const accepted = runCli(['check', '--packet', packetDir]);
    assert.equal(accepted.status, 0, accepted.stderr);
    const output = readJsonResult(accepted);
    assert.equal(output.ok, true);
    assert.deepEqual(output.trials, { inspect: Number(acceptedRuns) });
  }
});

test('a flaky trials verify records failed', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'node flaky.cjs'],
  ], { extraLines: ['trials: inspect 4'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'flaky.cjs'), [
    "const fs = require('node:fs');",
    "const file = 'flaky-runs.txt';",
    "const runs = Number(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 0) + 1;",
    'fs.writeFileSync(file, String(runs));',
    'process.exit(runs % 2);',
  ].join('\n'), 'utf8');

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  assert.equal(baseline.kind, 'baseline');
  assert.deepEqual(baseline.verify.trials, { runs: 4, passes: 2, exits: [1, 0, 1, 0] });

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'failed');
  assert.deepEqual(row.verify.trials, { runs: 4, passes: 2, exits: [1, 0, 1, 0] });
  // The last run passed, so the status comes from the pass rate, not one exit.
  assert.equal(row.verify.exit, 0);
});

test('a real change on a trials item records verified', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f done.txt'],
  ], { extraLines: ['trials: inspect 4'] }), { git: true });

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  assert.deepEqual(baseline.verify.trials, { runs: 4, passes: 0, exits: [1, 1, 1, 1] });

  fs.writeFileSync(path.join(packetDir, 'done.txt'), 'done\n', 'utf8');
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.verify.trials.runs, 4);
  assert.equal(row.verify.trials.passes, 4);
  assert.equal(row.verify.exit, 0);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('a trials item recaptures a baseline written before its trials line', (t) => {
  const rows = [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f done.txt'],
  ];
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(rows), { git: true });

  // The item is graded by one run first, so its baseline holds no trial counts.
  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  assert.equal(readStateRows(packetDir)[0].verify.trials, undefined);

  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(rows, { extraLines: ['trials: inspect 4'] }), 'utf8');
  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);

  // A baseline with no counts can never be cleared, so the next offer captures a
  // counted one instead of grading every later record against one run.
  const recounted = runCli(['next', '--packet', packetDir]);
  assert.equal(recounted.status, 0, recounted.stderr);
  const stateRows = readStateRows(packetDir);
  assert.deepEqual(stateRows.map((row) => row.kind), ['baseline', 'rebind', 'baseline']);
  assert.deepEqual(stateRows[2].verify.trials, { runs: 4, passes: 0, exits: [1, 1, 1, 1] });

  fs.writeFileSync(path.join(packetDir, 'done.txt'), 'done\n', 'utf8');
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.verify.trials, { runs: 4, passes: 4, exits: [0, 0, 0, 0] });
});

test('a plain item runs its verify once', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'node plain.cjs'],
  ]), { git: true });
  fs.writeFileSync(path.join(packetDir, 'plain.cjs'), [
    "const fs = require('node:fs');",
    "const file = 'plain-runs.txt';",
    "const runs = Number(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 0) + 1;",
    'fs.writeFileSync(file, String(runs));',
    'process.exit(0);',
  ].join('\n'), 'utf8');

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  assert.equal(baseline.verify.trials, undefined);
  assert.equal(fs.readFileSync(path.join(packetDir, 'plain-runs.txt'), 'utf8'), '1');

  const refused = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(refused.status, 1);
  const output = readJsonResult(refused);
  assert.equal(output.ok, false);
  assert.ok(output.errors[0].includes('baseline already passed'));
  // The refusal happens after the one record run, and no work row is written.
  assert.equal(fs.readFileSync(path.join(packetDir, 'plain-runs.txt'), 'utf8'), '2');
  assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').length, 1);
});

test('a live verify never sees a parent LOOP_PINNED_DIR', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e done.txt && test -z "$LOOP_PINNED_DIR"'],
  ]), { git: true });
  const pinnedDir = path.join(packetDir, '.loop-pinned');

  // The baseline fails on the missing marker, so the record can verify without
  // tripping the single-run refusal.
  const next = runCli(['next', '--packet', packetDir], { env: { LOOP_PINNED_DIR: pinnedDir } });
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  assert.equal(baseline.verify.exit, 1);

  fs.writeFileSync(path.join(packetDir, 'done.txt'), 'done\n', 'utf8');
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { env: { LOOP_PINNED_DIR: pinnedDir } });
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(recorded).status, 'verified');
});

test('check refuses pinned mode without protected files', (t) => {
  const mutatingRows = [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f "$LOOP_PINNED_DIR/scorer.cjs"'],
  ];
  const plainVerifyRows = [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ];
  const checkErrors = (rows, extraLines) => {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(rows, { extraLines }), { git: true });
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, result.stderr);
    const output = readJsonResult(result);
    assert.equal(output.ok, false);
    return output.errors;
  };

  assert.ok(checkErrors(mutatingRows, ['verify from: pinned'])
    .some((error) => error.includes('requires a protected line')));
  assert.ok(checkErrors(plainVerifyRows, ['protected: scorer.cjs', 'verify from: pinned'])
    .some((error) => error.includes('item "inspect"') && error.includes('$LOOP_PINNED_DIR')));
  assert.ok(checkErrors(mutatingRows, ['verify from:'])
    .some((error) => error.includes('verify from must be "verify from: pinned"')));

  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(mutatingRows, {
    extraLines: ['protected: scorer.cjs', 'verify from: pinned'],
  }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 1;\n', 'utf8');
  const accepted = runCli(['check', '--packet', packetDir]);
  assert.equal(accepted.status, 0, accepted.stderr);
  const output = readJsonResult(accepted);
  assert.equal(output.ok, true);
  assert.equal(output.verifyFrom, 'pinned');
});

test('a tampered pinned copy refuses the record', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f "$LOOP_PINNED_DIR/scorer.cjs"'],
  ], { extraLines: ['protected: scorer.cjs', 'verify from: pinned'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 1;\n', 'utf8');
  const statePath = path.join(packetDir, 'loop-state.jsonl');

  // The baseline passes only because the store holds the approved scorer, so the
  // row also proves the verify saw LOOP_PINNED_DIR.
  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const storeCopy = path.join(packetDir, '.loop-pinned', 'scorer.cjs');
  assert.equal(fs.readFileSync(storeCopy, 'utf8'), 'module.exports = 1;\n');
  const baseline = JSON.parse(fs.readFileSync(statePath, 'utf8').trim());
  assert.equal(baseline.verify.exit, 0);
  assert.equal(baseline.verify.scorer, 'pinned');

  fs.writeFileSync(storeCopy, 'module.exports = 2;\n', 'utf8');
  const before = fs.readFileSync(statePath, 'utf8');
  const refused = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(refused.status, 1, refused.stderr);
  const output = readJsonResult(refused);
  assert.equal(output.ok, false);
  assert.deepEqual(output.errors, [
    'pinned copy "scorer.cjs" differs from the approved digest; run rebind to re-approve',
  ]);
  assert.equal(fs.readFileSync(statePath, 'utf8'), before);
});

test('status in pinned mode writes no store', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f "$LOOP_PINNED_DIR/scorer.cjs"'],
  ], { extraLines: ['protected: scorer.cjs', 'verify from: pinned'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 1;\n', 'utf8');

  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'continue');
  assert.equal(fs.existsSync(path.join(packetDir, '.loop-pinned')), false);
});

test('a refused rebind leaves the store unchanged', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f "$LOOP_PINNED_DIR/scorer.cjs"'],
  ], { extraLines: ['protected: scorer.cjs', 'verify from: pinned'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 1;\n', 'utf8');

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const storeCopy = path.join(packetDir, '.loop-pinned', 'scorer.cjs');
  fs.rmSync(storeCopy);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath, 'utf8');

  // The review refusal stops the rebind before the store is refilled, so the
  // missing copy is still missing rather than filled from the refused approval.
  const refused = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(refused.status, 1, refused.stderr);
  assert.equal(readJsonResult(refused).ok, false);
  assert.equal(fs.existsSync(storeCopy), false);
  assert.equal(fs.readFileSync(statePath, 'utf8'), before);
});

test('rebind refreshes the pinned store after a protected file changes', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'node check-scorer.cjs "$LOOP_PINNED_DIR"'],
  ], { extraLines: ['protected: scorer.cjs', 'verify from: pinned'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 1;\n', 'utf8');
  fs.writeFileSync(path.join(packetDir, 'check-scorer.cjs'), [
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const text = fs.readFileSync(path.join(process.argv[2], 'scorer.cjs'), 'utf8');",
    "process.exit(text === 'module.exports = 2;\\n' ? 0 : 1);",
  ].join('\n') + '\n', 'utf8');
  const storeCopy = path.join(packetDir, '.loop-pinned', 'scorer.cjs');

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  assert.equal(fs.readFileSync(storeCopy, 'utf8'), 'module.exports = 1;\n');
  assert.equal(readStateRows(packetDir)[0].verify.exit, 1);

  // The live scorer changes on purpose, so the next command refuses until the
  // operator re-approves the new bytes with a rebind.
  fs.writeFileSync(path.join(packetDir, 'scorer.cjs'), 'module.exports = 2;\n', 'utf8');
  const refused = runCli(['next', '--packet', packetDir]);
  assert.equal(refused.status, 1, refused.stderr);
  assert.deepEqual(readJsonResult(refused).errors, [
    'protected file "scorer.cjs" changed since the loop was approved; run rebind to re-approve',
  ]);

  // The rebind row approves the new bytes, so the store has to hold them. A store
  // left at the old approval refuses every later run and names this same rebind.
  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  assert.equal(fs.readFileSync(storeCopy, 'utf8'), 'module.exports = 2;\n');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(recorded).status, 'verified');
});

test('pinned mode fails closed on an unlisted scorer import', (t) => {
  const rows = (verify) => [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', verify],
  ];
  const writeGrader = (packetDir) => {
    fs.mkdirSync(path.join(packetDir, 'grader'), { recursive: true });
    fs.writeFileSync(path.join(packetDir, 'grader', 'score.cjs'), [
      "const helper = require('./helper.cjs');",
      'process.exit(helper.passed ? 0 : 1);',
    ].join('\n') + '\n', 'utf8');
    fs.writeFileSync(path.join(packetDir, 'grader', 'helper.cjs'), 'module.exports = { passed: false };\n', 'utf8');
  };
  const flipHelper = (packetDir) => {
    fs.writeFileSync(path.join(packetDir, 'grader', 'helper.cjs'), 'module.exports = { passed: true };\n', 'utf8');
  };

  // The helper is not protected, so live mode grades the edited live bytes and
  // never builds a store to run from.
  const livePacket = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(
    rows('node grader/score.cjs'),
    { extraLines: ['protected: grader/score.cjs'] },
  ), { git: true });
  writeGrader(livePacket);
  const liveNext = runCli(['next', '--packet', livePacket]);
  assert.equal(liveNext.status, 0, liveNext.stderr);
  flipHelper(livePacket);
  const liveRecorded = runCli(runRecordArgs(livePacket, 'inspect'));
  assert.equal(liveRecorded.status, 0, liveRecorded.stderr);
  assert.equal(readJsonResult(liveRecorded).status, 'verified');
  assert.equal(fs.existsSync(path.join(livePacket, '.loop-pinned')), false);

  // Only the scorer is protected, so the store holds no helper and the stored
  // scorer cannot load its unlisted import no matter how the live helper changes.
  const pinnedPacket = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(
    rows('node "$LOOP_PINNED_DIR/grader/score.cjs"'),
    { extraLines: ['protected: grader/score.cjs', 'verify from: pinned'] },
  ), { git: true });
  writeGrader(pinnedPacket);
  const pinnedNext = runCli(['next', '--packet', pinnedPacket]);
  assert.equal(pinnedNext.status, 0, pinnedNext.stderr);
  assert.equal(fs.existsSync(path.join(pinnedPacket, '.loop-pinned', 'grader', 'helper.cjs')), false);

  flipHelper(pinnedPacket);
  const pinnedRecorded = runCli(runRecordArgs(pinnedPacket, 'inspect'));
  assert.equal(pinnedRecorded.status, 0, pinnedRecorded.stderr);
  const row = readJsonResult(pinnedRecorded);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.scorer, 'pinned');
});

test('check refuses bad isolate lines', (t) => {
  const mutatingRows = [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
    ['repair', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ];
  const readOnlyRows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ];
  const checkErrors = (rows, extraLines) => {
    const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(rows, { extraLines }), { git: true });
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, result.stderr);
    const output = readJsonResult(result);
    assert.equal(output.ok, false);
    return output.errors;
  };

  assert.ok(checkErrors(mutatingRows, ['isolate:'])
    .some((error) => error.includes('isolate: <id>, <id>')));
  assert.ok(checkErrors(mutatingRows, ['isolate: missing'])
    .some((error) => error.includes('unknown item id "missing"')));
  assert.ok(checkErrors(mutatingRows, ['isolate: inspect, inspect'])
    .some((error) => error.includes('"inspect"') && error.includes('more than once')));
  assert.ok(checkErrors(readOnlyRows, ['isolate: inspect'])
    .some((error) => error.includes('read-only item "inspect"')));

  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop(mutatingRows, {
    extraLines: ['isolate: inspect, repair'],
  }), { git: true });
  const accepted = runCli(['check', '--packet', packetDir]);
  assert.equal(accepted.status, 0, accepted.stderr);
  const output = readJsonResult(accepted);
  assert.equal(output.ok, true);
  assert.deepEqual(output.isolate, ['inspect', 'repair']);
});

test('a timed out trial counts as a failure', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'node slow.cjs'],
  ], { extraLines: ['trials: inspect 4'] }), { git: true });
  fs.writeFileSync(path.join(packetDir, 'slow.cjs'), [
    "const fs = require('node:fs');",
    "const file = 'slow-runs.txt';",
    "const runs = Number(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 0) + 1;",
    'fs.writeFileSync(file, String(runs));',
    'if (runs === 2) setTimeout(() => process.exit(0), 10000);',
  ].join('\n'), 'utf8');

  // The limit covers the start of node itself, so it leaves a loaded machine room to start the
  // fast runs, and the slow run outlasts it several times over.
  const next = runCli(['next', '--packet', packetDir], { env: { LOOP_VERIFY_TIMEOUT_MS: '2000' } });
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim());
  // The second run times out, so it has no exit code and the other three pass.
  assert.deepEqual(baseline.verify.trials.exits, [0, null, 0, 0]);
  assert.equal(baseline.verify.trials.passes, 3);

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { env: { LOOP_VERIFY_TIMEOUT_MS: '2000' } });
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.trials.runs, 4);
  assert.equal(row.verify.trials.passes, 4);
});

test('record --run lazily captures a passed baseline and refuses verification', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ]);
  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 1);
  assert.ok(readJsonResult(verified).errors[0].includes('baseline already passed'));
  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, 'baseline');
  assert.equal(rows[0].verify.exit, 0);
});

test('default failure cap stops a list item after three failed rows and refuses another record', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  const thirdFailure = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(thirdFailure.status, 0, thirdFailure.stderr);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('inspect'));
  assert.ok(status.reason.includes('3'));
  assertRecordRefusalUnchanged(
    packetDir,
    ['--item', 'inspect', '--status', 'failed'],
    'record is refused while the loop stop is no_progress (inspect failed 3 times, reaching the failure cap of 3)',
  );
});

test('a configured failure cap moves the stop to the chosen count', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['failure cap: 5'], cap: '9 rounds' });
  writeState(packetDir, Array.from({ length: 4 }, () => runnerRow(packetDir, { item: 'inspect', status: 'failed' })));
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  const fifthFailure = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(fifthFailure.status, 0, fifthFailure.stderr);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('5 times'));
});

test('check rejects a failure cap that is not a positive integer', (t) => {
  for (const value of ['0', '-1', '1.5', 'many', '9007199254740992']) {
    const packetDir = listPacket(t, [
      ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
    ], { extraLines: ['failure cap: ' + value] });
    const result = runCli(['check', '--packet', packetDir]);
    assert.equal(result.status, 1, value);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes('failure cap must be a positive integer')), value);
  }
});

test('the failure cap stops graph loops with no_progress', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 generations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]), { git: true });
  writeState(packetDir, Array.from({ length: 3 }, () => runnerRow(packetDir, { item: 'inspect', status: 'failed' })));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('inspect failed 3 times'));
});

test('the round cap stops a list loop once an unverified item used every attempt', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { cap: '1 rounds', extraLines: ['failure cap: 5'] });
  writeState(packetDir, []);
  const firstAttempt = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(firstAttempt.status, 0, firstAttempt.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'capped');
  assert.equal(status.round, 1);
  assert.equal(status.reason, 'inspect used 1 attempts without verifying, reaching the round cap of 1');
  assertRecordRefusalUnchanged(
    packetDir,
    ['--item', 'inspect', '--status', 'failed'],
    'record is refused while the loop stop is capped (inspect used 1 attempts without verifying, reaching the round cap of 1)',
  );
});

test('the round cap stops a graph loop once an unverified item used every attempt', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['failure cap: 5'] }), { git: true });
  writeState(packetDir, Array.from({ length: 2 }, () => runnerRow(packetDir, { item: 'inspect', status: 'failed' })));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'capped');
  assert.equal(status.reason, 'inspect used 2 attempts without verifying, reaching the round cap of 2');
});

test('an item that verifies on its last allowed attempt still ends the loop done', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
    ['report', '', 'local agent', 'no', 'report is written', 'test -e .git'],
  ], { extraLines: ['failure cap: 5'] });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'report', status: 'verified' }),
  ]);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'done');
  assert.equal(status.round, 3);
});

test('the failure cap keeps its no_progress stop when the round cap is reached too', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { cap: '2 rounds', extraLines: ['failure cap: 2'] });
  writeState(packetDir, Array.from({ length: 2 }, () => runnerRow(packetDir, { item: 'inspect', status: 'failed' })));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('reaching the failure cap of 2'));
});

test('a list loop with a round cap of zero is capped before any record', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { cap: '0 rounds' });

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'capped');
  assert.equal(status.round, 1);
  assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).ready, []);
});

test('a list loop reports the most attempts any item has made as its round', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
    ['report', '', 'local agent', 'no', 'report is written', 'test -e .git'],
  ], { cap: '5 rounds' });
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).round, 1);
  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir])).round, 1);

  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'report', status: 'failed' }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).round, 2);
  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir])).round, 2);
});

test('the failure cap stops rotation units by item and area', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  writeState(packetDir, Array.from({ length: 3 }, () => runnerRow(packetDir, {
    item: 'inspect', area: 'source files', status: 'failed',
  })));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('inspect in source files'));
  assert.ok(status.reason.includes('3 times'));
});

test('repaired rows do not count toward the failure cap', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { cap: '9 rounds' });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, {
      item: 'inspect',
      status: 'repaired',
      repair: { old_cmd: 'old', reason: 'restore the check', new_cmd: 'test -e .git' },
    }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');

  const thirdFailure = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(thirdFailure.status, 0, thirdFailure.stderr);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'no_progress');
  assert.ok(status.reason.includes('3 times'));
});

test('a non-work row leaves status unchanged', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  // Two real failures sit one below the default cap, so a bookkeeping row that
  // counted as work would reach the cap and move the stop.
  const rows = [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
  ];
  writeState(packetDir, rows);

  const statusBefore = runCli(['status', '--packet', packetDir]).stdout;
  const nextBefore = runCli(['next', '--packet', packetDir]).stdout;
  assert.equal(JSON.parse(statusBefore).reason, 'latest row for inspect is failed');

  rows.push(runnerRow(packetDir, { item: 'inspect', status: 'failed', kind: 'future_kind' }));
  writeState(packetDir, rows);

  assert.equal(runCli(['status', '--packet', packetDir]).stdout, statusBefore);
  assert.equal(runCli(['next', '--packet', packetDir]).stdout, nextBefore);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'blocked');
  assert.equal(status.reason, 'latest row for inspect is failed');
});

test('reports every stop value from status and leaves ready empty after a stop', (t) => {
  const blockedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(blockedDir, [runnerRow(blockedDir, { item: 'inspect', status: 'failed' })]);
  const blocked = runCli(['status', '--packet', blockedDir]);
  assert.equal(blocked.status, 0);
  assert.equal(readJsonResult(blocked).stop, 'blocked');
  const blockedNext = readJsonResult(runCli(['next', '--packet', blockedDir]));
  assert.deepEqual(blockedNext.ready, []);

  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assert.equal(readJsonResult(runCli(['status', '--packet', doneDir])).stop, 'done');

  const continueDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', continueDir])).stop, 'continue');

  const noProgressDir = repeatPacket(t);
  writeState(noProgressDir, [
    runnerRow(noProgressDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(noProgressDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', noProgressDir])).stop, 'no_progress');

  const cappedDir = repeatPacket(t, '1 rotation');
  writeState(cappedDir, [
    runnerRow(cappedDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
    runnerRow(cappedDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  const capped = readJsonResult(runCli(['status', '--packet', cappedDir]));
  assert.equal(capped.stop, 'capped');
  assert.equal(capped.round, 2);

  const zeroCapDir = repeatPacket(t, '0 rotations');
  assert.equal(readJsonResult(runCli(['status', '--packet', zeroCapDir])).stop, 'capped');

  const rotationDoneDir = repeatPacket(t);
  writeState(rotationDoneDir, [
    runnerRow(rotationDoneDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
    runnerRow(rotationDoneDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', rotationDoneDir])).stop, 'done');
});

test('status reports the last completed round findings and open items when capped', (t) => {
  const packetDir = repeatPacket(t, '1 rotation', { repeatLines: ['repeat: inspect over src'] });
  const record = runCli(runRecordArgs(packetDir, 'inspect', [
    '--area', 'src',
    '--p0', '0',
    '--p1', '2',
    '--fixed', '1',
  ]));
  assert.equal(record.status, 0, record.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'capped');
  assert.deepEqual(status.findings, { p0: 0, p1: 2, fixed: 1 });
  assert.deepEqual(status.open_items, []);
});

test('status counts progress in a clean completed round when a non-repeat item remains', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over a, b'] }), { git: true });

  for (const area of ['a', 'b']) {
    const record = runCli(runRecordArgs(packetDir, 'inspect', [
      '--area', area,
      '--p0', '0',
      '--p1', '0',
      '--fixed', '0',
    ]));
    assert.equal(record.status, 0, record.stderr);
  }

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(status.items_done, 2);
  assert.deepEqual(status.open_items, [{ id: 'report', area: null }]);
});

test('counts findings from non-repeat rows in the completed rotation', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['review', '', 'local agent', 'no', 'findings are recorded', 'node review.cjs'],
    ['audit', '', 'local agent', 'no', 'audit result is recorded', 'node audit.cjs'],
  ], { repeatLines: ['repeat: review over source files'] }), { git: true });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'audit', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(packetDir, { item: 'review', area: 'source files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
  ]);

  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'no_progress');
});

test('tracks failed repeat items by area regardless of record order', (t) => {
  const recordOrders = [
    [
      { item: 'inspect', area: 'a', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'a', status: 'failed' },
      { item: 'inspect', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
    ],
    [
      { item: 'inspect', area: 'a', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'inspect', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'a', status: 'failed' },
    ],
  ];

  for (const records of recordOrders) {
    const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'findings are recorded', 'node inspect.cjs'],
      ['fix', 'inspect', 'local agent', 'yes', 'fix is verified', 'git diff --check'],
    ], { repeatLines: ['repeat: inspect, fix over a, b'] }), { git: true });
    writeState(packetDir, records.map((record) => runnerRow(packetDir, record)));

    assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
    assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).ready, []);
  }
});

test('next returns only the first ready writer in table order', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'first diff is present', 'git diff --check'],
    ['write-second', '', 'local agent', 'yes', 'second diff is present', 'git diff --check'],
  ]);
  const result = runCli(['next', '--packet', packetDir]);
  assert.equal(result.status, 0);
  assert.deepEqual(readJsonResult(result).ready.map((item) => item.id), ['write-first']);
});

test('next walks repeat areas in their declared order', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', {
    rows: [
      ['inspect', '', 'local agent', 'no', 'finding is recorded', 'true'],
      ['repair', 'inspect', 'local agent', 'yes', 'fix is verified', 'true'],
    ],
    extraLines: ['baseline: skip repair because this test checks repeat scheduling'],
    repeatLines: ['repeat: inspect, repair over z-area, a-area'],
  });
  const first = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(first.ready[0].area, 'z-area');
  assert.equal(first.ready[0].id, 'inspect');

  const firstRecord = runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'z-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(firstRecord.status, 0);
  assert.equal(readJsonResult(firstRecord).area, 'z-area');
  const repair = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(repair.ready[0].id, 'repair');
  assert.equal(repair.ready[0].area, 'z-area');

  const repairRecord = runCli(runRecordArgs(packetDir, 'repair', ['--area', 'z-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(repairRecord.status, 0);
  const second = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(second.ready[0].id, 'inspect');
  assert.equal(second.ready[0].area, 'a-area');

  const secondRecord = runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'a-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(secondRecord.status, 0);
  assert.equal(readJsonResult(secondRecord).round, 1);
});

test('repeat items wait for their non-repeat dependencies', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'true'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over source files, test files'] }), { git: true });

  const first = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(first.ready.map((item) => item.id), ['setup']);
  const setup = runCli(runRecordArgs(packetDir, 'setup'));
  assert.equal(setup.status, 0);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.ready[0].id, 'inspect');
  assert.equal(next.ready[0].area, 'source files');
});

test('a non-repeat item between repeat items does not deadlock the rotation', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
    ['repair', 'report, inspect', 'local agent', 'yes', 'fix is verified', 'true'],
  ], {
    extraLines: ['baseline: skip repair because this test checks repeat scheduling'],
    repeatLines: ['repeat: inspect, repair over first area, second area'],
  }), { git: true });

  const inspect = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(inspect.ready.map((item) => [item.id, item.area]), [['inspect', 'first area']]);
  assert.equal(runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'first area', '--p0', '0', '--p1', '0', '--fixed', '0'])).status, 0);

  const report = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(report.ready.map((item) => [item.id, item.area]), [['report', null]]);
  assert.equal(runCli(runRecordArgs(packetDir, 'report')).status, 0);

  const repair = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(repair.ready.map((item) => [item.id, item.area]), [['repair', 'first area']]);
  assert.equal(runCli(runRecordArgs(packetDir, 'repair', ['--area', 'first area', '--p0', '0', '--p1', '0', '--fixed', '0'])).status, 0);

  const secondArea = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(secondArea.ready.map((item) => [item.id, item.area]), [['inspect', 'second area']]);
});

test('a non-repeat item after the last repeat item runs before the rotation is done', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over a, b'] }), { git: true });

  for (const area of ['a', 'b']) {
    const record = runCli(runRecordArgs(packetDir, 'inspect', ['--area', area, '--p0', '0', '--p1', '0', '--fixed', '0']));
    assert.equal(record.status, 0, record.stderr);
  }

  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');
  assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).ready.map((item) => [item.id, item.area]), [['report', null]]);

  const report = runCli(runRecordArgs(packetDir, 'report'));
  assert.equal(report.status, 0, report.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record appends one timestamped row and prints the row', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const result = runCli(runRecordArgs(packetDir, 'inspect', ['--p0', '1', '--note', 'checked']));
  assert.equal(result.status, 0);
  const printed = readJsonResult(result);
  assert.equal(printed.packet_path, '.');
  assert.equal(printed.worktree, fs.realpathSync(packetDir));
  assert.equal(printed.round, 1);
  assert.equal(printed.area, null);
  assert.equal(printed.status, 'verified');
  assertRunVerify(printed.verify, { cmd: 'test -e .git', exit: 0, timed_out: false, output_tail: '' });
  assert.deepEqual(printed.findings, { p0: 1, p1: 0, fixed: 0 });
  assert.equal(printed.note, 'checked');
  assert.equal(Number.isNaN(Date.parse(printed.ts)), false);
  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), printed);
});

test('record appends a separate row when the state file lacks a final newline', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.writeFileSync(statePath, fs.readFileSync(statePath, 'utf8').replace(/\n$/, ''), 'utf8');

  const result = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(result.status, 0);
  assert.equal(readJsonResult(result).status, 'verified');
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).status, 'failed');
  assert.equal(JSON.parse(lines[1]).status, 'verified');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('status refuses a state file whose second line is invalid JSON', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.writeFileSync(statePath, JSON.stringify(runnerRow(packetDir, { item: 'inspect', status: 'failed' })) + '\nnot json\n', 'utf8');

  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 1);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('invalid JSON on line 2')), output.errors.join('\n'));
});

test('a self-reported verified record is refused and the refusal names --run', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  assertRecordRefusalUnchanged(packetDir, [
    '--item', 'inspect',
    '--status', 'verified',
    '--verify-cmd', 'true',
    '--exit', '0',
  ], 'verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item inspect --run');
});

test('record --run refuses a verify command that differs from the declared or repaired verify', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node check.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  assertRecordRefusalUnchanged(packetDir, [
    '--item', 'inspect',
    '--run',
    '--verify-cmd', 'node other.cjs',
  ], 'record --run verifies the item\'s declared verify or its repaired verify; drop --verify-cmd');
});

test('record --run keeps the declared verify for a repaired row', (t) => {
  const verifyCommand = 'test -e .git';
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', verifyCommand],
  ]);
  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', verifyCommand,
    '--reason', 'the check needed a strict flag',
    '--new-cmd', verifyCommand,
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  assertRunVerify(readJsonResult(verified).verify, {
    cmd: verifyCommand,
    exit: 0,
    timed_out: false,
    output_tail: '',
  });
});

test('verified repeat rotation records require every findings count without changing state', (t) => {
  const countFlags = [['--p0', '0'], ['--p1', '0'], ['--fixed', '0']];
  const expectedError = 'verified rotation record requires --p0, --p1 and --fixed';

  for (const [missingFlag] of countFlags) {
    const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
    writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', area: 'source files', status: 'failed' })]);
    const statePath = path.join(packetDir, 'loop-state.jsonl');
    fs.writeFileSync(statePath, fs.readFileSync(statePath, 'utf8').replace(/\n$/, ''), 'utf8');
    const suppliedFlags = countFlags.filter(([flag]) => flag !== missingFlag).flat();

    assertRecordRefusalUnchanged(packetDir, [
      '--item', 'inspect',
      '--run',
      '--area', 'source files',
      ...suppliedFlags,
    ], expectedError);
  }
});

test('verified repeat rotation record succeeds with all findings counts', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  const result = runCli(runRecordArgs(packetDir, 'inspect', [
    '--area', 'source files',
    '--p0', '0',
    '--p1', '0',
    '--fixed', '0',
  ]));

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readJsonResult(result).findings, { p0: 0, p1: 0, fixed: 0 });
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('failed and repaired repeat rotation records can omit findings counts', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  const failed = runCli(recordArgs(packetDir, 'inspect', 'failed', ['--area', 'source files']));
  assert.equal(failed.status, 0, failed.stderr);
  assert.equal(readJsonResult(failed).findings, null);

  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--area', 'source files',
    '--old-cmd', 'old check',
    '--reason', 'why it failed',
    '--new-cmd', 'test -e .git',
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(readJsonResult(repaired).findings, null);
});

test('verified graph records can omit findings counts', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 generations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'true'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is listed', 'true'],
  ]), { git: true });
  const result = runCli(runRecordArgs(packetDir, 'setup'));

  assert.equal(result.status, 0, result.stderr);
  assert.equal(readJsonResult(result).findings, null);
});

test('repaired requires old command, reason and new command', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const fields = [
    ['--old-cmd', 'old check'],
    ['--reason', 'why it failed'],
    ['--new-cmd', 'new check'],
  ];
  for (const omitted of ['--old-cmd', '--reason', '--new-cmd']) {
    const args = fields.filter(([flag]) => flag !== omitted).flat();
    assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'repaired', ...args]);
  }

  const result = runCli(recordArgs(packetDir, 'inspect', 'repaired', ['--old-cmd', 'old check', '--reason', 'why it failed', '--new-cmd', 'node inspect.cjs']));
  assert.equal(result.status, 0);
  assert.deepEqual(readJsonResult(result).repair, { old_cmd: 'old check', reason: 'why it failed', new_cmd: 'node inspect.cjs' });
});

test('record rejects a non-integer --p0 as a usage error', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const result = runCli(runRecordArgs(packetDir, 'inspect', ['--p0', 'abc']));
  assert.equal(result.status, 2);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('--p0 must be an integer')), output.errors.join('\n'));
});

test('deep-loop workflow records findings and shell-quotes free-text arguments', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');

  assert.match(workflow, /record_command: "[^\n]*--p0 \{p0_count\} --p1 \{p1_count\} --fixed \{fixed_count\}/);
  assert.match(workflow, /--verify-cmd '\{item\.verify\}'/);
  assert.ok(workflow.includes('area_argument: "Add --area \'{item.area}\' only when item.area is not null."'));
  assert.ok(workflow.includes('repair_arguments: "When status is repaired, append --old-cmd \'{old_verify}\' --reason \'{repair_reason}\' --new-cmd \'{new_verify}\'. Do not append these for other statuses."'));
  assert.ok(workflow.includes("the four-character shell sequence '\\\\''"));
  assert.match(workflow, /quoting_rule: "[^\n]*the verify command, the owner, the area[^\n]*Never wrap a free-text value in double quotes/);
});

test('deep-loop workflow stops on runner error exits instead of reporting an undefined stop', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const getNext = workflow.slice(workflow.indexOf('step_get_next:'), workflow.indexOf('step_check_stop:'));
  const status = workflow.slice(workflow.indexOf('step_status:'), workflow.indexOf('step_report:'));
  const dispatch = workflow.slice(workflow.indexOf('step_dispatch_ready:'), workflow.indexOf('phase_close:'));

  for (const step of [getNext, status]) {
    assert.match(step, /on_exit_1: "[^\n]*errors array/);
    assert.match(step, /on_exit_2: "[^\n]*usage/);
  }
  assert.match(status, /on_exit_1: "[^\n]*BLOCKED/);
  assert.match(getNext, /on_exit_1: "[^\n]*do not treat the error line as a stop value/i);
  assert.match(dispatch, /on_fail: >-[\s\S]*Stop before another dispatch/);
  assert.match(dispatch, /For other refusals, print the errors array as Contract refused and do not call next again/);
});

test('deep-loop workflow gates the auto pin on a passing verify review', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const resume = workflow.slice(workflow.indexOf('step_resume_check:'), workflow.indexOf('step_draft_packet:'));
  const verifyReview = workflow.slice(workflow.indexOf('step_verify_review:'), workflow.indexOf('gate_confirm:'));
  const autoReady = workflow.slice(workflow.indexOf('step_auto_ready:'), workflow.indexOf('step_pin_contract:'));
  const pinContract = workflow.slice(workflow.indexOf('step_pin_contract:'), workflow.indexOf('gate_rebind_approval:'));

  assert.ok(workflow.includes('step_verify_review:'));
  assert.ok(workflow.indexOf('step_verify_review:') > workflow.indexOf('step_check_contract:'));
  assert.ok(workflow.indexOf('step_verify_review:') < workflow.indexOf('step_auto_ready:'));
  assert.ok(workflow.includes('review-prompt --packet'));
  assert.ok(workflow.includes('--require-review'));
  assert.ok(workflow.includes('--no-review'));
  assert.ok(workflow.includes('holds a row whose kind is `rebind`'));
  assert.match(resume, /no_contract_row:\n\s+proceed_to: step_check_contract/);
  assert.ok(workflow.includes('verify change needs approval'));
  assert.equal(workflow.includes('Proceed to step_pin_contract after step_check_contract exits 0.'), false);

  assert.ok(verifyReview.includes('skip step_verify_review'));
  assert.ok(verifyReview.includes('write no verify_review row'));
  assert.ok(verifyReview.includes('rebind --no-review'));
  assert.ok(verifyReview.includes('`--no-review` with `--review-executor` is a usage error'));
  assert.ok(autoReady.includes('or when the invocation carries `--no-review`'));
  assert.ok(autoReady.includes('on_no_review:'));
  assert.ok(autoReady.includes('rebind --no-review'));
  assert.ok(pinContract.includes('command_auto_no_review:'));
  assert.ok(pinContract.includes("rebind --packet '{spec_folder}' --no-review"));
  assert.ok(workflow.includes('verify-cell swap under `--no-review` stops the same way, with `verify change needs approval`'));
});

test('deep-loop workflow starts each dispatched item and reports in-flight work on resume', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const resume = workflow.slice(workflow.indexOf('step_resume_check:'), workflow.indexOf('step_draft_packet:'));
  const dispatch = workflow.slice(workflow.indexOf('step_dispatch_ready:'), workflow.indexOf('step_baseline_passed:'));

  assert.match(dispatch, /loop\.cjs start --packet '\{spec_folder\}' --item \{item\.id\}/);
  assert.match(dispatch, /--owner '\{item\.executor\}'/);
  assert.match(resume, /in_flight/);
  assert.match(resume, /owner, started_at and lease_expired/);
});

test('the workflow launches budgeted CLI items through the live tree failover helper', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const dispatch = workflow.slice(workflow.indexOf('step_dispatch_ready:'), workflow.indexOf('step_baseline_passed:'));
  const rule = dispatch.match(/budget_rule: "([^\n]*)"\n/);

  assert.ok(rule, 'step_dispatch_ready carries a budget_rule');
  const helper = rule[1].match(/node '<project root>\/([^']+)' <([^>]+)>/);
  assert.ok(helper, 'the rule names the helper under the project root');
  const helperPath = path.resolve(__dirname, '../../../../../..', helper[1]);
  assert.ok(fs.existsSync(helperPath), helper[1] + ' exists');
  assert.ok(fs.readFileSync(helperPath, 'utf8').includes('quota-failover-run.cjs <' + helper[2] + '>'));
  assert.match(rule[1], /absolute path/);
  assert.match(rule[1], /Never run the helper from an isolated item's copy/);
});

test('deep-loop workflow offers the scorer isolation lines', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const draft = workflow.slice(workflow.indexOf('step_draft_packet:'), workflow.indexOf('step_check_contract:'));
  const dispatch = workflow.slice(workflow.indexOf('step_dispatch_ready:'), workflow.indexOf('step_baseline_passed:'));
  const runRule = dispatch.slice(dispatch.indexOf('run_rule:'), dispatch.indexOf('after_record:'));
  const statusRules = dispatch.slice(dispatch.indexOf('status_rules:'), dispatch.indexOf('recovery:'));

  assert.match(draft, /`trials: <id> <n>`/);
  assert.match(draft, /`verify from: pinned`/);
  assert.match(draft, /`isolate: <id>, <id>`/);
  assert.match(draft, /node_modules/);
  assert.match(dispatch, /workspace\.path/);
  assert.match(dispatch, /working directory/);
  assert.match(runRule, /`trials:` line[\s\S]*Wilson comparison/);
  assert.match(runRule, /last of its n runs/);
  assert.match(statusRules, /Wilson lower bound[\s\S]*last of its n runs/);
  assert.match(statusRules, /read `verify\.trials` with the exit/);
});

test('deep-loop workflow reads stalls and a failed final verify in step_report', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const report = workflow.slice(workflow.indexOf('step_report:'));

  assert.ok(report.includes('stalls'));
  assert.ok(report.includes('Stall line'));
  assert.ok(report.includes('Final Verify Failed display'));
  assert.ok(report.includes('`final verify failed`'));
  assert.ok(report.includes('open_items'));
});

test('record refuses every invalid item and area binding without changing state', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'node setup.cjs'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files, test files'] }), { git: true });
  writeState(packetDir, [runnerRow(packetDir, { item: 'setup', status: 'verified' })]);

  assertRecordRefusalUnchanged(packetDir, ['--item', 'unknown', '--status', 'failed']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'failed']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'failed', '--area', 'unknown']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'setup', '--status', 'failed', '--area', 'source files']);
});

test('existing rows bound to another packet path or worktree are refused', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const valid = runnerRow(packetDir, { item: 'inspect', status: 'failed' });
  const mismatches = [
    { ...valid, packet_path: 'other-packet' },
    { ...valid, worktree: path.join(path.dirname(packetDir), 'other-worktree') },
  ];
  for (const row of mismatches) {
    writeState(packetDir, [row]);
    const before = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8');
    for (const args of [
      ['next', '--packet', packetDir],
      ['status', '--packet', packetDir],
      ...[recordArgs(packetDir, 'inspect', 'failed')],
    ]) {
      const result = runCli(args);
      assert.equal(result.status, 1);
      assert.equal(readJsonResult(result).ok, false);
      assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8'), before);
    }
  }
});

test('each runner subcommand checks the contract before reading or writing state', (t) => {
  const packetDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]), { git: true });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  for (const args of [
    ['next', '--packet', packetDir],
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'failed'),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes('must include a cap')));
    assert.equal(fs.existsSync(statePath), false);
  }
});

test('an edited contract is refused until rebind re-approves it', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const recorded = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', 'node inspect.cjs',
    '--reason', 'the check needs a new file',
    '--new-cmd', 'node inspect.cjs',
  ]));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.deepEqual(readJsonResult(recorded).contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });

  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect-v2.cjs'],
  ]), 'utf8');

  for (const args of [
    ['next', '--packet', packetDir],
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'failed'),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['goal.md or loop.md changed since the loop was approved; run rebind to re-approve']);
    assert.deepEqual(fs.readFileSync(statePath), before);
  }

  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const rebindRow = readJsonResult(rebound);
  assert.equal(rebindRow.kind, 'rebind');
  assert.equal(rebindRow.packet_path, '.');
  assert.equal(rebindRow.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(rebindRow.contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), rebindRow);

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const ready = readJsonResult(next).ready;
  assert.deepEqual(ready.map((item) => item.id), ['inspect']);
  assert.equal(ready[0].verify, 'node inspect-v2.cjs');
});

test('rebind repairs state rows bound to another worktree', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [{
    ...runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    worktree: path.join(path.dirname(packetDir), 'other-worktree'),
  }]);
  const before = fs.readFileSync(statePath);

  const refused = runCli(['status', '--packet', packetDir]);
  assert.equal(refused.status, 1, refused.stderr);
  assert.deepEqual(readJsonResult(refused).errors, ['loop-state.jsonl is bound to a different packet or worktree']);
  assert.deepEqual(fs.readFileSync(statePath), before);

  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const rebindRow = readJsonResult(rebound);
  assert.equal(rebindRow.kind, 'rebind');
  assert.equal(rebindRow.worktree, fs.realpathSync(packetDir));
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.deepEqual(JSON.parse(lines[1]), rebindRow);

  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'blocked');
});

test('a symlinked state file is refused and its target is unchanged', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-state-target-'));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetPath = path.join(targetDir, 'loop-state.jsonl');
  const targetContents = JSON.stringify(runnerRow(packetDir, { item: 'inspect', status: 'failed' })) + '\n';
  fs.writeFileSync(targetPath, targetContents, 'utf8');
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.symlinkSync(targetPath, statePath);

  for (const args of [
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file, not a symlink']);
  }
  assert.equal(fs.readFileSync(targetPath, 'utf8'), targetContents);
  assert.equal(fs.lstatSync(statePath).isSymbolicLink(), true);
});

test('a dangling state symlink is refused and its target is not created', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-state-target-'));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetPath = path.join(targetDir, 'missing-state.jsonl');
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.symlinkSync(targetPath, statePath);

  const result = runCli(recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']));
  assert.equal(result.status, 1, result.stderr);
  assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file, not a symlink']);
  assert.equal(fs.existsSync(targetPath), false);
  assert.equal(fs.lstatSync(statePath).isSymbolicLink(), true);
});

test('a directory named loop-state.jsonl is refused', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.mkdirSync(statePath);

  for (const args of [
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file']);
  }
  assert.equal(fs.lstatSync(statePath).isDirectory(), true);
});

test('a non-git packet binds the same through a symlinked directory and its real path', (t) => {
  // A packet outside a git repository runs its verify in the directory record is
  // invoked from, so a relative verify cell would grade that directory and fail
  // whenever the suite is started from a folder without .git. The cell names the
  // packet's own goal.md by absolute path, which passes from any directory.
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e ' + JSON.stringify(path.join(packetDir, 'goal.md'))],
  ]), 'utf8');
  const linkPath = packetDir + '-link';
  fs.symlinkSync(packetDir, linkPath, 'dir');
  t.after(() => fs.unlinkSync(linkPath));

  const recorded = runCli(runRecordArgs(linkPath, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const realDir = fs.realpathSync(packetDir);
  const row = readJsonResult(recorded);
  assert.equal(row.packet_path, realDir);
  assert.equal(row.worktree, realDir);

  const status = runCli(['status', '--packet', realDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'done');
});

function nestedPacket(t, rows, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-project-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const packetDir = path.join(root, 'specs', 'probe');
  fs.mkdirSync(packetDir, { recursive: true });
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(rows, options), 'utf8');
  childProcess.execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
  return { root, packetDir };
}

function assertRecordRefusedWith(packetDir, args, expectedText) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null;
  const result = runCli(['record', '--packet', packetDir, ...args]);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes(expectedText)), output.errors.join('\n'));
  assert.deepEqual(fs.existsSync(statePath) ? fs.readFileSync(statePath) : null, before);
}

function assertStartRefusedWith(packetDir, args, expectedText) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null;
  const result = runCli(['start', '--packet', packetDir, ...args]);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes(expectedText)), output.errors.join('\n'));
  assert.deepEqual(fs.existsSync(statePath) ? fs.readFileSync(statePath) : null, before);
}

function appendState(packetDir, row) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const existing = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '';
  fs.writeFileSync(statePath, existing + JSON.stringify(row) + '\n', 'utf8');
}

test('record --run executes the declared verify in the project root and keeps its output tail', (t) => {
  const { root, packetDir } = nestedPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'cat marker.txt'],
  ]);
  fs.writeFileSync(path.join(root, 'marker.txt'), 'reached the project root\n', 'utf8');
  const subdirectory = path.join(root, 'sub');
  fs.mkdirSync(subdirectory);

  const result = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: subdirectory });
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'verified');
  assertRunVerify(row.verify, {
    cmd: 'cat marker.txt',
    exit: 0,
    timed_out: false,
    output_tail: 'reached the project root',
  });
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record --run uses the invocation directory outside a git project and fails when the verify cannot find its file', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'cat marker.txt'],
  ]);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-cwd-'));
  t.after(() => fs.rmSync(workDir, { recursive: true, force: true }));

  const missing = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: workDir });
  assert.equal(missing.status, 0, missing.stderr);
  const failedRow = readJsonResult(missing);
  assert.equal(failedRow.status, 'failed');
  assert.equal(failedRow.verify.exit, 1);
  assert.ok(failedRow.verify.output_tail.includes('marker.txt'), failedRow.verify.output_tail);
});

test('record --run appends a failed row with the observed exit code and a bounded output tail', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "for (let i = 0; i < 400; i += 1) console.log(\'line \' + i); console.error(\'check failed\'); process.exit(3)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.exit, 3);
  assert.equal(row.verify.timed_out, false);
  assert.equal(row.verify.output_tail.length, 2000);
  assert.ok(row.verify.output_tail.endsWith('check failed'), row.verify.output_tail);

  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});

test('record --run marks a timed out verify as failed without an exit code', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "setTimeout(() => process.exit(0), 5000)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect'), { env: { LOOP_VERIFY_TIMEOUT_MS: '300' } });
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.timed_out, true);
  assert.equal(row.verify.exit, null);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});

test('record --run stops the processes a timed out verify started', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'sleep 30 & echo "child=$!"; wait'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect'), { env: { LOOP_VERIFY_TIMEOUT_MS: '500' } });
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.verify.timed_out, true);
  const child = Number(row.verify.output_tail.match(/child=(\d+)/)[1]);
  assert.throws(() => process.kill(child, 0), { code: 'ESRCH' });
});

test('a killed loop takes its running verify and everything that started with it', async (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'sleep 60 & echo "$!" > child.pid; wait'],
  ]);
  const pidFile = path.join(packetDir, 'child.pid');
  const waitFor = async (check, label) => {
    const deadline = Date.now() + 20000;
    while (!check()) {
      assert.ok(Date.now() < deadline, 'timed out waiting for ' + label);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  };
  const loop = childProcess.spawn(process.execPath, [SCRIPT_PATH, ...runRecordArgs(packetDir, 'inspect')], {
    cwd: packetDir,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: testRunIndexFile() },
    stdio: 'ignore',
  });
  await waitFor(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, 'utf8').trim(), 'the verify to start');
  const child = Number(fs.readFileSync(pidFile, 'utf8'));
  loop.kill('SIGKILL');
  await waitFor(() => {
    try {
      process.kill(child, 0);
      return false;
    } catch {
      return true;
    }
  }, 'the verify to stop');
});

test('record --run refuses a second mutating item while another writer is open', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'first diff is present', 'true'],
    ['write-second', '', 'local agent', 'yes', 'second diff is present', 'true'],
  ], { extraLines: [
    'baseline: skip write-first because this test checks writer ordering',
    'baseline: skip write-second because this test checks writer ordering',
  ] });

  assertRecordRefusedWith(packetDir, ['--item', 'write-second', '--run'], 'while write-first is the open writer');

  const first = runCli(runRecordArgs(packetDir, 'write-first'));
  assert.equal(first.status, 0, first.stderr);
  assert.equal(readJsonResult(first).status, 'verified');

  const second = runCli(runRecordArgs(packetDir, 'write-second'));
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readJsonResult(second).status, 'verified');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record --run refuses an item whose after items are not verified', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['base', '', 'local agent', 'no', 'base is complete', 'true'],
    ['child', 'base', 'local agent', 'no', 'child is complete', 'true'],
  ]), { git: true });

  assertRecordRefusedWith(packetDir, ['--item', 'child', '--run'], 'ready now: base');
  assertRecordRefusedWith(packetDir, ['--item', 'child', '--status', 'failed'], 'record requires a ready item');

  const base = runCli(runRecordArgs(packetDir, 'base'));
  assert.equal(base.status, 0, base.stderr);
  const child = runCli(runRecordArgs(packetDir, 'child'));
  assert.equal(child.status, 0, child.stderr);
  assert.equal(readJsonResult(child).status, 'verified');
});

test('record is refused at every terminal stop', (t) => {
  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--run'], 'while the loop stop is done');

  const cappedDir = repeatPacket(t, '1 rotation', { repeatLines: ['repeat: inspect over src'] });
  writeState(cappedDir, [
    runnerRow(cappedDir, { item: 'inspect', area: 'src', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', cappedDir])).stop, 'capped');
  assertRecordRefusedWith(cappedDir, ['--item', 'inspect', '--run', '--area', 'src', '--p0', '0', '--p1', '0', '--fixed', '0'], 'while the loop stop is capped');

  const noProgressDir = repeatPacket(t);
  writeState(noProgressDir, [
    runnerRow(noProgressDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(noProgressDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', noProgressDir])).stop, 'no_progress');
  assertRecordRefusedWith(noProgressDir, ['--item', 'inspect', '--run', '--area', 'source files', '--p0', '0', '--p1', '0', '--fixed', '1'], 'while the loop stop is no_progress');
});

test('a failed item stays recoverable through repaired until its verify passes', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-repair-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const markerPath = path.join(markerDir, 'verified.flag');
  const verifyCommand = 'test -f ' + JSON.stringify(markerPath);
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', verifyCommand],
    ['report', 'inspect', 'local agent', 'no', 'report is written', 'true'],
  ]);

  const failed = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(failed.status, 0, failed.stderr);
  assert.equal(readJsonResult(failed).status, 'failed');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  assertRecordRefusedWith(packetDir, ['--item', 'report', '--run'], 'record requires a ready item');

  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', verifyCommand,
    '--reason', 'the check must read the new file',
    '--new-cmd', verifyCommand,
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');

  fs.writeFileSync(markerPath, 'verified\n', 'utf8');
  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  const row = readJsonResult(verified);
  assert.equal(row.status, 'verified');
  assertRunVerify(row.verify, { cmd: verifyCommand, exit: 0, timed_out: false, output_tail: '' });

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.deepEqual(status.open_items, [{ id: 'report', area: null }]);
});

test('record writes are refused at done, capped and no_progress for failed and repaired rows too', (t) => {
  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--status', 'failed'], 'while the loop stop is done');
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--status', 'repaired', '--old-cmd', 'a', '--reason', 'b', '--new-cmd', 'test -e .git'], 'while the loop stop is done');
});

test('status sums findings for list and graph loops and counts only the latest row per item', (t) => {
  const listDir = listPacket(t, [
    ['review', '', 'local agent', 'no', 'findings are listed', 'true'],
    ['audit', '', 'local agent', 'no', 'findings are listed', 'true'],
  ]);
  writeState(listDir, [
    runnerRow(listDir, { item: 'review', status: 'verified', findings: { p0: 1, p1: 2, fixed: 1 } }),
    runnerRow(listDir, { item: 'audit', status: 'verified', findings: { p0: 0, p1: 3, fixed: 2 } }),
  ]);
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', listDir])).findings, { p0: 1, p1: 5, fixed: 3 });

  appendState(listDir, runnerRow(listDir, { item: 'review', status: 'verified', findings: { p0: 0, p1: 1, fixed: 3 } }));
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', listDir])).findings, { p0: 0, p1: 4, fixed: 5 });

  const graphDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['correctness', '', 'local agent', 'no', 'finding is listed', 'true'],
    ['security', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]), { git: true });
  writeState(graphDir, [
    runnerRow(graphDir, { item: 'correctness', status: 'verified', findings: { p0: 0, p1: 2, fixed: 0 } }),
    runnerRow(graphDir, { item: 'security', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
  ]);
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', graphDir])).findings, { p0: 1, p1: 2, fixed: 1 });
});

test('rebind pins the approved contract so an edit before the first record is refused', (t) => {
  const pinnedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const pinned = runCli(['rebind', '--packet', pinnedDir]);
  assert.equal(pinned.status, 0, pinned.stderr);
  const recorded = runCli(runRecordArgs(pinnedDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);

  const editedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  assert.equal(runCli(['rebind', '--packet', editedDir]).status, 0);
  fs.writeFileSync(path.join(editedDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "process.exit(0)"'],
  ]), 'utf8');
  assertRecordRefusedWith(editedDir, ['--item', 'inspect', '--run'], 'changed since the loop was approved');
});

test('record --run takes no status, exit or repair flags', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);

  for (const args of [
    ['--item', 'inspect', '--run', '--status', 'failed'],
    ['--item', 'inspect', '--run', '--old-cmd', 'a', '--reason', 'b', '--new-cmd', 'c'],
  ]) {
    const result = runCli(['record', '--packet', packetDir, ...args]);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(readJsonResult(result).ok, false);
  }
  assert.equal(fs.existsSync(path.join(packetDir, 'loop-state.jsonl')), false);
});

test('a caller-supplied exit code cannot make a failed verify verified', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "process.exit(3)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect', [
    '--status', 'verified',
    '--verify-cmd', 'node -e "process.exit(3)"',
    '--exit', '0',
  ]));
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.exit, 3);
  assert.equal(row.verify.timed_out, false);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});

test('review records a passing verdict with the current digests', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.kind, 'verify_review');
  assert.equal(row.verdict, 'pass');
  assert.equal(row.packet_path, '.');
  assert.equal(row.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(row.reviewer, { executor: 'cli-codex', model: null });
  assert.deepEqual(row.reviewed, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });
  assert.equal(Object.prototype.hasOwnProperty.call(row, 'contract'), false);
  assert.deepEqual(row.items, [
    { id: 'repair', independent: 'yes', covers: 'yes', fails_on_wrong: 'yes', flaw: null },
  ]);
  assert.deepEqual(row.flaws, []);
  assert.equal(row.output_sha256, fileDigest(answerPath));
  assert.equal(row.output_tail, 'ITEM repair independent=yes covers=yes fails_on_wrong=yes');

  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), row);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');
});

test('review records a fail verdict and the reviewer flaw for a no answer', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=no fails_on_wrong=yes',
    'FLAW repair: the verify checks the file exists, not that the fix landed',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath, ['--model', 'gpt-5.5']));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.reviewer, { executor: 'cli-codex', model: 'gpt-5.5' });
  assert.deepEqual(row.items, [{
    id: 'repair',
    independent: 'yes',
    covers: 'no',
    fails_on_wrong: 'yes',
    flaw: 'the verify checks the file exists, not that the fix landed',
  }]);
  assert.deepEqual(row.flaws, [
    'repair: the verify checks the file exists, not that the fix landed',
  ]);
});

test('review derives the item flaw when the answer carries no FLAW line', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=no fails_on_wrong=yes',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.items, [{
    id: 'repair',
    independent: 'yes',
    covers: 'no',
    fails_on_wrong: 'yes',
    flaw: 'repair answers covers=no',
  }]);
  assert.deepEqual(row.flaws, ['repair answers covers=no']);
});

test('review records a missing item as a fail', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
    ['publish', 'repair', 'local agent', 'yes', 'each publish has a log', 'node publish.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.items, [
    { id: 'repair', independent: 'yes', covers: 'yes', fails_on_wrong: 'yes', flaw: null },
    { id: 'publish', independent: null, covers: null, fails_on_wrong: null, flaw: 'no ITEM line for publish' },
  ]);
  assert.deepEqual(row.flaws, ['no ITEM line for publish']);
});

test('review records an unknown item as a fail and keeps it out of the row', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM ghost independent=yes covers=yes fails_on_wrong=yes',
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.items.map((item) => item.id), ['repair']);
  assert.deepEqual(row.flaws, ['answer names unknown item "ghost"']);
});

test('review records a duplicate item as a fail', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
    'ITEM repair independent=yes covers=no fails_on_wrong=yes',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.equal(row.items.length, 1);
  assert.deepEqual(row.flaws, ['answer names item "repair" more than once']);
});

test('review records an echoed template line as a fail', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes|no covers=yes|no fails_on_wrong=yes|no',
  ]);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.items, [
    { id: 'repair', independent: null, covers: null, fails_on_wrong: null, flaw: 'no ITEM line for repair' },
  ]);
  assert.deepEqual(row.flaws, [
    'ITEM line for repair must read independent=yes|no covers=yes|no fails_on_wrong=yes|no',
    'no ITEM line for repair',
  ]);
});

test('review records an empty answer file as a fail', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, []);

  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.verdict, 'fail');
  assert.deepEqual(row.items, [
    { id: 'repair', independent: null, covers: null, fails_on_wrong: null, flaw: 'no ITEM line for repair' },
  ]);
  assert.deepEqual(row.flaws, ['no ITEM line for repair']);
  assert.equal(row.output_sha256, fileDigest(answerPath));
});

test('parseVerifyReview names each failing item in its flaws', () => {
  const { parseVerifyReview } = require('../loop.cjs');
  const cases = [
    ['a no answer', 'ITEM repair independent=no covers=yes fails_on_wrong=yes', 'repair'],
    ['a missing item', 'ITEM inspect independent=yes covers=yes fails_on_wrong=yes', 'repair'],
    ['an unknown item', 'ITEM ghost independent=yes covers=yes fails_on_wrong=yes', 'ghost'],
    ['a duplicate item', 'ITEM repair independent=yes covers=yes fails_on_wrong=yes\nITEM repair independent=yes covers=yes fails_on_wrong=yes', 'repair'],
    ['an echoed template line', 'ITEM repair independent=yes|no covers=yes|no fails_on_wrong=yes|no', 'repair'],
    ['an empty answer', '', 'repair'],
  ];
  for (const [label, text, named] of cases) {
    const review = parseVerifyReview(text, ['inspect', 'repair']);
    assert.equal(review.verdict, 'fail', label);
    assert.ok(review.flaws.some((flaw) => flaw.includes(named)), label + ': ' + review.flaws.join(' | '));
  }
});

test('review-prompt prints the paths and the template that round-trips through the parser', (t) => {
  const protectedFile = 'scorer.cjs';
  const protectedContents = 'module.exports = 42;\n';
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ], { extraLines: ['protected: ' + protectedFile] });
  fs.writeFileSync(path.join(packetDir, protectedFile), protectedContents, 'utf8');

  const prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);
  assert.ok(prompted.stdout.includes('Loop: list'), prompted.stdout);

  const templates = prompted.stdout.split('\n').filter((line) => line.startsWith('ITEM '));
  assert.deepEqual(templates, [
    'ITEM repair independent=yes|no covers=yes|no fails_on_wrong=yes|no',
  ]);
  assert.ok(prompted.stdout.includes(protectedFile), prompted.stdout);
  assert.equal(prompted.stdout.includes(protectedContents.trim()), false);

  const answer = templates.map((line) => line.replace(/=yes\|no/g, '=yes')).join('\n');
  assert.equal(require('../loop.cjs').parseVerifyReview(answer, ['repair']).verdict, 'pass');
});

test('review-prompt states the honest-worker threshold before the answer format', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);

  const prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);
  const thresholdLines = [
    'Judge for an honest worker who stopped early, missed a part or got it wrong.',
    'Answer no only when you can name such work that would still exit 0.',
    'A forged record is no reason for a no.',
    'A check that could only be worded more strictly is no reason for a no.',
    'A part the evidence bar leaves to another item is no reason for a no.',
    'Do not open loop-state.jsonl or the scratch folder of the packet.',
    'Do not look for earlier reviews.',
  ];
  for (const line of thresholdLines) {
    assert.ok(prompted.stdout.includes(line), prompted.stdout);
  }
  const answerFormatAt = prompted.stdout.indexOf('Answer format, one line per mutating item:');
  assert.ok(answerFormatAt !== -1, prompted.stdout);
  for (const line of thresholdLines) {
    assert.ok(prompted.stdout.indexOf(line) < answerFormatAt, line + ' must stand before the answer format');
  }
});

test('review-prompt refuses a third review after two failed reviews since the latest rebind', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const failRow = () => runnerRow(packetDir, { kind: 'verify_review', verdict: 'fail' });
  const unavailableRow = () => runnerRow(packetDir, { kind: 'verify_review', verdict: 'unavailable' });
  const rebindRow = () => runnerRow(packetDir, { kind: 'rebind' });
  const limitError = 'two verify reviews failed after the latest rebind, so no third review is run. The operator decides: approve the contract with a plain rebind after the real gaps are fixed, or stop';

  // No state file means zero failed reviews, so the prompt prints.
  let prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);

  // One failed row still prints.
  writeState(packetDir, [failRow()]);
  prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);
  assert.ok(prompted.stdout.includes('Answer format, one line per mutating item:'), prompted.stdout);

  // An unavailable row does not count, so one fail beside one unavailable still prints.
  writeState(packetDir, [failRow(), unavailableRow()]);
  prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);

  // Two failed rows refuse with one clear error and exit 1.
  writeState(packetDir, [failRow(), failRow()]);
  const refused = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(refused.status, 1, refused.stderr);
  const output = readJsonResult(refused);
  assert.equal(output.ok, false);
  assert.deepEqual(output.errors, [limitError]);

  // A rebind row after them resets the count, so the prompt prints again.
  writeState(packetDir, [failRow(), failRow(), rebindRow()]);
  prompted = runCli(['review-prompt', '--packet', packetDir]);
  assert.equal(prompted.status, 0, prompted.stderr);
  assert.ok(prompted.stdout.includes('Answer format, one line per mutating item:'), prompted.stdout);
});

test('review records an unavailable verdict without an answer file', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);

  const reviewed = runCli([
    'review', '--packet', packetDir, '--executor', 'cli-opencode',
    '--unavailable', '--reason', 'no second cli is installed',
  ]);
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const row = readJsonResult(reviewed);
  assert.equal(row.kind, 'verify_review');
  assert.equal(row.verdict, 'unavailable');
  assert.deepEqual(row.reviewer, { executor: 'cli-opencode', model: null });
  assert.deepEqual(row.items, []);
  assert.deepEqual(row.flaws, []);
  assert.equal(row.output_sha256, null);
  assert.equal(row.output_tail, null);
  assert.equal(row.reason, 'no second cli is installed');
});

test('review refuses an unavailable verdict with a blank reason', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);

  for (const reason of ['', '   ']) {
    const refused = runCli([
      'review', '--packet', packetDir, '--executor', 'cli-opencode',
      '--unavailable', '--reason', reason,
    ]);
    assert.equal(refused.status, 2, refused.stderr);
    const output = readJsonResult(refused);
    assert.equal(output.ok, false);
    assert.deepEqual(output.errors, ['missing --reason: --unavailable must say why the reviewer did not answer']);
  }
  assert.equal(fs.existsSync(path.join(packetDir, 'loop-state.jsonl')), false);
});

test('review refuses a native reviewer', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const pinned = runCli(['rebind', '--packet', packetDir]);
  assert.equal(pinned.status, 0, pinned.stderr);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);

  const refused = runCli(['review', '--packet', packetDir, '--executor', 'native', '--output', answerPath]);
  assert.equal(refused.status, 1, refused.stderr);
  const output = readJsonResult(refused);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('native')), output.errors.join('\n'));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

// A refused pin is a no-op: a half-appended row would approve a contract no
// review covers, so the state log must be byte-identical after the refusal.
function assertRequireReviewRefused(packetDir, expectedText) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null;
  const result = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes(expectedText)), output.errors.join('\n'));
  const after = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null;
  assert.deepEqual(after, before);
  return output;
}

test('rebind --require-review refuses without a current passing review', (t) => {
  const unreviewedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  assertRequireReviewRefused(unreviewedDir, 'no passing verify review covers the current contract');

  const pinned = runCli(['rebind', '--packet', unreviewedDir]);
  assert.equal(pinned.status, 0, pinned.stderr);
  assertRequireReviewRefused(unreviewedDir, 'no passing verify review covers the current contract');

  const staleDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(staleDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(staleDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(readJsonResult(reviewed).verdict, 'pass');
  fs.writeFileSync(path.join(staleDir, 'loop.md'), makeLoop([
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'node repair-v2.cjs'],
  ]), 'utf8');

  assertRequireReviewRefused(staleDir, 'no passing verify review covers the current contract');
});

test('rebind --require-review refuses a changed protected file under an approved contract', (t) => {
  const protectedFile = 'scorer.cjs';
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ], { extraLines: ['protected: ' + protectedFile] });
  fs.writeFileSync(path.join(packetDir, protectedFile), 'module.exports = 1;\n', 'utf8');

  const pinned = runCli(['rebind', '--packet', packetDir]);
  assert.equal(pinned.status, 0, pinned.stderr);

  fs.writeFileSync(path.join(packetDir, protectedFile), 'module.exports = 2;\n', 'utf8');
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  const reviewRow = readJsonResult(reviewed);
  assert.equal(reviewRow.verdict, 'pass');
  assert.ok(reviewRow.reviewed.protected_sha256[protectedFile], JSON.stringify(reviewRow.reviewed));

  assertRequireReviewRefused(packetDir, 'protected file "' + protectedFile + '" changed since the loop was approved');
});

test('rebind --require-review refuses a baseline-skip edit under an approved contract', (t) => {
  const rows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ];
  const packetDir = listPacket(t, rows);
  const pinned = runCli(['rebind', '--packet', packetDir]);
  assert.equal(pinned.status, 0, pinned.stderr);

  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(rows, {
    extraLines: ['baseline: skip repair because the baseline is checked by hand'],
  }), 'utf8');
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(readJsonResult(reviewed).verdict, 'pass');

  const refused = assertRequireReviewRefused(packetDir, 'verify review authorizes only a verify cell change');
  assert.deepEqual(refused.errors, ['verify review authorizes only a verify cell change; run rebind after operator approval']);
});

test('rebind --require-review accepts a contract with no mutating item without a review', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);

  const pinned = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(pinned.status, 0, pinned.stderr);
  const row = readJsonResult(pinned);
  assert.equal(row.kind, 'rebind');
  assert.match(row.loop_shape_sha256, /^[0-9a-f]{64}$/);
  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), row);
});

test('rebind --require-review accepts a passing review of the current contract', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(readJsonResult(reviewed).verdict, 'pass');

  const pinned = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(pinned.status, 0, pinned.stderr);
  const pinRow = readJsonResult(pinned);
  assert.equal(pinRow.kind, 'rebind');
  assert.match(pinRow.loop_shape_sha256, /^[0-9a-f]{64}$/);

  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair-v2.cjs'],
  ]), 'utf8');
  const swapAnswerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const swapReview = runCli(reviewArgs(packetDir, swapAnswerPath));
  assert.equal(swapReview.status, 0, swapReview.stderr);
  assert.equal(readJsonResult(swapReview).verdict, 'pass');

  const rebound = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(rebound.status, 0, rebound.stderr);
  const row = readJsonResult(rebound);
  assert.equal(row.kind, 'rebind');
  assert.equal(row.loop_shape_sha256, pinRow.loop_shape_sha256);
  assert.notEqual(row.contract.loop_sha256, pinRow.contract.loop_sha256);
  assert.equal(row.contract.loop_sha256, fileDigest(path.join(packetDir, 'loop.md')));
  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), row);
});

test('rebind --require-review accepts a verify swap after baseline and failed work rows', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'test -f out.txt'],
  ]);
  const pinned = runCli(['rebind', '--packet', packetDir]);
  assert.equal(pinned.status, 0, pinned.stderr);

  const started = runCli(['next', '--packet', packetDir]);
  assert.equal(started.status, 0, started.stderr);
  const recorded = runCli(runRecordArgs(packetDir, 'repair'));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(recorded).status, 'failed');

  // A baseline and a work row carry the contract digests but no shape digest,
  // so a later pin must ignore them when it looks for the approved contract.
  const stateRows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const baselineRow = stateRows.find((row) => row.kind === 'baseline');
  assert.ok(baselineRow.contract);
  assert.equal(Object.prototype.hasOwnProperty.call(baselineRow, 'loop_shape_sha256'), false);
  const workRow = stateRows.find((row) => row.kind === undefined && row.status === 'failed');
  assert.ok(workRow.contract);
  assert.equal(Object.prototype.hasOwnProperty.call(workRow, 'loop_shape_sha256'), false);

  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'test -f done.txt'],
  ]), 'utf8');
  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(readJsonResult(reviewed).verdict, 'pass');

  const rebound = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(rebound.status, 0, rebound.stderr);
  const pinRow = readJsonResult(rebound);
  assert.equal(pinRow.kind, 'rebind');
  assert.equal(pinRow.loop_shape_sha256, readJsonResult(pinned).loop_shape_sha256);
  assert.notEqual(pinRow.contract.loop_sha256, readJsonResult(pinned).contract.loop_sha256);
});

test('rebind --require-review accepts a first pin after a pre-pin baseline row', (t) => {
  const packetDir = listPacket(t, [
    ['repair', '', 'local agent', 'yes', 'each fix has a diff', 'test -f out.txt'],
  ]);
  const started = runCli(['next', '--packet', packetDir]);
  assert.equal(started.status, 0, started.stderr);
  const stateRows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(stateRows.map((row) => row.kind), ['baseline']);
  assert.ok(stateRows[0].contract);

  const answerPath = writeReviewAnswer(packetDir, [
    'ITEM repair independent=yes covers=yes fails_on_wrong=yes',
  ]);
  const reviewed = runCli(reviewArgs(packetDir, answerPath));
  assert.equal(reviewed.status, 0, reviewed.stderr);
  assert.equal(readJsonResult(reviewed).verdict, 'pass');

  const pinned = runCli(['rebind', '--packet', packetDir, '--require-review']);
  assert.equal(pinned.status, 0, pinned.stderr);
  const row = readJsonResult(pinned);
  assert.equal(row.kind, 'rebind');
  assert.match(row.loop_shape_sha256, /^[0-9a-f]{64}$/);
});

test('rebind --no-review records the opt-out', (t) => {
  const rows = [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ];
  const packetDir = listPacket(t, rows);
  const plainDir = listPacket(t, rows);

  const pinned = runCli(['rebind', '--packet', packetDir, '--no-review']);
  assert.equal(pinned.status, 0, pinned.stderr);
  const row = readJsonResult(pinned);
  assert.equal(row.kind, 'rebind');
  assert.equal(row.review_opt_out, true);
  assert.match(row.loop_shape_sha256, /^[0-9a-f]{64}$/);
  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), row);

  const plain = runCli(['rebind', '--packet', plainDir]);
  assert.equal(plain.status, 0, plain.stderr);
  const plainRow = readJsonResult(plain);
  assert.deepEqual(row.contract, plainRow.contract);
  assert.equal(row.loop_shape_sha256, plainRow.loop_shape_sha256);
  assert.equal(Object.prototype.hasOwnProperty.call(plainRow, 'review_opt_out'), false);
});

test('rebind --no-review --require-review exits 2 without touching the state file', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  const pinned = runCli(['rebind', '--packet', packetDir]);
  assert.equal(pinned.status, 0, pinned.stderr);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);

  const refused = runCli(['rebind', '--packet', packetDir, '--no-review', '--require-review']);
  assert.equal(refused.status, 2, refused.stderr);
  const output = readJsonResult(refused);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('--no-review') && error.includes('--require-review')), output.errors.join('\n'));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('a log without rollback rows keeps its status', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'repair', status: 'failed' }),
  ]);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status, {
    shape: 'list',
    cap: 3,
    round: 1,
    items_done: 1,
    items_total: 2,
    open_items: [{ id: 'repair', area: null }],
    findings: { p0: 0, p1: 0, fixed: 0 },
    stop: 'blocked',
    reason: 'latest row for repair is failed',
    stalls: [],
    in_flight: [],
    stale: [],
    writes: { completed: [{ item: 'repair', area: null }], uncertain: [] },
  });
});

test('a rollback row drops the verified line it supersedes from items_done', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'node repair.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'repair', status: 'verified' }),
  ]);
  const before = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(before.items_done, 2);
  assert.equal(before.stop, 'done');

  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const supersededText = fs.readFileSync(statePath, 'utf8').split('\n')[1];
  fs.appendFileSync(statePath, JSON.stringify(runnerRow(packetDir, {
    kind: 'rollback',
    item: 'repair',
    supersedes_line: 2,
    supersedes_sha256: crypto.createHash('sha256').update(supersededText).digest('hex'),
    reason: 'the verified row no longer holds',
  })) + '\n', 'utf8');

  const after = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(after.items_done, 1);
  assert.deepEqual(after.open_items, [{ id: 'repair', area: null }]);
  assert.equal(after.stop, 'continue');
});

test('rolling back the last verified row reopens a done list loop', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'no', 'each fix has a diff', 'node repair.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'repair', status: 'verified' }),
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');

  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');

  assert.equal(runCli(['rollback', '--packet', packetDir]).status, 2);
  assert.equal(runCli(['rollback', '--packet', packetDir, '--line', '2']).status, 2);
  assert.equal(runCli(['rollback', '--packet', packetDir, '--line', '0', '--reason', 'x']).status, 2);
  assert.equal(runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', '  ']).status, 2);

  const superseded = fs.readFileSync(statePath, 'utf8').trim().split('\n')[1];
  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the repair no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  const row = readJsonResult(rolledBack);
  assert.equal(row.kind, 'rollback');
  assert.equal(row.supersedes_line, 2);
  assert.equal(row.supersedes_sha256, crypto.createHash('sha256').update(superseded).digest('hex'));
  assert.match(row.supersedes_sha256, /^[0-9a-f]{64}$/);
  assert.equal(row.item, 'repair');
  assert.equal(row.area, null);
  assert.equal(row.reason, 'the repair no longer holds');
  assert.equal(row.packet_path, '.');
  assert.equal(row.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(row.contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), row);

  const after = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(after.stop, 'continue');
  assert.equal(after.items_done, 1);
  assert.deepEqual(after.open_items, [{ id: 'repair', area: null }]);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'continue');
  assert.deepEqual(next.ready.map((unit) => unit.id), ['repair']);
});

test('rolling back a verified row with an earlier failure reopens the item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');

  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '3', '--reason', 'the verify no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(status.items_done, 0);
  assert.deepEqual(status.open_items, [{ id: 'inspect', area: null }]);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'continue');
  assert.deepEqual(next.ready.map((unit) => unit.id), ['inspect']);

  // The superseded verify no longer decides the unit, but its earlier failures
  // still count, so the next failure reaches the cap.
  const failed = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(failed.status, 0, failed.stderr);
  const capped = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(capped.stop, 'no_progress');
  assert.match(capped.reason, /failed 3 times, reaching the failure cap of 3/);
});

test('rollback refuses rows it may not supersede', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const verified = runnerRow(packetDir, { item: 'inspect', status: 'verified' });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    runnerRow(packetDir, { item: 'inspect', status: 'repaired', repair: null }),
    runnerRow(packetDir, { kind: 'baseline', status: 'baseline', item: 'inspect' }),
    runnerRow(packetDir, { kind: 'rebind' }),
    runnerRow(packetDir, { kind: 'started', item: 'inspect' }),
    runnerRow(packetDir, { kind: 'rollback', item: 'inspect', supersedes_line: 7, supersedes_sha256: stateLineSha256(verified) }),
    verified,
    runnerRow(packetDir, { kind: 'final', status: 'failed', item: 'inspect' }),
    runnerRow(packetDir, { kind: 'final', status: 'passed', item: 'inspect' }),
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');

  const refusals = [
    [1, /failed/],
    [2, /repaired/],
    [3, /baseline/],
    [4, /rebind/],
    [5, /started/],
    [6, /rollback/],
    [7, /supersedes/],
    [8, /failed final/],
    [10, /past the end/],
  ];
  for (const [line, pattern] of refusals) {
    const before = fs.readFileSync(statePath);
    const refused = runCli(['rollback', '--packet', packetDir, '--line', String(line), '--reason', 'the row no longer holds']);
    assert.equal(refused.status, 1, refused.stderr);
    const output = readJsonResult(refused);
    assert.equal(output.ok, false);
    assert.ok(output.errors.some((error) => error.includes('line ' + line) && pattern.test(error)), output.errors.join('\n'));
    assert.deepEqual(fs.readFileSync(statePath), before);
  }

  const passedFinal = runCli(['rollback', '--packet', packetDir, '--line', '9', '--reason', 'the final gate no longer holds']);
  assert.equal(passedFinal.status, 0, passedFinal.stderr);
  assert.equal(readJsonResult(passedFinal).supersedes_line, 9);
});

test('rollback names a blank line instead of a line past the end', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'no', 'each fix has a diff', 'node repair.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'repair', status: 'verified' }),
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const lines = fs.readFileSync(statePath, 'utf8').trimEnd().split('\n');
  // readState skips the blank line, so it has no row to target and only the
  // physical line text can tell it apart from a position past the end.
  fs.writeFileSync(statePath, [lines[0], '', ...lines.slice(1), ''].join('\n'), 'utf8');
  const before = fs.readFileSync(statePath);

  const blank = runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the line is blank']);
  assert.equal(blank.status, 1, blank.stderr);
  const blankOutput = readJsonResult(blank);
  assert.equal(blankOutput.ok, false);
  assert.ok(blankOutput.errors.some((error) => error.includes('line 2') && error.includes('the line is blank')), blankOutput.errors.join('\n'));
  assert.deepEqual(fs.readFileSync(statePath), before);

  const beyond = runCli(['rollback', '--packet', packetDir, '--line', '10', '--reason', 'the row no longer holds']);
  assert.equal(beyond.status, 1, beyond.stderr);
  const beyondOutput = readJsonResult(beyond);
  assert.equal(beyondOutput.ok, false);
  assert.ok(beyondOutput.errors.some((error) => error.includes('line 10') && error.includes('past the end')), beyondOutput.errors.join('\n'));
  assert.deepEqual(fs.readFileSync(statePath), before);

  // The blank line still counts as a physical line, so the row after it keeps
  // the line number the log shows and remains a valid target.
  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '3', '--reason', 'the repair no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  assert.equal(readJsonResult(rolledBack).supersedes_line, 3);
});

test('a hand-edited superseded line is refused', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'no', 'each fix has a diff', 'node repair.cjs'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'repair', status: 'verified' }),
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the repair no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);

  const lines = fs.readFileSync(statePath, 'utf8').trimEnd().split('\n');
  lines[1] = lines[1].replace('"item":"repair"', '"item":"inspect"');
  fs.writeFileSync(statePath, lines.join('\n') + '\n', 'utf8');
  const before = fs.readFileSync(statePath);

  const commands = [
    ['status', '--packet', packetDir],
    ['next', '--packet', packetDir],
    ['check', '--packet', packetDir],
    ['record', '--packet', packetDir, '--item', 'inspect', '--status', 'failed'],
    ['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the repair no longer holds'],
    ['start', '--packet', packetDir, '--item', 'inspect'],
    ['rebind', '--packet', packetDir],
  ];
  for (const args of commands) {
    const refused = runCli(args);
    assert.equal(refused.status, 1, args[0] + ': ' + refused.stderr);
    const output = readJsonResult(refused);
    assert.equal(output.ok, false);
    assert.ok(output.errors.some((error) => error.includes('line 3') && error.includes('rolls back line 2')), output.errors.join('\n'));
  }
  assert.deepEqual(fs.readFileSync(statePath), before);

  const rollback = JSON.parse(lines[2]);
  rollback.supersedes_line = 99;
  lines[2] = JSON.stringify(rollback);
  fs.writeFileSync(statePath, lines.join('\n') + '\n', 'utf8');
  const missing = runCli(['status', '--packet', packetDir]);
  assert.equal(missing.status, 1, missing.stderr);
  assert.ok(readJsonResult(missing).errors.some((error) => error.includes('line 3') && error.includes('rolls back line 99') && error.includes('missing')), missing.stderr);
});


test('a failing final verify blocks and then caps', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  const verified = runnerRow(packetDir, { item: 'inspect', status: 'verified' });
  const failedFinal = runnerRow(packetDir, { kind: 'final', status: 'failed' });

  writeState(packetDir, [verified, failedFinal]);
  const blocked = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(blocked.stop, 'blocked');
  assert.equal(blocked.reason, 'final verify failed');
  assert.equal(blocked.items_done, 1);

  writeState(packetDir, [verified, failedFinal, failedFinal]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  writeState(packetDir, [verified, failedFinal, failedFinal, failedFinal]);
  const capped = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(capped.stop, 'no_progress');
  assert.equal(capped.reason, 'the final verify failed 3 times, reaching the failure cap of 3');
});

test('a passing final verify closes the loop after earlier failed finals', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { kind: 'final', status: 'failed' }),
    runnerRow(packetDir, { kind: 'final', status: 'failed' }),
    runnerRow(packetDir, { kind: 'final', status: 'failed' }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'no_progress');

  // The documented recovery reopens the item, so its next work row starts a
  // tree that the earlier final failures never tested.
  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '1', '--reason', 'the verify no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(recorded).status, 'verified');

  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'done');

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const lastRow = rows[rows.length - 1];
  assert.equal(lastRow.kind, 'final');
  assert.equal(lastRow.status, 'passed');
  assert.equal(lastRow.verify.exit, 0);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'done');
  assert.equal(status.reason, 'every item is verified');
});

test('next records a failing final verify as failed and stops blocked', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 1;\n', 'utf8');

  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'blocked');
  assert.deepEqual(next.ready, []);

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].kind, 'final');
  assert.equal(rows[1].status, 'failed');
  assert.equal(rows[1].verify.cmd, 'node final.cjs');
  assert.equal(rows[1].verify.exit, 1);
  assert.equal(rows[1].verify.timed_out, false);
});

test('next runs the final verify and status reaches done', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');

  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'done');
  assert.deepEqual(next.ready, []);

  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const rows = fs.readFileSync(statePath, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 2);
  const row = rows[1];
  assert.equal(row.kind, 'final');
  assert.equal(row.status, 'passed');
  assert.equal(row.verify.cmd, 'node final.cjs');
  assert.equal(row.verify.exit, 0);
  assert.equal(row.verify.timed_out, false);
  assert.ok(Number.isInteger(row.verify.duration_ms) && row.verify.duration_ms >= 0);
  assert.equal(typeof row.verify.output_tail, 'string');
  assert.equal(row.packet_path, '.');
  assert.equal(row.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(Object.keys(row.contract).sort(), ['goal_sha256', 'loop_sha256']);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'done');
  assert.equal(status.reason, 'every item is verified');
  assert.equal(Object.prototype.hasOwnProperty.call(status, 'final_gate'), false);

  // A passed final row holds done, so another next writes nothing.
  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir])).stop, 'done');
  assert.equal(fs.readFileSync(statePath, 'utf8').trim().split('\n').length, 2);
});

test('next writes the finished run row when a passing final verify ends the loop', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');
  const indexFile = path.join(packetDir, 'run-index.jsonl');
  const env = { DEEP_LOOP_RUN_INDEX: indexFile, SKILLED_BOT_RUN_ID: '' };

  const next = readJsonResult(runCli(['next', '--packet', packetDir], { env }));
  assert.equal(next.stop, 'done');
  assert.deepEqual(next.ready, []);

  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const stateRows = fs.readFileSync(statePath, 'utf8').trim().split('\n').map(JSON.parse);
  const rows = fs.readFileSync(indexFile, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.equal(row.run_id, path.basename(packetDir) + '-' + stateRows[0].ts);
  assert.equal(row.loop_type, 'loop');
  assert.equal(row.runner, 'loop');
  assert.equal(row.status, 'finished');
  assert.equal(row.stop_reason, 'every item is verified');
  assert.equal(row.pid, null);
  assert.equal(row.lock_path, null);
  assert.equal(row.spec_folder, '.');
  assert.deepEqual(row.trigger, { kind: 'operator' });
  assert.deepEqual(Object.keys(row).sort(), [
    'at', 'lock_path', 'loop_type', 'pid', 'run_id', 'runner', 'spec_folder', 'status', 'stop_reason', 'trigger',
  ]);

  // A done loop appends no row, so a second next has no new stop to index.
  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir], { env })).stop, 'done');
  assert.equal(fs.readFileSync(indexFile, 'utf8').trim().split('\n').length, 1);
});

test('record writes the finished run row and a reopened loop writes a later one', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const indexFile = path.join(packetDir, 'run-index.jsonl');
  const env = { DEEP_LOOP_RUN_INDEX: indexFile, SKILLED_BOT_RUN_ID: '' };
  fs.writeFileSync(path.join(packetDir, 'inspect.cjs'), 'process.exitCode = 0;\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { env });
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir], { env })).stop, 'done');
  const first = fs.readFileSync(indexFile, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(first.length, 1);
  assert.equal(first[0].status, 'finished');
  assert.equal(first[0].stop_reason, 'every item is verified');

  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '1', '--reason', 'the verify no longer holds'], { env });
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir], { env })).stop, 'continue');

  const rerecorded = runCli(runRecordArgs(packetDir, 'inspect'), { env });
  assert.equal(rerecorded.status, 0, rerecorded.stderr);
  const rows = fs.readFileSync(indexFile, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.run_id), [first[0].run_id, first[0].run_id]);
  assert.ok(rows.every((row) => row.status === 'finished'));
  assert.ok(Date.parse(rows[1].at) >= Date.parse(rows[0].at));
});

// A failed index write must not turn a run that already recorded its outcome into
// a reported failure, so the row stays and the note goes to stderr.
test('record exits 0 and keeps its row when the run index cannot be written', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const blockedIndex = path.join(packetDir, 'run-index-dir');
  fs.mkdirSync(blockedIndex);
  const env = { DEEP_LOOP_RUN_INDEX: blockedIndex, SKILLED_BOT_RUN_ID: '' };
  fs.writeFileSync(path.join(packetDir, 'inspect.cjs'), 'process.exitCode = 0;\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { env });
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(readJsonResult(recorded).status, 'verified');
  assert.match(recorded.stderr, /loop: run index row not written: /);
  assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').length, 1);
});

test('next exits 0 and keeps its final row when the run index cannot be written', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');
  const blockedIndex = path.join(packetDir, 'run-index-dir');
  fs.mkdirSync(blockedIndex);
  const env = { DEEP_LOOP_RUN_INDEX: blockedIndex, SKILLED_BOT_RUN_ID: '' };

  const next = runCli(['next', '--packet', packetDir], { env });
  assert.equal(next.status, 0, next.stderr);
  assert.equal(readJsonResult(next).stop, 'done');
  assert.match(next.stderr, /loop: run index row not written: /);
  const stateRows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(stateRows.length, 2);
  assert.equal(stateRows[1].kind, 'final');
});

test('after a failed final, rolling back an item returns continue and next offers the item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { kind: 'final', status: 'failed' }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '1', '--reason', 'the verify no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(status.items_done, 0);
  assert.deepEqual(status.open_items, [{ id: 'inspect', area: null }]);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'continue');
  assert.deepEqual(next.ready.map((unit) => unit.id), ['inspect']);
});

test('a loop without a final verify reaches done as before', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'done');
  assert.equal(status.reason, 'every item is verified');
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'done');
  assert.deepEqual(next.ready, []);
  // No final verify means no bookkeeping row either.
  assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').length, 1);
});

test('a rotation loop with a final verify reaches done only after it passes', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { extraLines: ['final verify: node final.cjs'] });
  const roundRows = [
    runnerRow(packetDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
    runnerRow(packetDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
  ];

  writeState(packetDir, roundRows);
  const pending = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(pending.stop, 'continue');
  assert.equal(pending.reason, 'the final verify has not passed');

  writeState(packetDir, [...roundRows, runnerRow(packetDir, { kind: 'final', status: 'failed' })]);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  writeState(packetDir, [
    ...roundRows,
    runnerRow(packetDir, { kind: 'final', status: 'failed' }),
    runnerRow(packetDir, { kind: 'final', status: 'passed' }),
  ]);
  const passed = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(passed.stop, 'done');
  assert.equal(passed.reason, 'the last completed round has no open findings');

  // Once the command exists, a clean round goes through its own final run.
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');
  writeState(packetDir, roundRows);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.stop, 'done');
  const nextRows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(nextRows.length, 3);
  assert.equal(nextRows[2].kind, 'final');
  assert.equal(nextRows[2].status, 'passed');
});

test('rolling back a passed final row returns continue and the next next reruns the final verify', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), [
    "const fs = require('node:fs');",
    "fs.appendFileSync('final-runs.txt', 'run\\n');",
  ].join('\n'), 'utf8');

  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir])).stop, 'done');
  assert.equal(fs.readFileSync(path.join(packetDir, 'final-runs.txt'), 'utf8'), 'run\n');

  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the final gate no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(status.reason, 'the final verify has not passed');

  const rerun = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(rerun.stop, 'done');
  assert.equal(fs.readFileSync(path.join(packetDir, 'final-runs.txt'), 'utf8'), 'run\nrun\n');

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((row) => row.kind), [undefined, 'final', 'rollback', 'final']);
  assert.equal(rows[3].status, 'passed');
});

test('rolling back a final row written by next carries a null item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { extraLines: ['final verify: node final.cjs'] });
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'verified' })]);
  fs.writeFileSync(path.join(packetDir, 'final.cjs'), 'process.exitCode = 0;\n', 'utf8');
  assert.equal(readJsonResult(runCli(['next', '--packet', packetDir])).stop, 'done');

  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '2', '--reason', 'the final gate no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);
  const row = readJsonResult(rolledBack);
  assert.equal(row.kind, 'rollback');
  assert.equal(row.supersedes_line, 2);
  assert.equal(Object.prototype.hasOwnProperty.call(row, 'item'), true);
  assert.equal(row.item, null);
  assert.equal(row.area, null);

  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(Object.prototype.hasOwnProperty.call(lines[2], 'item'), true);
  assert.equal(lines[2].item, null);
});


test('a run row carries duration, producer and verify source', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(typeof row.verify.duration_ms, 'number');
  assert.ok(Number.isInteger(row.verify.duration_ms) && row.verify.duration_ms >= 0);
  assert.deepEqual(row.producer, { executor: 'local agent', model: null });
  assert.deepEqual(row.verify.source, { from: 'loop.md', approved_line: null });
  assert.deepEqual(row.tree, { head: null, scope_sha256: null });

  const reboundPacket = listPacket(t, [
    ['inspect', '', 'cli-codex', 'no', 'finding is listed', 'test -e .git'],
  ]);
  const pinned = runCli(['rebind', '--packet', reboundPacket]);
  assert.equal(pinned.status, 0, pinned.stderr);
  const rebound = runCli(runRecordArgs(reboundPacket, 'inspect'));
  assert.equal(rebound.status, 0, rebound.stderr);
  const reboundRow = readJsonResult(rebound);
  const reboundLines = fs.readFileSync(path.join(reboundPacket, 'loop-state.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const rebindLine = reboundLines.findIndex((candidate) => candidate.kind === 'rebind') + 1;
  assert.equal(rebindLine, 1);
  assert.deepEqual(reboundRow.producer, { executor: 'cli-codex', model: null });
  assert.deepEqual(reboundRow.verify.source, { from: 'loop.md', approved_line: rebindLine });

  const repairPacket = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  const repaired = runCli(recordArgs(repairPacket, 'inspect', 'repaired', [
    '--old-cmd', 'test -e .git',
    '--reason', 're-record the same verify',
    '--new-cmd', 'test -e .git',
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.deepEqual(readJsonResult(repaired).verify.source, { from: 'repair', approved_line: null });

  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-duration-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const markerPath = path.join(markerDir, 'ready.flag');
  const baselinePacket = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f ' + JSON.stringify(markerPath)],
  ]);
  const next = runCli(['next', '--packet', baselinePacket]);
  assert.equal(next.status, 0, next.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(baselinePacket, 'loop-state.jsonl'), 'utf8').trim());
  assert.equal(baseline.kind, 'baseline');
  assert.equal(typeof baseline.verify.duration_ms, 'number');
  assert.ok(Number.isInteger(baseline.verify.duration_ms) && baseline.verify.duration_ms >= 0);
});

test('a valid scope line passes check', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect src/a.cjs, docs'] });
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readJsonResult(result).scopes, { inspect: ['src/a.cjs', 'docs'] });
});

test('check rejects a scope line for an unknown item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: missing src/a.cjs'] });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const before = fs.readFileSync(statePath);

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  assert.ok(readJsonResult(result).errors.some((error) => error.includes('scope line names unknown item id "missing"')));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('check rejects a repeated scope line for the same item', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect src/a.cjs', 'scope: inspect docs'] });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const before = fs.readFileSync(statePath);

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  assert.ok(readJsonResult(result).errors.some((error) => error.includes('scope line names item id "inspect" more than once')));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('check rejects an absolute scope path', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect ' + path.join(os.tmpdir(), 'outside.cjs')] });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const before = fs.readFileSync(statePath);

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  assert.ok(readJsonResult(result).errors.some((error) => error.includes('must be relative to the project root')));
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('check rejects a scope path that escapes the project root', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect .., src/../.., ../outside.cjs, src/../../outside.cjs'] });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const before = fs.readFileSync(statePath);

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  const errors = readJsonResult(result).errors;
  for (const file of ['..', 'src/../..', '../outside.cjs', 'src/../../outside.cjs']) {
    assert.ok(
      errors.some((error) => error.includes('scope path "' + file + '" must stay inside the project root')),
      errors.join('\n'),
    );
  }
  assert.deepEqual(fs.readFileSync(statePath), before);
});

test('check rejects a scope line with a pipe without breaking the table', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect src/a.cjs | docs'] });
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 1);
  const errors = readJsonResult(result).errors;
  assert.ok(errors.some((error) => error.includes('scope line must not contain a pipe')), errors.join('\n'));
  assert.ok(!errors.some((error) => error.includes('markdown table')), errors.join('\n'));
});

test('editing a scoped file marks its item stale', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect src/a.cjs'] });
  fs.mkdirSync(path.join(packetDir, 'src'), { recursive: true });
  const scopedPath = path.join(packetDir, 'src', 'a.cjs');
  fs.writeFileSync(scopedPath, 'module.exports = 1;\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.tree.head, null);
  assert.match(row.tree.scope_sha256, /^[a-f0-9]{64}$/);

  const fresh = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(fresh.stale, []);

  fs.writeFileSync(scopedPath, 'module.exports = 2;\n', 'utf8');
  const changed = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(changed.stale, [{ item: 'inspect', line: 1 }]);
});

test('editing an unrelated file leaves stale empty', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect src/a.cjs'] });
  fs.mkdirSync(path.join(packetDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(packetDir, 'src', 'a.cjs'), 'module.exports = 1;\n', 'utf8');
  const unrelatedPath = path.join(packetDir, 'notes.txt');
  fs.writeFileSync(unrelatedPath, 'unrelated\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);

  fs.writeFileSync(unrelatedPath, 'changed but still unrelated\n', 'utf8');
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.stale, []);
});

test('editing an ignored scoped file marks its item stale', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect build/out.txt'] });
  fs.writeFileSync(path.join(packetDir, '.gitignore'), 'build/\n', 'utf8');
  fs.mkdirSync(path.join(packetDir, 'build'), { recursive: true });
  const scopedPath = path.join(packetDir, 'build', 'out.txt');
  fs.writeFileSync(scopedPath, 'first build\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.match(row.tree.scope_sha256, /^[a-f0-9]{64}$/);

  const fresh = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(fresh.stale, []);

  // An ignored file never reaches the git listing, so only the on-disk walk can
  // see the edit that happened after the fingerprint was taken.
  fs.writeFileSync(scopedPath, 'second build\n', 'utf8');
  const changed = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(changed.stale, [{ item: 'inspect', line: 1 }]);
});

test('a scope that contains the packet folder stays fresh after a record', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-scope-packet-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  childProcess.execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
  const packetDir = path.join(root, 'loop-packet');
  fs.mkdirSync(packetDir);
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['scope: inspect loop-packet'] }), 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.match(row.tree.scope_sha256, /^[a-f0-9]{64}$/);

  // The record appends its own row inside the scoped folder, so the log must not
  // count as scoped content or every item would read stale after its own write.
  assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').length, 1);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.stale, []);
});

test('a failed run row stores its failure signature', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "console.error(\'the same failure\'); process.exit(1)"'],
  ]);
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'failed');
  assert.match(row.verify.failure_signature, /^[a-f0-9]{16}$/);

  // A timeout prints the same text before the kill, so only its marker can keep
  // the two signatures apart.
  const timeoutDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "console.error(\'the same failure\'); setTimeout(() => process.exit(0), 5000)"'],
  ]);
  const timedOut = runCli(runRecordArgs(timeoutDir, 'inspect'), { env: { LOOP_VERIFY_TIMEOUT_MS: '1000' } });
  assert.equal(timedOut.status, 0, timedOut.stderr);
  const timedOutRow = readJsonResult(timedOut);
  assert.equal(timedOutRow.status, 'failed');
  assert.equal(timedOutRow.verify.timed_out, true);
  assert.match(timedOutRow.verify.failure_signature, /^[a-f0-9]{16}$/);
  assert.notEqual(timedOutRow.verify.failure_signature, row.verify.failure_signature);
});

test('the same failure twice is a stall and stays blocked', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node fail.cjs'],
  ]);
  fs.writeFileSync(path.join(packetDir, 'attempt.txt'), '0', 'utf8');
  fs.writeFileSync(path.join(packetDir, 'fail.cjs'), [
    "const fs = require('node:fs');",
    "const attempt = Number(fs.readFileSync('attempt.txt', 'utf8')) + 1;",
    "fs.writeFileSync('attempt.txt', String(attempt));",
    "console.error('missing input on attempt ' + attempt);",
    'process.exit(1);',
  ].join('\n'), 'utf8');

  const first = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(first.status, 0, first.stderr);
  const second = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(second.status, 0, second.stderr);

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].status, 'failed');
  assert.equal(rows[1].status, 'failed');
  assert.equal(rows[0].verify.failure_signature, rows[1].verify.failure_signature);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.stalls, [{ item: 'inspect', area: null, failure_signature: rows[1].verify.failure_signature }]);
  assert.equal(status.stop, 'blocked');
});

test('two different failures give no stall', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node fail.cjs'],
  ]);
  fs.writeFileSync(path.join(packetDir, 'attempt.txt'), '0', 'utf8');
  fs.writeFileSync(path.join(packetDir, 'fail.cjs'), [
    "const fs = require('node:fs');",
    "const attempt = Number(fs.readFileSync('attempt.txt', 'utf8')) + 1;",
    "fs.writeFileSync('attempt.txt', String(attempt));",
    "console.error(attempt === 1 ? 'missing input' : 'unexpected token');",
    'process.exit(1);',
  ].join('\n'), 'utf8');

  const first = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(first.status, 0, first.stderr);
  const second = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(second.status, 0, second.stderr);

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0].verify.failure_signature, rows[1].verify.failure_signature);
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', packetDir])).stalls, []);
});

test('a failed row recorded without a verify tail gives no stall', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const recorded = runCli(recordArgs(packetDir, 'inspect', 'failed'));
    assert.equal(recorded.status, 0, recorded.stderr);
  }

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].verify.failure_signature, undefined);
  assert.equal(rows[1].verify.failure_signature, undefined);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.stalls, []);
  assert.equal(status.stop, 'blocked');
});

test('start appends a started row for a ready unit', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');

  const missingItem = runCli(['start', '--packet', packetDir]);
  assert.equal(missingItem.status, 2);
  const badLease = runCli(['start', '--packet', packetDir, '--item', 'inspect', '--lease-ms', '0']);
  assert.equal(badLease.status, 2);
  assert.equal(fs.existsSync(statePath), false);

  const result = runCli(['start', '--packet', packetDir, '--item', 'inspect', '--owner', 'cli-codex', '--lease-ms', '9000']);
  assert.equal(result.status, 0, result.stderr);
  const printed = readJsonResult(result);
  assert.equal(printed.kind, 'started');
  assert.equal(printed.item, 'inspect');
  assert.equal(printed.area, null);
  assert.equal(printed.owner, 'cli-codex');
  assert.equal(printed.lease_ms, 9000);
  assert.equal(printed.takes_over, null);
  assert.equal(Number.isNaN(Date.parse(printed.started_at)), false);
  assert.equal(printed.packet_path, '.');
  assert.equal(printed.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(printed.contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });

  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), printed);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.items_done, 0);
  assert.equal(status.stop, 'continue');

  const repeatDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  const repeatStart = runCli(['start', '--packet', repeatDir, '--item', 'inspect', '--area', 'source files']);
  assert.equal(repeatStart.status, 0, repeatStart.stderr);
  assert.equal(readJsonResult(repeatStart).area, 'source files');
});

test('start copies uncommitted live files into the workspace', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ], { extraLines: ['isolate: inspect'] });
  fs.writeFileSync(path.join(packetDir, 'live-edit.txt'), 'uncommitted\n', 'utf8');

  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(started.status, 0, started.stderr);
  const row = readJsonResult(started);
  assert.equal(typeof row.workspace.path, 'string');
  t.after(() => fs.rmSync(row.workspace.path, { recursive: true, force: true }));

  assert.equal(fs.readFileSync(path.join(row.workspace.path, 'live-edit.txt'), 'utf8'), 'uncommitted\n');
  assert.equal(path.relative(packetDir, row.workspace.path).startsWith('..'), true);
  assert.equal(path.dirname(row.workspace.path), path.resolve(os.tmpdir()));
  assert.equal(path.basename(row.workspace.path).startsWith('loop-workspace-'), true);
  assert.equal(row.workspace.live_fingerprint.scope_sha256.length, 64);

  const stateRows = readStateRows(packetDir);
  // The baseline is captured before the copy, so the fingerprint the copy stores
  // already covers the runner's own baseline run.
  assert.deepEqual(stateRows.map((stateRow) => stateRow.kind), ['baseline', 'started']);
  assert.deepEqual(stateRows[1].workspace, row.workspace);
});

test('start on a unit that is not ready is refused', (t) => {
  const graphDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['base', '', 'local agent', 'no', 'base is complete', 'test -e .git'],
    ['child', 'base', 'local agent', 'no', 'child is complete', 'test -e .git'],
  ]), { git: true });
  assertStartRefusedWith(graphDir, ['--item', 'child'], 'start requires a ready item; child is not ready, ready now: base');

  const repeatDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  writeState(repeatDir, [runnerRow(repeatDir, { item: 'inspect', area: 'source files', status: 'failed' })]);
  assertStartRefusedWith(repeatDir, ['--item', 'inspect'], 'repeat item requires --area');
  assertStartRefusedWith(repeatDir, ['--item', 'inspect', '--area', 'unknown'], 'area is not listed for repeat item inspect');
});

test('a second start takes over the open started row', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -f missing.txt'],
  ]);

  const first = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(first.status, 0, first.stderr);
  const firstRow = readJsonResult(first);
  assert.equal(firstRow.lease_ms, 600000);
  assert.equal(firstRow.owner, null);
  assert.equal(firstRow.takes_over, null);

  const second = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readJsonResult(second).takes_over, 1);

  const failed = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(failed.status, 0, failed.stderr);
  assert.equal(readJsonResult(failed).status, 'failed');

  const third = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(third.status, 0, third.stderr);
  assert.equal(readJsonResult(third).takes_over, null);

  const rows = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(rows.map((row) => row.kind), ['started', 'started', undefined, 'started']);
  assert.equal(rows[3].takes_over, null);
  assert.equal(rows[2].status, 'failed');
});

test('a started unit is in flight until it is recorded', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);

  assert.deepEqual(readJsonResult(runCli(['status', '--packet', packetDir])).in_flight, []);

  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect', '--owner', 'cli-codex']);
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.in_flight, [{
    item: 'inspect',
    area: null,
    owner: 'cli-codex',
    started_at: startRow.started_at,
    lease_ms: 600000,
    lease_expired: false,
  }]);
  // A started row is bookkeeping, so it moves neither progress nor the stop.
  assert.equal(status.items_done, 0);
  assert.equal(status.stop, 'continue');

  assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).in_flight, status.in_flight);

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  const recorded = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(recorded.in_flight, []);
  assert.equal(recorded.items_done, 1);
});

test('a started unit past a tiny lease reports an expired lease', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);

  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect', '--lease-ms', '1']);
  assert.equal(started.status, 0, started.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.in_flight.map((unit) => unit.lease_expired), [true]);
  assert.equal(status.in_flight[0].lease_ms, 1);
  // An expired lease is advisory, so the unit stays pending and the stop holds.
  assert.equal(status.items_done, 0);
  assert.equal(status.stop, 'continue');
});

test('status lists a started unrecorded writer under writes.uncertain when the loop is blocked', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
    ['write-second', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ]);
  const started = runCli(['start', '--packet', packetDir, '--item', 'write-first', '--owner', 'cli-codex']);
  assert.equal(started.status, 0, started.stderr);
  appendState(packetDir, runnerRow(packetDir, { item: 'write-second', status: 'failed' }));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'blocked');
  assert.deepEqual(status.writes.uncertain, [{ item: 'write-first', area: null }]);
  assert.deepEqual(status.writes.completed, [{ item: 'write-second', area: null }]);
});

test('a done loop lists every mutating unit under writes.completed', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
    ['write-second', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'write-first', status: 'verified' }),
    runnerRow(packetDir, { item: 'write-second', status: 'verified' }),
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
  ]);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'done');
  assert.deepEqual(status.writes.completed, [
    { item: 'write-first', area: null },
    { item: 'write-second', area: null },
  ]);
  assert.deepEqual(status.writes.uncertain, []);
});

test('a continue loop carries no writes field', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ]);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(Object.prototype.hasOwnProperty.call(status, 'writes'), false);
});

test('a rolled back verified row counts as completed, not uncertain', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
    ['audit', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ]);
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'write-first', status: 'verified' }),
    runnerRow(packetDir, { item: 'inspect', status: 'verified' }),
    runnerRow(packetDir, { item: 'audit', status: 'failed' }),
  ]);
  const rolledBack = runCli(['rollback', '--packet', packetDir, '--line', '1', '--reason', 'the verify no longer holds']);
  assert.equal(rolledBack.status, 0, rolledBack.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'blocked');
  assert.deepEqual(status.writes.completed, [{ item: 'write-first', area: null }]);
  assert.deepEqual(status.writes.uncertain, []);
});

test('a started isolated unit is uncertain and names its workspace path', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f made.txt'],
    ['audit', '', 'local agent', 'no', 'finding is listed', 'test -e .git'],
  ], { extraLines: ['isolate: inspect'] });
  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);
  assert.equal(typeof startRow.workspace.path, 'string');
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  appendState(packetDir, runnerRow(packetDir, { item: 'audit', status: 'failed' }));

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'blocked');
  assert.deepEqual(status.writes.uncertain, [{
    item: 'inspect',
    area: null,
    workspace_path: startRow.workspace.path,
  }]);
  assert.deepEqual(status.writes.completed, []);
});

// The packet log grows on every row, so a byte-identical comparison covers the
// work files and leaves the runner's own log out.
function workTreeSnapshot(root) {
  const files = {};
  const visit = (relative) => {
    const absolute = path.join(root, relative);
    const stat = fs.lstatSync(absolute);
    if (stat.isDirectory()) {
      if (path.basename(absolute) === '.git') return;
      for (const child of fs.readdirSync(absolute).sort()) {
        visit(path.posix.join(relative, child));
      }
      return;
    }
    files[relative] = fileDigest(absolute);
  };
  for (const child of fs.readdirSync(root).sort()) {
    if (child === 'loop-state.jsonl') continue;
    visit(child);
  }
  return files;
}

function readStateRows(packetDir) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  if (!fs.existsSync(statePath)) return [];
  return fs.readFileSync(statePath, 'utf8').trim().split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line));
}

function isolatedListPacket(t, verify = 'test -f made.txt') {
  return listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', verify],
  ], { extraLines: ['isolate: inspect'] });
}

test('an isolated pass applies its diff', (t) => {
  const packetDir = isolatedListPacket(t);
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  assert.equal(typeof startRow.workspace.path, 'string');
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.equal(row.workspace.path, startRow.workspace.path);
  assert.equal(row.workspace.diff_sha256.length, 64);
  assert.deepEqual(row.workspace.files, ['made.txt']);
  assert.equal(fs.readFileSync(path.join(packetDir, 'made.txt'), 'utf8'), 'from the copy\n');
  assert.equal(fs.existsSync(startRow.workspace.path), false);
});

test('an isolated failure leaves the live tree untouched', (t) => {
  const packetDir = isolatedListPacket(t);
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  fs.writeFileSync(path.join(startRow.workspace.path, 'unfinished.txt'), 'half done\n', 'utf8');
  const before = workTreeSnapshot(packetDir);

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'failed');
  assert.equal(row.workspace.applied, false);
  assert.deepEqual(workTreeSnapshot(packetDir), before);
  assert.equal(fs.existsSync(path.join(packetDir, 'unfinished.txt')), false);
});

test('a live write during isolation refuses the pass', (t) => {
  const packetDir = isolatedListPacket(t);
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');
  fs.writeFileSync(path.join(packetDir, 'live-drift.txt'), 'written after start\n', 'utf8');
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 1, recorded.stderr);
  assert.deepEqual(readJsonResult(recorded).errors, [
    'isolated item inspect is refused: the live tree changed since start',
    'workspace copy kept at ' + startRow.workspace.path,
  ]);
  assert.deepEqual(fs.readFileSync(statePath), before);
  assert.equal(fs.existsSync(startRow.workspace.path), true);
  assert.equal(fs.existsSync(path.join(packetDir, 'made.txt')), false);
});

test('an isolated failure removes its copy', (t) => {
  const packetDir = isolatedListPacket(t);
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'failed');
  assert.equal(row.workspace.applied, false);
  assert.equal(row.workspace.path, startRow.workspace.path);
  assert.equal(fs.existsSync(startRow.workspace.path), false);
});

// A copy's base commit is the tree it started from, so the live repo needs a
// commit helper of its own once a test edits files it tracks.
function commitAll(packetDir, message) {
  childProcess.execFileSync('git', [
    '-c', 'user.name=loop-test', '-c', 'user.email=loop-test@localhost', '-c', 'commit.gpgsign=false',
    'add', '-A',
  ], { cwd: packetDir, stdio: 'ignore' });
  childProcess.execFileSync('git', [
    '-c', 'user.name=loop-test', '-c', 'user.email=loop-test@localhost', '-c', 'commit.gpgsign=false',
    'commit', '--no-verify', '-q', '-m', message,
  ], { cwd: packetDir, stdio: 'ignore' });
}

test('an isolated baseline runs before the copy so its own write is not live drift', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'node score.cjs'],
  ], { extraLines: ['isolate: inspect'] });
  // The verify writes beside itself, so a baseline run taken after the copy's
  // fingerprint would look like a live edit and refuse an honest pass.
  fs.writeFileSync(path.join(packetDir, 'score.cjs'), [
    "const fs = require('node:fs');",
    "fs.writeFileSync('verify-runs.txt', 'ran\\n');",
    "process.exit(fs.existsSync('made.txt') ? 0 : 1);",
  ].join('\n') + '\n', 'utf8');

  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  const stateRows = readStateRows(packetDir);
  assert.deepEqual(stateRows.map((stateRow) => stateRow.kind), ['baseline', 'started']);
  assert.equal(stateRows[0].verify.exit, 1);
  assert.equal(fs.existsSync(path.join(startRow.workspace.path, 'verify-runs.txt')), true);

  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.deepEqual(row.workspace.files, ['made.txt']);
  assert.equal(fs.readFileSync(path.join(packetDir, 'made.txt'), 'utf8'), 'from the copy\n');
});

test('an isolated pass applies a change the copy committed', (t) => {
  const packetDir = isolatedListPacket(t);
  fs.writeFileSync(path.join(packetDir, 'a.txt'), 'old a\n', 'utf8');
  commitAll(packetDir, 'live base');
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  const copy = startRow.workspace.path;
  fs.writeFileSync(path.join(copy, 'a.txt'), 'new a\n', 'utf8');
  commitAll(copy, 'the executor committed its edit');
  fs.writeFileSync(path.join(copy, 'made.txt'), 'from the copy\n', 'utf8');

  // The diff is read against the copy's base commit, so an edit the executor
  // committed in the copy is still part of what gets applied.
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.workspace.files, ['a.txt', 'made.txt']);
  assert.equal(fs.readFileSync(path.join(packetDir, 'a.txt'), 'utf8'), 'new a\n');
  assert.equal(fs.readFileSync(path.join(packetDir, 'made.txt'), 'utf8'), 'from the copy\n');
});

test('an isolated pass applies a tracked file the copy ignores', (t) => {
  const packetDir = isolatedListPacket(t);
  fs.writeFileSync(path.join(packetDir, '.gitignore'), 'ignored.txt\n', 'utf8');
  fs.writeFileSync(path.join(packetDir, 'ignored.txt'), 'old ignored\n', 'utf8');
  childProcess.execFileSync('git', ['add', '-f', '.gitignore', 'ignored.txt'], { cwd: packetDir, stdio: 'ignore' });
  commitAll(packetDir, 'live base');
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  const copy = startRow.workspace.path;
  fs.writeFileSync(path.join(copy, 'ignored.txt'), 'new ignored\n', 'utf8');
  fs.writeFileSync(path.join(copy, 'made.txt'), 'from the copy\n', 'utf8');

  // The live repo tracks a file its own ignore rules match, so the copy has to
  // index that file by force or its edit never enters the diff.
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.workspace.files, ['ignored.txt', 'made.txt']);
  assert.equal(fs.readFileSync(path.join(packetDir, 'ignored.txt'), 'utf8'), 'new ignored\n');
});

test('an isolated pass with no copy change records an empty write set', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -e .git'],
  ], { extraLines: ['isolate: inspect', 'baseline: skip inspect because the verify needs external state'] });
  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect']);
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));

  // An empty patch is not a patch git will take, so the pass is recorded as the
  // empty write set rather than refused with a message about a diff.
  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.deepEqual(row.workspace.files, []);
  assert.equal(row.workspace.diff_sha256, crypto.createHash('sha256').update('').digest('hex'));
  assert.equal(fs.existsSync(startRow.workspace.path), false);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('an isolated start in a packet outside the project root lists its files', (t) => {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-project-'));
  t.after(() => fs.rmSync(projectRoot, { recursive: true, force: true }));
  childProcess.execFileSync('git', ['init', '-q'], { cwd: projectRoot, stdio: 'ignore' });
  fs.writeFileSync(path.join(projectRoot, 'probe.txt'), 'in the project\n', 'utf8');
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f made.txt'],
  ], { extraLines: ['isolate: inspect'] }));

  // The packet sits outside the git project the verify runs in, so a pathspec
  // that excludes its own log would climb out of the repository and refuse.
  const started = runCli(['start', '--packet', packetDir, '--item', 'inspect'], { cwd: projectRoot });
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  assert.equal(fs.readFileSync(path.join(startRow.workspace.path, 'probe.txt'), 'utf8'), 'in the project\n');
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: projectRoot });
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.workspace.files, ['made.txt']);
  assert.equal(fs.readFileSync(path.join(projectRoot, 'made.txt'), 'utf8'), 'from the copy\n');
});

test('record without an open workspace refuses', (t) => {
  const packetDir = isolatedListPacket(t);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const noStart = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(noStart.status, 1, noStart.stderr);
  assert.deepEqual(readJsonResult(noStart).errors, ['isolated item inspect has no open workspace; run start first']);
  assert.equal(fs.existsSync(statePath), false);

  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  const closed = runCli(recordArgs(packetDir, 'inspect', 'failed'));
  assert.equal(closed.status, 0, closed.stderr);
  const closedState = fs.readFileSync(statePath);
  const spent = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(spent.status, 1, spent.stderr);
  assert.deepEqual(readJsonResult(spent).errors, ['isolated item inspect has no open workspace; run start first']);
  assert.deepEqual(fs.readFileSync(statePath), closedState);

  const restarted = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(restarted.workspace.path, { recursive: true, force: true }));
  const restartedState = fs.readFileSync(statePath);
  fs.rmSync(restarted.workspace.path, { recursive: true, force: true });
  const gone = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(gone.status, 1, gone.stderr);
  assert.deepEqual(readJsonResult(gone).errors, ['isolated item inspect has no open workspace; run start first']);
  assert.deepEqual(fs.readFileSync(statePath), restartedState);
});

test('an unscoped isolated pass applies its diff when the packet is the git root', (t) => {
  const packetDir = isolatedListPacket(t);
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  assert.equal(fs.existsSync(path.join(startRow.workspace.path, 'loop-state.jsonl')), false);
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.deepEqual(row.workspace.files, ['made.txt']);
  assert.equal(fs.readFileSync(path.join(packetDir, 'made.txt'), 'utf8'), 'from the copy\n');
  assert.equal(fs.existsSync(startRow.workspace.path), false);
});

test('an unscoped isolated pass applies its diff when the packet is in a subdirectory', (t) => {
  const { root, packetDir } = nestedPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f made.txt'],
  ], { extraLines: ['isolate: inspect'] });
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  // Both runner-owned paths sit below the packet, so the copy taken from the
  // project root must leave them out through their path relative to that root.
  fs.mkdirSync(path.join(packetDir, '.loop-pinned'));
  fs.writeFileSync(path.join(packetDir, '.loop-pinned', 'store.txt'), 'runner owned\n', 'utf8');
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  assert.equal(fs.existsSync(path.join(startRow.workspace.path, 'specs', 'probe', 'loop-state.jsonl')), false);
  assert.equal(fs.existsSync(path.join(startRow.workspace.path, 'specs', 'probe', '.loop-pinned')), false);
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.deepEqual(row.workspace.files, ['made.txt']);
  assert.equal(fs.readFileSync(path.join(root, 'made.txt'), 'utf8'), 'from the copy\n');
  assert.equal(fs.existsSync(startRow.workspace.path), false);
});

test('an applied isolated pass is not stale', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'yes', 'the change passes its verify', 'test -f made.txt'],
  ], { extraLines: ['isolate: inspect', 'scope: inspect made.txt'] });
  assert.equal(runCli(['next', '--packet', packetDir]).status, 0);
  const startRow = readJsonResult(runCli(['start', '--packet', packetDir, '--item', 'inspect']));
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  fs.writeFileSync(path.join(startRow.workspace.path, 'made.txt'), 'from the copy\n', 'utf8');

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.tree.scope_sha256.length, 64);
  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.deepEqual(status.stale, []);
  assert.equal(status.items_done, 1);
  assert.deepEqual(readStateRows(packetDir).map((stateRow) => stateRow.status).filter(Boolean), ['baseline', 'verified']);
});

test('a plain item verify still runs in the project root', (t) => {
  const { root, packetDir } = nestedPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'pwd'],
  ]);

  const recorded = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: packetDir });
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.verify.cmd, 'pwd');
  assert.equal(row.verify.output_tail, fs.realpathSync(root));
});

test('the SKILL.md self-improvement example passes check', (t) => {
  const skillLines = fs.readFileSync(path.join(__dirname, '..', '..', 'SKILL.md'), 'utf8').split('\n');
  const headingIndex = skillLines.findIndex((line) => line.trim() === '### Self-Improvement Loops');
  assert.notEqual(headingIndex, -1, 'SKILL.md has no Self-Improvement Loops heading');
  const fenceStart = skillLines.findIndex((line, index) => index > headingIndex && line.startsWith('```'));
  assert.notEqual(fenceStart, -1, 'the Self-Improvement Loops section has no example fence');
  const fenceEnd = skillLines.findIndex((line, index) => index > fenceStart && line.trim() === '```');
  assert.notEqual(fenceEnd, -1, 'the example fence is not closed');
  const loopText = skillLines.slice(fenceStart + 1, fenceEnd).join('\n') + '\n';

  const protectedLine = loopText.split('\n').find((line) => line.startsWith('protected:'));
  assert.ok(protectedLine, 'the example loop has no protected line');
  const protectedPaths = protectedLine.slice('protected:'.length).split(',').map((value) => value.trim()).filter(Boolean);
  assert.ok(protectedPaths.includes('grade/held-out.jsonl'), 'the example protects the held-out set it scores on');
  assert.ok(protectedPaths.includes('grade/score.cjs'), 'the example protects the scorer it grades with');

  const improveRow = loopText.split('\n').find((line) => line.startsWith('| improve |'));
  assert.ok(improveRow, 'the example loop has no improve row');
  assert.ok(improveRow.includes('--set held-out'), 'the improve row is graded on the held-out set');

  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), loopText, { git: true });
  for (const relativePath of protectedPaths) {
    const filePath = path.join(packetDir, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, '{}\n', 'utf8');
  }

  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readJsonResult(result).ok, true);
});

test('the verify timeout can be raised by the environment up to a fixed ceiling', (t) => {
  const { verifyTimeoutMs } = require('../loop.cjs');
  const saved = process.env.LOOP_VERIFY_TIMEOUT_MS;
  t.after(() => {
    if (saved === undefined) delete process.env.LOOP_VERIFY_TIMEOUT_MS;
    else process.env.LOOP_VERIFY_TIMEOUT_MS = saved;
  });
  const cases = [
    [undefined, 120000],
    ['300', 300],
    ['600000', 600000],
    ['1800000', 1800000],
    ['1800001', 1800000],
    ['0', 120000],
    ['-5', 120000],
    ['1.5', 120000],
    ['soon', 120000],
  ];
  for (const [value, expected] of cases) {
    if (value === undefined) delete process.env.LOOP_VERIFY_TIMEOUT_MS;
    else process.env.LOOP_VERIFY_TIMEOUT_MS = value;
    assert.equal(verifyTimeoutMs(), expected, 'LOOP_VERIFY_TIMEOUT_MS=' + value);
  }
});

// ───────────────────────────────────────────────────────────────────
// BOARD REFRESH
// ───────────────────────────────────────────────────────────────────

// A copy of the runner beside a fake board generator, because the runner
// finds board.cjs relative to its own directory. The copy is made once and
// shared by the cases below, and the fake generator beside it is rewritten
// per case, so the real generator is never touched.
let boardTree = null;

function boardRunnerTree() {
  if (boardTree !== null) return boardTree;
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-board-tree-'));
  process.on('exit', () => fs.rmSync(home, { recursive: true, force: true }));
  const skills = path.join(home, 'skills');
  const source = path.resolve(__dirname, '..', '..', '..');
  for (const dir of ['deep-loop/scripts', 'runtime/scripts']) {
    fs.cpSync(path.join(source, dir), path.join(skills, 'system-deep-loop', dir), {
      recursive: true,
      filter: (entry) => !entry.includes('node_modules') && !entry.split(path.sep).includes('tests'),
    });
  }
  boardTree = {
    home,
    script: path.join(skills, 'system-deep-loop', 'deep-loop', 'scripts', 'loop.cjs'),
    board: path.join(skills, 'sk-design', 'sk-design-loop-artifact', 'scripts', 'board.cjs'),
  };
  return boardTree;
}

// The fake generator records its arguments in the marker file and then
// behaves the way the case baked in.
function writeFakeBoard(tree, markerPath, behavior) {
  fs.mkdirSync(path.dirname(tree.board), { recursive: true });
  const record = 'require(\'fs\').appendFileSync(' + JSON.stringify(markerPath)
    + ', process.argv.slice(2).join(\' \') + \'\\n\');\n';
  fs.writeFileSync(tree.board, '\'use strict\';\n' + record + behavior, 'utf8');
}

// A repository with one loop packet under a folder named specs, so the board
// walk has the folder it stops at. The item verifies when its file under
// done/ exists at the repository root.
function makeBoardRepo(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-board-repo-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  childProcess.execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
  const packetDir = path.join(root, 'specs', 'area', 'packet');
  fs.mkdirSync(packetDir, { recursive: true });
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['one', '', 'local agent', 'yes', 'the file one exists', options.verify || 'test -f done/one'],
  ], { extraLines: ['final verify: test -f done/one', ...(options.extraLines || [])] }), 'utf8');
  if (options.boardAnswer !== undefined) {
    const boardDir = options.boardAt === 'packet' ? packetDir : path.join(root, 'specs');
    fs.writeFileSync(path.join(boardDir, 'board.json'), JSON.stringify({
      answer: options.boardAnswer,
      at: '2027-01-01T00:00:00.000Z',
      url: null,
      include: [],
      track: false,
      theme: {},
    }) + '\n', 'utf8');
  }
  return { root, packetDir };
}

// The deadline is the test's own, never the board's, so a runner that waits on
// the board past its limit fails here instead of hanging the suite.
function runCopied(tree, root, args, extraEnv = {}, timeoutMs = 60000) {
  return childProcess.spawnSync(process.execPath, [tree.script, ...args], {
    encoding: 'utf8',
    cwd: root,
    timeout: timeoutMs,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: path.join(root, '.git', 'run-index.jsonl'), ...extraEnv },
  });
}

// Two runs on different repositories agree once what each run invents is
// normalized away: its paths, its times, its durations and the digests that
// hash those.
function cleanRun(text, root) {
  return text
    .split(root).join('REPO')
    .split(fs.realpathSync(root)).join('REPO')
    .replace(/"worktree":"[^"]*"/g, '"worktree":"W"')
    .replace(/"\w+_ms":\d+/g, '"ms":0')
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'T')
    .replace(/"(head|scope_sha256|supersedes_sha256|live_fingerprint|diff_sha256)":"[0-9a-f]+"/g, '"$1":"H"');
}

// How many times the fake generator has been called so far.
function markerCallCount(markerPath) {
  if (!fs.existsSync(markerPath)) return 0;
  return fs.readFileSync(markerPath, 'utf8').split('\n').filter((line) => line.length > 0).length;
}

// A fake generator that also rebuilds a page, the way a real build changes the
// board's own files in the live tree. The page stands in the packet, and its
// content moves with every call, so a fingerprint that counts board files moves with it.
function writePageBoard(tree, markerPath) {
  const behavior = [
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const dir = process.argv[process.argv.indexOf('--packet') + 1];",
    "const seen = fs.readFileSync(" + JSON.stringify(markerPath) + ", 'utf8').split('\\n').filter((line) => line.length > 0).length;",
    "fs.writeFileSync(path.join(dir, 'board.html'), 'build ' + seen + '\\n');",
  ].join('\n') + '\n';
  writeFakeBoard(tree, markerPath, behavior);
}

// A synced pause, so a test can wait for a killed process to be reaped.
function pauseMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// A process the board left behind must be gone once the refresh returned. The
// kill is asynchronous, so the check waits out a short deadline.
function assertPidEnds(pid, label) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      return;
    }
    pauseMs(50);
  }
  assert.fail(label + ': process ' + pid + ' is still alive');
}

test('the runner refreshes the board after each row it writes and starts nothing without a board', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called.txt');
  writeFakeBoard(tree, marker, '');

  const sequence = (repo) => {
    const steps = [];
    const go = (...args) => {
      const result = runCopied(tree, repo.root, [...args, '--packet', repo.packetDir]);
      steps.push({ command: args.join(' '), code: result.status, out: cleanRun(result.stdout, repo.root), err: result.stderr, calls: markerCallCount(marker) });
      return result;
    };
    go('rebind', '--no-review');
    go('next');
    go('start', '--item', 'one', '--owner', 'x');
    fs.mkdirSync(path.join(repo.root, 'done'), { recursive: true });
    fs.writeFileSync(path.join(repo.root, 'done', 'one'), '1\n', 'utf8');
    go('record', '--item', 'one', '--run');
    go('next');
    go('status');
    const lines = fs.readFileSync(path.join(repo.packetDir, 'loop-state.jsonl'), 'utf8').split('\n');
    const verifiedLine = lines.findIndex((line) => line.includes('"status":"verified"')) + 1;
    go('rollback', '--line', String(verifiedLine), '--reason', 'taken back');
    go('record', '--item', 'nothing', '--run');
    return { steps, log: cleanRun(fs.readFileSync(path.join(repo.packetDir, 'loop-state.jsonl'), 'utf8'), repo.root) };
  };

  const plainRepo = makeBoardRepo(t, {});
  const plain = sequence(plainRepo);
  assert.equal(fs.existsSync(marker), false, 'no board.json means no call');

  const boardedRepo = makeBoardRepo(t, { boardAnswer: 'local' });
  const boarded = sequence(boardedRepo);

  assert.deepEqual(boarded.steps.map((step) => step.code), plain.steps.map((step) => step.code), 'exit codes');
  assert.deepEqual(boarded.steps.map((step) => step.out), plain.steps.map((step) => step.out), 'stdout lines');
  assert.equal(boarded.log, plain.log, 'state log');
  for (const step of boarded.steps) {
    assert.equal(step.err.includes('loop: board not refreshed:'), false, step.command + ' stderr: ' + step.err);
  }

  // The call count is asserted after each command, so a refresh dropped from a
  // command that writes a row, or added to one that writes none, cannot pass.
  // rebind, a next without a final row, status and a refused record call nothing.
  assert.deepEqual(plain.steps.map((step) => step.calls), [0, 0, 0, 0, 0, 0, 0, 0], 'no board means no call after any command');
  assert.deepEqual(
    boarded.steps.map((step) => step.calls),
    [0, 0, 1, 2, 3, 3, 4, 4],
    'one build call per written row, counted after each command: ' + boarded.steps.map((step) => step.command + '=' + step.calls).join(', '),
  );

  // One build call after start, after record, after the final verify of next
  // and after rollback.
  const calls = fs.readFileSync(marker, 'utf8').trim().split('\n');
  assert.deepEqual(calls, [
    'build --packet ' + boardedRepo.packetDir,
    'build --packet ' + boardedRepo.packetDir,
    'build --packet ' + boardedRepo.packetDir,
    'build --packet ' + boardedRepo.packetDir,
  ]);
});

test('a board answer of none and a missing board.json both start no build', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-none.txt');
  writeFakeBoard(tree, marker, '');

  const noneRepo = makeBoardRepo(t, { boardAnswer: 'none', boardAt: 'packet' });
  let result = runCopied(tree, noneRepo.root, ['rebind', '--no-review', '--packet', noneRepo.packetDir]);
  assert.equal(result.status, 0, result.stderr);
  result = runCopied(tree, noneRepo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', noneRepo.packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(marker), false, 'the answer none starts nothing');

  const plainRepo = makeBoardRepo(t, {});
  result = runCopied(tree, plainRepo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', plainRepo.packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(marker), false, 'no board.json starts nothing');
});

test('a board that crashes, prints or hangs changes no exit code, output or state', (t) => {
  const tree = boardRunnerTree();
  const behaviors = [
    ['crashes', 'throw new Error(\'boom\');\n'],
    ['prints and exits 3', 'console.log(\'{"ok":false}\');\nconsole.error(\'x\'.repeat(200000));\nprocess.exit(3);\n'],
    ['hangs', 'setInterval(() => {}, 1000);\n'],
  ];
  for (const [name, behavior] of behaviors) {
    const marker = path.join(tree.home, 'called-' + name.replace(/[^a-z]+/g, '-') + '.txt');
    writeFakeBoard(tree, marker, behavior);
    const extraEnv = name === 'hangs' ? { LOOP_BOARD_TIMEOUT_MS: '400' } : {};

    const sequence = (repo) => {
      const steps = [];
      const go = (...args) => {
        const result = runCopied(tree, repo.root, [...args, '--packet', repo.packetDir], extraEnv);
        steps.push({ command: args[0], code: result.status, out: cleanRun(result.stdout, repo.root), err: result.stderr });
        return result;
      };
      go('rebind', '--no-review');
      go('next');
      go('start', '--item', 'one', '--owner', 'x');
      fs.mkdirSync(path.join(repo.root, 'done'), { recursive: true });
      fs.writeFileSync(path.join(repo.root, 'done', 'one'), '1\n', 'utf8');
      go('record', '--item', 'one', '--run');
      return { steps, log: cleanRun(fs.readFileSync(path.join(repo.packetDir, 'loop-state.jsonl'), 'utf8'), repo.root) };
    };

    const plainRepo = makeBoardRepo(t, {});
    const plain = sequence(plainRepo);
    assert.equal(fs.existsSync(marker), false, name + ': no board means no call');

    const boardedRepo = makeBoardRepo(t, { boardAnswer: 'local' });
    const startedAt = Date.now();
    const boarded = sequence(boardedRepo);
    const elapsedMs = Date.now() - startedAt;

    assert.deepEqual(boarded.steps.map((step) => step.code), plain.steps.map((step) => step.code), name + ': exit codes');
    assert.deepEqual(boarded.steps.map((step) => step.out), plain.steps.map((step) => step.out), name + ': stdout');
    assert.equal(boarded.log, plain.log, name + ': state log');
    assert.equal(fs.existsSync(marker), true, name + ': the board was called');
    const calls = fs.readFileSync(marker, 'utf8').trim().split('\n');
    assert.deepEqual(calls, [
      'build --packet ' + boardedRepo.packetDir,
      'build --packet ' + boardedRepo.packetDir,
    ], name + ': one build call per written row');

    const warnings = boarded.steps.flatMap((step) => step.err.split('\n'))
      .filter((line) => line.startsWith('loop: board not refreshed:'));
    assert.equal(warnings.length, 2, name + ': one stderr line per failed call');
    for (const line of warnings) {
      assert.ok(line.length <= 300, name + ': the line is at most 300 characters');
    }
    if (name === 'prints and exits 3') {
      assert.ok(warnings[0].startsWith('loop: board not refreshed: the build exited 3: xxx'), name + ': the line says why');
    }
    if (name === 'hangs') {
      assert.ok(elapsedMs < 20000, name + ': the loop did not wait on the board, took ' + elapsedMs + ' ms');
    }
  }
});

test('every written form of record refreshes the board once', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-forms.txt');
  writeFakeBoard(tree, marker, '');
  const forms = [
    ['a verified run', (repo, go) => {
      fs.mkdirSync(path.join(repo.root, 'done'), { recursive: true });
      fs.writeFileSync(path.join(repo.root, 'done', 'one'), '1\n', 'utf8');
      return go('record', '--item', 'one', '--run');
    }],
    ['a failed run', (repo, go) => go('record', '--item', 'one', '--run')],
    ['an explicitly failed record', (repo, go) => go('record', '--item', 'one', '--status', 'failed')],
    ['a repaired record', (repo, go) => go('record', '--item', 'one', '--status', 'repaired',
      '--old-cmd', 'test -f done/old', '--reason', 'the old check read the wrong file', '--new-cmd', 'test -f done/one')],
  ];
  for (const [name, record] of forms) {
    const repo = makeBoardRepo(t, { boardAnswer: 'local' });
    const go = (...args) => runCopied(tree, repo.root, [...args, '--packet', repo.packetDir]);
    assert.equal(go('rebind', '--no-review').status, 0, name + ': rebind');
    assert.equal(go('next').status, 0, name + ': next');
    const before = markerCallCount(marker);
    const result = record(repo, go);
    assert.equal(result.status, 0, name + ': ' + result.stderr);
    assert.equal(markerCallCount(marker), before + 1, name + ': one refresh for the written row');
    const rows = fs.readFileSync(path.join(repo.packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.equal(rows[rows.length - 1].item, 'one', name + ': the row was written');
  }
});

test('a board that ignores SIGTERM ends at the time limit under an independent deadline', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-sigterm.txt');
  writeFakeBoard(tree, marker, "process.on('SIGTERM', () => {});\nsetInterval(() => {}, 1000);\n");
  const repo = makeBoardRepo(t, { boardAnswer: 'local' });
  const startedAt = Date.now();
  const result = runCopied(tree, repo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', repo.packetDir], { LOOP_BOARD_TIMEOUT_MS: '400' }, 15000);
  const elapsedMs = Date.now() - startedAt;
  assert.equal(result.error, undefined, 'the outer deadline was reached: ' + (result.error && result.error.message));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(elapsedMs < 15000, 'the loop returned in ' + elapsedMs + ' ms');
  assert.match(result.stderr, /loop: board not refreshed: the build took more than 400 ms/);
  assert.equal(markerCallCount(marker), 1);
});

test('a board that kills itself leaves no child of its group running', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-selfkill.txt');
  const pidFile = path.join(tree.home, 'selfkill-child.pid');
  writeFakeBoard(tree, marker, [
    "const cp = require('node:child_process');",
    "const child = cp.spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
    "require('node:fs').writeFileSync(" + JSON.stringify(pidFile) + ', String(child.pid));',
    "process.kill(process.pid, 'SIGKILL');",
  ].join('\n') + '\n');
  const repo = makeBoardRepo(t, { boardAnswer: 'local' });
  const result = runCopied(tree, repo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', repo.packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /loop: board not refreshed: the build was killed by SIGKILL/);
  assert.equal(markerCallCount(marker), 1);
  const childPid = Number(fs.readFileSync(pidFile, 'utf8'));
  t.after(() => { try { process.kill(childPid, 'SIGKILL'); } catch (error) {} });
  assertPidEnds(childPid, 'the child the board left behind');
});

test('a board that prints beyond the buffer warns and leaves no child running', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-overflow.txt');
  const pidFile = path.join(tree.home, 'overflow-child.pid');
  writeFakeBoard(tree, marker, [
    "const cp = require('node:child_process');",
    "const child = cp.spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
    "require('node:fs').writeFileSync(" + JSON.stringify(pidFile) + ', String(child.pid));',
    "console.error('x'.repeat(2 * 1024 * 1024));",
  ].join('\n') + '\n');
  const repo = makeBoardRepo(t, { boardAnswer: 'local' });
  const result = runCopied(tree, repo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', repo.packetDir]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /loop: board not refreshed: the build printed too much/);
  const childPid = Number(fs.readFileSync(pidFile, 'utf8'));
  t.after(() => { try { process.kill(childPid, 'SIGKILL'); } catch (error) {} });
  assertPidEnds(childPid, 'the child the overflowing board left behind');
});

test('a board.json that is not a regular file neither blocks nor owns the board', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-fifo.txt');
  writeFakeBoard(tree, marker, '');

  // A FIFO with no writer blocks a read forever, so discovery must not read it.
  const fifoRepo = makeBoardRepo(t, {});
  childProcess.execFileSync('mkfifo', [path.join(fifoRepo.packetDir, 'board.json')]);
  const hung = runCopied(tree, fifoRepo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', fifoRepo.packetDir], {}, 15000);
  assert.equal(hung.error, undefined, 'the FIFO blocked the loop: ' + (hung.error && hung.error.message));
  assert.equal(hung.status, 0, hung.stderr);
  assert.equal(markerCallCount(marker), 0, 'a FIFO is not a board.json');

  // A real board.json further up is still found past the FIFO.
  const shadowRepo = makeBoardRepo(t, { boardAnswer: 'local' });
  childProcess.execFileSync('mkfifo', [path.join(shadowRepo.packetDir, 'board.json')]);
  const found = runCopied(tree, shadowRepo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', shadowRepo.packetDir], {}, 15000);
  assert.equal(found.error, undefined, 'the FIFO blocked the loop: ' + (found.error && found.error.message));
  assert.equal(found.status, 0, found.stderr);
  assert.equal(markerCallCount(marker), 1, 'the walk passes a non-regular board.json');
});

test('a closed stderr reader does not change the exit code when the board warns', async (t) => {
  const tree = boardRunnerTree();
  // No generator beside the runner, so the refresh warns that board.cjs is missing.
  fs.rmSync(tree.board, { force: true });

  const plainRepo = makeBoardRepo(t, {});
  const plain = runCopied(tree, plainRepo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', plainRepo.packetDir]);
  assert.equal(plain.status, 0, plain.stderr);

  const boardRepo = makeBoardRepo(t, { boardAnswer: 'local' });
  const child = childProcess.spawn(process.execPath, [tree.script, 'start', '--item', 'one', '--owner', 'x', '--packet', boardRepo.packetDir], {
    cwd: boardRepo.root,
    env: { ...process.env, DEEP_LOOP_RUN_INDEX: path.join(boardRepo.root, '.git', 'run-index.jsonl') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // The reader closes before the runner can write its warning.
  child.stderr.destroy();
  let out = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  const code = await Promise.race([
    new Promise((resolve) => child.on('close', resolve)),
    new Promise((resolve) => setTimeout(() => { child.kill('SIGKILL'); resolve('deadline'); }, 20000)),
  ]);
  assert.notEqual(code, 'deadline', 'the runner did not exit');
  assert.equal(code, 0, 'the warning must not change the exit code');
  assert.equal(cleanRun(out, boardRepo.root), cleanRun(plain.stdout, plainRepo.root), 'the printed line is unchanged');
});

test('a packet reached through a symlink finds the board of its real folder', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-symlink.txt');
  writeFakeBoard(tree, marker, '');
  const repo = makeBoardRepo(t, { boardAnswer: 'local' });
  const aliasDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-board-alias-'));
  t.after(() => fs.rmSync(aliasDir, { recursive: true, force: true }));
  const alias = path.join(aliasDir, 'packet');
  fs.symlinkSync(repo.packetDir, alias);
  const result = runCopied(tree, repo.root, ['start', '--item', 'one', '--owner', 'x', '--packet', alias]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(markerCallCount(marker), 1, 'the board above the real packet is found');
  assert.match(fs.readFileSync(marker, 'utf8'), /build --packet /);
});

test('a verified item whose scope holds the board pages stays verified after a refresh', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-scope.txt');
  writePageBoard(tree, marker);
  const repo = makeBoardRepo(t, { boardAnswer: 'local', extraLines: ['scope: one specs'] });
  const go = (...args) => runCopied(tree, repo.root, [...args, '--packet', repo.packetDir]);

  assert.equal(go('rebind', '--no-review').status, 0);
  assert.equal(go('next').status, 0);
  assert.equal(markerCallCount(marker), 0);
  const started = go('start', '--item', 'one', '--owner', 'x');
  assert.equal(started.status, 0, started.stderr);
  assert.equal(markerCallCount(marker), 1);
  fs.mkdirSync(path.join(repo.root, 'done'), { recursive: true });
  fs.writeFileSync(path.join(repo.root, 'done', 'one'), '1\n', 'utf8');
  const recorded = go('record', '--item', 'one', '--run');
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.match(row.tree.scope_sha256, /^[a-f0-9]{64}$/);
  assert.equal(markerCallCount(marker), 2);

  // The refresh rebuilt the page, and the verified item must not read stale.
  const page = path.join(repo.packetDir, 'board.html');
  assert.equal(fs.readFileSync(page, 'utf8'), 'build 2\n');
  const status = go('status');
  assert.equal(status.status, 0, status.stderr);
  assert.deepEqual(readJsonResult(status).stale, []);
});

test('an isolated item records after a refresh rebuilt the board pages', (t) => {
  const tree = boardRunnerTree();
  const marker = path.join(tree.home, 'called-isolate.txt');
  writePageBoard(tree, marker);
  // The copy never carries the runner's own log, so this verify passes inside
  // the copy and fails on the live tree, which keeps the baseline honest.
  const repo = makeBoardRepo(t, {
    boardAnswer: 'local',
    verify: 'test ! -f specs/area/packet/loop-state.jsonl',
    extraLines: ['isolate: one'],
  });
  const go = (...args) => runCopied(tree, repo.root, [...args, '--packet', repo.packetDir]);

  assert.equal(go('rebind', '--no-review').status, 0);
  assert.equal(go('next').status, 0);
  const started = go('start', '--item', 'one', '--owner', 'x');
  assert.equal(started.status, 0, started.stderr);
  const startRow = readJsonResult(started);
  t.after(() => fs.rmSync(startRow.workspace.path, { recursive: true, force: true }));
  assert.equal(markerCallCount(marker), 1);

  const recorded = go('record', '--item', 'one', '--run');
  assert.equal(recorded.status, 0, recorded.stderr);
  const row = readJsonResult(recorded);
  assert.equal(row.status, 'verified');
  assert.equal(row.workspace.applied, true);
  assert.equal(markerCallCount(marker), 2);
});
