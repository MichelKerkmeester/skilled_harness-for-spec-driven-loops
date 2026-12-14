// ───────────────────────────────────────────────────────────────────
// MODULE: Skilled Loop Wrapper Tests: Claims And Goal Packets
// ───────────────────────────────────────────────────────────────────
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { manualClaimCommand } = require('../lib/relaunch-core.cjs');
const {
  CLI_PATH, SEED, SPEC_FOLDER, SPEC_FOLDER_SUFFIX, OPEN_NOTE,
  expectedClaudeManualCommand, createSandbox, handoffsDirectory, installRuntimeStub,
  writeSpecFolderNote, runWrapper, handOverLines, installSkilledLoopCommand, runManualCommand,
  withManualTemplate, installWithdrawBeforeConsumeStub, installFailingHandOverStub, readRecords,
  readLog,
} = require('./skilled-loop-wrapper-harness.cjs');

const GOAL_PACKET = SPEC_FOLDER;
const GOAL_TEXT = '# Goal: Session handover loop\n\nKeep the hand-over goal active.\n\n- [ ] Continue the hand-over.';
const GOAL_SLICE = GOAL_TEXT;
const BUDGET_MANIFEST = path.join(
  '.skilled', 'skills', 'system-spec-kit', 'templates', 'spec-kit-docs.json',
);

function writeGoalNote(sandbox, handoffPath) {
  const packetDirectory = path.join(sandbox.repoRoot, GOAL_PACKET);
  fs.mkdirSync(packetDirectory, { recursive: true });
  fs.writeFileSync(path.join(packetDirectory, 'goal.md'), GOAL_TEXT);
  const manifestPath = path.join(sandbox.repoRoot, BUDGET_MANIFEST);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify({ goalDurableBudget: { errorChars: 4000 } }));
  fs.writeFileSync(
    handoffPath,
    `---\nstatus: open\nspec_folder: ${SPEC_FOLDER}\ngoal_packet: ${GOAL_PACKET}\n---\n`,
  );
}

function claimSeedFor(handoffPath) {
  return `${SEED} ${handoffPath} | Spec folder: ${SPEC_FOLDER}${SPEC_FOLDER_SUFFIX}`;
}

function warningLines(result) {
  return result.stderr.split(/\r?\n/).filter((line) => line.startsWith('warning:'));
}

test('wrapper template and core command escape a special handoff path identically', (t) => {
  const sandbox = createSandbox(t);
  const handoffPath = path.join(sandbox.root, 'handoff-! space $ "quoted".md');
  fs.writeFileSync(handoffPath, OPEN_NOTE);
  const { recordPath } = installRuntimeStub(sandbox, {
    markers: '1',
    PENDING_ON_INVOCATION: '1',
    STUB_EXIT_CODES: '7',
    HANDOFF_PATH: handoffPath,
  });
  const result = runWrapper(sandbox, [
    'claude', '--model', 'claude-model', '--name', 'claude session', 'initial prompt',
  ]);
  const manualCommand = result.stdout
    .split('\n')
    .find((line) => line.startsWith('skilled-loop '));
  const template = readRecords(recordPath)[0].env.SKILLED_LOOP_MANUAL_TEMPLATE;

  assert.equal(result.status, 7, result.stderr);
  assert.equal(template.split('@@HANDOFF@@').length - 1, 1);
  withManualTemplate(template, () => {
    assert.equal(manualClaimCommand('claude', handoffPath), manualCommand);
  });
});

