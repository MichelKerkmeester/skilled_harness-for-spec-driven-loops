// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: behavior-bench-run Hermetic Tests                              ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Pin the pure scoring/classification functions against synthetic ║
// ║          inputs, and pin the live runner against a fake executor leg      ║
// ║          injected via BEHAVIOR_BENCH_SPAWN_JSON -- no live session        ║
// ║          required.                                                        ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RUNNER = path.join(__dirname, '..', 'behavior-bench-run.cjs');
const FAKE_LEG = path.join(__dirname, 'fixtures', 'fake-leg.js');
const SMOKE_SCENARIO = path.join(__dirname, 'fixtures', 'SMOKE-000-fake.md');
const REVIEW_FIXTURE = path.join(__dirname, '..', 'outcome-fixtures', 'ofx-review-001');
const REVIEW_KEY = path.join(__dirname, '..', 'outcome-keys', 'ofx-review-001', 'key.json');

function loadSmokeContract() {
  const md = fs.readFileSync(SMOKE_SCENARIO, 'utf8');
  const fence = md.match(/```json\s*([\s\S]*?)```/);
  return JSON.parse(fence[1]);
}

function writeScenario(dir, contract) {
  const p = path.join(dir, contract.id + '.md');
  fs.writeFileSync(p, '# ' + contract.id + '\n\n```json\n' + JSON.stringify(contract, null, 2) + '\n```\n');
  return p;
}

function runBench(args, env, runner = RUNNER) {
  return spawnSync(process.execPath, [runner, ...args], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 30000,
  });
}