// The core fills a template only when it holds exactly one placeholder, so a carried
// value holding the token must surface as an error instead of a quietly plainer command.
for (const { label, runtime, runtimeArguments, value, exitCodes, status } of [
  {
    label: 'a Claude model',
    runtime: 'claude',
    runtimeArguments: ['--model', 'model-@@HANDOFF@@'],
    value: 'model-@@HANDOFF@@',
    exitCodes: '0',
    status: 1,
  },
  {
    label: 'a Claude name',
    runtime: 'claude',
    runtimeArguments: ['--name', 'name @@HANDOFF@@'],
    value: 'name @@HANDOFF@@',
    exitCodes: '7',
    status: 7,
  },
  {
    label: 'a Pi provider',
    runtime: 'pi',
    runtimeArguments: ['--provider', 'provider-@@HANDOFF@@'],
    value: 'provider-@@HANDOFF@@',
    exitCodes: '0',
    status: 1,
  },
]) {
  test(`wrapper reports an unusable manual template when ${label} holds the placeholder`, (t) => {
    const sandbox = createSandbox(t);
    const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
      markers: '1',
      PENDING_ON_INVOCATION: '1',
      STUB_EXIT_CODES: exitCodes,
    });

    const result = runWrapper(sandbox, [runtime, ...runtimeArguments]);
    const plainCommand = withManualTemplate('', () => manualClaimCommand(runtime, handoffPath));

    assert.equal(result.status, status, result.stderr);
    assert.equal(readRecords(recordPath).length, 1);
    assert.deepEqual(
      result.stdout.split('\n').filter((line) => line.startsWith('skilled-loop ')),
      [plainCommand],
    );
    const errorLine = result.stderr.split('\n').find((line) => line.startsWith('error: '));
    assert.ok(errorLine, result.stderr);
    assert.ok(errorLine.includes(value), errorLine);
  });
}

// The manual command is the result an operator copies, so the wrapper and the CLI print
// it on stdout and keep stderr for diagnostics.
test('wrapper and CLI both print the manual command on stdout', (t) => {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    markers: '1',
    PENDING_ON_INVOCATION: '1',
    STUB_EXIT_CODES: '7',
  });

  const result = runWrapper(sandbox, ['claude', '--model', 'claude-model', 'initial prompt']);
  const template = readRecords(recordPath)[0].env.SKILLED_LOOP_MANUAL_TEMPLATE;

  assert.equal(result.status, 7, result.stderr);
  assert.deepEqual(
    result.stdout.split('\n').filter((line) => line.startsWith('skilled-loop ')),
    [withManualTemplate(template, () => manualClaimCommand('claude', handoffPath))],
  );
  assert.equal(result.stderr.split('\n').some((line) => line.startsWith('skilled-loop ')), false);

  const handoffDirectory = path.join(
    sandbox.repoRoot, '.skilled', 'skills', '.state', 'session-handover', 'handoffs',
  );
  fs.mkdirSync(handoffDirectory, { recursive: true });
  const notePath = path.join(handoffDirectory, 'stream-note.md');
  fs.writeFileSync(notePath, [
    '---',
    'status: open',
    'session_id: session-stream-0001',
    '---',
    '## Goal',
    'Keep the manual command on one stream.',
    '## Done',
    'The wrapper prints it.',
    '## Remaining work',
    'Nothing.',
    '## In-flight state',
    'No child process is running.',
    'Running workers: none',
    '',
  ].join('\n'));
  const cliResult = spawnSync(process.execPath, [
    CLI_PATH, 'prepare', '--handoff', notePath,
    '--session', 'session-stream-0001', '--runtime', 'claude',
  ], {
    cwd: sandbox.repoRoot,
    env: { ...sandbox.env, SYSTEM_SESSION_HANDOVER_ENABLED: '1' },
    encoding: 'utf8',
    timeout: 12000,
  });

  assert.equal(cliResult.status, 3, cliResult.stderr);
  const cliLines = cliResult.stdout.split('\n').filter((line) => line.startsWith('skilled-loop '));
  assert.equal(cliLines.length, 1, cliResult.stdout);
  assert.ok(cliLines[0].startsWith(`skilled-loop claude "${SEED} `), cliLines[0]);
  assert.equal(
    cliResult.stderr.split('\n').some((line) => line.startsWith('skilled-loop ')),
    false,
  );
});

test('a hop on another runtime keeps its claim seed and gets no claim variable', (t) => {
  for (const runtime of ['pi', 'opencode', 'codex']) {
    const sandbox = createSandbox(t);
    const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
      markers: '1',
      NOTE_DONE_ON_INVOCATION: '2',
    });
    writeGoalNote(sandbox, handoffPath);

    const result = runWrapper(sandbox, [runtime]);

    assert.equal(result.status, 0, `${runtime}: ${result.stderr}`);
    const records = readRecords(recordPath);
    assert.equal(records.length, 2, runtime);
    assert.ok(records[1].args.includes(claimSeedFor(handoffPath)), runtime);
    assert.ok(!records[1].args.some((argument) => argument.startsWith('/goal')), runtime);
    assert.equal(records[1].env.hasClaimSeed, false, runtime);
    assert.deepEqual(warningLines(result), [], runtime);
  }
});

test('the claim variable never leaks from an outer session or into the next hop', (t) => {
  const sandbox = createSandbox(t);
  const nextNote = path.join(sandbox.root, 'next-note.md');
  writeSpecFolderNote(nextNote, GOAL_PACKET);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    markers: '*',
    SESSION_HANDOVER_MAX_HOPS: '2',
    SKILLED_LOOP_CLAIM_SEED: `${SEED} /outer/note.md`,
    NOTE_REWRITE_ON_INVOCATION: '2',
    NOTE_REWRITE_SOURCE: nextNote,
    NOTE_DONE_ON_INVOCATION: '3',
  });
  writeGoalNote(sandbox, handoffPath);

  const result = runWrapper(sandbox, ['claude']);

  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 3);
  assert.equal(records[0].env.hasClaimSeed, false);
  assert.equal(records[1].env.SKILLED_LOOP_CLAIM_SEED, claimSeedFor(handoffPath));
  assert.equal(records[2].env.hasClaimSeed, false);
  assert.ok(records[2].args[0].startsWith(SEED));
});

// ─────────────────────────────────────────────────────────────────────────────
// MANUAL FIRST LAUNCH GOAL BINDING
// ─────────────────────────────────────────────────────────────────────────────

// A manual claim is a first launch with no armed record, so each case records one session.
function runSeededFirstLaunch(t, args, { env = {}, note } = {}) {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    SYSTEM_SESSION_HANDOVER_ENABLED: '1',
    ...env,
  });
  writeGoalNote(sandbox, handoffPath);
  if (note) note(sandbox, handoffPath);
  const seed = claimSeedFor(handoffPath);
  const result = runWrapper(sandbox, args(seed));
  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 1);
  return { record: records[0], seed, result };
}

test('manual first launch with a claim seed exports the note goal packet', (t) => {
  const cases = [
    ['pi', (seed) => ['pi', '--model', 'm1', seed], (seed) => ['--model', 'm1', seed]],
    ['opencode', (seed) => ['opencode', '-m', 'm1', '--prompt', seed],
      (seed) => ['--standalone', '-m', 'm1', '--prompt', seed]],
    ['codex', (seed) => ['codex', '-m', 'm1', seed], (seed) => ['--no-daemon', '-m', 'm1', seed]],
  ];
  for (const [runtime, args, expected] of cases) {
    const { record, seed } = runSeededFirstLaunch(t, args);
    assert.deepEqual(record.args, expected(seed), runtime);
    assert.equal(record.env.SESSION_HANDOVER_GOAL_PACKET, GOAL_PACKET, runtime);
    assert.equal(record.env.hasClaimSeed, false, runtime);
  }
});

test('a seeded Claude first launch starts on the goal command with the seed in place', (t) => {
  const { record, seed, result } = runSeededFirstLaunch(
    t, (claimSeed) => ['claude', '--model', 'opus', claimSeed, '--name', 'Work'],
  );

  assert.deepEqual(record.args, ['--model', 'opus', `/goal ${GOAL_SLICE}`, '--name', 'Work']);
  assert.equal(record.env.SKILLED_LOOP_CLAIM_SEED, seed);
  assert.equal(record.env.SESSION_HANDOVER_GOAL_PACKET, GOAL_PACKET);
  assert.deepEqual(warningLines(result), []);
});