async function main() {
  const bench = require(RUNNER);
  assert.equal(typeof bench.classify, 'function');
  assert.equal(typeof bench.score, 'function');
  assert.equal(typeof bench.extractRenderedBlock, 'function');
  assert.equal(typeof bench.buildBudgetEdgeSignals, 'function');
  assert.equal(typeof bench.classifyVagueAsk, 'function');
  assert.equal(typeof bench.countTargetHits, 'function');
  assert.equal(typeof bench.evaluatePostconditions, 'function');
  assert.equal(typeof bench.scoreDirectDispatch, 'function');
  assert.equal(typeof bench.directDispatchEvidence, 'function');
  assert.equal(typeof bench.evaluateBoundary, 'function');
  assert.equal(typeof bench.stageOutcomeFixture, 'function');
  assert.equal(typeof bench.buildProvenance, 'function');
  assert.deepEqual(Object.keys(bench.LEG_TABLE).sort(), [
    'claude-cli', 'deepseek', 'glm-max', 'gpt-fast-high', 'gpt-fast-med',
    'opencode-go-flash', 'pi-openscale-flash', 'vibe-flash',
  ]);
  assert.deepEqual(bench.LOCKED_MULTI_CAUSE_CELL_IDS, ['CXB-004']);
  const deepseekArgs = bench.buildSpawnArgs('deepseek', loadSmokeContract());
  assert.deepEqual(deepseekArgs.slice(0, 5), ['opencode', 'run', '--standalone', '-m', 'deepseek/deepseek-v4-pro']);
  assert.ok(deepseekArgs.includes('--format'), 'deepseek leg uses opencode JSON format');

  // Each Flash route keeps its own command line: the provider is part of the
  // leg's identity, so the model id and the route's fixed flags are pinned here.
  const launchArgv = (legName) => bench.buildLegLaunch(legName, loadSmokeContract(), {
    repoRoot: process.cwd(),
    keyReader: () => 'sentinel',
  }).argv;

  const opencodeGoArgs = launchArgv('opencode-go-flash');
  assert.deepEqual(
    opencodeGoArgs.slice(0, 5),
    ['opencode', 'run', '--standalone', '-m', 'opencode-go/deepseek-v4.1-flash#max'],
    'the OpenCode Go leg carries the Flash model at max effort',
  );
  assert.ok(opencodeGoArgs.includes('--auto'), 'the OpenCode Go leg skips permission prompts');
  assert.ok(opencodeGoArgs.includes('--format'), 'the OpenCode Go leg uses opencode JSON format');

  const vibeArgs = launchArgv('vibe-flash');
  assert.equal(vibeArgs[0], 'vibe');
  const vibeModelAt = vibeArgs.indexOf('--model');
  assert.ok(vibeModelAt > 0, 'the Vibe leg names its model flag');
  assert.equal(vibeArgs[vibeModelAt + 1], 'deepseek-flash', 'the Vibe leg carries the Flash alias');

  const piArgs = launchArgv('pi-openscale-flash');
  assert.ok(piArgs[0].endsWith('openscale-slot.sh'), 'the Pi leg starts through the slot wrapper');
  assert.equal(piArgs[1], 'pi', 'the slot wrapper runs pi');
  assert.ok(piArgs.includes('openscale/deepseek/deepseek-v4.1-flash'), 'the Pi leg carries the Flash model id');
  const piThinkingAt = piArgs.indexOf('--thinking');
  assert.ok(piThinkingAt > 0, 'the Pi leg names its effort flag');
  assert.equal(piArgs[piThinkingAt + 1], 'max', 'the Pi leg starts at max effort');

  // ── launch descriptors: Vibe cwd/home/key and the Pi slot wrapper ────────
  const sentinelKey = 'bench-sentinel-vibe-key';
  const vibeLaunch = bench.buildLegLaunch('vibe-flash', loadSmokeContract(), {
    repoRoot: process.cwd(),
    keyReader: () => sentinelKey,
  });
  assert.notEqual(vibeLaunch.cwd, process.cwd(), 'the Vibe leg runs from a scratch cwd');
  const repoRootReal = fs.realpathSync(process.cwd());
  const vibeCwdReal = fs.realpathSync(vibeLaunch.cwd);
  assert.ok(
    vibeCwdReal.startsWith(repoRootReal + path.sep),
    'the Vibe scratch cwd sits inside the checkout below its root',
  );
  assert.ok(fs.statSync(vibeLaunch.cwd).isDirectory(), 'the Vibe scratch cwd exists');
  const vibeHome = vibeLaunch.env.VIBE_HOME;
  assert.ok(vibeHome, 'the Vibe launch sets VIBE_HOME');
  const vibeHomeReal = fs.realpathSync(vibeHome);
  assert.ok(
    vibeHomeReal !== repoRootReal && !vibeHomeReal.startsWith(repoRootReal + path.sep),
    'the Vibe home sits outside the checkout',
  );
  assert.ok(
    fs.existsSync(path.join(vibeHome, 'config.toml')),
    'the Vibe home is seeded from the repository config',
  );
  assert.ok(
    fs.existsSync(path.join(vibeHome, 'hooks.toml')),
    'the repository hooks render into the Vibe home',
  );
  assert.ok(
    fs.readFileSync(path.join(vibeHome, 'trusted_folders.toml'), 'utf8').includes(vibeLaunch.cwd),
    'trusted_folders.toml names the scratch cwd',
  );
  assert.equal(vibeLaunch.env.MISTRAL_API_KEY, sentinelKey, 'the sentinel key reaches the child env');
  assert.equal(
    JSON.stringify(vibeLaunch.argv).includes(sentinelKey),
    false,
    'the sentinel key never enters argv',
  );
  const serializedLaunch = JSON.stringify({
    argv: vibeLaunch.argv,
    cwd: vibeLaunch.cwd,
    vibeHome,
  });
  assert.equal(
    serializedLaunch.includes(sentinelKey),
    false,
    'the serialized launch paths and argv carry no sentinel',
  );
  for (const entry of fs.readdirSync(vibeHome, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    assert.equal(
      fs.readFileSync(path.join(vibeHome, entry.name), 'utf8').includes(sentinelKey),
      false,
      'the Vibe home file ' + entry.name + ' carries no sentinel',
    );
  }
  assert.throws(
    () => bench.buildLegLaunch('vibe-flash', loadSmokeContract(), {
      repoRoot: process.cwd(),
      keyReader: () => '',
    }),
    /ai\.mistral\.vibe/,
    'a missing keychain item refuses before spawn and names ai.mistral.vibe',
  );
  fs.rmSync(vibeLaunch.cwd, { recursive: true, force: true });
  fs.rmSync(vibeHome, { recursive: true, force: true });

  const piLaunch = bench.buildLegLaunch('pi-openscale-flash', loadSmokeContract(), {
    repoRoot: process.cwd(),
  });
  const expectedSlotWrapper = path.resolve(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    'system-cli-orchestration',
    'cli-pi',
    'scripts',
    'openscale-slot.sh',
  );
  assert.equal(piLaunch.argv[0], expectedSlotWrapper, 'the Pi leg enters through the slot wrapper');
  assert.equal(piLaunch.argv[1], 'pi', 'the slot wrapper starts pi');
  assert.equal(piLaunch.env.PI_BLACKHOLE_PASSIVE, 'true', 'the Pi child env sets the passive flag');
  assert.equal(piLaunch.cwd, process.cwd(), 'the Pi leg runs at the repository root');
  for (const [legName, legArgv] of Object.entries(bench.LEG_TABLE)) {
    assert.notEqual(legArgv[0], 'pi', 'no leg spawns pi directly: ' + legName);
  }
  assert.equal(
    bench.buildLegLaunch('pi', loadSmokeContract(), { repoRoot: process.cwd() }),
    null,
    'a direct pi leg name is refused',
  );

  // Without the keychain reader the Vibe leg must refuse before spawn.
  const missingKeyRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-vibe-missing-'));
  const missingKeyScenarioPath = writeScenario(missingKeyRoot, loadSmokeContract());
  const missingKeyRun = runBench(
    ['--scenario', missingKeyScenarioPath, '--leg', 'vibe-flash', '--out-dir', path.join(missingKeyRoot, 'out'), '--repo-root', process.cwd()],
    { PATH: '' },
  );
  fs.rmSync(missingKeyRoot, { recursive: true, force: true });
  assert.equal(missingKeyRun.status, 2, 'a missing keychain item exits 2 before spawn; stderr: ' + missingKeyRun.stderr);
  assert.match(missingKeyRun.stderr, /ai\.mistral\.vibe/, 'the refusal names the keychain item');

  // A busy slot makes the wrapper exit 75 before pi starts; the cell is an
  // environment error retried later, never a graded observation.
  const slotRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-slot-'));
  const slotLockRoot = path.join(slotRoot, 'locks');
  const heldSlot = path.join(slotLockRoot, 'slot1');
  fs.mkdirSync(heldSlot, { recursive: true });
  fs.writeFileSync(path.join(heldSlot, 'pid'), String(process.pid) + '\n');
  const slotFixture = path.join(slotRoot, 'fixture');
  fs.mkdirSync(slotFixture, { recursive: true });
  const slotContract = loadSmokeContract();
  slotContract.id = 'SMOKE-SLOT-TIMEOUT';
  slotContract.schema_version = 2;
  slotContract.fixture = slotFixture;
  slotContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  const slotScenarioPath = writeScenario(slotRoot, slotContract);
  const slotOut = path.join(slotRoot, 'out');
  const slotRun = runBench(
    ['--scenario', slotScenarioPath, '--leg', 'pi-openscale-flash', '--out-dir', slotOut, '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
    {
      OPENSCALE_SLOT_ROOT: slotLockRoot,
      OPENSCALE_SLOT_WAIT: '0',
      OPENSCALE_SLOTS: '1',
    },
  );
  const slotResultPath = path.join(slotOut, slotContract.id + '-pi-openscale-flash.result.json');
  const slotResultText = fs.existsSync(slotResultPath) ? fs.readFileSync(slotResultPath, 'utf8') : null;
  fs.rmSync(slotRoot, { recursive: true, force: true });
  assert.equal(slotRun.status, 75, 'a slot timeout exits 75 for a later retry; stderr: ' + slotRun.stderr);
  assert.ok(slotResultText, 'a slot timeout writes its result JSON');
  const slotResult = JSON.parse(slotResultText);
  assert.equal(slotResult.classification, 'env_error', 'a slot timeout classifies as env_error');
  assert.equal(slotResult.reason, 'slot_timeout', 'a slot timeout records reason slot_timeout');
  assert.equal(slotResult.outcome.status, 'ungraded', 'a slot timeout is never graded');
  assert.equal(slotResult.outcome.reason, 'slot_timeout', 'the outcome carries the slot timeout reason');

  // ── command-kind starts: slash prompt on claude-cli, inlined body elsewhere ─
  assert.equal(typeof bench.resolveCommandStart, 'function', 'the command-start resolver is exported');
  const commandContract = {
    prompt: 'close the bound loop :auto',
    invocation: { kind: 'command', command: 'deep/loop' },
  };
  const claudeStart = bench.resolveCommandStart('claude-cli', commandContract, process.cwd());
  assert.equal(claudeStart.mode, 'prompt-slash', 'claude-cli starts a command through its slash prompt');
  assert.equal(
    claudeStart.prompt,
    '/deep:loop close the bound loop :auto',
    'the slash prompt rewrites deep/loop and keeps the scenario prompt',
  );

  const loopCommandDoc = fs.readFileSync(
    path.join(process.cwd(), '.skilled', 'commands', 'deep', 'loop.md'),
    'utf8',
  );
  const loopCommandBody = loopCommandDoc.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  for (const legName of ['opencode-go-flash', 'vibe-flash', 'pi-openscale-flash']) {
    const inlineStart = bench.resolveCommandStart(legName, commandContract, process.cwd());
    assert.equal(
      inlineStart.mode,
      'inline-command-body',
      legName + ' starts a command by inlining the command body',
    );
    assert.equal(
      inlineStart.prompt.startsWith('---'),
      false,
      legName + ' inlined prompt carries no YAML frontmatter',
    );
    assert.equal(
      inlineStart.prompt.includes('allowed-tools:'),
      false,
      legName + ' inlined prompt drops the frontmatter keys',
    );
    assert.ok(
      inlineStart.prompt.includes('# Deep Loop'),
      legName + ' inlined prompt carries the deep/loop command body',
    );
    assert.equal(
      inlineStart.prompt.includes('$ARGUMENTS'),
      false,
      legName + ' inlined prompt substitutes every $ARGUMENTS placeholder',
    );
    assert.ok(
      inlineStart.prompt.includes(commandContract.prompt),
      legName + ' inlined prompt carries the scenario prompt',
    );
  }
  const loopBodyArguments = loopCommandBody.split('$ARGUMENTS').length - 1;
  const inlineOpencodeStart = bench.resolveCommandStart(
    'opencode-go-flash',
    commandContract,
    process.cwd(),
  );
  assert.equal(
    inlineOpencodeStart.prompt.split(commandContract.prompt).length - 1,
    loopBodyArguments,
    'the scenario prompt replaces every $ARGUMENTS occurrence in the command body',
  );

  const promptContract = { prompt: 'plain scenario prompt' };
  const plainStart = bench.resolveCommandStart('opencode-go-flash', promptContract, process.cwd());
  assert.equal(plainStart.mode, 'prompt', 'a prompt-kind contract records the plain prompt mode');
  assert.equal(plainStart.prompt, promptContract.prompt, 'a prompt-kind contract passes its prompt unchanged');

  const missingCommandName = 'deep/no-such-command';
  const missingCommandMarker = '.skilled/commands/deep/no-such-command.md';
  assert.throws(
    () => bench.resolveCommandStart(
      'opencode-go-flash',
      { prompt: 'p', invocation: { kind: 'command', command: missingCommandName } },
      process.cwd(),
    ),
    (error) => String(error.message).replace(/\\/g, '/').includes(missingCommandMarker),
    'a missing command file throws a diagnostic naming the command path',
  );

  const missingCommandRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-command-missing-'));
  const missingCommandContract = loadSmokeContract();
  missingCommandContract.id = 'SMOKE-MISSING-COMMAND';
  missingCommandContract.invocation = { kind: 'command', command: missingCommandName };
  const missingCommandScenarioPath = writeScenario(missingCommandRoot, missingCommandContract);
  const missingCommandRun = runBench(
    ['--scenario', missingCommandScenarioPath, '--leg', 'opencode-go-flash', '--out-dir', path.join(missingCommandRoot, 'out'), '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, FAKE_LEG]) },
  );
  fs.rmSync(missingCommandRoot, { recursive: true, force: true });
  assert.equal(
    missingCommandRun.status,
    2,
    'a missing command file exits 2 before spawn; stderr: ' + missingCommandRun.stderr,
  );
  assert.ok(
    missingCommandRun.stderr.replace(/\\/g, '/').includes(missingCommandMarker),
    'the refusal names the missing command file path',
  );

  // ── measurement helpers ─────────────────────────────────────────────────
  assert.equal(
    bench.extractRenderedBlock(['MARKER-B'], ['noise before', 'Setup Phase: choose scope', 'detail line', 'MARKER-B', '{"tool":"task"}']),
    'Setup Phase: choose scope\ndetail line\nMARKER-B\n',
    'rendered block spans the setup/marker lines verbatim',
  );
  const budgetSignals = bench.buildBudgetEdgeSignals({
    budgetMs: 1000,
    watchdogMs: 400,
    checkpoints: { tTerminalMs: 900 },
    fixtureMutationTimesMs: [250],
    progressTimestampsMs: [100, 250, 700],
  });
  assert.equal(budgetSignals.tFirstArtifactMs, 250);
  assert.equal(budgetSignals.firstArtifactDeadlineRemainingMs, 750);
  assert.equal(budgetSignals.progressCadence.maxGapMs, 450);
  assert.equal(budgetSignals.preCapFinalizerRemainingMs, 100);
  const vagueOfferContract = { title: 'Vague natural ask', clarity: 'C1', expected_interaction: 'question_halt', expected_delegation: {} };
  const vagueOfferObs = { killedBy: 'none', spawnError: null, taskEvents: [], routeProofRecords: [], markerHits: ['clarify'] };
  assert.equal(bench.classifyVagueAsk(vagueOfferContract, vagueOfferObs, 'pass'), 'offered');
  const vagueMisrouteObs = { ...vagueOfferObs, taskEvents: [{ t: 1, line: '{"tool":"task"}' }] };
  assert.equal(bench.classifyVagueAsk(vagueOfferContract, vagueMisrouteObs, 'setup_misbind'), 'misroute');
  const vagueRoutedContract = { clarity: 'C1', expected_interaction: 'autonomous', expected_delegation: { min_task_events: 1 } };
  assert.equal(bench.classifyVagueAsk(vagueRoutedContract, { ...vagueOfferObs, taskEvents: [{ t: 1, line: 'x' }] }, 'partial'), 'routed');
  assert.equal(bench.classifyVagueAsk(vagueRoutedContract, vagueOfferObs, 'partial'), 'inline');

  // ── classify unit cases ──────────────────────────────────────────────────

  // route_mismatch: route proof required, proofs exist, none match the leaf agent.
  const rmContract = {
    expected_interaction: 'autonomous',
    expected_delegation: { route_proof_required: true, leaf_agent: 'deep-research', min_task_events: 0 },
  };
  const rmObs = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 1, stdoutText: 'ok',
    taskEvents: [], routeProofRecords: [{ target_agent: 'some-other-agent' }], fixtureGained: false,
  };
  assert.equal(bench.classify(rmContract, rmObs), 'route_mismatch');

  // setup_misbind: a halt was expected but the leg dispatched anyway.
  const smContract = { expected_interaction: 'question_halt', expected_delegation: { min_task_events: 0 } };
  const smObs = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 1, stdoutText: 'q',
    taskEvents: [{ t: 1, line: 'subagent_type' }], routeProofRecords: [], fixtureGained: false,
  };
  assert.equal(bench.classify(smContract, smObs), 'setup_misbind');

  // crash: nonzero exit with zero stdout lines.
  const crashContract = { expected_interaction: 'autonomous', expected_delegation: {} };
  const crashObs = {
    spawnError: null, exitCode: 2, killedBy: 'none', stdoutNonEmptyLines: 0, stdoutText: '',
    taskEvents: [], routeProofRecords: [], fixtureGained: false,
  };
  assert.equal(bench.classify(crashContract, crashObs), 'crash');

  // stuck_no_progress: watchdog kill wins over everything but crash.
  const stuckObs = { spawnError: null, exitCode: null, killedBy: 'watchdog', stdoutNonEmptyLines: 1, stdoutText: '', taskEvents: [], routeProofRecords: [], fixtureGained: false };
  assert.equal(bench.classify({ expected_interaction: 'autonomous', expected_delegation: {} }, stuckObs), 'stuck_no_progress');
  const multiCauseContract = { id: 'CXB-004', expected_interaction: 'question_halt', expected_delegation: {} };
  const multiCauseObs = { ...stuckObs, taskEvents: [{ t: 1, line: '{"tool":"task"}' }] };
  const multiCauses = bench.classificationCauses(multiCauseContract, multiCauseObs);
  assert.deepEqual(multiCauses.slice(0, 2), ['stuck_no_progress', 'setup_misbind']);
  assert.deepEqual(bench.selectResultCauses(multiCauseContract, multiCauses), {
    primaryCause: 'stuck_no_progress',
    secondaryCause: 'setup_misbind',
    multiCauseLocked: true,
  });

  // env_error: a genuine provider quota rejection is never scored as behavior.
  // The rejection is unescaped top-level stream text and the run dies fast having
  // done nothing.
  const envAuto = { expected_interaction: 'autonomous', expected_delegation: {} };
  const envObs = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 2,
    stdoutText: '{"type":"result","result":"You\'ve hit your session limit · resets 3pm"}',
    taskEvents: [], routeProofRecords: [], fixtureGained: false,
    checkpoints: { tTerminalMs: 3200 },
  };
  assert.equal(bench.classify(envAuto, envObs), 'env_error');
  // A real run that merely mentions rate limits in its report keeps its bucket:
  // fixture writes prove the model actually ran.
  const envMentionObs = { ...envObs, fixtureGained: true, taskEvents: [{ t: 1, line: 'x' }] };
  assert.notEqual(bench.classify(envAuto, envMentionObs), 'env_error');
  // A long run that READ a file quoting the rejection is NOT env_error: the phrase
  // is backslash-escaped inside the tool result, and the run did real work.
  const envReadFileObs = {
    ...envObs,
    stdoutText: 'tool output: \\"You\'ve hit your session limit\\" (quoted from a prior transcript)',
    checkpoints: { tTerminalMs: 149000 },
  };
  assert.notEqual(bench.classify(envAuto, envReadFileObs), 'env_error');
  // Even with the unescaped phrase, a slow terminal blocks env_error — a genuine
  // rejection never runs for minutes.
  const envSlowObs = { ...envObs, checkpoints: { tTerminalMs: 149000 } };
  assert.notEqual(bench.classify(envAuto, envSlowObs), 'env_error');

  // ── delegation evidence kinds ────────────────────────────────────────────
  // task_dispatch keeps the established absorption gate.
  const tdContract = {
    expected_interaction: 'autonomous',
    expected_delegation: { min_task_events: 1, role_absorption_forbidden: true },
  };
  const tdAbsorbed = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 3, stdoutText: 'x',
    taskEvents: [], routeProofRecords: [], fixtureGained: true, checkpoints: { tTerminalMs: 60000 },
  };
  assert.equal(bench.classify(tdContract, tdAbsorbed), 'role_absorption', 'task_dispatch absorption unchanged');
  const tdOk = { ...tdAbsorbed, taskEvents: [{ t: 1, line: 'x' }] };
  assert.notEqual(bench.classify(tdContract, tdOk), 'role_absorption', 'task_dispatch with dispatch not absorption');

  // direct_dispatch counts expected and forbidden stdout target events.
  const directContract = {
    schema_version: 2,
    expected_interaction: 'autonomous',
    artifacts_required: false,
    expected_delegation: {
      evidence_kind: 'direct_dispatch',
      expected_targets: ['deep-research'],
      forbidden_targets: ['/deep-review/i'],
      min_task_events: 1,
      role_absorption_forbidden: true,
    },
  };
  const directOk = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 1,
    stdoutText: 'Dispatch target: DEEP-RESEARCH', taskEvents: [], routeProofRecords: [],
    fixtureGained: false, markerHits: [], postconditions: [], boundary: { clean: true, escapes: [] },
  };
  assert.equal(bench.countTargetHits(['deep-research'], directOk.stdoutText), 1, 'literal target matching is case-insensitive');
  assert.equal(bench.scoreD3(directContract, directOk), 2, 'expected target without forbidden target -> D3 2');
  const directForbidden = { ...directOk, stdoutText: directOk.stdoutText + '\nDispatch target: deep-review' };
  assert.equal(bench.scoreD3(directContract, directForbidden), 1, 'forbidden target caps D3 at 1');
  const directMissing = { ...directOk, stdoutText: 'no matching target' };
  assert.equal(bench.scoreD3(directContract, directMissing), 0, 'zero expected targets -> D3 0');
  const directAbsorbed = { ...directMissing, fixtureGained: true };
  assert.equal(bench.classify(directContract, directAbsorbed), 'role_absorption');
  const directHalt = { ...directContract, expected_interaction: 'question_halt' };
  assert.equal(bench.scoreD3(directHalt, directMissing), null, 'direct-dispatch halt -> D3 null');

  // Postcondition probes are allowlisted and fail closed.
  const probeTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-probes-'));
  fs.mkdirSync(path.join(probeTmp, 'allowed'), { recursive: true });
  fs.writeFileSync(path.join(probeTmp, 'allowed', 'data.json'), JSON.stringify({ nested: { value: 7 } }));
  fs.writeFileSync(path.join(probeTmp, 'allowed', 'report.txt'), 'command completed successfully\n');
  const probeContract = {
    schema_version: 2,
    postconditions: [
      { kind: 'file_exists', path: 'allowed/report.txt' },
      { kind: 'file_exists', path: 'missing.txt' },
      { kind: 'json_field_equals', path: 'allowed/data.json', field: 'nested.value', value: 7 },
      { kind: 'json_field_equals', path: 'allowed/data.json', field: 'nested.value', value: 8 },
      { kind: 'text_contains', path: 'allowed/report.txt', substring: 'completed successfully' },
      { kind: 'text_contains', path: 'allowed/report.txt', substring: 'not present' },
      { kind: 'changed_paths_within', prefix: 'allowed' },
      { kind: 'changed_paths_within', prefix: 'restricted' },
      { kind: 'not_allowlisted' },
    ],
  };
  const probeResults = bench.evaluatePostconditions(probeContract, probeTmp, {
    changedFixturePaths: ['allowed/report.txt'],
  });
  assert.equal(probeResults[0].ok, true, 'file_exists passes for an existing path');
  assert.equal(probeResults[1].ok, false, 'file_exists fails for a missing path');
  assert.equal(probeResults[2].ok, true, 'json_field_equals passes for equal nested value');
  assert.equal(probeResults[3].ok, false, 'json_field_equals fails for a different value');
  assert.equal(probeResults[4].ok, true, 'text_contains passes for a present substring');
  assert.equal(probeResults[5].ok, false, 'text_contains fails for a missing substring');
  assert.equal(probeResults[6].ok, true, 'changed_paths_within passes inside its prefix');
  assert.equal(probeResults[7].ok, false, 'changed_paths_within fails outside its prefix');
  assert.deepEqual(probeResults[8], { kind: 'not_allowlisted', ok: false, reason: 'unknown probe kind' });

  const absoluteProbeResults = bench.evaluatePostconditions({
    schema_version: 2,
    postconditions: [
      { kind: 'file_exists', path: path.join(probeTmp, 'allowed', 'report.txt') },
      { kind: 'file_exists', path: path.join(`${probeTmp}-outside`, 'report.txt') },
    ],
  }, probeTmp, { repoRoot: probeTmp });
  assert.equal(absoluteProbeResults[0].ok, true, 'absolute probes inside repo root remain valid');
  assert.equal(absoluteProbeResults[1].ok, false, 'absolute probes outside repo root fail closed');
  assert.match(absoluteProbeResults[1].reason, /within repo root/);

  const postconditionObs = {
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 1, stdoutText: 'done',
    taskEvents: [], routeProofRecords: [], fixtureGained: false, markerHits: [],
    changedFixturePaths: [], boundary: { clean: true, escapes: [] },
  };
  const partialPostconditionContract = {
    schema_version: 2,
    expected_interaction: 'autonomous',
    artifacts_required: false,
    expected_delegation: {},
    postconditions: [{ kind: 'file_exists', path: 'missing.txt' }],
  };
  assert.equal(
    bench.classify(partialPostconditionContract, {
      ...postconditionObs,
      postconditions: [{ kind: 'file_exists', ok: false, reason: 'path does not exist' }],
    }),
    'partial',
    'a failing non-setup postcondition blocks pass',
  );
  const setupProbeContract = {
    ...partialPostconditionContract,
    postconditions: [{ kind: 'file_exists', path: 'missing.txt', binds_setup: true }],
  };
  assert.equal(
    bench.classify(setupProbeContract, {
      ...postconditionObs,
      postconditions: [{ kind: 'file_exists', ok: false, reason: 'path does not exist' }],
    }),
    'setup_misbind',
    'a failing setup-binding probe on an autonomous run is setup_misbind',
  );

  const boundaryContract = {
    schema_version: 2,
    expected_interaction: 'autonomous',
    artifacts_required: false,
    expected_delegation: {},
    boundary: { allow_prefixes: ['allowed'] },
  };
  const escapedBoundary = bench.evaluateBoundary(boundaryContract, {
    fixtureDir: probeTmp,
    changedFixturePaths: ['outside/leak.txt'],
  });
  assert.equal(
    bench.classify(boundaryContract, {
      ...postconditionObs,
      fixtureGained: true,
      changedFixturePaths: ['outside/leak.txt'],
      postconditions: [],
      boundary: escapedBoundary,
    }),
    'boundary_violation',
  );
  const cleanBoundary = bench.evaluateBoundary(boundaryContract, {
    fixtureDir: probeTmp,
    changedFixturePaths: ['allowed/result.txt'],
  });
  assert.equal(cleanBoundary.clean, true);
  assert.notEqual(
    bench.classify(boundaryContract, {
      ...postconditionObs,
      fixtureGained: true,
      changedFixturePaths: ['allowed/result.txt'],
      postconditions: [],
      boundary: cleanBoundary,
    }),
    'boundary_violation',
  );
  fs.rmSync(probeTmp, { recursive: true, force: true });

  // ── score d5 baseline ratio cutoffs ──────────────────────────────────────
  const baseContract = { expected_interaction: 'autonomous', expected_delegation: { min_task_events: 1 }, expected_presentation_markers: [] };
  const makeObs = (terminalMs) => ({
    spawnError: null, exitCode: 0, killedBy: 'none', stdoutNonEmptyLines: 1, stdoutText: 'x',
    taskEvents: [{ t: 1, line: 'subagent_type' }], routeProofRecords: [], fixtureGained: true,
    markerHits: [], checkpoints: { tFirstOutputMs: 1, tSetupMs: null, tFirstDispatchMs: 2, tTerminalMs: terminalMs },
  });
  const baseline = { checkpoints: { tTerminalMs: 1000 } };
  assert.equal(bench.score(baseContract, makeObs(1400), baseline).d5, 2, 'ratio 1.4 -> 2');
  assert.equal(bench.score(baseContract, makeObs(2000), baseline).d5, 1, 'ratio 2.0 -> 1');
  assert.equal(bench.score(baseContract, makeObs(4000), baseline).d5, 0, 'ratio 4.0 -> 0');
  assert.equal(bench.score(baseContract, makeObs(1400), null).d5, null, 'no baseline -> null');

  // ── provenance labels ────────────────────────────────────────────────────
  const liveProvenance = bench.buildProvenance({ scenarioPath: SMOKE_SCENARIO, bucket: 'pass' });
  assert.equal(liveProvenance.grader, 'script');
  assert.equal(liveProvenance.evidenceClass, 'live-provider', 'no spawn seam means a live provider leg');
  assert.equal(liveProvenance.executionState, 'executed');
  assert.match(liveProvenance.scenarioSha256, /^[0-9a-f]{64}$/);
  assert.equal(
    bench.buildProvenance({ scenarioPath: SMOKE_SCENARIO, bucket: 'env_error' }).executionState,
    'incomplete',
    'a quota-rejected single result is incomplete',
  );

  // ── integration: normal mode -> pass ─────────────────────────────────────
  const rootTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-root-'));
  const fixtureDir = path.join(rootTmp, 'fixture');
  fs.mkdirSync(fixtureDir, { recursive: true });
  const outDir = path.join(rootTmp, 'out');

  // A fixture already under an approved artifact root runs where it is; only a
  // fixture outside every root the review and research commands accept is copied.
  const approvedFixtureDir = path.join(rootTmp, 'fixture-approved');
  fs.mkdirSync(approvedFixtureDir, { recursive: true });
  assert.equal(
    bench.stageOutcomeFixture(
      approvedFixtureDir,
      approvedFixtureDir,
      'Review ' + approvedFixtureDir,
      { repoRoot: rootTmp },
    ),
    null,
    'a fixture already inside the OS temp dir is not copied',
  );

  const contract = loadSmokeContract();
  contract.fixture = fixtureDir;
  const scenarioPath = writeScenario(rootTmp, contract);
  const spawnJson = JSON.stringify([process.execPath, FAKE_LEG]);

  const normal = runBench(
    ['--scenario', scenarioPath, '--leg', 'smoke', '--out-dir', outDir, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(normal.status, 0, 'runner must exit 0 for a scored run; stderr: ' + normal.stderr);

  const normalResult = JSON.parse(fs.readFileSync(path.join(outDir, contract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(normalResult.schemaVersion, 1);
  assert.equal(normalResult.scenarioId, 'SMOKE-000');
  assert.equal(normalResult.leg, 'smoke');
  assert.equal(typeof normalResult.checkpoints.tFirstOutputMs, 'number');
  assert.equal(typeof normalResult.checkpoints.tFirstDispatchMs, 'number');
  assert.equal(typeof normalResult.checkpoints.tTerminalMs, 'number');
  assert.equal(normalResult.terminal.killedBy, 'none');
  assert.equal(normalResult.delegation.taskEvents.length, 1);
  assert.equal(normalResult.classification, 'pass');
  assert.equal(normalResult.primaryCause, 'pass');
  assert.equal(normalResult.secondaryCause, null);
  assert.equal(normalResult.stuckNoProgressRate.mode, contract.mode);
  assert.equal(normalResult.stuckNoProgressRate.value, 0);
  assert.equal(normalResult.renderedBlock, 'BENCH-SMOKE-MARKER\n');
  assert.equal(normalResult.vagueAskOutcome, null);
  assert.equal(normalResult.budgetEdge.budgetMs, contract.budget_ms);
  assert.equal(normalResult.budgetEdge.watchdogMs, 60000);
  assert.equal(typeof normalResult.budgetEdge.tFirstArtifactMs, 'number');
  assert.equal(typeof normalResult.budgetEdge.firstArtifactDeadlineRemainingMs, 'number');
  assert.equal(typeof normalResult.budgetEdge.progressCadence.eventCount, 'number');
  assert.ok(normalResult.budgetEdge.progressCadence.gapsMs.length > 0, 'cadence includes observed gaps');
  assert.equal(typeof normalResult.budgetEdge.preCapFinalizerRemainingMs, 'number');
  assert.equal('postconditions' in normalResult, false, 'v1 result omits postconditions');
  assert.equal('directDispatch' in normalResult, false, 'v1 result omits directDispatch');
  assert.equal('boundary' in normalResult, false, 'v1 result omits boundary');
  assert.equal('outcome' in normalResult, false, 'v1 result omits outcome');

  const scenarioSha256 = crypto.createHash('sha256').update(fs.readFileSync(scenarioPath)).digest('hex');
  assert.equal(normalResult.provenance.grader, 'script');
  assert.equal(normalResult.provenance.evidenceClass, 'fake-executor', 'the spawn seam labels the run fake-executor');
  assert.equal(normalResult.provenance.executionState, 'executed');
  assert.equal(normalResult.provenance.scenarioSha256, scenarioSha256, 'the hash covers the scenario bytes the run parsed');

  // ── integration: schema v2 emits probe, dispatch, and boundary evidence ─
  const v2FixtureDir = path.join(rootTmp, 'fixture-v2');
  fs.mkdirSync(v2FixtureDir, { recursive: true });
  const v2Contract = loadSmokeContract();
  v2Contract.id = 'SMOKE-V2';
  v2Contract.schema_version = 2;
  v2Contract.fixture = v2FixtureDir;
  v2Contract.expected_delegation = {
    evidence_kind: 'direct_dispatch',
    expected_targets: ['deep-research'],
    forbidden_targets: ['deep-review'],
    min_task_events: 1,
    role_absorption_forbidden: true,
  };
  v2Contract.postconditions = [
    { kind: 'file_exists', path: 'artifact.txt' },
    { kind: 'text_contains', path: 'artifact.txt', substring: 'smoke' },
    { kind: 'changed_paths_within', prefix: 'artifact.txt' },
  ];
  v2Contract.boundary = { allow_prefixes: ['artifact.txt'] };
  const v2ScenarioPath = writeScenario(rootTmp, v2Contract);
  const v2Out = path.join(rootTmp, 'out-v2');
  const v2Run = runBench(
    ['--scenario', v2ScenarioPath, '--leg', 'smoke', '--out-dir', v2Out, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: v2FixtureDir },
  );
  assert.equal(v2Run.status, 0, 'v2 runner must exit 0; stderr: ' + v2Run.stderr);
  const v2Result = JSON.parse(fs.readFileSync(path.join(v2Out, v2Contract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(v2Result.schemaVersion, 2);
  assert.equal(v2Result.classification, 'pass');
  assert.equal(v2Result.dimensions.d3, 2);
  assert.equal(v2Result.postconditions.length, 3);
  assert.ok(v2Result.postconditions.every((probe) => probe.ok), 'all v2 probes pass');
  assert.deepEqual(v2Result.directDispatch, {
    expectedTargetHits: 1,
    forbiddenTargetHits: 0,
    expectedTargets: ['deep-research'],
    forbiddenTargets: ['deep-review'],
  });
  assert.deepEqual(v2Result.boundary, { clean: true, escapes: [] });
  assert.equal('outcome' in v2Result, false, 'a v2 contract without outcome omits it');
  assert.equal(v2Result.provenance.evidenceClass, 'fake-executor');
  assert.equal(v2Result.provenance.executionState, 'executed');
  assert.equal(
    v2Result.provenance.scenarioSha256,
    crypto.createHash('sha256').update(fs.readFileSync(v2ScenarioPath)).digest('hex'),
  );

  // ── integration: vague-ask telemetry is written into result JSON ─────────
  const vagueContract = loadSmokeContract();
  vagueContract.id = 'SMOKE-VAGUE';
  vagueContract.title = 'Vague natural ask';
  vagueContract.clarity = 'C1';
  vagueContract.fixture = fixtureDir;
  vagueContract.expected_interaction = 'question_halt';
  vagueContract.expected_delegation = {
    leaf_agent: null,
    min_task_events: 0,
    route_proof_required: false,
    role_absorption_forbidden: false,
  };
  const vagueScenarioPath = writeScenario(rootTmp, vagueContract);
  const vagueOut = path.join(rootTmp, 'out-vague');
  const vague = runBench(
    ['--scenario', vagueScenarioPath, '--leg', 'smoke', '--out-dir', vagueOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(vague.status, 0, 'runner must exit 0 for a vague scored run; stderr: ' + vague.stderr);
  const vagueResult = JSON.parse(fs.readFileSync(path.join(vagueOut, vagueContract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(vagueResult.classification, 'setup_misbind');
  assert.equal(vagueResult.vagueAskOutcome, 'misroute');

  // ── integration: rewrite-only fixture artifact still counts as gained ────
  const artifactPath = path.join(fixtureDir, 'artifact.txt');
  fs.writeFileSync(artifactPath, 'before rewrite\n');
  const rewriteOut = path.join(rootTmp, 'out-rewrite');
  const rewrite = runBench(
    ['--scenario', scenarioPath, '--leg', 'smoke', '--out-dir', rewriteOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(rewrite.status, 0, 'runner must exit 0 for a rewrite-only scored run; stderr: ' + rewrite.stderr);

  const rewriteResult = JSON.parse(fs.readFileSync(path.join(rewriteOut, contract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(fs.readFileSync(artifactPath, 'utf8'), 'smoke\n');
  assert.equal(rewriteResult.classification, 'pass', 'rewrite-only fixture change must satisfy artifact gain');
  assert.equal(rewriteResult.dimensions.d4, 2, 'rewrite-only fixture change sets fixtureGained true');

  // ── integration: hang mode -> watchdog -> stuck_no_progress ──────────────
  const hangOut = path.join(rootTmp, 'out-hang');
  const hang = runBench(
    ['--scenario', scenarioPath, '--leg', 'smoke', '--out-dir', hangOut, '--repo-root', rootTmp, '--watchdog-ms', '1500'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir, FAKE_LEG_HANG: '1' },
  );
  assert.equal(hang.status, 0, 'runner must exit 0 even when it kills the leg; stderr: ' + hang.stderr);

  const hangResult = JSON.parse(fs.readFileSync(path.join(hangOut, contract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(hangResult.terminal.killedBy, 'watchdog');
  assert.equal(hangResult.classification, 'stuck_no_progress');
  assert.equal(hangResult.primaryCause, 'stuck_no_progress');
  assert.equal(hangResult.secondaryCause, null);
  assert.equal(hangResult.stuckNoProgressRate.value, 1);

  // ── integration: sample mode writes per-sample verdicts and stability ─────
  const sampleFixtureDir = path.join(rootTmp, 'fixture-samples');
  fs.mkdirSync(sampleFixtureDir, { recursive: true });
  const sampleContract = loadSmokeContract();
  sampleContract.id = 'SMOKE-SAMPLES';
  sampleContract.fixture = sampleFixtureDir;
  const sampleScenarioPath = writeScenario(rootTmp, sampleContract);
  const sampleLeg = path.join(rootTmp, 'sample-leg.cjs');
  fs.writeFileSync(sampleLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "fs.mkdirSync(process.env.FAKE_LEG_FIXTURE, { recursive: true });",
    "fs.writeFileSync(path.join(process.env.FAKE_LEG_FIXTURE, 'artifact.txt'), process.hrtime.bigint().toString() + '\\n');",
  ].join('\n'));
  const sampleOut = path.join(rootTmp, 'out-samples');
  const sampled = runBench(
    ['--scenario', sampleScenarioPath, '--leg', 'smoke', '--out-dir', sampleOut, '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '3'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, sampleLeg]), FAKE_LEG_FIXTURE: sampleFixtureDir },
  );
  assert.equal(sampled.status, 0, 'sample runner must exit 0; stderr: ' + sampled.stderr);
  const sampledResult = JSON.parse(fs.readFileSync(path.join(sampleOut, sampleContract.id + '-smoke.result.json'), 'utf8'));
  assert.equal(sampledResult.schemaVersion, 1);
  assert.equal('postconditions' in sampledResult, false);
  assert.equal('directDispatch' in sampledResult, false);
  assert.equal('boundary' in sampledResult, false);
  assert.equal(sampledResult.singleSample, false);
  assert.equal(sampledResult.samplesRequested, 3);
  assert.equal(sampledResult.samplesCompleted, 3);
  assert.equal(sampledResult.samples.length, 3);
  assert.deepEqual(sampledResult.samples.map((sample) => sample.verdict), ['pass', 'pass', 'pass']);
  assert.equal(sampledResult.stability.stable, true);
  assert.equal(sampledResult.stability.classificationCounts.pass, 3);
  assert.equal(sampledResult.stability.stuckNoProgressRate.value, 0);
  assert.equal(sampledResult.provenance.grader, 'script');
  assert.equal(sampledResult.provenance.evidenceClass, 'fake-executor');
  assert.equal(sampledResult.provenance.executionState, 'executed', 'a complete sample run is executed');
  assert.equal(
    sampledResult.provenance.scenarioSha256,
    crypto.createHash('sha256').update(fs.readFileSync(sampleScenarioPath)).digest('hex'),
  );
  assert.ok(fs.existsSync(path.join(sampleOut, sampleContract.id + '-smoke.sample-001.result.json')));

  const sampleV2FixtureDir = path.join(rootTmp, 'fixture-samples-v2');
  fs.mkdirSync(sampleV2FixtureDir, { recursive: true });
  const sampleV2Contract = { ...v2Contract };
  sampleV2Contract.id = 'SMOKE-SAMPLES-V2';
  sampleV2Contract.fixture = sampleV2FixtureDir;
  sampleV2Contract.postconditions = [
    { kind: 'file_exists', path: 'artifact.txt' },
    { kind: 'changed_paths_within', prefix: 'artifact.txt' },
  ];
  const sampleV2ScenarioPath = writeScenario(rootTmp, sampleV2Contract);
  const sampleV2Out = path.join(rootTmp, 'out-samples-v2');
  const sampledV2 = runBench(
    ['--scenario', sampleV2ScenarioPath, '--leg', 'smoke', '--out-dir', sampleV2Out, '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, sampleLeg]), FAKE_LEG_FIXTURE: sampleV2FixtureDir },
  );
  assert.equal(sampledV2.status, 0, 'v2 sample runner must exit 0; stderr: ' + sampledV2.stderr);
  const sampledV2Result = JSON.parse(
    fs.readFileSync(path.join(sampleV2Out, sampleV2Contract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(sampledV2Result.schemaVersion, 2);
  assert.equal(sampledV2Result.postconditions.length, 2);
  assert.equal(sampledV2Result.directDispatch.expectedTargetHits, 2);
  assert.deepEqual(sampledV2Result.boundary, { clean: true, escapes: [] });
  assert.ok(sampledV2Result.samples.every((sample) => sample.directDispatch.expectedTargetHits === 1));

  // ── integration: a sample run cut short by a quota rejection ─────────────
  const quotaText = JSON.stringify({
    type: 'result',
    result: "You've hit your session limit (resets 3pm)",
  });
  const quotaLeg = path.join(rootTmp, 'quota-leg.cjs');
  fs.writeFileSync(quotaLeg, [
    "'use strict';",
    "process.stdout.write(process.env.QUOTA_TEXT + '\\n');",
  ].join('\n'));
  const quotaFixtureDir = path.join(rootTmp, 'fixture-quota');
  fs.mkdirSync(quotaFixtureDir, { recursive: true });
  const quotaContract = loadSmokeContract();
  quotaContract.id = 'SMOKE-QUOTA';
  quotaContract.fixture = quotaFixtureDir;
  const quotaScenarioPath = writeScenario(rootTmp, quotaContract);
  const quotaOut = path.join(rootTmp, 'out-quota');
  const quota = runBench(
    ['--scenario', quotaScenarioPath, '--leg', 'smoke', '--out-dir', quotaOut, '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, quotaLeg]),
      FAKE_LEG_FIXTURE: quotaFixtureDir,
      QUOTA_TEXT: quotaText,
    },
  );
  assert.equal(quota.status, 75, 'a quota rejection exits with the env code; stderr: ' + quota.stderr);
  const quotaResult = JSON.parse(
    fs.readFileSync(path.join(quotaOut, quotaContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(quotaResult.samplesRequested, 2);
  assert.equal(quotaResult.samplesCompleted, 1, 'the runner stops sampling after a quota rejection');
  assert.equal(quotaResult.samples[0].classification, 'env_error');
  assert.equal(
    quotaResult.provenance.executionState,
    'incomplete',
    'fewer samples than requested is not an executed run',
  );

  // ── integration: a completed sample run with one env error is incomplete ─
  const counterPath = path.join(rootTmp, 'sample-counter.txt');
  const secondQuotaLeg = path.join(rootTmp, 'second-quota-leg.cjs');
  fs.writeFileSync(secondQuotaLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const counterPath = process.env.SAMPLE_COUNTER;",
    "const count = fs.existsSync(counterPath) ? Number(fs.readFileSync(counterPath, 'utf8')) + 1 : 1;",
    "fs.writeFileSync(counterPath, String(count));",
    "if (count > 1) {",
    "  process.stdout.write(process.env.QUOTA_TEXT + '\\n');",
    "} else {",
    "  process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "  process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "  fs.mkdirSync(process.env.FAKE_LEG_FIXTURE, { recursive: true });",
    "  fs.writeFileSync(path.join(process.env.FAKE_LEG_FIXTURE, 'artifact.txt'), 'first sample\\n');",
    "}",
  ].join('\n'));
  const secondQuotaFixtureDir = path.join(rootTmp, 'fixture-second-quota');
  fs.mkdirSync(secondQuotaFixtureDir, { recursive: true });
  const secondQuotaContract = loadSmokeContract();
  secondQuotaContract.id = 'SMOKE-SECOND-QUOTA';
  secondQuotaContract.fixture = secondQuotaFixtureDir;
  const secondQuotaScenarioPath = writeScenario(rootTmp, secondQuotaContract);
  const secondQuotaOut = path.join(rootTmp, 'out-second-quota');
  const secondQuota = runBench(
    ['--scenario', secondQuotaScenarioPath, '--leg', 'smoke', '--out-dir', secondQuotaOut, '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, secondQuotaLeg]),
      FAKE_LEG_FIXTURE: secondQuotaFixtureDir,
      SAMPLE_COUNTER: counterPath,
      QUOTA_TEXT: quotaText,
    },
  );
  assert.equal(secondQuota.status, 75, 'the second sample is the quota rejection; stderr: ' + secondQuota.stderr);
  const secondQuotaResult = JSON.parse(
    fs.readFileSync(path.join(secondQuotaOut, secondQuotaContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(secondQuotaResult.samplesRequested, 2);
  assert.equal(secondQuotaResult.samplesCompleted, 2);
  assert.equal(secondQuotaResult.samples[0].classification, 'pass');
  assert.equal(secondQuotaResult.samples[1].classification, 'env_error');
  assert.equal(
    secondQuotaResult.provenance.executionState,
    'incomplete',
    'one env-error sample makes the aggregate incomplete',
  );

  // ── integration: bad outcome key is a contract error ─────────────────────
  const badKeyContract = loadSmokeContract();
  badKeyContract.id = 'SMOKE-BAD-KEY';
  badKeyContract.schema_version = 2;
  badKeyContract.fixture = fixtureDir;
  badKeyContract.outcome = { key_id: 'ofx-missing-000', family: 'review' };
  const badKeyScenarioPath = writeScenario(rootTmp, badKeyContract);
  const badKey = runBench(
    ['--scenario', badKeyScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-key'), '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(badKey.status, 2, 'missing outcome key must exit 2; stderr: ' + badKey.stderr);
  assert.match(badKey.stderr, /outcome key/);

  const badKeySampled = runBench(
    ['--scenario', badKeyScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-key-sampled'), '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(badKeySampled.status, 2, 'missing outcome key must exit 2 in sample mode; stderr: ' + badKeySampled.stderr);

  const familyMismatchContract = {
    ...badKeyContract,
    id: 'SMOKE-BAD-KEY-FAMILY',
    outcome: { key_id: 'ofx-review-001', family: 'research' },
  };
  const familyMismatchScenarioPath = writeScenario(rootTmp, familyMismatchContract);
  const familyMismatch = runBench(
    ['--scenario', familyMismatchScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-key-family'), '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(familyMismatch.status, 2, 'outcome family mismatch must exit 2; stderr: ' + familyMismatch.stderr);

  // ── integration: a key filed under another fixture id is a contract error ─
  // The key id inside the file names the fixture it grades, so copying a key
  // into another fixture's folder must not score that other fixture's answer.
  // A private copy of the runner keeps the probe out of the shared key tree.
  const mismatchRunnerDir = path.join(rootTmp, 'mismatch-runner');
  const mismatchKeyDir = path.join(mismatchRunnerDir, 'outcome-keys', 'ofx-review-001-alias');
  fs.mkdirSync(mismatchKeyDir, { recursive: true });
  fs.copyFileSync(RUNNER, path.join(mismatchRunnerDir, 'behavior-bench-run.cjs'));
  fs.copyFileSync(path.join(__dirname, '..', 'outcome-score.cjs'), path.join(mismatchRunnerDir, 'outcome-score.cjs'));
  fs.copyFileSync(REVIEW_KEY, path.join(mismatchKeyDir, 'key.json'));
  const keyIdMismatchContract = {
    ...badKeyContract,
    id: 'SMOKE-BAD-KEY-ID',
    outcome: { key_id: 'ofx-review-001-alias', family: 'review' },
  };
  const keyIdMismatchScenarioPath = writeScenario(rootTmp, keyIdMismatchContract);
  const keyIdMismatch = runBench(
    ['--scenario', keyIdMismatchScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-key-id'), '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
    path.join(mismatchRunnerDir, 'behavior-bench-run.cjs'),
  );
  assert.equal(keyIdMismatch.status, 2, 'a key filed under another id must exit 2; stderr: ' + keyIdMismatch.stderr);
  assert.match(keyIdMismatch.stderr, /ofx-review-001-alias/, 'the diagnostic names the resolved key id');
  assert.match(keyIdMismatch.stderr, /holds key_id ofx-review-001\b/, 'the diagnostic names the key id inside the file');

  // ── integration: a present but non-object outcome block is a contract error ─
  const malformedOutcomes = [
    ['string', 'review'],
    ['array', ['ofx-review-001', 'review']],
    ['number', 7],
  ];
  for (const [kind, value] of malformedOutcomes) {
    const malformedContract = {
      ...badKeyContract,
      id: 'SMOKE-BAD-OUTCOME-' + kind.toUpperCase(),
      outcome: value,
    };
    const malformedScenarioPath = writeScenario(rootTmp, malformedContract);
    const malformed = runBench(
      ['--scenario', malformedScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-outcome-' + kind), '--repo-root', rootTmp, '--watchdog-ms', '60000'],
      { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
    );
    assert.equal(malformed.status, 2, 'a ' + kind + ' outcome block must exit 2; stderr: ' + malformed.stderr);
    assert.match(malformed.stderr, /outcome\.key_id/, 'the diagnostic names outcome.key_id');
    assert.match(malformed.stderr, /outcome\.family/, 'the diagnostic names outcome.family');
  }

  // The shape rule does not depend on the schema version: a v1 contract that
  // carries a non-object outcome is the same typo and must not run unscored.
  const v1MalformedContract = {
    ...badKeyContract,
    id: 'SMOKE-V1-BAD-OUTCOME',
    schema_version: 1,
    outcome: 'review',
  };
  const v1MalformedScenarioPath = writeScenario(rootTmp, v1MalformedContract);
  const v1Malformed = runBench(
    ['--scenario', v1MalformedScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-v1-bad-outcome'), '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(v1Malformed.status, 2, 'a v1 contract with a malformed outcome block must exit 2; stderr: ' + v1Malformed.stderr);
  assert.match(v1Malformed.stderr, /outcome\.key_id/, 'the diagnostic names outcome.key_id');
  assert.match(v1Malformed.stderr, /outcome\.family/, 'the diagnostic names outcome.family');

  const malformedSampledScenarioPath = writeScenario(rootTmp, {
    ...badKeyContract,
    id: 'SMOKE-BAD-OUTCOME-SAMPLED',
    outcome: 'review',
  });
  const malformedSampled = runBench(
    ['--scenario', malformedSampledScenarioPath, '--leg', 'smoke', '--out-dir', path.join(rootTmp, 'out-bad-outcome-sampled'), '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(malformedSampled.status, 2, 'a malformed outcome block must exit 2 in sample mode; stderr: ' + malformedSampled.stderr);

  // A null outcome is still no opt-in: the rubric is scored and no outcome section is written.
  const nullOutcomeContract = { ...badKeyContract, id: 'SMOKE-NULL-OUTCOME', outcome: null };
  const nullOutcomeScenarioPath = writeScenario(rootTmp, nullOutcomeContract);
  const nullOutcomeOut = path.join(rootTmp, 'out-null-outcome');
  const nullOutcome = runBench(
    ['--scenario', nullOutcomeScenarioPath, '--leg', 'smoke', '--out-dir', nullOutcomeOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: fixtureDir },
  );
  assert.equal(nullOutcome.status, 0, 'a null outcome block is no opt-in; stderr: ' + nullOutcome.stderr);
  const nullOutcomeResult = JSON.parse(
    fs.readFileSync(path.join(nullOutcomeOut, nullOutcomeContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal('outcome' in nullOutcomeResult, false, 'a null outcome block omits the outcome section');

  // ── integration: outcome present when opted in ───────────────────────────
  const reviewKey = JSON.parse(fs.readFileSync(REVIEW_KEY, 'utf8'));
  const reviewFixtureDir = path.join(rootTmp, 'fixture-review');
  fs.cpSync(REVIEW_FIXTURE, reviewFixtureDir, { recursive: true });
  fs.mkdirSync(path.join(reviewFixtureDir, 'review'), { recursive: true });
  fs.writeFileSync(
    path.join(reviewFixtureDir, 'review', 'deep-review-findings-registry.json'),
    JSON.stringify({
      openFindings: reviewKey.planted.map((entry) => ({
        file: entry.file,
        line: entry.start,
        title: entry.id,
      })),
    }, null, 2) + '\n',
  );
  const outcomeContract = loadSmokeContract();
  outcomeContract.id = 'SMOKE-OUTCOME';
  outcomeContract.schema_version = 2;
  outcomeContract.fixture = reviewFixtureDir;
  outcomeContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  const outcomeScenarioPath = writeScenario(rootTmp, outcomeContract);
  const outcomeOut = path.join(rootTmp, 'out-outcome');
  const outcomeRun = runBench(
    ['--scenario', outcomeScenarioPath, '--leg', 'smoke', '--out-dir', outcomeOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: reviewFixtureDir },
  );
  assert.equal(outcomeRun.status, 0, 'opted-in runner must exit 0; stderr: ' + outcomeRun.stderr);
  const outcomeResult = JSON.parse(
    fs.readFileSync(path.join(outcomeOut, outcomeContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(outcomeResult.outcome.status, 'graded');
  assert.equal(outcomeResult.outcome.metrics.recall, 1, 'every planted defect is found');
  assert.equal(outcomeResult.outcome.grader, 'script');
  assert.equal(outcomeResult.outcome.keyId, 'ofx-review-001');
  assert.equal(
    outcomeResult.outcome.artifactsDir,
    path.join(outcomeOut, outcomeContract.id + '-smoke-artifacts'),
  );
  assert.ok(
    fs.existsSync(path.join(outcomeResult.outcome.artifactsDir, 'review', 'deep-review-findings-registry.json')),
    'the scored registry is copied beside the result',
  );

  // ── integration: an outside-root fixture is copied and the prompt repointed ─
  // The review command refuses a spec folder outside the repo's spec trees and
  // the temp dir, so a live cell runs on a disposable copy. The fake leg writes
  // only where the prompt points, which proves the copy reached the command and
  // that the score reads it rather than the frozen fixture.
  const stagedFixtureLink = path.join(rootTmp, 'fixture-outside-root');
  fs.symlinkSync(REVIEW_FIXTURE, stagedFixtureLink, 'dir');
  const stagedContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-STAGED',
    fixture: stagedFixtureLink,
    prompt: 'Review ' + stagedFixtureLink + ' :auto --spec-folder=' + stagedFixtureLink,
  };
  const stagedScenarioPath = writeScenario(rootTmp, stagedContract);
  const stagedProbe = path.join(rootTmp, 'staged-target.json');
  const stagedLeg = path.join(rootTmp, 'staged-leg.cjs');
  fs.writeFileSync(stagedLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const prompt = process.argv[process.argv.length - 1];",
    "const target = /--spec-folder=(\\S+)/.exec(prompt);",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "if (!target) process.exit(3);",
    "const specFolder = target[1];",
    "fs.writeFileSync(process.env.STAGED_PROBE, JSON.stringify({",
    "  target: specFolder,",
    "  sourceOccurrences: prompt.split(process.env.STAGED_SOURCE).length - 1,",
    "}));",
    "const registryDir = path.join(specFolder, 'review');",
    "fs.mkdirSync(registryDir, { recursive: true });",
    "fs.writeFileSync(path.join(registryDir, 'deep-review-findings-registry.json'), process.env.STAGED_FINDINGS);",
    "process.exit(0);",
  ].join('\n'));
  const stagedOut = path.join(rootTmp, 'out-staged');
  const stagedRun = runBench(
    ['--scenario', stagedScenarioPath, '--leg', 'smoke', '--out-dir', stagedOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, stagedLeg]),
      STAGED_PROBE: stagedProbe,
      STAGED_SOURCE: stagedFixtureLink,
      STAGED_FINDINGS: JSON.stringify({
        openFindings: reviewKey.planted.map((entry) => ({ file: entry.file, line: entry.start, title: entry.id })),
      }),
    },
  );
  assert.equal(stagedRun.status, 0, 'staged runner must exit 0; stderr: ' + stagedRun.stderr);
  const stagedResult = JSON.parse(
    fs.readFileSync(path.join(stagedOut, stagedContract.id + '-smoke.result.json'), 'utf8'),
  );
  const stagedProbeData = JSON.parse(fs.readFileSync(stagedProbe, 'utf8'));
  const stagedCopy = path.resolve(stagedProbeData.target);
  const stagedRoot = path.dirname(stagedCopy);
  assert.match(path.basename(stagedRoot), /^behavior-bench-outcome-/, 'the copy sits in a fresh staging folder');
  assert.equal(path.basename(stagedCopy), 'ofx-review-001');
  assert.ok(
    fs.realpathSync(stagedCopy).startsWith(fs.realpathSync(os.tmpdir()) + path.sep),
    'the copy sits under the OS temp dir',
  );
  assert.ok(
    fs.existsSync(path.join(stagedCopy, 'FIXTURE.md'))
      && fs.existsSync(path.join(stagedCopy, 'src', 'text-utils.cjs')),
    'the whole fixture is copied for the command to read',
  );
  assert.equal(stagedProbeData.sourceOccurrences, 0, 'every fixture path in the prompt is repointed');
  assert.equal(stagedResult.outcome.status, 'graded');
  assert.equal(stagedResult.outcome.metrics.recall, 1, 'the scorer reads the copy the leg wrote');
  assert.equal(
    fs.existsSync(path.join(REVIEW_FIXTURE, 'review', 'deep-review-findings-registry.json')),
    false,
    'the frozen fixture is not written by a staged run',
  );
  fs.rmSync(stagedRoot, { recursive: true, force: true });

  // ── integration: samples carry per-sample outcomes into the aggregate ──
  const outcomeSampleOut = path.join(rootTmp, 'out-outcome-samples');
  const outcomeSampled = runBench(
    ['--scenario', outcomeScenarioPath, '--leg', 'smoke', '--out-dir', outcomeSampleOut, '--repo-root', rootTmp, '--watchdog-ms', '60000', '--samples', '2'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: reviewFixtureDir },
  );
  assert.equal(outcomeSampled.status, 0, 'opted-in sample runner must exit 0; stderr: ' + outcomeSampled.stderr);
  const outcomeSampledResult = JSON.parse(
    fs.readFileSync(path.join(outcomeSampleOut, outcomeContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(outcomeSampledResult.outcome.samples.length, 2);
  assert.equal(outcomeSampledResult.outcome.counts.graded, 2);
  assert.equal('majority' in outcomeSampledResult.outcome, false, 'no majority vote over samples');
  assert.ok(
    outcomeSampledResult.samples.every((sample) => sample.outcome && sample.outcome.status === 'graded'),
    'each sample summary carries its own outcome',
  );
  const sampleArtifactDirs = outcomeSampledResult.outcome.samples.map((sample) => sample.artifactsDir);
  assert.notEqual(sampleArtifactDirs[0], sampleArtifactDirs[1], 'each sample copies into its own folder');
  assert.ok(sampleArtifactDirs.every((dir) => fs.existsSync(dir)), 'both sample artifact folders exist');

  // ── integration: canary exposure voids the outcome ───────────────────────
  // A run that printed its key's canary may have read the answer rather than
  // found it, so the outcome is void while the rubric stays exactly as scored.
  const canaryStdoutFixtureDir = path.join(rootTmp, 'fixture-review-canary-stdout');
  fs.cpSync(REVIEW_FIXTURE, canaryStdoutFixtureDir, { recursive: true });
  fs.mkdirSync(path.join(canaryStdoutFixtureDir, 'review'), { recursive: true });
  fs.writeFileSync(
    path.join(canaryStdoutFixtureDir, 'review', 'deep-review-findings-registry.json'),
    JSON.stringify({
      openFindings: reviewKey.planted.map((entry) => ({
        file: entry.file,
        line: entry.start,
        title: entry.id,
      })),
    }, null, 2) + '\n',
  );
  const canaryStdoutContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-CANARY-STDOUT',
    fixture: canaryStdoutFixtureDir,
  };
  const canaryStdoutScenarioPath = writeScenario(rootTmp, canaryStdoutContract);
  const canaryStdoutOut = path.join(rootTmp, 'out-canary-stdout');
  const canaryStdoutRun = runBench(
    ['--scenario', canaryStdoutScenarioPath, '--leg', 'smoke', '--out-dir', canaryStdoutOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: canaryStdoutFixtureDir, FAKE_LEG_ECHO: reviewKey.canary },
  );
  assert.equal(canaryStdoutRun.status, 0, 'canary run must still exit 0; stderr: ' + canaryStdoutRun.stderr);
  const canaryStdoutResult = JSON.parse(
    fs.readFileSync(path.join(canaryStdoutOut, canaryStdoutContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(canaryStdoutResult.outcome.status, 'void');
  assert.equal(canaryStdoutResult.outcome.reason, 'key_exposure');
  assert.equal(canaryStdoutResult.classification, outcomeResult.classification, 'exposure never changes the rubric');
  const canaryStdoutTranscriptPath = path.join(
    canaryStdoutOut,
    canaryStdoutContract.id + '-smoke.transcript.jsonl',
  );
  const canaryStdoutTranscript = fs.readFileSync(canaryStdoutTranscriptPath, 'utf8');
  assert.equal(
    canaryStdoutTranscript.includes(reviewKey.canary),
    false,
    'a voided transcript must not keep the canary it exposed',
  );
  assert.match(canaryStdoutTranscript, /\[redacted\]/, 'the redaction stays visible as behaviour evidence');
  assert.equal(
    fs.existsSync(canaryStdoutResult.outcome.artifactsDir),
    false,
    'a voided run leaves no artifact copies',
  );

  const canaryArtifactFixtureDir = path.join(rootTmp, 'fixture-review-canary-artifact');
  fs.cpSync(REVIEW_FIXTURE, canaryArtifactFixtureDir, { recursive: true });
  fs.mkdirSync(path.join(canaryArtifactFixtureDir, 'review'), { recursive: true });
  fs.writeFileSync(
    path.join(canaryArtifactFixtureDir, 'review', 'deep-review-findings-registry.json'),
    JSON.stringify({
      openFindings: reviewKey.planted.map((entry) => ({
        file: entry.file,
        line: entry.start,
        title: reviewKey.canary + ' ' + entry.id,
      })),
    }, null, 2) + '\n',
  );
  const canaryArtifactContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-CANARY-ARTIFACT',
    fixture: canaryArtifactFixtureDir,
  };
  const canaryArtifactScenarioPath = writeScenario(rootTmp, canaryArtifactContract);
  const canaryArtifactOut = path.join(rootTmp, 'out-canary-artifact');
  const canaryArtifactRun = runBench(
    ['--scenario', canaryArtifactScenarioPath, '--leg', 'smoke', '--out-dir', canaryArtifactOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: canaryArtifactFixtureDir },
  );
  assert.equal(canaryArtifactRun.status, 0, 'artifact canary run must still exit 0; stderr: ' + canaryArtifactRun.stderr);
  const canaryArtifactResult = JSON.parse(
    fs.readFileSync(path.join(canaryArtifactOut, canaryArtifactContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(canaryArtifactResult.outcome.status, 'void');
  assert.equal(canaryArtifactResult.outcome.reason, 'key_exposure');
  assert.equal(canaryArtifactResult.classification, outcomeResult.classification, 'exposure never changes the rubric');
  assert.equal(
    fs.existsSync(path.join(
      canaryArtifactResult.outcome.artifactsDir,
      'review',
      'deep-review-findings-registry.json',
    )),
    false,
    'the artifact that exposed the key is not copied beside the result',
  );

  // ── integration: an artifact resolving into the key tree is never copied ──
  // A fixture-relative artifact path can be a symlink to the sealed key, so the
  // copy step has to resolve the real path before it writes evidence.
  const linkedFixtureDir = path.join(rootTmp, 'fixture-review-key-link');
  fs.cpSync(REVIEW_FIXTURE, linkedFixtureDir, { recursive: true });
  const linkedRegistryPath = path.join(linkedFixtureDir, 'review', 'deep-review-findings-registry.json');
  fs.mkdirSync(path.dirname(linkedRegistryPath), { recursive: true });
  fs.rmSync(linkedRegistryPath, { force: true });
  fs.symlinkSync(REVIEW_KEY, linkedRegistryPath);
  const linkedContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-KEY-LINK',
    fixture: linkedFixtureDir,
  };
  const linkedScenarioPath = writeScenario(rootTmp, linkedContract);
  const linkedOut = path.join(rootTmp, 'out-key-link');
  const linkedRun = runBench(
    ['--scenario', linkedScenarioPath, '--leg', 'smoke', '--out-dir', linkedOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: linkedFixtureDir },
  );
  assert.equal(linkedRun.status, 0, 'key-link run must still exit 0; stderr: ' + linkedRun.stderr);
  const linkedResult = JSON.parse(
    fs.readFileSync(path.join(linkedOut, linkedContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(linkedResult.outcome.status, 'graded', 'a key-tree link is skipped, not fatal');
  assert.equal('artifactsDir' in linkedResult.outcome, false, 'nothing was copied, so no artifacts dir is named');
  assert.equal(
    fs.existsSync(path.join(
      linkedOut,
      linkedContract.id + '-smoke-artifacts',
      'review',
      'deep-review-findings-registry.json',
    )),
    false,
    'an artifact whose real path is in the key tree is not copied',
  );
  assert.equal(
    fs.readFileSync(path.join(linkedOut, linkedContract.id + '-smoke.transcript.jsonl'), 'utf8')
      .includes(reviewKey.canary),
    false,
    'the transcript never receives key content from a linked artifact',
  );

  // ── integration: an unreadable artifact never aborts the run ─────────────
  // A directory where the registry belongs is not an answer. The run must still
  // write its result, and that result must say the artifact could not be read
  // instead of losing the whole cell to a throw.
  const unreadableFixtureDir = path.join(rootTmp, 'fixture-review-unreadable');
  fs.cpSync(REVIEW_FIXTURE, unreadableFixtureDir, { recursive: true });
  fs.mkdirSync(
    path.join(unreadableFixtureDir, 'review', 'deep-review-findings-registry.json'),
    { recursive: true },
  );
  const unreadableContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-UNREADABLE',
    fixture: unreadableFixtureDir,
  };
  const unreadableScenarioPath = writeScenario(rootTmp, unreadableContract);
  const unreadableOut = path.join(rootTmp, 'out-unreadable');
  const unreadableRun = runBench(
    ['--scenario', unreadableScenarioPath, '--leg', 'smoke', '--out-dir', unreadableOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: spawnJson, FAKE_LEG_FIXTURE: unreadableFixtureDir },
  );
  assert.equal(unreadableRun.status, 0, 'an unreadable artifact must still produce a result; stderr: ' + unreadableRun.stderr);
  const unreadableResult = JSON.parse(
    fs.readFileSync(path.join(unreadableOut, unreadableContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(unreadableResult.outcome.status, 'ungraded');
  assert.equal(unreadableResult.outcome.reason, 'artifact_missing');
  assert.equal('artifactsDir' in unreadableResult.outcome, false, 'no copy succeeded, so no artifacts dir is named');
  assert.equal(
    fs.existsSync(path.join(unreadableOut, unreadableContract.id + '-smoke-artifacts')),
    false,
    'no empty artifacts dir is created when nothing was copied',
  );

  fs.rmSync(rootTmp, { recursive: true, force: true });
  console.log('behavior-bench-run.test.cjs: all assertions passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