test('a seeded OpenCode first launch finds the seed after the prepended --standalone', (t) => {
  const { record, seed } = runSeededFirstLaunch(
    t, (claimSeed) => ['opencode', '--agent', 'build', '--prompt', claimSeed],
  );

  assert.deepEqual(record.args, ['--standalone', '--agent', 'build', '--prompt', seed]);
  assert.equal(record.env.SESSION_HANDOVER_GOAL_PACKET, GOAL_PACKET);
});

test('a seeded Claude first launch with no slice to send keeps its seed as the prompt', (t) => {
  const { record, seed, result } = runSeededFirstLaunch(
    t, (claimSeed) => ['claude', claimSeed],
    { note: (sandbox) => fs.rmSync(path.join(sandbox.repoRoot, BUDGET_MANIFEST)) },
  );

  assert.deepEqual(record.args, [seed]);
  assert.equal(record.env.SESSION_HANDOVER_GOAL_PACKET, GOAL_PACKET);
  assert.equal(record.env.hasClaimSeed, false);
  assert.equal(warningLines(result).length, 1);
});

test('manual first launch ignores a seed for a claimed or outside note', (t) => {
  const cases = [
    ['claimed note', (sandbox, handoffPath) => fs.writeFileSync(
      handoffPath,
      fs.readFileSync(handoffPath, 'utf8').replace('status: open', 'status: claimed'),
    )],
    ['note outside the repository', (sandbox, handoffPath) => {
      const outside = path.join(sandbox.root, 'outside');
      fs.mkdirSync(outside);
      fs.renameSync(handoffPath, path.join(outside, 'handoff.md'));
      fs.symlinkSync(path.join(outside, 'handoff.md'), handoffPath);
    }],
    ['packet that lost its goal.md', (sandbox) => fs.rmSync(
      path.join(sandbox.repoRoot, GOAL_PACKET, 'goal.md'),
    )],
    ['missing note', (sandbox, handoffPath) => fs.rmSync(handoffPath)],
  ];
  for (const runtime of ['claude']) {
    for (const [label, note] of cases) {
      const { record, seed } = runSeededFirstLaunch(t, (claimSeed) => [runtime, claimSeed], {
        note,
      });
      assert.deepEqual(record.args, [seed], `${runtime}: ${label}`);
      assert.equal(record.env.hasGoalPacket, false, `${runtime}: ${label}`);
      assert.equal(record.env.hasClaimSeed, false, `${runtime}: ${label}`);
    }
  }

  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    SYSTEM_SESSION_HANDOVER_ENABLED: '1',
    SESSION_HANDOVER_GOAL: '0',
  });
  writeGoalNote(sandbox, handoffPath);
  assert.equal(runWrapper(sandbox, ['claude', claimSeedFor(handoffPath)]).status, 0);
  assert.equal(readRecords(recordPath)[0].env.hasGoalPacket, false, 'switch off');

  const outsideNote = path.join(sandbox.root, 'outside-note.md');
  fs.copyFileSync(handoffPath, outsideNote);
  fs.rmSync(recordPath);
  sandbox.env.SESSION_HANDOVER_GOAL = '1';
  assert.equal(runWrapper(sandbox, ['claude', claimSeedFor(outsideNote)]).status, 0);
  const [outsideRecord] = readRecords(recordPath);
  assert.equal(outsideRecord.env.hasGoalPacket, false, 'a path outside the handoffs directory');
  assert.deepEqual(outsideRecord.args, [claimSeedFor(outsideNote)]);
});

// ─────────────────────────────────────────────────────────────────────────────
// GOAL PACKET IN A LINKED WORKTREE
// ─────────────────────────────────────────────────────────────────────────────

function git(cwd, args) {
  const result = spawnSync('git', [
    '-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null',
    ...args,
  ], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}

// The packet and the budget manifest exist only in a real linked worktree, never in the
// repository the wrapper runs from, and the note names that worktree as the goal's root.
function writeWorktreeGoalNote(sandbox, handoffPath) {
  git(sandbox.repoRoot, ['init', '--quiet']);
  git(sandbox.repoRoot, ['commit', '--quiet', '--allow-empty', '--no-verify', '-m', 'init']);
  const added = path.join(sandbox.root, 'wt-goal');
  git(sandbox.repoRoot, ['worktree', 'add', '--quiet', '-b', 'wt-goal', added]);
  const worktree = fs.realpathSync(added);
  fs.mkdirSync(path.join(worktree, GOAL_PACKET), { recursive: true });
  fs.writeFileSync(path.join(worktree, GOAL_PACKET, 'goal.md'), GOAL_TEXT);
  const manifestPath = path.join(worktree, BUDGET_MANIFEST);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify({ goalDurableBudget: { errorChars: 4000 } }));
  fs.writeFileSync(
    handoffPath,
    `---\nstatus: open\nspec_folder: \ngoal_packet: ${GOAL_PACKET}\ngoal_root: ${worktree}\n---\n`,
  );
  return worktree;
}

test('a Claude hop sets the goal of a packet that lives only in a linked worktree', (t) => {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    markers: '1',
    NOTE_DONE_ON_INVOCATION: '2',
  });
  writeWorktreeGoalNote(sandbox, handoffPath);

  const result = runWrapper(sandbox, ['claude', '--model', 'opus', '--name', 'Work']);

  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 2);
  assert.deepEqual(records[1].args, ['--model', 'opus', `/goal ${GOAL_SLICE}`, '--name', 'Work (2)']);
  assert.equal(records[1].env.SKILLED_LOOP_CLAIM_SEED, `${SEED} ${handoffPath}`);
  assert.deepEqual(warningLines(result), []);
});

test('a seeded Claude first launch sets the goal of a packet in a linked worktree', (t) => {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    SYSTEM_SESSION_HANDOVER_ENABLED: '1',
  });
  writeWorktreeGoalNote(sandbox, handoffPath);
  const seed = `${SEED} ${handoffPath}`;

  const result = runWrapper(sandbox, ['claude', '--model', 'opus', seed]);

  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 1);
  assert.deepEqual(records[0].args, ['--model', 'opus', `/goal ${GOAL_SLICE}`]);
  assert.equal(records[0].env.SKILLED_LOOP_CLAIM_SEED, seed);
  assert.deepEqual(warningLines(result), []);
});

// Any other receiver binds the packet path against its own checkout, where an older copy of
// the same packet can sit, so the wrapper leaves the packet out and says why.
test('a Pi hop leaves out a packet that lives only in a linked worktree', (t) => {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    markers: '1',
    NOTE_DONE_ON_INVOCATION: '2',
  });
  const worktree = writeWorktreeGoalNote(sandbox, handoffPath);

  const result = runWrapper(sandbox, ['pi', '--model', 'm1']);

  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 2);
  assert.equal(records[1].env.hasGoalPacket, false);
  const lines = warningLines(result);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].includes(`its packet lives in the linked worktree ${worktree}`), lines[0]);
  assert.ok(lines[0].includes(`Start the receiver inside ${worktree}`), lines[0]);
});

test('a seeded Pi first launch leaves out a packet that lives only in a linked worktree', (t) => {
  const sandbox = createSandbox(t);
  const { recordPath, handoffPath } = installRuntimeStub(sandbox, {
    SYSTEM_SESSION_HANDOVER_ENABLED: '1',
  });
  writeWorktreeGoalNote(sandbox, handoffPath);
  const seed = `${SEED} ${handoffPath}`;

  const result = runWrapper(sandbox, ['pi', '--model', 'm1', seed]);

  assert.equal(result.status, 0, result.stderr);
  const records = readRecords(recordPath);
  assert.equal(records.length, 1);
  assert.deepEqual(records[0].args, ['--model', 'm1', seed]);
  assert.equal(records[0].env.hasGoalPacket, false);
  assert.equal(warningLines(result).length, 1);
});
