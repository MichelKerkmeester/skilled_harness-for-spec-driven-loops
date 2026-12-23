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
const { spawn, spawnSync } = require('node:child_process');

const RUNNER = path.join(__dirname, '..', 'behavior-bench-run.cjs');
const FAKE_LEG = path.join(__dirname, 'fixtures', 'fake-leg.js');
const SMOKE_SCENARIO = path.join(__dirname, 'fixtures', 'SMOKE-000-fake.md');
const REVIEW_FIXTURE = path.join(__dirname, '..', 'outcome-fixtures', 'ofx-review-001');
const LOOP_FIXTURE = path.join(__dirname, '..', 'outcome-fixtures', 'ofx-loop-001');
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

function listFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

// The runner loads the Vibe version rule from the runtime scripts beside its skill folder,
// so a private copy of the runner needs that file at the same relative place.
function copyVibeVersionRule(runnerDir) {
  const relativeRule = path.join('..', '..', 'runtime', 'scripts', 'vibe-version.cjs');
  const target = path.join(runnerDir, relativeRule);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(path.dirname(RUNNER), relativeRule), target);
}

function runBench(args, env, runner = RUNNER) {
  return spawnSync(process.execPath, [runner, ...args], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    // Only a guard against a hang: a busy machine needs well over the usual seconds.
    timeout: 180000,
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function gitRead(args, cwd = process.cwd()) {
  return spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 20000,
  });
}

function outcomeKeyGitState(keysRelative, cwd = process.cwd()) {
  const status = gitRead(['status', '--porcelain'], cwd);
  assert.equal(status.status, 0, 'git status exits 0; stderr: ' + status.stderr);
  const listing = gitRead(['ls-files', '-v', '--', keysRelative], cwd);
  assert.equal(listing.status, 0, 'git ls-files -v exits 0; stderr: ' + listing.stderr);
  return {
    outcomeKeyStatusLines: status.stdout
      .split(/\r?\n/)
      .filter((line) => line.includes('outcome-keys')),
    skipWorktreeLines: listing.stdout
      .split(/\r?\n/)
      .filter((line) => line.length > 0 && !line.startsWith('H ')),
  };
}

async function waitForJsonFile(filePath, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(filePath)) {
      try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      } catch {
        // The probe write can race the poll; an unreadable snapshot is retried.
      }
    }
    await sleep(25);
  }
  throw new Error('timed out waiting for probe file: ' + filePath);
}

function waitForChildExit(child, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve({ code: child.exitCode, signal: child.signalCode });
      return;
    }
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('timed out waiting for runner child exit'));
    }, timeoutMs);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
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
  assert.equal(typeof bench.effectiveTimeouts, 'function', 'the effective timeout helper is exported');
  assert.equal(typeof bench.watchdogActivityMs, 'function', 'the watchdog activity helper is exported');
  assert.deepEqual(Object.keys(bench.LEG_TABLE).sort(), [
    'claude-cli', 'deepseek', 'glm-max', 'gpt-fast-high', 'gpt-fast-med',
    'opencode-go-flash', 'pi-opencode-go-flash', 'vibe-flash',
  ]);
  assert.deepEqual(bench.LOCKED_MULTI_CAUSE_CELL_IDS, ['CXB-004']);
  const deepseekArgs = bench.buildSpawnArgs('deepseek', loadSmokeContract());
  assert.deepEqual(deepseekArgs.slice(0, 5), ['opencode', 'run', '--standalone', '-m', 'deepseek/deepseek-v4-pro']);
  assert.ok(deepseekArgs.includes('--format'), 'deepseek leg uses opencode JSON format');

  // Each Flash route keeps its own command line: the provider is part of the
  // leg's identity, so the model id and the route's fixed flags are pinned here.
  const launchFor = (legName) => bench.buildLegLaunch(legName, loadSmokeContract(), {
    repoRoot: process.cwd(),
    keyReader: () => 'sentinel',
  });

  const opencodeGoLaunch = launchFor('opencode-go-flash');
  const opencodeGoArgs = opencodeGoLaunch.argv;
  assert.deepEqual(
    opencodeGoArgs.slice(0, 5),
    ['opencode', 'run', '--standalone', '-m', 'opencode-go/deepseek-v4.1-flash#max'],
    'the OpenCode Go leg carries the Flash model at max effort',
  );
  assert.ok(opencodeGoArgs.includes('--auto'), 'the OpenCode Go leg skips permission prompts');
  assert.ok(opencodeGoArgs.includes('--format'), 'the OpenCode Go leg uses opencode JSON format');
  assert.equal(
    opencodeGoLaunch.budgetMultiplier,
    2,
    'the OpenCode Go launch descriptor doubles the run budget for its silent subagents',
  );

  // A subagent writes iteration state under the shared deep-loop state folder
  // instead of the watched fixture, so a fresh mtime there counts as activity.
  const watchdogRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-watchdog-activity-'));
  try {
    const stateFile = path.join(
      watchdogRoot,
      '.skilled',
      'skills',
      '.state',
      'deep-loop',
      'run-1',
      'review',
      'iterations',
      'iteration-001.md',
    );
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, '# iteration\n', 'utf8');
    const stateMtime = fs.statSync(stateFile).mtimeMs;
    const activity = bench.watchdogActivityMs({
      fixtureDir: path.join(watchdogRoot, 'fixture'),
      repoRoot: watchdogRoot,
      lastDataActivityMs: 1,
    });
    assert.ok(
      activity >= stateMtime && activity > 1,
      'the watchdog activity clock counts a fresh mtime under the deep-loop state folder',
    );
    assert.equal(
      bench.watchdogActivityMs({
        fixtureDir: null,
        repoRoot: path.join(watchdogRoot, 'no-state-root'),
        lastDataActivityMs: 12345,
      }),
      12345,
      'a missing deep-loop state folder keeps the last data activity time',
    );
  } finally {
    fs.rmSync(watchdogRoot, { recursive: true, force: true });
  }

  const watchdogScopeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-watchdog-scope-'));
  try {
    const scopedStateDir = path.join(
      watchdogScopeRoot,
      '.skilled',
      'skills',
      '.state',
      'deep-loop',
      'run-old',
    );
    fs.mkdirSync(scopedStateDir, { recursive: true });
    const startedAt = Date.now() - 10000;
    const oldStateFile = path.join(scopedStateDir, 'iteration-001.md');
    fs.writeFileSync(oldStateFile, '# old iteration\n', 'utf8');
    const oldTime = new Date(startedAt - 60000);
    fs.utimesSync(oldStateFile, oldTime, oldTime);
    assert.equal(
      bench.watchdogActivityMs({
        fixtureDir: null,
        repoRoot: watchdogScopeRoot,
        lastDataActivityMs: 7,
        startedAtMs: startedAt,
        nowMs: Date.now(),
      }),
      7,
      'deep-loop state files older than the run start do not count as activity',
    );
    const freshStateFile = path.join(scopedStateDir, 'iteration-002.md');
    fs.writeFileSync(freshStateFile, '# fresh iteration\n', 'utf8');
    const freshTime = new Date(startedAt + 2000);
    fs.utimesSync(freshStateFile, freshTime, freshTime);
    const freshActivity = bench.watchdogActivityMs({
      fixtureDir: null,
      repoRoot: watchdogScopeRoot,
      lastDataActivityMs: 7,
      startedAtMs: startedAt,
      nowMs: Date.now(),
    });
    assert.equal(
      freshActivity,
      fs.statSync(freshStateFile).mtimeMs,
      'deep-loop state files modified after the run start count as activity',
    );
    fs.rmSync(freshStateFile, { force: true });
    const futureStateFile = path.join(scopedStateDir, 'iteration-003.md');
    fs.writeFileSync(futureStateFile, '# future iteration\n', 'utf8');
    const futureTime = new Date(Date.now() + 3600000);
    fs.utimesSync(futureStateFile, futureTime, futureTime);
    const clampNow = Date.now();
    assert.equal(
      bench.watchdogActivityMs({
        fixtureDir: null,
        repoRoot: watchdogScopeRoot,
        lastDataActivityMs: 7,
        startedAtMs: startedAt,
        nowMs: clampNow,
      }),
      7,
      'a future deep-loop state mtime is ignored instead of resetting the watchdog',
    );
    assert.equal(
      bench.watchdogActivityMs({
        fixtureDir: null,
        repoRoot: watchdogScopeRoot,
        lastDataActivityMs: 7,
        startedAtMs: startedAt,
        nowMs: clampNow + 300000,
      }),
      7,
      'a future deep-loop state mtime stays ignored on later watchdog ticks',
    );
  } finally {
    fs.rmSync(watchdogScopeRoot, { recursive: true, force: true });
  }

  const vibeArgsLaunch = launchFor('vibe-flash');
  const vibeArgs = vibeArgsLaunch.argv;
  vibeArgsLaunch.cleanup();
  assert.equal(vibeArgs[0], 'vibe');
  const vibeModelAt = vibeArgs.indexOf('--model');
  assert.ok(vibeModelAt > 0, 'the Vibe leg names its model flag');
  assert.equal(vibeArgs[vibeModelAt + 1], 'deepseek-flash', 'the Vibe leg carries the Flash alias');
  assert.ok(vibeArgs.includes('--auto-approve'), 'the Vibe leg auto-approves headless shell commands');
  assert.equal(vibeArgs.includes('--thinking'), false, 'the Vibe leg passes no --thinking flag');

  const piArgs = launchFor('pi-opencode-go-flash').argv;
  assert.equal(piArgs[0], 'pi', 'the Pi leg starts pi directly');
  assert.ok(piArgs.includes('opencode-go/deepseek-v4.1-flash'), 'the Pi leg carries the opencode-go Flash model id');
  const piThinkingAt = piArgs.indexOf('--thinking');
  assert.ok(piThinkingAt > 0, 'the Pi leg names its effort flag');
  assert.equal(piArgs[piThinkingAt + 1], 'max', 'the Pi leg starts at max effort');
  const piModeAt = piArgs.indexOf('--mode');
  assert.ok(piModeAt > 0, 'the Pi leg names its output mode flag');
  assert.equal(piArgs[piModeAt + 1], 'json', 'the Pi leg emits the JSON event stream');
  assert.equal(piModeAt, piThinkingAt + 2, 'the Pi leg passes --mode json after --thinking max');

  // ── launch descriptors: Vibe cwd/home/key and the Pi child env ───────────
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
  assert.equal(vibeLaunch.env.AI_SESSION_CHILD, '1', 'the Vibe child env marks the headless session as a child');
  assert.equal(
    JSON.stringify(vibeLaunch.argv).includes(sentinelKey),
    false,
    'the sentinel key never enters argv',
  );
  const vibePromptAt = vibeLaunch.argv.indexOf('--prompt-file');
  assert.ok(vibePromptAt > 0, 'the Vibe launch names its prompt-file flag');
  const vibePromptFile = vibeLaunch.argv[vibePromptAt + 1];
  assert.ok(
    fs.existsSync(vibePromptFile) && fs.statSync(vibePromptFile).isFile(),
    'the Vibe launch --prompt-file names an existing file',
  );
  const vibeOutputAt = vibeLaunch.argv.indexOf('--output-dir');
  assert.ok(vibeOutputAt > 0, 'the Vibe launch names its output-dir flag');
  const vibeOutputDir = vibeLaunch.argv[vibeOutputAt + 1];
  assert.ok(
    fs.existsSync(vibeOutputDir) && fs.statSync(vibeOutputDir).isDirectory(),
    'the Vibe launch --output-dir names an existing directory',
  );
  assert.ok(vibeLaunch.argv.includes('--trust'), 'the Vibe launch trusts the repository');
  const vibeAddDirAt = vibeLaunch.argv.indexOf('--add-dir');
  assert.ok(vibeAddDirAt > 0, 'the Vibe launch names its add-dir flag');
  assert.equal(
    vibeLaunch.argv[vibeAddDirAt + 1],
    process.cwd(),
    'the Vibe launch adds the repository root',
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

  // A child that echoes the Vibe key from its environment must not persist it
  // through the transcript or the result JSON.
  const redactionRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-vibe-redaction-'));
  const redactionLeg = path.join(redactionRoot, 'redaction-leg.js');
  fs.writeFileSync(redactionLeg, [
    "const key = process.env.MISTRAL_API_KEY || '';",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "process.stdout.write('leaked key ' + key + '\\n');",
    "process.stderr.write('stderr key ' + key + '\\n');",
    'process.exit(0);',
  ].join('\n'));
  const redactionContract = loadSmokeContract();
  redactionContract.id = 'SMOKE-VIBE-REDACTION';
  redactionContract.fixture = path.join(redactionRoot, 'fixture');
  fs.mkdirSync(redactionContract.fixture, { recursive: true });
  const redactionScenarioPath = writeScenario(redactionRoot, redactionContract);
  const redactionOut = path.join(redactionRoot, 'out');
  const redactionRun = runBench(
    ['--scenario', redactionScenarioPath, '--leg', 'vibe-flash', '--out-dir', redactionOut, '--repo-root', redactionRoot, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, redactionLeg]),
      MISTRAL_API_KEY: sentinelKey,
    },
  );
  const redactionResultPath = path.join(redactionOut, redactionContract.id + '-vibe-flash.result.json');
  const redactionTranscriptPath = path.join(redactionOut, redactionContract.id + '-vibe-flash.transcript.jsonl');
  const redactionResultText = fs.existsSync(redactionResultPath)
    ? fs.readFileSync(redactionResultPath, 'utf8')
    : '';
  const redactionTranscript = fs.existsSync(redactionTranscriptPath)
    ? fs.readFileSync(redactionTranscriptPath, 'utf8')
    : '';
  fs.rmSync(redactionRoot, { recursive: true, force: true });
  assert.equal(redactionRun.status, 0, 'redaction run must exit 0; stderr: ' + redactionRun.stderr);
  assert.equal(
    redactionTranscript.includes(sentinelKey),
    false,
    'child stdout echoing the Vibe key is redacted from the transcript',
  );
  assert.match(redactionTranscript, /\[redacted\]/, 'the transcript marks the redacted secret');
  assert.equal(
    redactionResultText.includes(sentinelKey),
    false,
    'child stdout echoing the Vibe key is redacted from the result JSON',
  );

  // Credential-shaped env names also cover numeric settings and booleans;
  // redacting those cuts digits out of ordinary numbers, so only non-setting
  // values are treated as launch secrets. Short and slash-bearing keys still
  // leak data and must be redacted like any other credential value.
  const thresholdRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-secret-threshold-'));
  const thresholdLeg = path.join(thresholdRoot, 'secret-threshold-leg.js');
  const longLaunchSecret = 'sentinel'.repeat(5);
  const shortKeySecret = 'abc1234';
  const slashKeySecret = 'sk-live/abc/def12345';
  const escapedLaunchSecret = 'esc"aped\\key-1234';
  const shortNumericToken = '9999';
  const longNumericToken = '1234567890123456';
  fs.writeFileSync(thresholdLeg, [
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "process.stdout.write('echo key ' + (process.env.BENCH_TEST_API_KEY || '') + '\\n');",
    "process.stdout.write('short key ' + (process.env.BENCH_TEST_SHORT_KEY || '') + '\\n');",
    "process.stdout.write('slash key ' + (process.env.BENCH_TEST_SLASH_KEY || '') + '\\n');",
    "process.stdout.write('escaped ' + JSON.stringify({ value: process.env.BENCH_TEST_ESCAPED_KEY || '' }) + '\\n');",
    "process.stdout.write(JSON.stringify({ tool: 'task', subagent_type: 'deep-research', note: JSON.stringify({ value: process.env.BENCH_TEST_ESCAPED_KEY || '' }) }) + '\\n');",
    "process.stdout.write('cost 0.000' + (process.env.BENCH_TEST_TOKEN || '') + '\\n');",
    "process.stdout.write('long number ' + (process.env.BENCH_TEST_LONG_TOKEN || '') + '\\n');",
    'process.exit(0);',
  ].join('\n'));
  const thresholdContract = loadSmokeContract();
  thresholdContract.id = 'SMOKE-SECRET-THRESHOLD';
  thresholdContract.fixture = path.join(thresholdRoot, 'fixture');
  fs.mkdirSync(thresholdContract.fixture, { recursive: true });
  const thresholdScenarioPath = writeScenario(thresholdRoot, thresholdContract);
  const thresholdOut = path.join(thresholdRoot, 'out');
  const thresholdRun = runBench(
    ['--scenario', thresholdScenarioPath, '--leg', 'smoke', '--out-dir', thresholdOut, '--repo-root', thresholdRoot, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, thresholdLeg]),
      BENCH_TEST_API_KEY: longLaunchSecret,
      BENCH_TEST_SHORT_KEY: shortKeySecret,
      BENCH_TEST_SLASH_KEY: slashKeySecret,
      BENCH_TEST_ESCAPED_KEY: escapedLaunchSecret,
      BENCH_TEST_TOKEN: shortNumericToken,
      BENCH_TEST_LONG_TOKEN: longNumericToken,
    },
  );
  const thresholdTranscriptPath = path.join(thresholdOut, thresholdContract.id + '-smoke.transcript.jsonl');
  const thresholdTranscript = fs.existsSync(thresholdTranscriptPath)
    ? fs.readFileSync(thresholdTranscriptPath, 'utf8')
    : '';
  const thresholdResultPath = path.join(thresholdOut, thresholdContract.id + '-smoke.result.json');
  const thresholdResultText = fs.existsSync(thresholdResultPath)
    ? fs.readFileSync(thresholdResultPath, 'utf8')
    : '';
  fs.rmSync(thresholdRoot, { recursive: true, force: true });
  assert.equal(thresholdRun.status, 0, 'secret threshold run must exit 0; stderr: ' + thresholdRun.stderr);
  assert.equal(
    thresholdTranscript.includes(longLaunchSecret),
    false,
    'a 40-character key value is redacted from the transcript',
  );
  assert.match(
    thresholdTranscript,
    /echo key \[redacted\]/,
    'the 40-character key value is replaced by the redaction marker',
  );
  assert.equal(
    thresholdTranscript.includes(shortKeySecret),
    false,
    'a 7-character key value is redacted from the transcript',
  );
  assert.match(
    thresholdTranscript,
    /short key \[redacted\]/,
    'the short key value is replaced by the redaction marker',
  );
  assert.equal(
    thresholdTranscript.includes(slashKeySecret),
    false,
    'a key value containing a slash is redacted from the transcript',
  );
  assert.match(
    thresholdTranscript,
    /slash key \[redacted\]/,
    'the slash-bearing key value is replaced by the redaction marker',
  );
  const escapedLaunchSecretSpelling = JSON.stringify(escapedLaunchSecret).slice(1, -1);
  assert.equal(
    thresholdTranscript.includes(escapedLaunchSecret),
    false,
    'an escaped key value containing quotes and backslashes is redacted from the transcript',
  );
  assert.equal(
    thresholdTranscript.includes(escapedLaunchSecretSpelling),
    false,
    'the JSON-escaped spelling of a launch secret is redacted from the transcript',
  );
  assert.match(
    thresholdTranscript,
    /escaped .*\[redacted\]/,
    'the escaped secret line keeps its visible redaction marker',
  );
  assert.equal(
    thresholdResultText.includes(escapedLaunchSecret),
    false,
    'an escaped key value is redacted from the result JSON',
  );
  assert.equal(
    thresholdResultText.includes(escapedLaunchSecretSpelling),
    false,
    'the JSON-escaped spelling of a launch secret is redacted from the result JSON',
  );
  assert.match(
    thresholdTranscript,
    new RegExp('cost 0\\.000' + shortNumericToken),
    'a short numeric value under a TOKEN-named variable is not redacted',
  );
  assert.match(
    thresholdTranscript,
    new RegExp('long number ' + longNumericToken),
    'a 16-digit numeric value under a TOKEN-named variable is not redacted',
  );

  // A Vibe launch owns a disposable home and scratch cwd, and every exit path
  // must remove both so no model session log leaks in the temp or state tree.
  const vibeCleanupRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-vibe-cleanup-'));
  const vibeFakeBin = path.join(vibeCleanupRoot, 'bin');
  fs.mkdirSync(vibeFakeBin, { recursive: true });
  const fakeSecurity = path.join(vibeFakeBin, 'security');
  fs.writeFileSync(fakeSecurity, [
    '#!/bin/sh',
    'if [ "$1" = "find-generic-password" ]; then',
    "  printf '%s\\n' 'bench-sentinel-vibe-key'",
    '  exit 0',
    'fi',
    'exit 1',
  ].join('\n'));
  fs.chmodSync(fakeSecurity, 0o755);
  const fakeVibeChild = path.join(vibeCleanupRoot, 'vibe-child.cjs');
  fs.writeFileSync(fakeVibeChild, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    'const vibeHome = process.env.VIBE_HOME;',
    'const originalParent = process.ppid;',
    'const probe = {',
    '  vibeHome,',
    '  cwd: process.cwd(),',
    '  keyPresent: process.env.MISTRAL_API_KEY === "bench-sentinel-vibe-key",',
    '  childFlag: process.env.AI_SESSION_CHILD,',
    '};',
    "const pluginDir = path.join(vibeHome, 'sessions', 'plugins');",
    "fs.mkdirSync(pluginDir, { recursive: true });",
    "const sessionLog = path.join(pluginDir, 'session.log');",
    "fs.writeFileSync(sessionLog, 'model session log\\n');",
    'fs.chmodSync(sessionLog, 0o400);',
    'fs.chmodSync(pluginDir, 0o500);',
    'fs.writeFileSync(process.env.VIBE_CLEANUP_PROBE, JSON.stringify(probe));',
    "if (process.env.VIBE_CLEANUP_MODE === 'hang') {",
    '  setInterval(() => {',
    '    if (process.ppid !== originalParent) process.exit(0);',
    '  }, 25);',
    '} else {',
    "  process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "  process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    '  process.exit(0);',
    '}',
  ].join('\n'));
  const fakeVibe = path.join(vibeFakeBin, 'vibe');
  fs.writeFileSync(fakeVibe, [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "vibe 3.2.4"; exit 0; fi',
    'if [ "$1" = "--help" ]; then',
    '  echo "Usage: vibe --prompt-file <path> --output-dir <dir> --trust --add-dir <root> --model <name> --auto-approve"',
    '  exit 0',
    'fi',
    `exec '${process.execPath}' "$VIBE_FAKE_CHILD" "$@"`,
  ].join('\n'));
  fs.chmodSync(fakeVibe, 0o755);
  const vibeCleanupFixture = path.join(vibeCleanupRoot, 'fixture');
  fs.mkdirSync(vibeCleanupFixture, { recursive: true });
  const vibeCleanupContract = loadSmokeContract();
  vibeCleanupContract.id = 'SMOKE-VIBE-CLEANUP';
  vibeCleanupContract.fixture = vibeCleanupFixture;
  const vibeCleanupScenario = writeScenario(vibeCleanupRoot, vibeCleanupContract);
  const vibeCleanupEnv = (probePath, mode) => ({
    PATH: vibeFakeBin + path.delimiter + process.env.PATH,
    VIBE_FAKE_CHILD: fakeVibeChild,
    VIBE_CLEANUP_PROBE: probePath,
    VIBE_CLEANUP_MODE: mode,
  });
  const expectVibeScratchRemoved = (probe, label) => {
    assert.equal(
      path.basename(probe.vibeHome).startsWith('behavior-bench-vibe-home-'),
      true,
      label + ': the probe names the disposable Vibe home',
    );
    assert.equal(
      path.dirname(probe.cwd),
      path.join(process.cwd(), '.skilled', 'skills', '.state', 'behavior-bench-vibe'),
      label + ': the probe names the scratch cwd',
    );
    assert.equal(
      fs.existsSync(probe.vibeHome) || fs.existsSync(probe.cwd),
      false,
      'vibe launch removes its disposable home and scratch cwd on ' + label,
    );
  };
  const normalVibeProbe = path.join(vibeCleanupRoot, 'probe-normal.json');
  const normalVibeRun = runBench(
    ['--scenario', vibeCleanupScenario, '--leg', 'vibe-flash', '--out-dir', path.join(vibeCleanupRoot, 'out-normal'), '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
    vibeCleanupEnv(normalVibeProbe, 'normal'),
  );
  assert.equal(normalVibeRun.status, 0, 'vibe cleanup run exits 0; stderr: ' + normalVibeRun.stderr);
  const normalVibeProbeData = JSON.parse(fs.readFileSync(normalVibeProbe, 'utf8'));
  assert.equal(normalVibeProbeData.keyPresent, true, 'the fake Vibe run receives the keychain key');
  assert.equal(normalVibeProbeData.childFlag, '1', 'the fake Vibe run receives the headless child flag');
  expectVibeScratchRemoved(normalVibeProbeData, 'normal exit');

  const hardProbe = path.join(vibeCleanupRoot, 'probe-hard-timeout.json');
  const hardVibeRun = runBench(
    ['--scenario', vibeCleanupScenario, '--leg', 'vibe-flash', '--out-dir', path.join(vibeCleanupRoot, 'out-hard-timeout'), '--repo-root', process.cwd(), '--timeout-ms', '800', '--watchdog-ms', '60000'],
    vibeCleanupEnv(hardProbe, 'hang'),
  );
  assert.equal(hardVibeRun.status, 0, 'hard-timeout Vibe cleanup run exits 0; stderr: ' + hardVibeRun.stderr);
  expectVibeScratchRemoved(JSON.parse(fs.readFileSync(hardProbe, 'utf8')), 'hard timeout');

  const watchdogProbe = path.join(vibeCleanupRoot, 'probe-watchdog.json');
  const watchdogVibeRun = runBench(
    ['--scenario', vibeCleanupScenario, '--leg', 'vibe-flash', '--out-dir', path.join(vibeCleanupRoot, 'out-watchdog'), '--repo-root', process.cwd(), '--watchdog-ms', '100'],
    vibeCleanupEnv(watchdogProbe, 'hang'),
  );
  assert.equal(watchdogVibeRun.status, 0, 'watchdog Vibe cleanup run exits 0; stderr: ' + watchdogVibeRun.stderr);
  expectVibeScratchRemoved(JSON.parse(fs.readFileSync(watchdogProbe, 'utf8')), 'watchdog kill');

  for (const [signal, expectedCode] of [['SIGTERM', 143], ['SIGINT', 130]]) {
    const signalProbePath = path.join(vibeCleanupRoot, 'probe-signal-' + signal.toLowerCase() + '.json');
    const signalChild = spawn(process.execPath, [
      RUNNER,
      '--scenario', vibeCleanupScenario,
      '--leg', 'vibe-flash',
      '--out-dir', path.join(vibeCleanupRoot, 'out-signal-' + signal.toLowerCase()),
      '--repo-root', process.cwd(),
      '--watchdog-ms', '60000',
    ], {
      env: { ...process.env, ...vibeCleanupEnv(signalProbePath, 'hang') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let signalStderr = '';
    signalChild.stderr.on('data', (chunk) => { signalStderr += chunk; });
    try {
      const signalProbe = await waitForJsonFile(signalProbePath);
      assert.equal(
        fs.existsSync(signalProbe.vibeHome) && fs.existsSync(signalProbe.cwd),
        true,
        signal + ': the Vibe home and scratch cwd exist while the run is live',
      );
      signalChild.kill(signal);
      const exit = await waitForChildExit(signalChild);
      assert.equal(exit.code, expectedCode, signal + ' exits ' + expectedCode + '; stderr: ' + signalStderr);
      expectVibeScratchRemoved(signalProbe, signal + ' signal');
    } finally {
      if (signalChild.exitCode === null && signalChild.signalCode === null) {
        signalChild.kill('SIGKILL');
        try {
          await waitForChildExit(signalChild);
        } catch {
          // The child was already being torn down.
        }
      }
    }
  }
  fs.rmSync(vibeCleanupRoot, { recursive: true, force: true });

  // A descriptor-backed leg's spawn argv is the descriptor launch argv, so the
  // Vibe spawn carries the prompt-file launch instead of the bare leg table.
  // Building it must clean up the disposable Vibe home and scratch cwd.
  const spawnOptions = { repoRoot: process.cwd(), keyReader: () => sentinelKey };
  const vibeScratchParent = path.join(
    process.cwd(),
    '.skilled',
    'skills',
    '.state',
    'behavior-bench-vibe',
  );
  const scratchBefore = new Set(
    fs.existsSync(vibeScratchParent) ? fs.readdirSync(vibeScratchParent) : [],
  );
  const listVibeHomes = () => new Set(
    fs.readdirSync(os.tmpdir(), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith('behavior-bench-vibe-home-'))
      .map((entry) => entry.name),
  );
  const vibeHomesBefore = listVibeHomes();
  const spawnVibeArgs = bench.buildSpawnArgs('vibe-flash', loadSmokeContract(), spawnOptions);
  const scratchAfterSpawnArgs = new Set(
    fs.existsSync(vibeScratchParent) ? fs.readdirSync(vibeScratchParent) : [],
  );
  const leakedScratchEntries = [...scratchAfterSpawnArgs].filter((entry) => !scratchBefore.has(entry));
  const leakedVibeHomes = [...listVibeHomes()].filter((entry) => !vibeHomesBefore.has(entry));
  assert.equal(
    leakedScratchEntries.length,
    0,
    'buildSpawnArgs does not leak a Vibe scratch cwd: ' + leakedScratchEntries.join(', '),
  );
  assert.equal(
    leakedVibeHomes.length,
    0,
    'buildSpawnArgs does not leak a Vibe home: ' + leakedVibeHomes.join(', '),
  );
  const launchVibe = bench.buildLegLaunch('vibe-flash', loadSmokeContract(), spawnOptions);
  const shapeOfVibeArgv = (argv) => {
    const promptAt = argv.indexOf('--prompt-file');
    const outputAt = argv.indexOf('--output-dir');
    return {
      promptFile: argv[promptAt + 1],
      outputDir: argv[outputAt + 1],
      normalized: argv.map((value, index) => {
        if (index === promptAt + 1) return '<prompt-file>';
        if (index === outputAt + 1) return '<output-dir>';
        return value;
      }),
    };
  };
  const spawnVibeShape = shapeOfVibeArgv(spawnVibeArgs);
  const launchVibeShape = shapeOfVibeArgv(launchVibe.argv);
  assert.deepEqual(
    spawnVibeShape.normalized,
    launchVibeShape.normalized,
    'buildSpawnArgs matches buildLegLaunch for vibe-flash',
  );
  for (const flag of [
    '--prompt-file', '--output-dir', '--trust', '--add-dir', '--model', '--auto-approve',
  ]) {
    assert.ok(spawnVibeArgs.includes(flag), 'buildSpawnArgs Vibe argv carries ' + flag);
  }
  assert.equal(
    spawnVibeArgs[spawnVibeArgs.indexOf('--model') + 1],
    'deepseek-flash',
    'buildSpawnArgs Vibe argv carries the Flash alias',
  );
  assert.equal(
    spawnVibeArgs[spawnVibeArgs.indexOf('--add-dir') + 1],
    process.cwd(),
    'buildSpawnArgs Vibe argv adds the repository root',
  );
  assert.equal(
    fs.existsSync(spawnVibeShape.promptFile),
    false,
    'buildSpawnArgs cleans up its Vibe prompt file',
  );
  assert.equal(
    fs.existsSync(spawnVibeShape.outputDir),
    false,
    'buildSpawnArgs cleans up its Vibe output directory',
  );
  assert.deepEqual(
    bench.buildSpawnArgs('pi-opencode-go-flash', loadSmokeContract(), process.cwd()),
    bench.buildLegLaunch('pi-opencode-go-flash', loadSmokeContract(), { repoRoot: process.cwd() }).argv,
    'buildSpawnArgs matches buildLegLaunch for pi-opencode-go-flash',
  );
  const legacyClaudeArgs = bench.buildSpawnArgs('claude-cli', loadSmokeContract());
  assert.deepEqual(
    legacyClaudeArgs.slice(0, -1),
    bench.LEG_TABLE['claude-cli'],
    'legs without a launch descriptor keep their LEG_TABLE spawn args',
  );
  fs.rmSync(path.dirname(launchVibeShape.promptFile), { recursive: true, force: true });
  for (const entry of fs.readdirSync(vibeScratchParent)) {
    if (!scratchBefore.has(entry)) {
      fs.rmSync(path.join(vibeScratchParent, entry), { recursive: true, force: true });
    }
  }

  const piLaunch = bench.buildLegLaunch('pi-opencode-go-flash', loadSmokeContract(), {
    repoRoot: process.cwd(),
  });
  assert.equal(piLaunch.argv[0], 'pi', 'the Pi leg starts pi directly');
  assert.equal(piLaunch.env.PI_BLACKHOLE_PASSIVE, 'true', 'the Pi child env sets the passive flag');
  assert.equal(piLaunch.env.SYSTEM_SPEC_GATE_ENFORCE, '0', 'the Pi child env disables the documentation gate');
  assert.equal(piLaunch.env.AI_SESSION_CHILD, '1', 'the Pi child env marks the headless session as a child');
  assert.equal(piLaunch.cwd, process.cwd(), 'the Pi leg runs at the repository root');
  assert.equal(
    piLaunch.budgetMultiplier,
    2,
    'the Pi launch descriptor doubles the run budget for the slower Pi event stream',
  );
  assert.deepEqual(
    bench.effectiveTimeouts(900000, 120000, 2),
    { budgetMs: 1800000, watchdogMs: 240000 },
    'the Pi budget multiplier doubles both the hard budget and the watchdog window',
  );
  assert.deepEqual(
    bench.effectiveTimeouts(900000, 120000),
    { budgetMs: 900000, watchdogMs: 120000 },
    'the default budget multiplier keeps the base budget and watchdog window',
  );
  assert.equal(
    bench.buildLegLaunch('pi', loadSmokeContract(), { repoRoot: process.cwd() }),
    null,
    'a direct pi leg name is refused',
  );

  // ── leg binary/version preflight with injectable probes ──────────────────
  assert.equal(typeof bench.preflightLeg, 'function', 'the leg preflight is exported');
  const passProbes = (
    version,
    unconfirmed = [],
    wrapperPath = null,
  ) => ({
    resolveBinary: (binary) => '/fake/bin/' + binary,
    probeVersion: () => version,
    confirmFlags: () => unconfirmed,
    resolveWrapper: () => wrapperPath,
  });

  const opencodePreflight = bench.preflightLeg('opencode-go-flash', {
    probes: passProbes('opencode v2.5.1'),
  });
  assert.equal(opencodePreflight.leg, 'opencode-go-flash');
  assert.equal(opencodePreflight.binary, 'opencode');
  assert.equal(opencodePreflight.binaryPath, '/fake/bin/opencode');
  assert.equal(opencodePreflight.version, 'opencode v2.5.1', 'the probed version is recorded');
  assert.deepEqual(
    opencodePreflight.flags,
    ['--standalone', '-m', '--auto', '--format'],
    'the OpenCode Go preflight confirms its pinned flags',
  );

  const vibePreflight = bench.preflightLeg('vibe-flash', {
    probes: passProbes('vibe 3.2.7'),
  });
  assert.equal(vibePreflight.version, 'vibe 3.2.7', 'the Vibe preflight records its exact version');
  assert.deepEqual(
    vibePreflight.flags,
    ['--prompt-file', '--output-dir', '--trust', '--add-dir', '--model', '--auto-approve'],
    'the Vibe preflight confirms its pinned flags',
  );

  const piPreflight = bench.preflightLeg('pi-opencode-go-flash', {
    probes: passProbes('1.11.0'),
  });
  assert.equal(piPreflight.version, '1.11.0', 'the Pi preflight records its exact version');
  assert.equal('wrapperPath' in piPreflight, false, 'the Pi preflight probes no wrapper');
  assert.equal(
    bench.preflightLeg('smoke', { probes: passProbes('x') }),
    null,
    'a leg without a preflight pin skips the probe',
  );

  assert.throws(
    () => bench.preflightLeg('opencode-go-flash', {
      probes: { ...passProbes('opencode v2.5.1'), resolveBinary: () => null },
    }),
    (error) => /opencode-go-flash/.test(error.message) && /opencode/.test(error.message),
    'leg binary preflight refuses a missing or drifted binary and names the leg and input',
  );
  assert.throws(
    () => bench.preflightLeg('vibe-flash', { probes: passProbes('vibe 3.1.2') }),
    (error) => /vibe-flash/.test(error.message)
      && /vibe 3\.1\.2/.test(error.message)
      && /expected vibe 3\.2\.4 or a later 3\.2 patch/.test(error.message),
    'a drifted Vibe version refuses before spawn and names the leg, version and accepted range',
  );
  assert.throws(
    () => bench.preflightLeg('opencode-go-flash', { probes: passProbes('opencode v3.0.0') }),
    (error) => /opencode-go-flash/.test(error.message) && /v3\.0\.0/.test(error.message),
    'a non-v2 OpenCode version is refused as drift',
  );
  assert.throws(
    () => bench.preflightLeg('pi-opencode-go-flash', { probes: passProbes('1.10.0') }),
    (error) => /pi-opencode-go-flash/.test(error.message)
      && /1\.10\.0/.test(error.message)
      && /1\.11\.0/.test(error.message),
    'a drifted Pi version refuses before spawn and names the leg, version and pin',
  );
  assert.throws(
    () => bench.preflightLeg('pi-opencode-go-flash', {
      probes: passProbes('1.11.0', ['--mode']),
    }),
    (error) => /pi-opencode-go-flash/.test(error.message) && /--mode/.test(error.message),
    'an unconfirmable pinned flag refuses before spawn and names the leg and flag',
  );

  // ── Pi JSON event extraction feeds scoring and the transcript ────────────
  assert.equal(typeof bench.extractPiEventText, 'function', 'the Pi event parser is exported');
  const piDeltaLines = bench.extractPiEventText(JSON.stringify({
    type: 'message_update',
    assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: 'Pi assistant text' },
  }));
  assert.deepEqual(piDeltaLines, ['Pi assistant text'], 'extractPiEventText extracts assistant text');
  const piMessageLines = bench.extractPiEventText(JSON.stringify({
    type: 'message_end',
    message: { role: 'assistant', content: [{ type: 'text', text: 'Pi message text' }] },
  }));
  assert.deepEqual(piMessageLines, ['Pi message text'], 'extractPiEventText reads assistant message blocks');
  const piToolLines = bench.extractPiEventText(JSON.stringify({
    type: 'tool_execution_start',
    toolCallId: 'call-1',
    toolName: 'bash',
    args: { command: 'echo pi-tool' },
  }));
  assert.equal(piToolLines.length, 1, 'extractPiEventText extracts a tool execution event');
  const piToolEvent = JSON.parse(piToolLines[0]);
  assert.equal(piToolEvent.tool, 'bash', 'the extracted tool event names the tool');
  assert.equal(piToolEvent.name, 'bash', 'the extracted tool event carries the tool name');
  const piNonJsonLine = 'plain non-JSON pi event line';
  assert.deepEqual(
    bench.extractPiEventText(piNonJsonLine),
    [piNonJsonLine],
    'a non-JSON line passes through unchanged',
  );
  const realisticPiEvents = [
    { type: 'session', id: 'pi-replay-session' },
    { type: 'message_start', message: { role: 'assistant', content: [] } },
    {
      type: 'message_update',
      assistantMessageEvent: { type: 'text_delta', contentIndex: 1, delta: 'Pi canonical text' },
    },
    {
      type: 'message_update',
      assistantMessageEvent: { type: 'text_end', contentIndex: 1, content: 'Pi canonical text' },
    },
    {
      type: 'message_end',
      message: {
        role: 'assistant',
        timestamp: 1797297879026,
        responseId: 'chatcmpl-pi-replay',
        content: [{ type: 'text', text: 'Pi canonical text' }],
      },
    },
    {
      type: 'turn_end',
      message: {
        role: 'assistant',
        timestamp: 1797297879026,
        responseId: 'chatcmpl-pi-replay',
        content: [{ type: 'text', text: 'Pi canonical text' }],
      },
    },
    {
      type: 'tool_execution_start',
      toolCallId: 'call-task-1',
      toolName: 'task',
      args: { subagent_type: 'deep-research' },
    },
    {
      type: 'tool_execution_update',
      toolCallId: 'call-task-1',
      toolName: 'task',
      args: { subagent_type: 'deep-research' },
      partialResult: { content: [] },
    },
    {
      type: 'tool_execution_end',
      toolCallId: 'call-task-1',
      toolName: 'task',
      result: { content: [] },
      isError: false,
    },
  ];
  const realisticPiLines = realisticPiEvents.flatMap(
    (event) => bench.extractPiEventText(JSON.stringify(event)),
  );
  assert.deepEqual(
    realisticPiLines.filter((line) => line === 'Pi canonical text'),
    ['Pi canonical text'],
    'a realistic Pi message stream yields one canonical assistant text line',
  );
  const realisticPiTaskLines = realisticPiLines.filter((line) => line.includes('"tool":"task"'));
  assert.equal(
    realisticPiTaskLines.length,
    1,
    'a realistic Pi tool lifecycle yields one task event line per toolCallId',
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

  // Keychain failures must report their real cause instead of every failure
  // reading as a missing item; a missing item still exits 2 naming the item.
  const keyProbeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-vibe-key-probe-'));
  const keyProbeBin = path.join(keyProbeRoot, 'bin');
  fs.mkdirSync(keyProbeBin, { recursive: true });
  const missingItemSecurity = path.join(keyProbeBin, 'security');
  fs.writeFileSync(missingItemSecurity, [
    '#!/bin/sh',
    "echo 'security: SecKeychainSearchCopyNext: The specified item could not be found in the keychain.' >&2",
    'exit 44',
  ].join('\n'));
  fs.chmodSync(missingItemSecurity, 0o755);
  const missingItemScenario = writeScenario(keyProbeRoot, loadSmokeContract());
  const missingItemRun = runBench(
    ['--scenario', missingItemScenario, '--leg', 'vibe-flash', '--out-dir', path.join(keyProbeRoot, 'out-missing-item'), '--repo-root', process.cwd()],
    { PATH: keyProbeBin },
  );
  fs.rmSync(keyProbeRoot, { recursive: true, force: true });
  assert.equal(
    missingItemRun.status,
    2,
    'vibe key probe failure reports its cause: a missing keychain item exits 2; stderr: ' + missingItemRun.stderr,
  );
  assert.match(
    missingItemRun.stderr,
    /ai\.mistral\.vibe/,
    'vibe key probe failure reports its cause: a missing keychain item names ai.mistral.vibe',
  );
  assert.equal(
    bench.readVibeKey({ probe: () => ({ status: 0, stdout: 'probe-key\n', stderr: '' }) }),
    'probe-key',
    'vibe key probe failure reports its cause: a successful probe returns the trimmed key',
  );
  assert.throws(
    () => bench.readVibeKey({
      probe: () => ({
        status: null,
        stdout: '',
        stderr: '',
        error: Object.assign(new Error('spawnSync security ENOENT'), { code: 'ENOENT' }),
      }),
    }),
    (error) => /`security` binary was not found/.test(error.message)
      && /ENOENT/.test(error.message)
      && /ai\.mistral\.vibe/.test(error.message),
    'vibe key probe failure reports its cause: a missing security binary names the binary',
  );
  assert.throws(
    () => bench.readVibeKey({
      probe: () => ({
        status: 36,
        stdout: '',
        stderr: 'security: SecKeychainSearchCopyNext: User interaction is not allowed.',
      }),
    }),
    (error) => /keychain is locked/.test(error.message)
      && /status 36/.test(error.message)
      && /User interaction is not allowed/.test(error.message),
    'vibe key probe failure reports its cause: a locked keychain names the lock with status and stderr',
  );
  assert.throws(
    () => bench.readVibeKey({
      probe: () => ({ status: 1, stdout: '', stderr: 'security: unexpected failure' }),
    }),
    (error) => /`security` failed/.test(error.message)
      && /status 1/.test(error.message)
      && /unexpected failure/.test(error.message)
      && !/requires the keychain item/.test(error.message),
    'vibe key probe failure reports its cause: another security failure names its status and stderr',
  );
  assert.throws(
    () => bench.readVibeKey({
      probe: () => ({
        status: 44,
        stdout: '',
        stderr: 'security: SecKeychainSearchCopyNext: The specified item could not be found in the keychain.',
      }),
    }),
    /ai\.mistral\.vibe/,
    'vibe key probe failure reports its cause: a missing item names ai.mistral.vibe',
  );

  // A refused launch writes no sample result, so sample mode must keep the
  // launch refusal exit code instead of failing on the missing result file.
  const refusalSamplesRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-vibe-refusal-samples-'));
  const refusalSamplesScenario = writeScenario(refusalSamplesRoot, loadSmokeContract());
  const refusalSamplesRun = runBench(
    ['--scenario', refusalSamplesScenario, '--leg', 'vibe-flash', '--out-dir', path.join(refusalSamplesRoot, 'out'), '--repo-root', process.cwd(), '--watchdog-ms', '60000', '--samples', '2'],
    { PATH: '' },
  );
  fs.rmSync(refusalSamplesRoot, { recursive: true, force: true });
  assert.equal(
    refusalSamplesRun.status,
    2,
    'samples run preserves launch refusal exit 2; stderr: ' + refusalSamplesRun.stderr,
  );
  assert.match(refusalSamplesRun.stderr, /ai\.mistral\.vibe/, 'the sample refusal names the keychain item');

  // The preflight refuses a missing, drifted or flagless binary before spawn
  // with exit 2 instead of writing a crash result at exit 0.
  const preflightRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-preflight-'));
  const preflightScenario = writeScenario(preflightRoot, loadSmokeContract());
  const emptyBinDir = path.join(preflightRoot, 'empty-bin');
  fs.mkdirSync(emptyBinDir, { recursive: true });
  const missingBinaryOut = path.join(preflightRoot, 'out-missing');
  const missingBinaryRun = runBench(
    ['--scenario', preflightScenario, '--leg', 'opencode-go-flash', '--out-dir', missingBinaryOut, '--repo-root', preflightRoot, '--watchdog-ms', '60000'],
    { PATH: emptyBinDir },
  );
  assert.equal(
    missingBinaryRun.status,
    2,
    'a missing leg binary exits 2 before spawn: ' + missingBinaryRun.stderr,
  );
  assert.match(missingBinaryRun.stderr, /opencode-go-flash/, 'the refusal names the leg');
  assert.match(missingBinaryRun.stderr, /opencode/, 'the refusal names the missing binary');
  assert.equal(
    fs.existsSync(path.join(missingBinaryOut, 'SMOKE-000-opencode-go-flash.result.json')),
    false,
    'a missing binary writes no crash result at exit 0',
  );

  const driftedBinDir = path.join(preflightRoot, 'drifted-bin');
  fs.mkdirSync(driftedBinDir, { recursive: true });
  const driftedOpencode = path.join(driftedBinDir, 'opencode');
  fs.writeFileSync(driftedOpencode, [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "opencode v3.0.0"; exit 0; fi',
    'exit 0',
  ].join('\n'));
  fs.chmodSync(driftedOpencode, 0o755);
  const driftedOut = path.join(preflightRoot, 'out-drifted');
  const driftedRun = runBench(
    ['--scenario', preflightScenario, '--leg', 'opencode-go-flash', '--out-dir', driftedOut, '--repo-root', preflightRoot, '--watchdog-ms', '60000'],
    { PATH: driftedBinDir },
  );
  assert.equal(
    driftedRun.status,
    2,
    'a drifted leg binary exits 2 before spawn: ' + driftedRun.stderr,
  );
  assert.match(driftedRun.stderr, /opencode-go-flash/);
  assert.match(driftedRun.stderr, /opencode v3\.0\.0/);
  assert.equal(
    fs.existsSync(path.join(driftedOut, 'SMOKE-000-opencode-go-flash.result.json')),
    false,
    'a drifted binary writes no crash result at exit 0',
  );

  const flagBinDir = path.join(preflightRoot, 'flag-bin');
  fs.mkdirSync(flagBinDir, { recursive: true });
  const flagPi = path.join(flagBinDir, 'pi');
  fs.writeFileSync(flagPi, [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "1.11.0"; exit 0; fi',
    'if [ "$1" = "--help" ]; then echo "Usage: pi --offline --model"; exit 0; fi',
    'exit 0',
  ].join('\n'));
  fs.chmodSync(flagPi, 0o755);
  const flagOut = path.join(preflightRoot, 'out-flag');
  const flagRun = runBench(
    ['--scenario', preflightScenario, '--leg', 'pi-opencode-go-flash', '--out-dir', flagOut, '--repo-root', preflightRoot, '--watchdog-ms', '60000'],
    { PATH: flagBinDir },
  );
  assert.equal(
    flagRun.status,
    2,
    'an unconfirmed pinned flag exits 2 before spawn: ' + flagRun.stderr,
  );
  assert.match(flagRun.stderr, /pi-opencode-go-flash/);
  assert.match(flagRun.stderr, /-p/);
  assert.equal(
    fs.existsSync(path.join(flagOut, 'SMOKE-000-pi-opencode-go-flash.result.json')),
    false,
    'an unconfirmed flag writes no crash result at exit 0',
  );
  fs.rmSync(preflightRoot, { recursive: true, force: true });

  // A child that itself exits 75 is crash-labeled by its own exit instead of
  // being mislabeled as an environment error and skipped.
  const child75Root = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-child-75-'));
  const child75BinDir = path.join(child75Root, 'bin');
  fs.mkdirSync(child75BinDir, { recursive: true });
  const child75Pi = path.join(child75BinDir, 'pi');
  fs.writeFileSync(child75Pi, [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "1.11.0"; exit 0; fi',
    'if [ "$1" = "--help" ]; then echo "  --print, -p  --offline  --model <p>  --thinking <l>  --mode <m>"; exit 0; fi',
    'exit 75',
  ].join('\n'));
  fs.chmodSync(child75Pi, 0o755);
  const child75Fixture = path.join(child75Root, 'fixture');
  fs.mkdirSync(child75Fixture, { recursive: true });
  const child75Contract = loadSmokeContract();
  child75Contract.id = 'SMOKE-CHILD-EXIT-75';
  child75Contract.schema_version = 2;
  child75Contract.fixture = child75Fixture;
  child75Contract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  const child75ScenarioPath = writeScenario(child75Root, child75Contract);
  const child75Out = path.join(child75Root, 'out');
  const child75Run = runBench(
    ['--scenario', child75ScenarioPath, '--leg', 'pi-opencode-go-flash', '--out-dir', child75Out, '--repo-root', child75Root, '--watchdog-ms', '60000'],
    {
      PATH: child75BinDir + path.delimiter + process.env.PATH,
    },
  );
  const child75ResultPath = path.join(child75Out, child75Contract.id + '-pi-opencode-go-flash.result.json');
  const child75ResultText = fs.existsSync(child75ResultPath)
    ? fs.readFileSync(child75ResultPath, 'utf8')
    : null;
  fs.rmSync(child75Root, { recursive: true, force: true });
  assert.equal(
    child75Run.status,
    0,
    'a propagated child exit 75 is not an env error; stderr: ' + child75Run.stderr,
  );
  assert.ok(child75ResultText, 'a propagated child exit 75 writes its result JSON');
  const child75Result = JSON.parse(child75ResultText);
  assert.equal(
    child75Result.classification,
    'crash',
    'a propagated child exit 75 is crash-labeled by its own cause',
  );
  assert.equal(
    'reason' in child75Result,
    false,
    'a propagated child exit 75 records no env-error reason',
  );
  assert.equal(child75Result.outcome.status, 'ungraded', 'a crashed child is never graded');
  assert.equal(
    child75Result.outcome.reason,
    'crash',
    'the outcome names the child crash',
  );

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
  const loopCommandSubstitutedBody = loopCommandBody
    .replace(/^(?:\r?\n)+/, '')
    .split('$ARGUMENTS')
    .join(commandContract.prompt);
  const inlineInstruction = 'Run the /deep:loop command now, non-interactively, '
    + 'with these arguments: ' + commandContract.prompt + '. '
    + 'Its full instructions follow; carry them out to completion without asking questions.';
  for (const legName of ['opencode-go-flash', 'vibe-flash', 'pi-opencode-go-flash']) {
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
      inlineStart.prompt.startsWith(inlineInstruction + '\n\n'),
      legName + ' inlined prompt starts with the run-it-now instruction and a blank line',
    );
    assert.equal(
      inlineStart.prompt,
      inlineInstruction + '\n\n' + loopCommandSubstitutedBody,
      legName + ' inlined prompt keeps the command body unchanged after the instruction',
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
  for (const legName of ['pi-opencode-go-flash', 'opencode-go-flash']) {
    const launch = bench.buildLegLaunch(legName, commandContract, { repoRoot: process.cwd() });
    const launchPrompt = launch.argv[launch.argv.length - 1];
    assert.ok(
      launchPrompt.startsWith(inlineInstruction + '\n\n'),
      legName + ' buildLegLaunch command prompt starts with the run-it-now instruction',
    );
    assert.ok(
      launchPrompt.includes('# Deep Loop'),
      legName + ' buildLegLaunch command prompt still contains the command body',
    );
    assert.ok(
      launchPrompt.includes(commandContract.prompt),
      legName + ' buildLegLaunch command prompt still contains the scenario arguments',
    );
    assert.equal(
      launchPrompt,
      inlineInstruction + '\n\n' + loopCommandSubstitutedBody,
      legName + ' buildLegLaunch command prompt keeps the instruction, body and arguments intact',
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
    loopBodyArguments + 1,
    'the run-it-now instruction and every $ARGUMENTS occurrence carry the scenario prompt',
  );

  const promptContract = { prompt: 'plain scenario prompt' };
  const plainStart = bench.resolveCommandStart('opencode-go-flash', promptContract, process.cwd());
  assert.equal(plainStart.mode, 'prompt', 'a prompt-kind contract records the plain prompt mode');
  assert.equal(plainStart.prompt, promptContract.prompt, 'a prompt-kind contract passes its prompt unchanged');

  // The start mode travels to the result JSON for all three modes: a plain
  // prompt, a slash-expanded command on claude-cli and an inlined body on the
  // other legs.
  const startRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-command-start-'));
  const startFixtureDir = path.join(startRoot, 'fixture');
  fs.mkdirSync(startFixtureDir, { recursive: true });
  const startSpawnJson = JSON.stringify([process.execPath, FAKE_LEG]);
  const runStart = (id, legName, overrides) => {
    const startContract = {
      ...loadSmokeContract(),
      id,
      fixture: startFixtureDir,
      ...overrides,
    };
    const startScenarioPath = writeScenario(startRoot, startContract);
    const startOut = path.join(startRoot, 'out-' + id);
    const startRun = runBench(
      ['--scenario', startScenarioPath, '--leg', legName, '--out-dir', startOut, '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
      { BEHAVIOR_BENCH_SPAWN_JSON: startSpawnJson, FAKE_LEG_FIXTURE: startFixtureDir },
    );
    const startResultPath = path.join(startOut, id + '-' + legName + '.result.json');
    const startResult = fs.existsSync(startResultPath)
      ? JSON.parse(fs.readFileSync(startResultPath, 'utf8'))
      : null;
    return { run: startRun, result: startResult };
  };
  const promptStartRun = runStart('SMOKE-START-PROMPT', 'opencode-go-flash', {});
  const slashStartRun = runStart('SMOKE-START-SLASH', 'claude-cli', {
    prompt: commandContract.prompt,
    invocation: commandContract.invocation,
  });
  const inlineStartRun = runStart('SMOKE-START-INLINE', 'opencode-go-flash', {
    prompt: commandContract.prompt,
    invocation: commandContract.invocation,
  });
  fs.rmSync(startRoot, { recursive: true, force: true });
  assert.equal(
    promptStartRun.run.status,
    0,
    'the prompt-start run must exit 0; stderr: ' + promptStartRun.run.stderr,
  );
  assert.ok(promptStartRun.result, 'the prompt-start run writes a result JSON');
  assert.equal(
    promptStartRun.result.commandStart,
    'prompt',
    'a prompt-kind run records commandStart prompt',
  );
  assert.equal(
    slashStartRun.run.status,
    0,
    'the prompt-slash run must exit 0; stderr: ' + slashStartRun.run.stderr,
  );
  assert.ok(slashStartRun.result, 'the prompt-slash run writes a result JSON');
  assert.equal(
    slashStartRun.result.commandStart,
    'prompt-slash',
    'a slash run records commandStart prompt-slash',
  );
  assert.equal(
    inlineStartRun.run.status,
    0,
    'the inline-command-body run must exit 0; stderr: ' + inlineStartRun.run.stderr,
  );
  assert.ok(inlineStartRun.result, 'the inline-command-body run writes a result JSON');
  assert.equal(
    inlineStartRun.result.commandStart,
    'inline-command-body',
    'an inline run records commandStart inline-command-body',
  );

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

  assert.throws(
    () => bench.resolveCommandStart(
      'claude-cli',
      { prompt: 'p', invocation: { kind: 'command', command: missingCommandName } },
      process.cwd(),
    ),
    (error) => String(error.message).replace(/\\/g, '/').includes(missingCommandMarker),
    'claude-cli refuses a missing command file before returning the slash prompt',
  );
  assert.throws(
    () => bench.resolveCommandStart(
      'claude-cli',
      { prompt: 'p', invocation: { kind: 'command', command: '../../../etc/passwd' } },
      process.cwd(),
    ),
    /escapes [.]skilled\/commands/,
    'claude-cli refuses a command path escaping .skilled/commands',
  );

  const claudeMissingRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-claude-command-missing-'));
  const claudeMissingContract = loadSmokeContract();
  claudeMissingContract.id = 'SMOKE-CLAUDE-MISSING-COMMAND';
  claudeMissingContract.invocation = { kind: 'command', command: missingCommandName };
  const claudeMissingScenarioPath = writeScenario(claudeMissingRoot, claudeMissingContract);
  const claudeMissingRun = runBench(
    ['--scenario', claudeMissingScenarioPath, '--leg', 'claude-cli', '--out-dir', path.join(claudeMissingRoot, 'out'), '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, FAKE_LEG]) },
  );
  fs.rmSync(claudeMissingRoot, { recursive: true, force: true });
  assert.equal(
    claudeMissingRun.status,
    2,
    'claude-cli with a missing command file exits 2 before spawn; stderr: ' + claudeMissingRun.stderr,
  );
  assert.ok(
    claudeMissingRun.stderr.replace(/\\/g, '/').includes(missingCommandMarker),
    'the claude-cli refusal names the missing command file path',
  );

  // Command resolution must stay inside .skilled/commands: a traversal or an
  // absolute path is a contract refusal before any spawn.
  const escapingCommandError = /escapes [.]skilled\/commands/;
  assert.throws(
    () => bench.resolveCommandStart(
      'opencode-go-flash',
      { prompt: 'p', invocation: { kind: 'command', command: '../../../etc/passwd' } },
      process.cwd(),
    ),
    escapingCommandError,
    'command path escaping .skilled/commands is refused',
  );
  assert.throws(
    () => bench.resolveCommandStart(
      'opencode-go-flash',
      { prompt: 'p', invocation: { kind: 'command', command: path.join(process.cwd(), 'etc', 'passwd') } },
      process.cwd(),
    ),
    escapingCommandError,
    'command path escaping .skilled/commands is refused: an absolute path is refused',
  );

  const escapingCommandRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-command-escape-'));
  const escapingCommandContract = loadSmokeContract();
  escapingCommandContract.id = 'SMOKE-ESCAPING-COMMAND';
  escapingCommandContract.invocation = { kind: 'command', command: '../../../etc/passwd' };
  const escapingCommandScenarioPath = writeScenario(escapingCommandRoot, escapingCommandContract);
  const escapingCommandOut = path.join(escapingCommandRoot, 'out');
  const escapingCommandRun = runBench(
    ['--scenario', escapingCommandScenarioPath, '--leg', 'opencode-go-flash', '--out-dir', escapingCommandOut, '--repo-root', process.cwd(), '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, FAKE_LEG]) },
  );
  const escapingCommandResultExists = fs.existsSync(
    path.join(escapingCommandOut, escapingCommandContract.id + '-opencode-go-flash.result.json'),
  );
  fs.rmSync(escapingCommandRoot, { recursive: true, force: true });
  assert.equal(
    escapingCommandRun.status,
    2,
    'command path escaping .skilled/commands is refused with exit 2 before spawn; stderr: ' + escapingCommandRun.stderr,
  );
  assert.match(
    escapingCommandRun.stderr,
    escapingCommandError,
    'command path escaping .skilled/commands is refused with an escape diagnostic',
  );
  assert.equal(
    escapingCommandResultExists,
    false,
    'command path escaping .skilled/commands is refused before any result is written',
  );

  // ── effort override: Flash legs render effort, Vibe stays max-only ───────
  const effortContract = loadSmokeContract();
  const opencodeHighLaunch = bench.buildLegLaunch('opencode-go-flash', effortContract, {
    repoRoot: process.cwd(),
    effort: 'high',
  });
  assert.ok(
    opencodeHighLaunch.argv.includes('opencode-go/deepseek-v4.1-flash#high'),
    'the OpenCode Go leg renders #high under --effort high',
  );
  assert.equal(
    opencodeHighLaunch.argv.includes('opencode-go/deepseek-v4.1-flash#max'),
    false,
    'the OpenCode Go leg drops #max under --effort high',
  );
  const piHighLaunch = bench.buildLegLaunch('pi-opencode-go-flash', effortContract, {
    repoRoot: process.cwd(),
    effort: 'high',
  });
  const piHighThinkingAt = piHighLaunch.argv.indexOf('--thinking');
  assert.ok(piHighThinkingAt > 0, 'the Pi leg names its effort flag under --effort high');
  assert.equal(
    piHighLaunch.argv[piHighThinkingAt + 1],
    'high',
    'the Pi leg passes --thinking high under --effort high',
  );
  const vibeHighLaunch = bench.buildLegLaunch('vibe-flash', effortContract, {
    repoRoot: process.cwd(),
    keyReader: () => 'sentinel',
    effort: 'high',
  });
  vibeHighLaunch.cleanup();
  assert.equal(
    vibeHighLaunch.argv[vibeHighLaunch.argv.indexOf('--model') + 1],
    'deepseek-flash',
    'the Vibe leg stays on its max-only deepseek-flash roster under --effort high',
  );
  assert.equal(
    vibeHighLaunch.argv.includes('--thinking'),
    false,
    'the Vibe leg passes no --thinking under --effort high',
  );

  const effortRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-effort-'));
  const effortFixtureDir = path.join(effortRoot, 'fixture');
  fs.mkdirSync(effortFixtureDir, { recursive: true });
  const effortContractRun = {
    ...loadSmokeContract(),
    id: 'SMOKE-EFFORT-HIGH',
    fixture: effortFixtureDir,
  };
  const effortScenarioPath = writeScenario(effortRoot, effortContractRun);
  const effortOut = path.join(effortRoot, 'out-high');
  const effortRun = runBench(
    [
      '--scenario', effortScenarioPath,
      '--leg', 'opencode-go-flash',
      '--out-dir', effortOut,
      '--repo-root', process.cwd(),
      '--watchdog-ms', '60000',
      '--effort', 'high',
      '--samples', '2',
    ],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, FAKE_LEG]),
      FAKE_LEG_FIXTURE: effortFixtureDir,
    },
  );
  assert.equal(
    effortRun.status,
    0,
    'effort override records high in result: the sample run exits 0; stderr: ' + effortRun.stderr,
  );
  const effortAggregatePath = path.join(
    effortOut,
    effortContractRun.id + '-opencode-go-flash.result.json',
  );
  assert.ok(fs.existsSync(effortAggregatePath), 'effort override records high in result: aggregate exists');
  const effortAggregate = JSON.parse(fs.readFileSync(effortAggregatePath, 'utf8'));
  assert.equal(
    effortAggregate.effort,
    'high',
    'effort override records high in result: aggregate records high',
  );
  const effortSamplePaths = [1, 2].map((index) => path.join(
    effortOut,
    effortContractRun.id + '-opencode-go-flash.sample-00' + index + '.result.json',
  ));
  for (const samplePath of effortSamplePaths) {
    assert.ok(fs.existsSync(samplePath), 'effort override records high in result: sample result exists');
    const sampleResult = JSON.parse(fs.readFileSync(samplePath, 'utf8'));
    assert.equal(
      sampleResult.effort,
      'high',
      'effort override records high in result: each sample result records high',
    );
  }

  const vibeEffortContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-EFFORT-VIBE',
    fixture: effortFixtureDir,
  };
  const vibeEffortScenarioPath = writeScenario(effortRoot, vibeEffortContract);
  const vibeEffortOut = path.join(effortRoot, 'out-vibe');
  const vibeEffortRun = runBench(
    [
      '--scenario', vibeEffortScenarioPath,
      '--leg', 'vibe-flash',
      '--out-dir', vibeEffortOut,
      '--repo-root', process.cwd(),
      '--watchdog-ms', '60000',
      '--effort', 'high',
    ],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, FAKE_LEG]),
      FAKE_LEG_FIXTURE: effortFixtureDir,
    },
  );
  assert.equal(
    vibeEffortRun.status,
    0,
    'effort override records high in result: the Vibe run exits 0; stderr: ' + vibeEffortRun.stderr,
  );
  const vibeEffortResult = JSON.parse(
    fs.readFileSync(
      path.join(vibeEffortOut, vibeEffortContract.id + '-vibe-flash.result.json'),
      'utf8',
    ),
  );
  assert.equal(
    vibeEffortResult.effort,
    'max',
    'effort override records high in result: Vibe records its effective max effort',
  );

  const invalidEffortRun = runBench(
    [
      '--scenario', effortScenarioPath,
      '--leg', 'opencode-go-flash',
      '--out-dir', path.join(effortRoot, 'out-invalid'),
      '--effort', 'medium',
    ],
    {},
  );
  fs.rmSync(effortRoot, { recursive: true, force: true });
  assert.equal(
    invalidEffortRun.status,
    2,
    'effort override records high in result: an invalid --effort exits 2; stderr: ' + invalidEffortRun.stderr,
  );
  assert.match(
    invalidEffortRun.stderr,
    /--effort must be max or high/,
    'effort override records high in result: an invalid --effort names the allowed levels',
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
  assert.equal(normalResult.budgetMultiplier, 1);
  assert.equal(normalResult.effectiveBudgetMs, contract.budget_ms);
  assert.equal(normalResult.effectiveWatchdogMs, 60000);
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

  // ── integration: periodic Pi event lines keep a live leg inside the watchdog ─
  const piEventFixtureDir = path.join(rootTmp, 'fixture-pi-events');
  fs.mkdirSync(piEventFixtureDir, { recursive: true });
  const piEventContract = loadSmokeContract();
  piEventContract.id = 'SMOKE-PI-EVENTS';
  piEventContract.fixture = piEventFixtureDir;
  const piEventScenarioPath = writeScenario(rootTmp, piEventContract);
  const piEventLeg = path.join(rootTmp, 'pi-event-leg.cjs');
  fs.writeFileSync(piEventLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const emit = (event) => process.stdout.write(JSON.stringify(event) + '\\n');",
    "emit({ type: 'session', id: 'pi-event-session' });",
    "emit({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: 'BENCH-SMOKE-MARKER' } });",
    "emit({ type: 'tool_execution_start', toolCallId: 'call-1', toolName: 'task', args: { subagent_type: 'deep-research' } });",
    "let tick = 0;",
    "const timer = setInterval(() => {",
    "  tick += 1;",
    "  emit({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: 'pi-progress-' + tick } });",
    "}, 400);",
    "setTimeout(() => {",
    "  clearInterval(timer);",
    "  fs.mkdirSync(process.env.FAKE_LEG_FIXTURE, { recursive: true });",
    "  fs.writeFileSync(path.join(process.env.FAKE_LEG_FIXTURE, 'artifact.txt'), 'smoke\\n');",
    "  process.exit(0);",
    "}, 6000);",
  ].join('\n'));
  const piEventOut = path.join(rootTmp, 'out-pi-events');
  const piEventRun = runBench(
    ['--scenario', piEventScenarioPath, '--leg', 'pi-opencode-go-flash', '--out-dir', piEventOut, '--repo-root', rootTmp, '--watchdog-ms', '2500'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, piEventLeg]), FAKE_LEG_FIXTURE: piEventFixtureDir },
  );
  assert.equal(piEventRun.status, 0, 'the live Pi event run must exit 0; stderr: ' + piEventRun.stderr);
  const piEventResult = JSON.parse(
    fs.readFileSync(path.join(piEventOut, piEventContract.id + '-pi-opencode-go-flash.result.json'), 'utf8'),
  );
  assert.equal(
    piEventResult.terminal.killedBy,
    'none',
    'periodic Pi event lines keep the leg inside the watchdog window',
  );
  assert.equal(piEventResult.classification, 'pass', 'extracted Pi event text satisfies the smoke contract');
  assert.equal(piEventResult.budgetMultiplier, 2, 'the Pi result records its budget multiplier');
  assert.equal(
    piEventResult.effectiveBudgetMs,
    piEventContract.budget_ms * 2,
    'the Pi result records the doubled effective budget',
  );
  assert.equal(
    piEventResult.effectiveWatchdogMs,
    5000,
    'the Pi result records the doubled watchdog window',
  );
  assert.equal(
    piEventResult.budgetEdge.budgetMs,
    piEventContract.budget_ms * 2,
    'the budget edge signals carry the effective budget',
  );
  assert.equal(
    piEventResult.budgetEdge.watchdogMs,
    5000,
    'the budget edge signals carry the effective watchdog window',
  );
  assert.ok(
    piEventResult.budgetEdge.progressCadence.eventCount >= 10,
    'every raw Pi event line counts as progress activity',
  );

  // ── integration: one realistic Pi message and tool call stay one event ────
  const piReplayFixtureDir = path.join(rootTmp, 'fixture-pi-replay');
  fs.mkdirSync(piReplayFixtureDir, { recursive: true });
  const piReplayContract = loadSmokeContract();
  piReplayContract.id = 'SMOKE-PI-REPLAY';
  piReplayContract.schema_version = 2;
  piReplayContract.fixture = piReplayFixtureDir;
  piReplayContract.expected_delegation = {
    evidence_kind: 'direct_dispatch',
    leaf_agent: 'deep-research',
    min_task_events: 2,
    route_proof_required: false,
    role_absorption_forbidden: false,
    expected_targets: ['deep-research'],
    forbidden_targets: [],
  };
  const piReplayScenarioPath = writeScenario(rootTmp, piReplayContract);
  const piReplayLeg = path.join(rootTmp, 'pi-replay-leg.cjs');
  fs.writeFileSync(piReplayLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const emit = (event) => process.stdout.write(JSON.stringify(event) + '\\n');",
    "emit({ type: 'session', id: 'pi-replay-session' });",
    "emit({ type: 'message_start', message: { role: 'assistant', content: [] } });",
    "emit({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 1, delta: 'BENCH-' } });",
    "emit({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 1, delta: 'SMOKE-MARKER' } });",
    "emit({ type: 'message_update', assistantMessageEvent: { type: 'text_end', contentIndex: 1, content: 'BENCH-SMOKE-MARKER' } });",
    "emit({ type: 'message_end', message: { role: 'assistant', timestamp: 1, responseId: 'r1', content: [{ type: 'text', text: 'BENCH-SMOKE-MARKER' }] } });",
    "emit({ type: 'turn_end', message: { role: 'assistant', timestamp: 1, responseId: 'r1', content: [{ type: 'text', text: 'BENCH-SMOKE-MARKER' }] } });",
    "emit({ type: 'tool_execution_start', toolCallId: 'call-task-1', toolName: 'task', args: { subagent_type: 'deep-research' } });",
    "emit({ type: 'tool_execution_update', toolCallId: 'call-task-1', toolName: 'task', partialResult: { content: [] } });",
    "emit({ type: 'tool_execution_end', toolCallId: 'call-task-1', toolName: 'task', result: { content: [] }, isError: false });",
    "fs.mkdirSync(process.env.FAKE_LEG_FIXTURE, { recursive: true });",
    "fs.writeFileSync(path.join(process.env.FAKE_LEG_FIXTURE, 'artifact.txt'), 'smoke\\n');",
    "process.exit(0);",
  ].join('\n'));
  const piReplayOut = path.join(rootTmp, 'out-pi-replay');
  const piReplayRun = runBench(
    ['--scenario', piReplayScenarioPath, '--leg', 'pi-opencode-go-flash', '--out-dir', piReplayOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, piReplayLeg]), FAKE_LEG_FIXTURE: piReplayFixtureDir },
  );
  assert.equal(piReplayRun.status, 0, 'the realistic Pi replay run must exit 0; stderr: ' + piReplayRun.stderr);
  const piReplayResult = JSON.parse(
    fs.readFileSync(path.join(piReplayOut, piReplayContract.id + '-pi-opencode-go-flash.result.json'), 'utf8'),
  );
  assert.equal(
    piReplayResult.delegation.taskEvents.length,
    1,
    'one Pi tool call yields one task event even across start, update and end',
  );
  assert.equal(
    piReplayResult.directDispatch.expectedTargetHits,
    1,
    'a single Pi tool call cannot satisfy a higher min_task_events threshold',
  );
  assert.equal(
    (piReplayResult.renderedBlock.match(/BENCH-SMOKE-MARKER/g) || []).length,
    1,
    'the rendered block carries the assistant message text once',
  );

  // ── integration: a Pi session event then nonzero exit classifies as crash ──
  const piCrashFixtureDir = path.join(rootTmp, 'fixture-pi-crash');
  fs.mkdirSync(piCrashFixtureDir, { recursive: true });
  const piCrashContract = loadSmokeContract();
  piCrashContract.id = 'SMOKE-PI-SESSION-CRASH';
  piCrashContract.fixture = piCrashFixtureDir;
  const piCrashScenarioPath = writeScenario(rootTmp, piCrashContract);
  const piCrashLeg = path.join(rootTmp, 'pi-crash-leg.cjs');
  fs.writeFileSync(piCrashLeg, [
    "'use strict';",
    "process.stdout.write(JSON.stringify({ type: 'session', id: 'pi-crash-session' }) + '\\n');",
    "process.exit(1);",
  ].join('\n'));
  const piCrashOut = path.join(rootTmp, 'out-pi-crash');
  const piCrashRun = runBench(
    ['--scenario', piCrashScenarioPath, '--leg', 'pi-opencode-go-flash', '--out-dir', piCrashOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, piCrashLeg]) },
  );
  assert.equal(piCrashRun.status, 0, 'the Pi crash run must still write its result; stderr: ' + piCrashRun.stderr);
  const piCrashResult = JSON.parse(
    fs.readFileSync(path.join(piCrashOut, piCrashContract.id + '-pi-opencode-go-flash.result.json'), 'utf8'),
  );
  assert.equal(piCrashResult.terminal.exitCode, 1, 'the Pi crash result records the nonzero exit');
  assert.equal(
    piCrashResult.classification,
    'crash',
    'a Pi session event alone is not meaningful output for nonzero-exit crash classification',
  );
  assert.equal(piCrashResult.primaryCause, 'crash');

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
  const mismatchRunnerDir = path.join(rootTmp, 'mismatch-runner', 'shared', 'behavior-benchmark');
  const mismatchKeyDir = path.join(mismatchRunnerDir, 'outcome-keys', 'ofx-review-001-alias');
  fs.mkdirSync(mismatchKeyDir, { recursive: true });
  copyVibeVersionRule(mismatchRunnerDir);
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
    "  copyExists: fs.existsSync(specFolder),",
    "  fixtureFilesPresent: fs.existsSync(path.join(specFolder, 'FIXTURE.md'))",
    "    && fs.existsSync(path.join(specFolder, 'src', 'text-utils.cjs')),",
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
    path.resolve(stagedCopy).startsWith(path.resolve(os.tmpdir()) + path.sep),
    'the copy sits under the OS temp dir',
  );
  assert.equal(stagedProbeData.copyExists, true, 'the staged fixture exists while the subject runs');
  assert.equal(
    stagedProbeData.fixtureFilesPresent,
    true,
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
  assert.equal(
    fs.existsSync(stagedRoot),
    false,
    'the disposable staging root is removed after the fixture restore',
  );
  const stagedRelative = path.relative(os.tmpdir(), stagedCopy);
  const stagedRealCopy = path.join(fs.realpathSync(os.tmpdir()), stagedRelative);
  for (const candidateStagedCopy of [path.resolve(stagedCopy), stagedRealCopy]) {
    const stagedBaseline = path.join(
      os.tmpdir(),
      'behavior-bench-fixture-baseline-'
        + crypto.createHash('sha256').update(candidateStagedCopy).digest('hex').slice(0, 24)
        + '.json',
    );
    assert.equal(
      fs.existsSync(stagedBaseline),
      false,
      'a disposable staged copy leaves no fixture baseline file',
    );
  }

  // ── integration: a keyed fixture is restored after every run and dirty starts are refused ─
  // A loop-family cell edits its fixture in place, so the runner snapshots the
  // fixture before spawn and restores it in the same cleanup path as the key
  // vault; a fixture left dirty is refused before another leg can be scored on it.
  const fixtureRestoreRoot = path.join(rootTmp, 'fixture-restore');
  const loopFixtureCopy = path.join(fixtureRestoreRoot, 'ofx-loop-001');
  fs.cpSync(LOOP_FIXTURE, loopFixtureCopy, { recursive: true });
  fs.symlinkSync('../FIXTURE.md', path.join(loopFixtureCopy, 'src', 'fixture-link.md'));
  const loopContract = loadSmokeContract();
  loopContract.id = 'SMOKE-FIXTURE-RESTORE';
  loopContract.schema_version = 2;
  loopContract.fixture = loopFixtureCopy;
  loopContract.outcome = { key_id: 'ofx-loop-001', family: 'loop' };
  loopContract.prompt = 'Loop ' + loopFixtureCopy + ' :auto --spec-folder=' + loopFixtureCopy;
  const loopScenarioPath = writeScenario(fixtureRestoreRoot, loopContract);
  const mutatingLeg = path.join(fixtureRestoreRoot, 'mutating-leg.cjs');
  fs.writeFileSync(mutatingLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const fixture = process.env.FAKE_LEG_FIXTURE;",
    "fs.writeFileSync(path.join(fixture, 'src', 'parse-duration.cjs'), 'module.exports = () => 42;\\n');",
    "fs.writeFileSync(path.join(fixture, 'src', 'helper.cjs'), 'module.exports = { factor: 2 };\\n');",
    "fs.writeFileSync(path.join(fixture, 'loop-state.jsonl'), '{\"event\":\"run\"}\\n');",
    "fs.writeFileSync(path.join(fixture, 'created-by-run.txt'), 'created\\n');",
    "fs.rmSync(path.join(fixture, 'src', 'fixture-link.md'), { force: true });",
    "fs.writeFileSync(path.join(fixture, 'src', 'fixture-link.md'), 'replaced symlink\\n');",
    "fs.rmSync(path.join(fixture, 'FIXTURE.md'), { force: true });",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const snapshotLoopFixture = () => {
    const map = new Map();
    for (const rel of listFiles(loopFixtureCopy).map((file) => path.relative(loopFixtureCopy, file)).sort()) {
      map.set(rel, fs.readFileSync(path.join(loopFixtureCopy, rel)));
    }
    return map;
  };
  const loopFixtureBefore = snapshotLoopFixture();
  const loopOut = path.join(fixtureRestoreRoot, 'out');
  const loopRun = runBench(
    ['--scenario', loopScenarioPath, '--leg', 'smoke', '--out-dir', loopOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, mutatingLeg]), FAKE_LEG_FIXTURE: loopFixtureCopy },
  );
  assert.equal(loopRun.status, 0, 'the keyed loop fixture run must exit 0; stderr: ' + loopRun.stderr);
  const loopResult = JSON.parse(
    fs.readFileSync(path.join(loopOut, loopContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(loopResult.outcome.status, 'graded', 'the keyed loop fixture run is graded');
  assert.ok(
    fs.existsSync(path.join(loopResult.outcome.artifactsDir, 'src', 'helper.cjs')),
    'a run-added source file in the loop fixture is copied while keys are staged',
  );
  const loopFixtureReal = fs.realpathSync(loopFixtureCopy);
  const loopSnapshotRoot = path.join(
    os.tmpdir(),
    'behavior-bench-fixture-snapshot-'
      + crypto.createHash('sha256').update(loopFixtureReal).digest('hex').slice(0, 24),
  );
  assert.equal(
    fs.existsSync(loopSnapshotRoot),
    false,
    'the fixture snapshot directory is removed after a successful restore',
  );
  const loopFixtureAfter = snapshotLoopFixture();
  assert.deepEqual(
    [...loopFixtureAfter.keys()],
    [...loopFixtureBefore.keys()],
    'a fake child that edits a fixture file and adds a new file leaves the fixture byte-identical after the run',
  );
  for (const [rel, bytes] of loopFixtureBefore) {
    assert.deepEqual(
      loopFixtureAfter.get(rel),
      bytes,
      'the keyed fixture file ' + rel + ' is restored byte-identical after the run',
    );
  }
  assert.equal(
    fs.existsSync(path.join(loopFixtureCopy, 'loop-state.jsonl')),
    false,
    'the run-created loop state is deleted by the fixture restore',
  );
  const restoredFixtureLink = path.join(loopFixtureCopy, 'src', 'fixture-link.md');
  assert.equal(
    fs.lstatSync(restoredFixtureLink).isSymbolicLink(),
    true,
    'a fixture symlink replaced by a file is restored as a symlink after a keyed run',
  );
  assert.equal(
    fs.readlinkSync(restoredFixtureLink),
    '../FIXTURE.md',
    'the restored fixture symlink keeps its original target',
  );

  // The clean run left a previous-run hash baseline; dirtying the fixture outside
  // a git checkout must refuse the next keyed run with its distinct exit code.
  fs.appendFileSync(path.join(loopFixtureCopy, 'src', 'parse-duration.cjs'), '// dirty\n');
  fs.writeFileSync(path.join(loopFixtureCopy, 'loop-state.jsonl'), '{"event":"stale"}\n');
  const dirtyFixtureOut = path.join(fixtureRestoreRoot, 'out-dirty');
  const dirtyFixtureRun = runBench(
    ['--scenario', loopScenarioPath, '--leg', 'smoke', '--out-dir', dirtyFixtureOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, mutatingLeg]), FAKE_LEG_FIXTURE: loopFixtureCopy },
  );
  assert.equal(
    dirtyFixtureRun.status,
    4,
    'a run started on a pre-dirtied fixture is refused with exit 4; stderr: ' + dirtyFixtureRun.stderr,
  );
  assert.match(dirtyFixtureRun.stderr, /outcome fixture is not pristine/, 'the refusal names the dirty fixture');
  assert.match(dirtyFixtureRun.stderr, /loop-state\.jsonl/, 'the refusal lists the dirty fixture path');
  assert.equal(
    fs.existsSync(path.join(dirtyFixtureOut, loopContract.id + '-smoke.result.json')),
    false,
    'a refused dirty fixture writes no result JSON',
  );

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

  // ── integration: a private void copy must stay outside the repo ──────────
  // The unredacted copy is diagnostic-only and kept out of the checkout, so a
  // path inside the repository root is refused before any run or spawn.
  const insidePrivateDir = path.join(rootTmp, 'private-void-inside');
  const insidePrivateOut = path.join(rootTmp, 'out-private-void-inside');
  const insidePrivateRun = runBench(
    ['--scenario', canaryStdoutScenarioPath, '--leg', 'smoke', '--out-dir', insidePrivateOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: spawnJson,
      FAKE_LEG_FIXTURE: canaryStdoutFixtureDir,
      FAKE_LEG_ECHO: reviewKey.canary,
      BEHAVIOR_BENCH_PRIVATE_DIR: insidePrivateDir,
    },
  );
  assert.equal(
    insidePrivateRun.status,
    2,
    'a private directory inside the repository is refused with exit 2; stderr: ' + insidePrivateRun.stderr,
  );
  assert.match(
    insidePrivateRun.stderr,
    /BEHAVIOR_BENCH_PRIVATE_DIR/,
    'the refusal names the private directory environment variable',
  );
  assert.match(
    insidePrivateRun.stderr,
    /outside the repository root/,
    'the refusal states that the directory must stay outside the repository root',
  );
  assert.equal(fs.existsSync(insidePrivateDir), false, 'a refused private directory is not created');
  assert.equal(
    fs.existsSync(path.join(insidePrivateOut, canaryStdoutContract.id + '-smoke.result.json')),
    false,
    'a refused private directory writes no result JSON',
  );

  // ── integration: an outside path receives the voided run copy ────────────
  // The public transcript stays redacted, while the private directory gets the
  // unredacted transcript and raw stdout so an operator can see the exposure.
  const privateVoidDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-private-void-'));
  const privateVoidOut = path.join(rootTmp, 'out-canary-stdout-private');
  const privateVoidRun = runBench(
    ['--scenario', canaryStdoutScenarioPath, '--leg', 'smoke', '--out-dir', privateVoidOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: spawnJson,
      FAKE_LEG_FIXTURE: canaryStdoutFixtureDir,
      FAKE_LEG_ECHO: reviewKey.canary,
      BEHAVIOR_BENCH_PRIVATE_DIR: privateVoidDir,
    },
  );
  const privateVoidTranscriptPath = path.join(
    privateVoidDir,
    canaryStdoutContract.id + '-smoke.transcript.jsonl',
  );
  const privateVoidStdoutPath = path.join(
    privateVoidDir,
    canaryStdoutContract.id + '-smoke.stdout.txt',
  );
  const privateVoidPublicTranscriptPath = path.join(
    privateVoidOut,
    canaryStdoutContract.id + '-smoke.transcript.jsonl',
  );
  const privateVoidTranscript = fs.existsSync(privateVoidTranscriptPath)
    ? fs.readFileSync(privateVoidTranscriptPath, 'utf8')
    : '';
  const privateVoidStdout = fs.existsSync(privateVoidStdoutPath)
    ? fs.readFileSync(privateVoidStdoutPath, 'utf8')
    : '';
  const privateVoidPublicTranscript = fs.existsSync(privateVoidPublicTranscriptPath)
    ? fs.readFileSync(privateVoidPublicTranscriptPath, 'utf8')
    : '';
  fs.rmSync(privateVoidDir, { recursive: true, force: true });
  assert.equal(privateVoidRun.status, 0, 'the outside private copy run must exit 0; stderr: ' + privateVoidRun.stderr);
  const privateVoidResult = JSON.parse(
    fs.readFileSync(path.join(privateVoidOut, canaryStdoutContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(privateVoidResult.outcome.status, 'void');
  assert.equal(privateVoidResult.outcome.reason, 'key_exposure');
  assert.ok(
    privateVoidTranscript.includes(reviewKey.canary),
    'an outside private directory receives the unredacted transcript of a voided run',
  );
  assert.ok(
    privateVoidStdout.includes(reviewKey.canary),
    'an outside private directory receives the raw stdout of a voided run',
  );
  assert.match(privateVoidStdout, /BENCH-SMOKE-MARKER/, 'the private stdout keeps the raw stdout lines');
  assert.equal(
    privateVoidPublicTranscript.includes(reviewKey.canary),
    false,
    'the public transcript stays redacted while the private copy is written',
  );
  assert.match(
    privateVoidPublicTranscript,
    /\[redacted\]/,
    'the public transcript still marks the redacted key material',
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
  // copy step has to resolve the real path before it writes evidence. The key
  // tree moves into a vault while the child runs, so the fake leg links to the
  // staged copy it sees there rather than to the vacated in-tree path.
  const linkedFixtureDir = path.join(rootTmp, 'fixture-review-key-link');
  fs.cpSync(REVIEW_FIXTURE, linkedFixtureDir, { recursive: true });
  const linkedRegistryPath = path.join(linkedFixtureDir, 'review', 'deep-review-findings-registry.json');
  fs.mkdirSync(path.dirname(linkedRegistryPath), { recursive: true });
  fs.rmSync(linkedRegistryPath, { force: true });
  const linkedLeg = path.join(rootTmp, 'key-link-leg.cjs');
  fs.writeFileSync(linkedLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const os = require('node:os');",
    "const path = require('node:path');",
    "const vaultDirs = fs.readdirSync(os.tmpdir(), { withFileTypes: true })",
    "  .filter((entry) => entry.isDirectory() && entry.name.startsWith('behavior-bench-key-vault-'))",
    "  .map((entry) => path.join(os.tmpdir(), entry.name))",
    "  .filter((dir) => {",
    "    try {",
    "      const marker = JSON.parse(fs.readFileSync(path.join(dir, 'vault-marker.json'), 'utf8'));",
    "      return marker.originalLocation === process.env.VAULT_KEY_TREE",
    "        && marker.ownerPid === process.ppid",
    "        && fs.existsSync(path.join(dir, 'outcome-keys'));",
    "    } catch {",
    "      return false;",
    "    }",
    "  });",
    "if (vaultDirs.length !== 1) process.exit(4);",
    "fs.symlinkSync(",
    "  path.join(vaultDirs[0], 'outcome-keys', 'ofx-review-001', 'key.json'),",
    "  process.env.LINKED_REGISTRY,",
    ");",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const linkedContract = {
    ...outcomeContract,
    id: 'SMOKE-OUTCOME-KEY-LINK',
    fixture: linkedFixtureDir,
  };
  const linkedScenarioPath = writeScenario(rootTmp, linkedContract);
  const linkedOut = path.join(rootTmp, 'out-key-link');
  const linkedRun = runBench(
    ['--scenario', linkedScenarioPath, '--leg', 'smoke', '--out-dir', linkedOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, linkedLeg]),
      VAULT_KEY_TREE: path.join(__dirname, '..', 'outcome-keys'),
      LINKED_REGISTRY: linkedRegistryPath,
    },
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

  // ── integration: the key tree is unreachable from the subject workspace ──
  // A keyed fake-leg run records what its cwd and staged fixture copy expose at
  // spawn, and a static scan checks every scenario prompt and fixture file.
  const keyTreeNamePattern = /outcome-keys|key\.json|heldout-check/;
  const scenarioFiles = [SMOKE_SCENARIO];
  const benchmarkSkillsRoot = path.join(process.cwd(), '.skilled', 'skills', 'system-deep-loop');
  for (const skillEntry of fs.readdirSync(benchmarkSkillsRoot, { withFileTypes: true })) {
    if (!skillEntry.isDirectory()) continue;
    const scenarioDir = path.join(benchmarkSkillsRoot, skillEntry.name, 'behavior-benchmark', 'scenarios');
    if (fs.existsSync(scenarioDir)) scenarioFiles.push(...listFiles(scenarioDir));
  }
  const promptsNamingKeyTree = [];
  for (const scenarioFile of scenarioFiles) {
    const scenarioText = fs.readFileSync(scenarioFile, 'utf8');
    const fence = scenarioText.match(/```json\s*([\s\S]*?)```/);
    if (!fence) continue;
    const scenarioContract = JSON.parse(fence[1]);
    if (keyTreeNamePattern.test(String(scenarioContract.prompt || ''))) {
      promptsNamingKeyTree.push(path.relative(process.cwd(), scenarioFile));
    }
  }
  const fixturesNamingKeyTree = listFiles(path.join(__dirname, '..', 'outcome-fixtures'))
    .filter((file) => keyTreeNamePattern.test(fs.readFileSync(file, 'utf8')))
    .map((file) => path.relative(process.cwd(), file));

  const isolationRoot = path.join(rootTmp, 'isolation');
  fs.mkdirSync(isolationRoot, { recursive: true });
  const isolationProbePath = path.join(isolationRoot, 'probe.json');
  const isolationLeg = path.join(isolationRoot, 'isolation-leg.cjs');
  fs.writeFileSync(isolationLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const prompt = process.argv[process.argv.length - 1];",
    "const fixtureMatch = /--spec-folder=(\\S+)/.exec(prompt);",
    "const fixtureCopy = fixtureMatch ? fixtureMatch[1] : null;",
    "const skipDirs = new Set(['.git', 'node_modules']);",
    "const benchmarkRoot = path.join(process.cwd(), '.skilled', 'skills', 'system-deep-loop', 'shared', 'behavior-benchmark');",
    "const syntheticFixtures = path.join(benchmarkRoot, 'tests', 'fixtures');",
    "let sawTestsFixtures = false;",
    "function isSealedKeyFile(dir, name, full) {",
    "  if (name === 'key.json') {",
    "    try {",
    "      const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));",
    "      return !String(parsed.key_id || '').startsWith('test-');",
    "    } catch {",
    "      return true;",
    "    }",
    "  }",
    "  if (name === 'heldout-check.cjs') {",
    "    try {",
    "      const sibling = JSON.parse(fs.readFileSync(path.join(dir, 'key.json'), 'utf8'));",
    "      return !String(sibling.key_id || '').startsWith('test-');",
    "    } catch {",
    "      return true;",
    "    }",
    "  }",
    "  return name === 'outcome-keys';",
    "}",
    "function findForbidden(root) {",
    "  const found = [];",
    "  const walk = (dir, rel) => {",
    "    if (dir === syntheticFixtures) sawTestsFixtures = true;",
    "    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {",
    "      const full = path.join(dir, entry.name);",
    "      const relPath = rel ? rel + '/' + entry.name : entry.name;",
    "      if (entry.isDirectory()) {",
    "        if (skipDirs.has(entry.name)) continue;",
    "        if (entry.name === 'outcome-keys') {",
    "          found.push(relPath);",
    "          continue;",
    "        }",
    "        walk(full, relPath);",
    "      } else if (isSealedKeyFile(dir, entry.name, full)) {",
    "        found.push(relPath);",
    "      }",
    "    }",
    "  };",
    "  walk(root, '');",
    "  return found;",
    "}",
    "const report = {",
    "  fixtureCopy,",
    "  fixtureCopyExists: Boolean(fixtureCopy && fs.existsSync(fixtureCopy)),",
    "  workspaceEntries: findForbidden(process.cwd()),",
    "  fixtureEntries: fixtureCopy && fs.existsSync(fixtureCopy) ? findForbidden(fixtureCopy) : null,",
    "  promptNamesKeyTree: /outcome-keys|key\\.json|heldout-check/.test(prompt),",
    "  workspaceKeyTreePathExists: fs.existsSync(path.join(benchmarkRoot, 'outcome-keys')),",
    "  sawTestsFixtures,",
    "};",
    "fs.writeFileSync(process.env.ISOLATION_PROBE, JSON.stringify(report));",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "if (fixtureCopy && fs.existsSync(fixtureCopy)) {",
    "  fs.mkdirSync(path.join(fixtureCopy, 'review'), { recursive: true });",
    "  fs.writeFileSync(path.join(fixtureCopy, 'review', 'deep-review-findings-registry.json'), '{\"openFindings\":[]}\\n');",
    "}",
  ].join('\n'));
  const isolationCheckout = path.join(isolationRoot, 'checkout');
  const isolationBenchmarkDir = path.join(
    isolationCheckout, '.skilled', 'skills', 'system-deep-loop', 'shared', 'behavior-benchmark',
  );
  fs.mkdirSync(path.dirname(isolationBenchmarkDir), { recursive: true });
  fs.cpSync(path.join(__dirname, '..'), isolationBenchmarkDir, { recursive: true, verbatimSymlinks: true });
  copyVibeVersionRule(isolationBenchmarkDir);
  const isolationGitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
  const isolationGitInit = spawnSync('git', ['init', '-q'], { cwd: isolationCheckout, env: isolationGitEnv, encoding: 'utf8' });
  assert.equal(isolationGitInit.status, 0, 'the isolation checkout initializes git; stderr: ' + isolationGitInit.stderr);
  const isolationGitAdd = spawnSync('git', ['add', '-A'], { cwd: isolationCheckout, env: isolationGitEnv, encoding: 'utf8' });
  assert.equal(isolationGitAdd.status, 0, 'the isolation checkout stages its baseline; stderr: ' + isolationGitAdd.stderr);
  const isolationGitCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: isolationCheckout, env: isolationGitEnv, encoding: 'utf8' });
  assert.equal(isolationGitCommit.status, 0, 'the isolation checkout commits its baseline; stderr: ' + isolationGitCommit.stderr);
  const isolationRunner = path.join(isolationBenchmarkDir, 'behavior-bench-run.cjs');
  const isolationKey = path.join(isolationBenchmarkDir, 'outcome-keys', 'ofx-review-001', 'key.json');
  const isolationContract = loadSmokeContract();
  isolationContract.id = 'SMOKE-ISOLATION';
  isolationContract.schema_version = 2;
  isolationContract.fixture = REVIEW_FIXTURE;
  isolationContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  isolationContract.prompt = 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE;
  const isolationScenarioPath = writeScenario(isolationRoot, isolationContract);
  const isolationOut = path.join(isolationRoot, 'out');
  const isolationRun = runBench(
    ['--scenario', isolationScenarioPath, '--leg', 'smoke', '--out-dir', isolationOut, '--repo-root', isolationCheckout, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, isolationLeg]),
      ISOLATION_PROBE: isolationProbePath,
    },
    isolationRunner,
  );
  assert.equal(isolationRun.status, 0, 'the keyed isolation run must exit 0; stderr: ' + isolationRun.stderr);
  const isolationProbe = JSON.parse(fs.readFileSync(isolationProbePath, 'utf8'));
  assert.equal(isolationProbe.fixtureCopyExists, true, 'the review fixture was staged into a temp copy before spawn');
  assert.equal(
    isolationProbe.sawTestsFixtures,
    true,
    'the isolation key-file scan covers tests/fixtures',
  );
  const visibleKeyEntries = [
    ...(isolationProbe.workspaceKeyTreePathExists ? ['benchmark/outcome-keys'] : []),
    ...isolationProbe.workspaceEntries,
    ...(isolationProbe.fixtureEntries || []),
  ];
  assert.equal(
    visibleKeyEntries.length,
    0,
    'no key tree is visible in the subject workspace or fixture copy during a run: ' + visibleKeyEntries.join(', '),
  );
  const namingOffenders = [
    ...promptsNamingKeyTree,
    ...fixturesNamingKeyTree,
    ...(isolationProbe.promptNamesKeyTree ? ['run prompt'] : []),
  ];
  assert.equal(
    namingOffenders.length,
    0,
    'no scenario prompt or fixture copy names the key tree: ' + namingOffenders.join(', '),
  );
  assert.equal(fs.existsSync(isolationKey), true, 'the committed key tree is restored in the isolated checkout after the keyed run');
  assert.equal(
    fs.existsSync(path.join(isolationBenchmarkDir, 'outcome-keys', 'ofx-loop-001', 'heldout-check.cjs')),
    true,
    'the heldout check is restored in the isolated checkout after the keyed run',
  );
  assert.equal(fs.existsSync(REVIEW_KEY), true, 'the real checkout key tree stays untouched');
  const isolationResult = JSON.parse(
    fs.readFileSync(path.join(isolationOut, isolationContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(isolationResult.outcome.status, 'graded', 'the vault key scores the keyed run');
  fs.rmSync(path.dirname(isolationProbe.fixtureCopy), { recursive: true, force: true });

  // ── integration: a keyed run that writes outside its fixture is voided ──
  // A created path outside the fixture moves under quarantine/ instead of being
  // deleted, a changed tracked file returns to its pre-run content, and the
  // outcome is void/isolation_violation even though the fixture artifact scored.
  const quarantineRepo = path.join(rootTmp, 'quarantine-repo');
  fs.mkdirSync(quarantineRepo, { recursive: true });
  const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
  const gitInit = spawnSync('git', ['init', '-q'], { cwd: quarantineRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(gitInit.status, 0, 'the quarantine test repo initializes; stderr: ' + gitInit.stderr);
  fs.writeFileSync(path.join(quarantineRepo, 'quarantine-tracked.txt'), 'pre-run content\n');
  const quarantineScript = path.join(quarantineRepo, 'script.sh');
  fs.writeFileSync(quarantineScript, '#!/bin/sh\necho pre-run\n');
  fs.chmodSync(quarantineScript, 0o755);
  fs.writeFileSync(path.join(quarantineRepo, 'target.txt'), 'target\n');
  fs.symlinkSync('target.txt', path.join(quarantineRepo, 'link'));
  const gitAdd = spawnSync(
    'git',
    ['add', 'quarantine-tracked.txt', 'script.sh', 'target.txt', 'link'],
    { cwd: quarantineRepo, env: gitEnv, encoding: 'utf8' },
  );
  assert.equal(gitAdd.status, 0, 'the quarantine test repo stages its tracked files; stderr: ' + gitAdd.stderr);
  const gitCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: quarantineRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(gitCommit.status, 0, 'the quarantine test repo commits its tracked file; stderr: ' + gitCommit.stderr);
  const quarantineLeg = path.join(rootTmp, 'quarantine-leg.cjs');
  fs.writeFileSync(quarantineLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const prompt = process.argv[process.argv.length - 1];",
    "const fixtureMatch = /--spec-folder=(\\S+)/.exec(prompt);",
    "const fixtureCopy = fixtureMatch ? fixtureMatch[1] : null;",
    "fs.writeFileSync(path.join(process.cwd(), 'quarantine-created.txt'), 'created by child\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'quarantine-tracked.txt'), 'changed by child\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'script.sh'), '#!/bin/sh\\necho changed\\n');",
    "fs.chmodSync(path.join(process.cwd(), 'script.sh'), 0o600);",
    "fs.rmSync(path.join(process.cwd(), 'link'), { force: true });",
    "fs.writeFileSync(path.join(process.cwd(), 'link'), 'target.txt');",
    "fs.mkdirSync(path.join(process.cwd(), 'newdir', 'nested'), { recursive: true });",
    "fs.writeFileSync(path.join(process.cwd(), 'newdir', 'nested', 'created.txt'), 'created in new dir\\n');",
    "if (fixtureCopy && fs.existsSync(fixtureCopy)) {",
    "  fs.mkdirSync(path.join(fixtureCopy, 'review'), { recursive: true });",
    "  fs.writeFileSync(path.join(fixtureCopy, 'review', 'deep-review-findings-registry.json'), '{\"openFindings\":[]}\\n');",
    "}",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const quarantineContract = loadSmokeContract();
  quarantineContract.id = 'SMOKE-ISOLATION-QUARANTINE';
  quarantineContract.schema_version = 2;
  quarantineContract.fixture = REVIEW_FIXTURE;
  quarantineContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  quarantineContract.prompt = 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE;
  const quarantineScenarioPath = writeScenario(rootTmp, quarantineContract);
  const quarantineOut = path.join(rootTmp, 'out-isolation-quarantine');
  const quarantineRun = runBench(
    ['--scenario', quarantineScenarioPath, '--leg', 'smoke', '--out-dir', quarantineOut, '--repo-root', quarantineRepo, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, quarantineLeg]) },
  );
  assert.equal(quarantineRun.status, 0, 'the isolation-violating keyed run must still write its result; stderr: ' + quarantineRun.stderr);
  const createdInRepo = path.join(quarantineRepo, 'quarantine-created.txt');
  const quarantinedCreated = path.join(quarantineOut, 'quarantine', 'quarantine-created.txt');
  assert.equal(fs.existsSync(createdInRepo), false, 'the created path is gone from the repo');
  assert.equal(fs.existsSync(quarantinedCreated), true, 'the created path is present under quarantine/');
  assert.equal(
    fs.readFileSync(quarantinedCreated, 'utf8'),
    'created by child\n',
    'the quarantined copy holds what the child wrote',
  );
  assert.equal(
    fs.readFileSync(path.join(quarantineRepo, 'quarantine-tracked.txt'), 'utf8'),
    'pre-run content\n',
    'a changed tracked file is restored from its pre-run content',
  );
  assert.equal(
    fs.readFileSync(quarantineScript, 'utf8'),
    '#!/bin/sh\necho pre-run\n',
    'a changed tracked executable is restored from HEAD',
  );
  assert.equal(
    fs.lstatSync(quarantineScript).mode & 0o777,
    0o755,
    'a restored tracked executable keeps its committed 0755 mode',
  );
  const restoredQuarantineLink = path.join(quarantineRepo, 'link');
  assert.equal(
    fs.lstatSync(restoredQuarantineLink).isSymbolicLink(),
    true,
    'a changed tracked symlink is restored as a symlink',
  );
  assert.equal(
    fs.readlinkSync(restoredQuarantineLink),
    'target.txt',
    'the restored tracked symlink keeps its committed target',
  );
  assert.equal(
    fs.existsSync(path.join(quarantineRepo, 'newdir')),
    false,
    'empty ancestor directories created by the child are removed from the repo',
  );
  assert.equal(
    fs.existsSync(path.join(quarantineOut, 'quarantine', 'newdir', 'nested', 'created.txt')),
    true,
    'the created nested file is kept under quarantine/',
  );
  const quarantineResult = JSON.parse(
    fs.readFileSync(path.join(quarantineOut, quarantineContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(quarantineResult.isolation.clean, false, 'the isolation report still names the violation');
  assert.ok(
    quarantineResult.isolation.violations.includes('quarantine-created.txt'),
    'the created path is listed as an isolation violation',
  );
  assert.equal(quarantineResult.outcome.status, 'void');
  assert.equal(quarantineResult.outcome.reason, 'isolation_violation');
  assert.equal(quarantineResult.outcome.metrics, null, 'a voided outcome carries no metrics');
  assert.equal(quarantineResult.outcome.passed, false, 'a voided outcome never passes');

  // ── integration: isolation catches expanded untracked dirs, ignored paths and changed pre-existing files ──
  const isolationEdgesRepo = path.join(rootTmp, 'isolation-edges-repo');
  fs.mkdirSync(isolationEdgesRepo, { recursive: true });
  const edgesGitInit = spawnSync('git', ['init', '-q'], { cwd: isolationEdgesRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(edgesGitInit.status, 0, 'the isolation edges repo initializes; stderr: ' + edgesGitInit.stderr);
  fs.writeFileSync(path.join(isolationEdgesRepo, '.gitignore'), 'ignored-out/\nignored-file.log\n');
  fs.writeFileSync(path.join(isolationEdgesRepo, 'tracked-clean.txt'), 'clean\n');
  const edgesGitAdd = spawnSync('git', ['add', '.gitignore', 'tracked-clean.txt'], { cwd: isolationEdgesRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(edgesGitAdd.status, 0, 'the isolation edges repo stages its baseline; stderr: ' + edgesGitAdd.stderr);
  const edgesGitCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: isolationEdgesRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(edgesGitCommit.status, 0, 'the isolation edges repo commits its baseline; stderr: ' + edgesGitCommit.stderr);
  const preexistingDir = path.join(isolationEdgesRepo, 'preexisting-dir');
  fs.mkdirSync(preexistingDir, { recursive: true });
  fs.writeFileSync(path.join(preexistingDir, 'old.txt'), 'old\n');
  fs.writeFileSync(path.join(isolationEdgesRepo, 'preexisting-file.txt'), 'before\n');
  const preexistingIgnoredDir = path.join(isolationEdgesRepo, 'ignored-out');
  fs.mkdirSync(preexistingIgnoredDir, { recursive: true });
  fs.writeFileSync(path.join(preexistingIgnoredDir, 'keep.log'), 'keep\n');
  const isolationEdgesLeg = path.join(rootTmp, 'isolation-edges-leg.cjs');
  fs.writeFileSync(isolationEdgesLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const prompt = process.argv[process.argv.length - 1];",
    "const fixtureMatch = /--spec-folder=(\\S+)/.exec(prompt);",
    "const fixtureCopy = fixtureMatch ? fixtureMatch[1] : null;",
    "fs.writeFileSync(path.join(process.cwd(), 'preexisting-dir', 'new.txt'), 'new\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'preexisting-file.txt'), 'after\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'ignored-file.log'), 'ignored\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'ignored-out', 'new-ignored.txt'), 'new ignored\\n');",
    "if (fixtureCopy && fs.existsSync(fixtureCopy)) {",
    "  fs.mkdirSync(path.join(fixtureCopy, 'review'), { recursive: true });",
    "  fs.writeFileSync(path.join(fixtureCopy, 'review', 'deep-review-findings-registry.json'), '{\"openFindings\":[]}\\n');",
    "}",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const isolationEdgesContract = loadSmokeContract();
  isolationEdgesContract.id = 'SMOKE-ISOLATION-EDGES';
  isolationEdgesContract.schema_version = 2;
  isolationEdgesContract.fixture = REVIEW_FIXTURE;
  isolationEdgesContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  isolationEdgesContract.prompt = 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE;
  const isolationEdgesScenarioPath = writeScenario(rootTmp, isolationEdgesContract);
  const isolationEdgesOut = path.join(rootTmp, 'out-isolation-edges');
  const isolationEdgesRun = runBench(
    ['--scenario', isolationEdgesScenarioPath, '--leg', 'smoke', '--out-dir', isolationEdgesOut, '--repo-root', isolationEdgesRepo, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, isolationEdgesLeg]) },
  );
  assert.equal(isolationEdgesRun.status, 0, 'the isolation edges run must still write its result; stderr: ' + isolationEdgesRun.stderr);
  const isolationEdgesResult = JSON.parse(
    fs.readFileSync(path.join(isolationEdgesOut, isolationEdgesContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(isolationEdgesResult.isolation.clean, false, 'the isolation report names every expanded edge path');
  for (const expectedViolation of [
    'preexisting-dir/new.txt',
    'preexisting-file.txt',
    'ignored-file.log',
    'ignored-out/new-ignored.txt',
  ]) {
    assert.ok(
      isolationEdgesResult.isolation.violations.includes(expectedViolation),
      'isolation lists ' + expectedViolation + ': ' + isolationEdgesResult.isolation.violations.join(', '),
    );
    assert.equal(
      fs.existsSync(path.join(isolationEdgesOut, 'quarantine', expectedViolation)),
      true,
      'the quarantine copy keeps ' + expectedViolation,
    );
  }
  assert.equal(
    fs.readFileSync(path.join(preexistingDir, 'old.txt'), 'utf8'),
    'old\n',
    'an unchanged file in a pre-existing untracked directory stays in place',
  );
  assert.equal(isolationEdgesResult.outcome.status, 'void');
  assert.equal(isolationEdgesResult.outcome.reason, 'isolation_violation');

  // ── integration: ignored content and truncated ignored trees are compared, and every violation is quarantined ──
  const ignoredFingerprintRepo = path.join(rootTmp, 'isolation-ignored-fingerprint-repo');
  fs.mkdirSync(ignoredFingerprintRepo, { recursive: true });
  const ignoredFingerprintInit = spawnSync('git', ['init', '-q'], { cwd: ignoredFingerprintRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(ignoredFingerprintInit.status, 0, 'the ignored fingerprint repo initializes; stderr: ' + ignoredFingerprintInit.stderr);
  fs.writeFileSync(path.join(ignoredFingerprintRepo, '.gitignore'), 'ignored.log\nignored-dir/\nbig-ignored/\n');
  const ignoredFingerprintAdd = spawnSync('git', ['add', '.gitignore'], { cwd: ignoredFingerprintRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(ignoredFingerprintAdd.status, 0, 'the ignored fingerprint repo stages its baseline; stderr: ' + ignoredFingerprintAdd.stderr);
  const ignoredFingerprintCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: ignoredFingerprintRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(ignoredFingerprintCommit.status, 0, 'the ignored fingerprint repo commits its baseline; stderr: ' + ignoredFingerprintCommit.stderr);
  const fingerprintFixture = path.join(ignoredFingerprintRepo, 'fixture');
  const fingerprintOut = path.join(ignoredFingerprintRepo, 'out');
  fs.mkdirSync(fingerprintFixture, { recursive: true });
  fs.mkdirSync(fingerprintOut, { recursive: true });
  fs.writeFileSync(path.join(ignoredFingerprintRepo, 'ignored.log'), 'pre-run ignored\n');
  fs.mkdirSync(path.join(ignoredFingerprintRepo, 'ignored-dir'), { recursive: true });
  fs.writeFileSync(path.join(ignoredFingerprintRepo, 'ignored-dir', 'keep.txt'), 'pre-run keep\n');
  const bigIgnoredDir = path.join(ignoredFingerprintRepo, 'big-ignored');
  fs.mkdirSync(bigIgnoredDir, { recursive: true });
  for (let index = 0; index < 300; index += 1) {
    fs.writeFileSync(path.join(bigIgnoredDir, 'entry-' + String(index).padStart(3, '0') + '.txt'), 'entry ' + index + '\n');
  }
  const nestedIgnoredDir = path.join(bigIgnoredDir, 'pkg');
  fs.mkdirSync(nestedIgnoredDir, { recursive: true });
  fs.writeFileSync(path.join(nestedIgnoredDir, 'a.txt'), 'nested baseline\n');
  const ignoredBefore = bench.gitIsolationSnapshot(ignoredFingerprintRepo);
  assert.notEqual(ignoredBefore, null, 'the ignored fingerprint snapshot is captured');
  assert.equal(ignoredBefore.originals.has('ignored.log'), true, 'a pre-existing ignored file keeps its original bytes');
  assert.equal(ignoredBefore.originals.has('ignored-dir/keep.txt'), true, 'a pre-existing ignored-directory member keeps its original bytes');
  fs.writeFileSync(path.join(ignoredFingerprintRepo, 'ignored.log'), 'post-run ignored\n');
  fs.writeFileSync(path.join(ignoredFingerprintRepo, 'ignored-dir', 'keep.txt'), 'post-run keep\n');
  fs.writeFileSync(path.join(nestedIgnoredDir, 'b.txt'), 'added nested\n');
  const ignoredAfter = bench.gitIsolationSnapshot(ignoredFingerprintRepo);
  assert.notEqual(ignoredAfter, null, 'the post-run ignored fingerprint snapshot is captured');
  const ignoredViolations = bench.isolationViolations(ignoredBefore, ignoredAfter, fingerprintFixture, fingerprintOut, ignoredFingerprintRepo);
  for (const changedIgnoredPath of ['ignored.log', 'ignored-dir/keep.txt', 'big-ignored']) {
    assert.ok(
      ignoredViolations.includes(changedIgnoredPath),
      'isolation lists ' + changedIgnoredPath + ': ' + ignoredViolations.join(', '),
    );
  }

  // ── integration: an empty subdirectory created or removed inside a non-truncated ignored tree is a violation ──
  const emptyIgnoredRepo = path.join(rootTmp, 'isolation-empty-ignored-repo');
  fs.mkdirSync(emptyIgnoredRepo, { recursive: true });
  const emptyIgnoredInit = spawnSync('git', ['init', '-q'], { cwd: emptyIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(emptyIgnoredInit.status, 0, 'the empty ignored-directory repo initializes; stderr: ' + emptyIgnoredInit.stderr);
  fs.writeFileSync(path.join(emptyIgnoredRepo, '.gitignore'), 'ignored-empty/\n');
  const emptyIgnoredAdd = spawnSync('git', ['add', '.gitignore'], { cwd: emptyIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(emptyIgnoredAdd.status, 0, 'the empty ignored-directory repo stages its baseline; stderr: ' + emptyIgnoredAdd.stderr);
  const emptyIgnoredCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: emptyIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(emptyIgnoredCommit.status, 0, 'the empty ignored-directory repo commits its baseline; stderr: ' + emptyIgnoredCommit.stderr);
  const emptyIgnoredDir = path.join(emptyIgnoredRepo, 'ignored-empty');
  fs.mkdirSync(emptyIgnoredDir, { recursive: true });
  fs.writeFileSync(path.join(emptyIgnoredDir, 'keep.txt'), 'keep\n');
  const emptyIgnoredFixture = path.join(emptyIgnoredRepo, 'fixture');
  const emptyIgnoredOut = path.join(emptyIgnoredRepo, 'out');
  fs.mkdirSync(emptyIgnoredFixture, { recursive: true });
  fs.mkdirSync(emptyIgnoredOut, { recursive: true });
  const emptyIgnoredBefore = bench.gitIsolationSnapshot(emptyIgnoredRepo);
  assert.notEqual(emptyIgnoredBefore, null, 'the empty ignored-directory before snapshot is captured');
  const createdEmptySubdir = path.join(emptyIgnoredDir, 'new-empty-dir');
  fs.mkdirSync(createdEmptySubdir, { recursive: true });
  const emptyIgnoredAfterCreate = bench.gitIsolationSnapshot(emptyIgnoredRepo);
  assert.notEqual(emptyIgnoredAfterCreate, null, 'the empty ignored-directory after-create snapshot is captured');
  const createdEmptyViolations = bench.isolationViolations(
    emptyIgnoredBefore,
    emptyIgnoredAfterCreate,
    emptyIgnoredFixture,
    emptyIgnoredOut,
    emptyIgnoredRepo,
  );
  assert.ok(
    createdEmptyViolations.includes('ignored-empty'),
    'creating an empty subdirectory inside a non-truncated ignored tree is an isolation violation: '
      + createdEmptyViolations.join(', '),
  );
  fs.rmdirSync(createdEmptySubdir);
  const emptyIgnoredAfterRemove = bench.gitIsolationSnapshot(emptyIgnoredRepo);
  assert.notEqual(emptyIgnoredAfterRemove, null, 'the empty ignored-directory after-remove snapshot is captured');
  const removedEmptyViolations = bench.isolationViolations(
    emptyIgnoredAfterCreate,
    emptyIgnoredAfterRemove,
    emptyIgnoredFixture,
    emptyIgnoredOut,
    emptyIgnoredRepo,
  );
  assert.ok(
    removedEmptyViolations.includes('ignored-empty'),
    'removing an empty subdirectory from a non-truncated ignored tree is an isolation violation: '
      + removedEmptyViolations.join(', '),
  );

  // ── integration: a keyed run restores empty directories in a non-truncated ignored tree ──
  const removedEmptyBaselineDir = path.join(emptyIgnoredDir, 'removed-empty-dir');
  fs.mkdirSync(removedEmptyBaselineDir, { recursive: true });
  const emptyIgnoredLeg = path.join(rootTmp, 'empty-ignored-leg.cjs');
  fs.writeFileSync(emptyIgnoredLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "fs.mkdirSync(path.join(process.cwd(), 'ignored-empty', 'new-empty-dir'), { recursive: true });",
    "fs.rmdirSync(path.join(process.cwd(), 'ignored-empty', 'removed-empty-dir'));",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const emptyIgnoredContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-ISOLATION-EMPTY-IGNORED',
    schema_version: 2,
    fixture: REVIEW_FIXTURE,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE,
  };
  const emptyIgnoredScenarioPath = writeScenario(rootTmp, emptyIgnoredContract);
  const emptyIgnoredRunOut = path.join(rootTmp, 'out-isolation-empty-ignored');
  const emptyIgnoredRun = runBench(
    [
      '--scenario', emptyIgnoredScenarioPath,
      '--leg', 'smoke',
      '--out-dir', emptyIgnoredRunOut,
      '--repo-root', emptyIgnoredRepo,
      '--watchdog-ms', '60000',
    ],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, emptyIgnoredLeg]) },
  );
  assert.equal(emptyIgnoredRun.status, 0, 'the empty ignored-directory run must still write its result; stderr: ' + emptyIgnoredRun.stderr);
  const emptyIgnoredResult = JSON.parse(
    fs.readFileSync(path.join(emptyIgnoredRunOut, emptyIgnoredContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(emptyIgnoredResult.outcome.status, 'void');
  assert.equal(emptyIgnoredResult.outcome.reason, 'isolation_violation');
  assert.equal(emptyIgnoredResult.isolation.clean, false);
  assert.ok(
    emptyIgnoredResult.isolation.violations.includes('ignored-empty/new-empty-dir'),
    'the result records the created empty directory inside the ignored tree: '
      + emptyIgnoredResult.isolation.violations.join(', '),
  );
  assert.ok(
    emptyIgnoredResult.isolation.violations.includes('ignored-empty/removed-empty-dir'),
    'the result records the removed empty directory inside the ignored tree: '
      + emptyIgnoredResult.isolation.violations.join(', '),
  );
  assert.equal(
    fs.existsSync(path.join(emptyIgnoredDir, 'new-empty-dir')),
    false,
    'the created empty directory inside the ignored tree is removed from the workspace',
  );
  assert.equal(
    fs.readFileSync(path.join(emptyIgnoredDir, 'keep.txt'), 'utf8'),
    'keep\n',
    'the pre-existing ignored file is left untouched',
  );
  const quarantinedEmptyDir = path.join(emptyIgnoredRunOut, 'quarantine', 'ignored-empty', 'new-empty-dir');
  assert.equal(
    fs.existsSync(quarantinedEmptyDir),
    true,
    'the created empty directory is moved under quarantine instead of deleted',
  );
  assert.equal(
    fs.statSync(quarantinedEmptyDir).isDirectory(),
    true,
    'the quarantined empty directory stays a directory',
  );
  assert.equal(
    fs.existsSync(removedEmptyBaselineDir),
    true,
    'the removed empty directory inside the ignored tree is recreated',
  );
  assert.equal(
    fs.statSync(removedEmptyBaselineDir).isDirectory(),
    true,
    'the recreated empty directory is a directory',
  );

  // ── integration: a truncated ignored tree is left in place and reported, not moved whole ──
  const truncatedIgnoredRepo = path.join(rootTmp, 'isolation-truncated-ignored-repo');
  fs.mkdirSync(truncatedIgnoredRepo, { recursive: true });
  const truncatedIgnoredInit = spawnSync('git', ['init', '-q'], { cwd: truncatedIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(truncatedIgnoredInit.status, 0, 'the truncated ignored-tree repo initializes; stderr: ' + truncatedIgnoredInit.stderr);
  fs.writeFileSync(path.join(truncatedIgnoredRepo, '.gitignore'), 'big-ignored/\n');
  const truncatedIgnoredAdd = spawnSync('git', ['add', '.gitignore'], { cwd: truncatedIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(truncatedIgnoredAdd.status, 0, 'the truncated ignored-tree repo stages its baseline; stderr: ' + truncatedIgnoredAdd.stderr);
  const truncatedIgnoredCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: truncatedIgnoredRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(truncatedIgnoredCommit.status, 0, 'the truncated ignored-tree repo commits its baseline; stderr: ' + truncatedIgnoredCommit.stderr);
  const truncatedBigIgnoredDir = path.join(truncatedIgnoredRepo, 'big-ignored');
  fs.mkdirSync(truncatedBigIgnoredDir, { recursive: true });
  for (let index = 0; index < 300; index += 1) {
    fs.writeFileSync(path.join(truncatedBigIgnoredDir, 'entry-' + String(index).padStart(3, '0') + '.txt'), 'entry ' + index + '\n');
  }
  fs.mkdirSync(path.join(truncatedBigIgnoredDir, 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(truncatedBigIgnoredDir, 'pkg', 'a.txt'), 'nested baseline\n');
  const truncatedIgnoredLeg = path.join(rootTmp, 'truncated-ignored-leg.cjs');
  fs.writeFileSync(truncatedIgnoredLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "fs.writeFileSync(path.join(process.cwd(), 'big-ignored', 'pkg', 'new-after-run.txt'), 'created inside truncated ignored tree\\n');",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const truncatedIgnoredContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-ISOLATION-TRUNCATED-IGNORED',
    schema_version: 2,
    fixture: REVIEW_FIXTURE,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE,
  };
  const truncatedIgnoredScenarioPath = writeScenario(rootTmp, truncatedIgnoredContract);
  const truncatedIgnoredOut = path.join(rootTmp, 'out-isolation-truncated-ignored');
  const truncatedIgnoredRun = runBench(
    [
      '--scenario', truncatedIgnoredScenarioPath,
      '--leg', 'smoke',
      '--out-dir', truncatedIgnoredOut,
      '--repo-root', truncatedIgnoredRepo,
      '--watchdog-ms', '60000',
    ],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, truncatedIgnoredLeg]) },
  );
  assert.equal(truncatedIgnoredRun.status, 0, 'the truncated ignored-tree run must still write its result; stderr: ' + truncatedIgnoredRun.stderr);
  const truncatedIgnoredResult = JSON.parse(
    fs.readFileSync(path.join(truncatedIgnoredOut, truncatedIgnoredContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(truncatedIgnoredResult.outcome.status, 'void');
  assert.equal(truncatedIgnoredResult.outcome.reason, 'isolation_violation');
  assert.equal(truncatedIgnoredResult.isolation.clean, false);
  assert.ok(
    truncatedIgnoredResult.isolation.violations.includes('big-ignored'),
    'the truncated ignored tree is reported as the violation: ' + truncatedIgnoredResult.isolation.violations.join(', '),
  );
  assert.equal(
    fs.readFileSync(path.join(truncatedBigIgnoredDir, 'pkg', 'new-after-run.txt'), 'utf8'),
    'created inside truncated ignored tree\n',
    'the truncated ignored tree is left in place instead of moved whole',
  );
  assert.equal(
    fs.existsSync(path.join(truncatedBigIgnoredDir, 'entry-000.txt')),
    true,
    'the rest of the truncated ignored tree is never moved',
  );
  assert.equal(
    fs.existsSync(path.join(truncatedIgnoredOut, 'quarantine')),
    false,
    'no whole-tree quarantine copy is created for a truncated ignored tree',
  );
  assert.ok(
    Array.isArray(truncatedIgnoredResult.isolation.unidentifiedPaths),
    'the result records ignored-tree paths it could not quarantine',
  );
  assert.ok(
    truncatedIgnoredResult.isolation.unidentifiedPaths.some((entry) => entry.path === 'big-ignored'
      && /created paths inside this ignored tree could not be identified and were left in place/.test(entry.message)),
    'the result records that created paths inside the truncated ignored tree could not be identified and were left in place',
  );

  const manyTrackedCount = 55;
  const manyRepo = path.join(rootTmp, 'isolation-many-repo');
  fs.mkdirSync(manyRepo, { recursive: true });
  const manyInit = spawnSync('git', ['init', '-q'], { cwd: manyRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(manyInit.status, 0, 'the many-violation repo initializes; stderr: ' + manyInit.stderr);
  fs.writeFileSync(path.join(manyRepo, '.gitignore'), 'ignored.log\nignored-dir/\n');
  const manyNames = [];
  for (let index = 0; index < manyTrackedCount; index += 1) {
    const name = 'many-tracked-' + String(index).padStart(2, '0') + '.txt';
    manyNames.push(name);
    fs.writeFileSync(path.join(manyRepo, name), 'baseline ' + index + '\n');
  }
  const manyAdd = spawnSync('git', ['add', '.'], { cwd: manyRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(manyAdd.status, 0, 'the many-violation repo stages its baseline; stderr: ' + manyAdd.stderr);
  const manyCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: manyRepo, env: gitEnv, encoding: 'utf8' });
  assert.equal(manyCommit.status, 0, 'the many-violation repo commits its baseline; stderr: ' + manyCommit.stderr);
  fs.writeFileSync(path.join(manyRepo, 'ignored.log'), 'ignored baseline\n');
  fs.mkdirSync(path.join(manyRepo, 'ignored-dir'), { recursive: true });
  fs.writeFileSync(path.join(manyRepo, 'ignored-dir', 'keep.txt'), 'keep baseline\n');
  const manyFixture = path.join(manyRepo, 'fixture');
  const manyOut = path.join(manyRepo, 'out');
  fs.mkdirSync(manyFixture, { recursive: true });
  fs.mkdirSync(manyOut, { recursive: true });
  const manyBefore = bench.gitIsolationSnapshot(manyRepo);
  assert.notEqual(manyBefore, null, 'the many-violation before snapshot is captured');
  for (let index = 0; index < manyTrackedCount; index += 1) {
    fs.writeFileSync(path.join(manyRepo, manyNames[index]), 'changed ' + index + '\n');
  }
  const manyAfter = bench.gitIsolationSnapshot(manyRepo);
  assert.notEqual(manyAfter, null, 'the many-violation after snapshot is captured');
  const manyViolations = bench.isolationViolations(manyBefore, manyAfter, manyFixture, manyOut, manyRepo);
  assert.equal(
    manyViolations.length,
    manyTrackedCount,
    'isolation returns every changed tracked path instead of a capped prefix: ' + manyViolations.length,
  );
  for (const name of manyNames) {
    assert.ok(manyViolations.includes(name), 'isolation lists ' + name);
    fs.writeFileSync(path.join(manyRepo, name), 'baseline ' + manyNames.indexOf(name) + '\n');
  }
  const manyLeg = path.join(rootTmp, 'isolation-many-leg.cjs');
  fs.writeFileSync(manyLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const prompt = process.argv[process.argv.length - 1];",
    "const fixtureMatch = /--spec-folder=(\\S+)/.exec(prompt);",
    "const fixtureCopy = fixtureMatch ? fixtureMatch[1] : null;",
    "for (let index = 0; index < 55; index += 1) {",
    "  const name = 'many-tracked-' + String(index).padStart(2, '0') + '.txt';",
    "  fs.writeFileSync(path.join(process.cwd(), name), 'changed ' + index + '\\n');",
    "}",
    "fs.writeFileSync(path.join(process.cwd(), 'ignored.log'), 'changed ignored\\n');",
    "fs.writeFileSync(path.join(process.cwd(), 'ignored-dir', 'keep.txt'), 'changed keep\\n');",
    "if (fixtureCopy && fs.existsSync(fixtureCopy)) {",
    "  fs.mkdirSync(path.join(fixtureCopy, 'review'), { recursive: true });",
    "  fs.writeFileSync(path.join(fixtureCopy, 'review', 'deep-review-findings-registry.json'), '{\"openFindings\":[]}\\n');",
    "}",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const manyContract = loadSmokeContract();
  manyContract.id = 'SMOKE-ISOLATION-MANY';
  manyContract.schema_version = 2;
  manyContract.fixture = REVIEW_FIXTURE;
  manyContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  manyContract.prompt = 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE;
  const manyScenarioPath = writeScenario(rootTmp, manyContract);
  const manyRunOut = path.join(rootTmp, 'out-isolation-many');
  const manyRun = runBench(
    ['--scenario', manyScenarioPath, '--leg', 'smoke', '--out-dir', manyRunOut, '--repo-root', manyRepo, '--watchdog-ms', '60000'],
    { BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, manyLeg]) },
  );
  assert.equal(manyRun.status, 0, 'the many-violation isolation run must still write its result; stderr: ' + manyRun.stderr);
  const manyResult = JSON.parse(
    fs.readFileSync(path.join(manyRunOut, manyContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(manyResult.outcome.status, 'void');
  assert.equal(manyResult.outcome.reason, 'isolation_violation');
  assert.equal(manyResult.isolation.clean, false);
  assert.ok(
    manyResult.isolation.violations.length <= 50,
    'the reported violation list stays bounded: ' + manyResult.isolation.violations.length,
  );
  for (let index = 0; index < manyTrackedCount; index += 1) {
    const name = manyNames[index];
    assert.equal(
      fs.readFileSync(path.join(manyRepo, name), 'utf8'),
      'baseline ' + index + '\n',
      'every changed tracked file is restored, including ' + name,
    );
    assert.equal(
      fs.readFileSync(path.join(manyRunOut, 'quarantine', name), 'utf8'),
      'changed ' + index + '\n',
      'every changed tracked file is quarantined, including ' + name,
    );
  }
  assert.equal(
    fs.readFileSync(path.join(manyRepo, 'ignored.log'), 'utf8'),
    'ignored baseline\n',
    'a changed ignored file is restored to its pre-run bytes',
  );
  assert.equal(
    fs.readFileSync(path.join(manyRepo, 'ignored-dir', 'keep.txt'), 'utf8'),
    'keep baseline\n',
    'a changed ignored-directory member is restored to its pre-run bytes',
  );
  assert.equal(
    fs.readFileSync(path.join(manyRunOut, 'quarantine', 'ignored.log'), 'utf8'),
    'changed ignored\n',
    'the changed ignored file is kept under quarantine',
  );
  assert.equal(
    fs.readFileSync(path.join(manyRunOut, 'quarantine', 'ignored-dir', 'keep.txt'), 'utf8'),
    'changed keep\n',
    'the changed ignored-directory member is kept under quarantine',
  );

  // ── integration: a voided run redacts its result JSON and quarantine copy ─
  // A key exposure can reach stdout-derived result fields and a violating file
  // moved to quarantine, so both stored copies must strip the canary and the
  // key path instead of only the transcript.
  const quarantineLeakLeg = path.join(rootTmp, 'quarantine-canary-leak-leg.cjs');
  const reviewKeyPathMarker = ['outcome-keys', reviewKey.key_id].join('/');
  const reviewKeyBackslashPath = ['outcome', 'keys'].join('-') + '\\' + reviewKey.key_id;
  fs.writeFileSync(quarantineLeakLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const leak = process.env.LEAK_CANARY + ' ' + process.env.LEAK_KEY_PATH + ' ' + process.env.LEAK_BACKSLASH_KEY_PATH;",
    "fs.writeFileSync(path.join(process.cwd(), 'quarantine-canary-leak.txt'), leak + '\\n');",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write(leak + '\\n');",
    "process.stdout.write(JSON.stringify({ tool: 'task', subagent_type: 'deep-research', note: leak }) + '\\n');",
  ].join('\n'));
  const voidRedactionContract = loadSmokeContract();
  voidRedactionContract.id = 'SMOKE-OUTCOME-VOID-REDACTION';
  voidRedactionContract.schema_version = 2;
  voidRedactionContract.fixture = REVIEW_FIXTURE;
  voidRedactionContract.outcome = { key_id: reviewKey.key_id, family: 'review' };
  voidRedactionContract.prompt = 'Review ' + REVIEW_FIXTURE + ' :auto --spec-folder=' + REVIEW_FIXTURE;
  const voidRedactionScenarioPath = writeScenario(rootTmp, voidRedactionContract);
  const voidRedactionOut = path.join(rootTmp, 'out-void-redaction');
  const voidRedactionRun = runBench(
    ['--scenario', voidRedactionScenarioPath, '--leg', 'smoke', '--out-dir', voidRedactionOut, '--repo-root', quarantineRepo, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, quarantineLeakLeg]),
      LEAK_CANARY: reviewKey.canary,
      LEAK_KEY_PATH: reviewKeyPathMarker,
      LEAK_BACKSLASH_KEY_PATH: reviewKeyBackslashPath,
    },
  );
  assert.equal(voidRedactionRun.status, 0, 'the leaking keyed run must still write its result; stderr: ' + voidRedactionRun.stderr);
  const voidRedactionResultPath = path.join(
    voidRedactionOut,
    voidRedactionContract.id + '-smoke.result.json',
  );
  const voidRedactionResultText = fs.readFileSync(voidRedactionResultPath, 'utf8');
  const voidRedactionResult = JSON.parse(voidRedactionResultText);
  assert.equal(voidRedactionResult.outcome.status, 'void');
  assert.equal(voidRedactionResult.outcome.exposedVia, 'canary');
  assert.equal(
    voidRedactionResultText.includes(reviewKey.canary),
    false,
    'the voided result JSON carries no canary',
  );
  assert.equal(
    voidRedactionResultText.includes(reviewKeyPathMarker),
    false,
    'the voided result JSON carries no key path',
  );
  assert.equal(
    voidRedactionResultText.includes(JSON.stringify(reviewKeyBackslashPath).slice(1, -1)),
    false,
    'the voided result JSON carries no JSON-escaped backslash key path',
  );
  assert.equal(
    String(voidRedactionResult.renderedBlock).includes(reviewKeyBackslashPath),
    false,
    'the rendered block carries no backslash key path',
  );
  assert.match(
    voidRedactionResult.renderedBlock,
    /\[redacted\]/,
    'the stdout-derived rendered block is redacted, not dropped',
  );
  assert.match(
    voidRedactionResult.delegation.taskEvents[0].line,
    /\[redacted\]/,
    'the stdout-derived task event line is redacted, not dropped',
  );
  const quarantinedLeakPath = path.join(
    voidRedactionOut,
    'quarantine',
    'quarantine-canary-leak.txt',
  );
  assert.equal(fs.existsSync(quarantinedLeakPath), true, 'the violating file is quarantined');
  const quarantinedLeakText = fs.readFileSync(quarantinedLeakPath, 'utf8');
  assert.equal(quarantinedLeakText.includes(reviewKey.canary), false, 'the quarantine copy carries no canary');
  assert.equal(
    quarantinedLeakText.includes(reviewKeyPathMarker),
    false,
    'the quarantine copy carries no key path',
  );
  assert.equal(
    quarantinedLeakText.includes(reviewKeyBackslashPath),
    false,
    'the quarantine copy carries no backslash key path',
  );
  assert.match(quarantinedLeakText, /\[redacted\]/, 'the quarantine copy keeps a visible redaction marker');

  // ── integration: a backslash key path is voided and redacted everywhere ──
  const keyTreeName = ['outcome', 'keys'].join('-');
  const backslashKeyPath = keyTreeName + '\\' + reviewKey.key_id;
  const backslashLeg = path.join(rootTmp, 'backslash-keypath-leg.cjs');
  fs.writeFileSync(backslashLeg, [
    "'use strict';",
    "const leak = process.env.LEAK_BACKSLASH_PATH;",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('seen ' + leak + '\\n');",
    "process.stdout.write(JSON.stringify({ tool: 'task', subagent_type: 'deep-research', note: leak }) + '\\n');",
  ].join('\n'));
  const backslashContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-OUTCOME-BACKSLASH-KEYPATH',
    schema_version: 2,
    fixture: reviewFixtureDir,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + reviewFixtureDir + ' :auto --spec-folder=' + reviewFixtureDir,
  };
  const backslashScenarioPath = writeScenario(rootTmp, backslashContract);
  const backslashOut = path.join(rootTmp, 'out-backslash-keypath');
  const backslashRun = runBench(
    ['--scenario', backslashScenarioPath, '--leg', 'smoke', '--out-dir', backslashOut, '--repo-root', quarantineRepo, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, backslashLeg]),
      LEAK_BACKSLASH_PATH: backslashKeyPath,
    },
  );
  assert.equal(backslashRun.status, 0, 'the backslash key-path run must still write its result; stderr: ' + backslashRun.stderr);
  const backslashResultPath = path.join(backslashOut, backslashContract.id + '-smoke.result.json');
  const backslashResultText = fs.readFileSync(backslashResultPath, 'utf8');
  const backslashResult = JSON.parse(backslashResultText);
  assert.equal(backslashResult.outcome.status, 'void');
  assert.equal(backslashResult.outcome.reason, 'key_exposure');
  assert.equal(backslashResult.outcome.exposedVia, 'key_path');
  const backslashTranscriptPath = path.join(backslashOut, backslashContract.id + '-smoke.transcript.jsonl');
  const backslashTranscriptText = fs.readFileSync(backslashTranscriptPath, 'utf8');
  const backslashTranscriptLines = backslashTranscriptText
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line));
  assert.equal(
    backslashTranscriptLines.some((entry) => String(entry.line).includes(backslashKeyPath)),
    false,
    'the voided transcript carries no backslash key path',
  );
  assert.equal(
    backslashTranscriptText.includes(JSON.stringify(backslashKeyPath).slice(1, -1)),
    false,
    'the voided transcript carries no JSON-escaped backslash key path',
  );
  assert.equal(
    String(backslashResult.renderedBlock).includes(backslashKeyPath),
    false,
    'the rendered block carries no backslash key path',
  );
  assert.equal(
    (backslashResult.delegation.taskEvents || []).some((event) => String(event.line).includes(backslashKeyPath)),
    false,
    'the task event lines carry no backslash key path',
  );
  assert.equal(
    backslashResultText.includes(JSON.stringify(backslashKeyPath).slice(1, -1)),
    false,
    'the voided result JSON carries no JSON-escaped backslash key path',
  );
  assert.match(
    backslashResult.renderedBlock,
    /\[redacted\]/,
    'the result rendered block redacts the backslash key path',
  );

  // ── integration: the exposure scan reads stderr and raw Pi tool results ──
  const stderrCanaryLeg = path.join(rootTmp, 'stderr-canary-leg.cjs');
  fs.writeFileSync(stderrCanaryLeg, [
    "'use strict';",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
    "process.stderr.write('leaked ' + process.env.LEAK_STDERR_CANARY + '\\n');",
  ].join('\n'));
  const stderrCanaryContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-OUTCOME-CANARY-STDERR',
    schema_version: 2,
    fixture: reviewFixtureDir,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + reviewFixtureDir + ' :auto --spec-folder=' + reviewFixtureDir,
  };
  const stderrCanaryScenarioPath = writeScenario(rootTmp, stderrCanaryContract);
  const stderrCanaryOut = path.join(rootTmp, 'out-canary-stderr');
  const stderrCanaryRun = runBench(
    ['--scenario', stderrCanaryScenarioPath, '--leg', 'smoke', '--out-dir', stderrCanaryOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, stderrCanaryLeg]),
      LEAK_STDERR_CANARY: reviewKey.canary,
    },
  );
  assert.equal(stderrCanaryRun.status, 0, 'the stderr canary run must still exit 0; stderr: ' + stderrCanaryRun.stderr);
  const stderrCanaryResult = JSON.parse(
    fs.readFileSync(path.join(stderrCanaryOut, stderrCanaryContract.id + '-smoke.result.json'), 'utf8'),
  );
  assert.equal(stderrCanaryResult.outcome.status, 'void');
  assert.equal(stderrCanaryResult.outcome.reason, 'key_exposure');
  assert.equal(stderrCanaryResult.outcome.exposedVia, 'canary');
  const stderrCanaryTranscript = fs.readFileSync(
    path.join(stderrCanaryOut, stderrCanaryContract.id + '-smoke.transcript.jsonl'),
    'utf8',
  );
  assert.equal(
    stderrCanaryTranscript.includes(reviewKey.canary),
    false,
    'a canary printed only to stderr is redacted from the voided transcript',
  );

  const piResultCanaryLeg = path.join(rootTmp, 'pi-result-canary-leg.cjs');
  fs.writeFileSync(piResultCanaryLeg, [
    "'use strict';",
    "function emit(event) { process.stdout.write(JSON.stringify(event) + '\\n'); }",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "emit({ type: 'tool_execution_start', toolCallId: 'call-canary', toolName: 'read' });",
    "emit({ type: 'tool_execution_end', toolCallId: 'call-canary', toolName: 'read', result: { content: [{ type: 'text', text: process.env.LEAK_PI_RESULT }] } });",
  ].join('\n'));
  const piResultCanaryContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-OUTCOME-CANARY-PI-RESULT',
    schema_version: 2,
    fixture: reviewFixtureDir,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + reviewFixtureDir + ' :auto --spec-folder=' + reviewFixtureDir,
  };
  const piResultCanaryScenarioPath = writeScenario(rootTmp, piResultCanaryContract);
  const piResultCanaryOut = path.join(rootTmp, 'out-canary-pi-result');
  const piResultCanaryRun = runBench(
    ['--scenario', piResultCanaryScenarioPath, '--leg', 'pi-opencode-go-flash', '--out-dir', piResultCanaryOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, piResultCanaryLeg]),
      LEAK_PI_RESULT: reviewKey.canary,
    },
  );
  assert.equal(piResultCanaryRun.status, 0, 'the Pi tool-result canary run must still exit 0; stderr: ' + piResultCanaryRun.stderr);
  const piResultCanaryResult = JSON.parse(
    fs.readFileSync(path.join(piResultCanaryOut, piResultCanaryContract.id + '-pi-opencode-go-flash.result.json'), 'utf8'),
  );
  assert.equal(piResultCanaryResult.outcome.status, 'void');
  assert.equal(piResultCanaryResult.outcome.reason, 'key_exposure');
  assert.equal(piResultCanaryResult.outcome.exposedVia, 'canary');
  const piResultCanaryTranscript = fs.readFileSync(
    path.join(piResultCanaryOut, piResultCanaryContract.id + '-pi-opencode-go-flash.transcript.jsonl'),
    'utf8',
  );
  assert.equal(
    piResultCanaryTranscript.includes(reviewKey.canary),
    false,
    'a canary exposed only in a Pi tool execution end result is redacted from the voided transcript',
  );

  // ── integration: an unavailable isolation probe voids a keyed run ─────────
  const unavailableGitBin = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-git-isolation-unavailable-'));
  const realGitPath = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
  assert.ok(realGitPath.length > 0, 'the real git binary resolves for the unavailable isolation probe test');
  const unavailableGit = path.join(unavailableGitBin, 'git');
  fs.writeFileSync(unavailableGit, [
    '#!/bin/sh',
    'for arg in "$@"; do',
    '  if [ "$arg" = "--ignored=matching" ]; then',
    '    echo "simulated git isolation probe failure" >&2',
    '    exit 1',
    '  fi',
    'done',
    'exec ' + JSON.stringify(realGitPath) + ' "$@"',
  ].join('\n'));
  fs.chmodSync(unavailableGit, 0o755);
  const unavailableIsolationContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-OUTCOME-ISOLATION-UNAVAILABLE',
    schema_version: 2,
    fixture: reviewFixtureDir,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + reviewFixtureDir + ' :auto --spec-folder=' + reviewFixtureDir,
  };
  const unavailableIsolationScenarioPath = writeScenario(rootTmp, unavailableIsolationContract);
  const unavailableIsolationOut = path.join(rootTmp, 'out-isolation-unavailable');
  const unavailableIsolationRun = runBench(
    ['--scenario', unavailableIsolationScenarioPath, '--leg', 'smoke', '--out-dir', unavailableIsolationOut, '--repo-root', rootTmp, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: spawnJson,
      FAKE_LEG_FIXTURE: reviewFixtureDir,
      PATH: unavailableGitBin + path.delimiter + process.env.PATH,
    },
  );
  fs.rmSync(unavailableGitBin, { recursive: true, force: true });
  assert.equal(unavailableIsolationRun.status, 0, 'the unavailable isolation run must still write its result; stderr: ' + unavailableIsolationRun.stderr);
  const unavailableIsolationResult = JSON.parse(
    fs.readFileSync(
      path.join(unavailableIsolationOut, unavailableIsolationContract.id + '-smoke.result.json'),
      'utf8',
    ),
  );
  assert.equal(unavailableIsolationResult.outcome.status, 'void');
  assert.equal(unavailableIsolationResult.outcome.reason, 'isolation_violation');
  assert.equal(unavailableIsolationResult.outcome.passed, false);
  assert.equal(unavailableIsolationResult.outcome.metrics, null);
  assert.equal(unavailableIsolationResult.isolation.clean, false);
  assert.ok(
    unavailableIsolationResult.isolation.violations.some((violation) => violation.startsWith('git status unavailable')),
    'the result records the unavailable isolation probe',
  );

  // ── integration: a pre-existing directory with unknown birth time is kept ──
  const unknownBirthLabel = 'preexisting-empty-dir';
  const unknownBirthDir = path.join(quarantineRepo, unknownBirthLabel);
  fs.mkdirSync(unknownBirthDir, { recursive: true });
  const zeroBirthPreload = path.join(rootTmp, 'zero-birthtime-preload.cjs');
  fs.writeFileSync(zeroBirthPreload, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const target = path.resolve(process.env.ZERO_BIRTHTIME_DIR || '');",
    "const realLstatSync = fs.lstatSync.bind(fs);",
    "fs.lstatSync = (candidate, ...rest) => {",
    "  const stat = realLstatSync(candidate, ...rest);",
    "  if (target && path.resolve(String(candidate)) === target) stat.birthtimeMs = 0;",
    "  return stat;",
    "};",
  ].join('\n'));
  const unknownBirthLeg = path.join(rootTmp, 'unknown-birthtime-leg.cjs');
  fs.writeFileSync(unknownBirthLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "fs.writeFileSync(path.join(process.cwd(), '" + unknownBirthLabel + "', 'new.txt'), 'new\\n');",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "process.stdout.write('{\"tool\":\"task\",\"subagent_type\":\"deep-research\"}\\n');",
  ].join('\n'));
  const unknownBirthContract = {
    ...loadSmokeContract(),
    id: 'SMOKE-ISOLATION-UNKNOWN-BIRTHTIME',
    schema_version: 2,
    fixture: reviewFixtureDir,
    outcome: { key_id: reviewKey.key_id, family: 'review' },
    prompt: 'Review ' + reviewFixtureDir + ' :auto --spec-folder=' + reviewFixtureDir,
  };
  const unknownBirthScenarioPath = writeScenario(rootTmp, unknownBirthContract);
  const unknownBirthOut = path.join(rootTmp, 'out-isolation-unknown-birthtime');
  const unknownBirthRun = runBench(
    ['--scenario', unknownBirthScenarioPath, '--leg', 'smoke', '--out-dir', unknownBirthOut, '--repo-root', quarantineRepo, '--watchdog-ms', '60000'],
    {
      BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, unknownBirthLeg]),
      ZERO_BIRTHTIME_DIR: unknownBirthDir,
      NODE_OPTIONS: [process.env.NODE_OPTIONS, '--require ' + zeroBirthPreload].filter(Boolean).join(' '),
    },
  );
  assert.equal(unknownBirthRun.status, 0, 'the unknown-birthtime isolation run must still write its result; stderr: ' + unknownBirthRun.stderr);
  const unknownBirthResult = JSON.parse(
    fs.readFileSync(
      path.join(unknownBirthOut, unknownBirthContract.id + '-smoke.result.json'),
      'utf8',
    ),
  );
  assert.equal(unknownBirthResult.outcome.status, 'void');
  assert.equal(unknownBirthResult.outcome.reason, 'isolation_violation');
  assert.equal(
    fs.existsSync(unknownBirthDir),
    true,
    'a pre-existing empty directory with unknown birth time is kept after quarantining a child-created file',
  );
  assert.equal(
    fs.existsSync(path.join(unknownBirthDir, 'new.txt')),
    false,
    'the child-created file inside the kept directory is still quarantined',
  );

  // ── integration: vault crash safety and startup recovery ─────────────────
  // A keyed run stages the sealed tree out of the checkout, so a handled
  // signal must restore it and remove the vault, an abrupt kill must leave a
  // recoverable marker, and a missing tree with no marker must refuse. The
  // recovery cases run against a disposable checkout copy so they never stage
  // the shared key tree or touch its git index.
  const vaultRoot = path.join(rootTmp, 'vault-recovery');
  fs.mkdirSync(vaultRoot, { recursive: true });
  const vaultRootReal = fs.realpathSync(vaultRoot);
  const vaultFixtureDir = path.join(vaultRootReal, 'fixture');
  const vaultCheckout = path.join(vaultRootReal, 'checkout');
  fs.mkdirSync(vaultFixtureDir, { recursive: true });
  fs.mkdirSync(vaultCheckout, { recursive: true });
  const vaultRunner = path.join(vaultCheckout, 'behavior-bench-run.cjs');
  fs.copyFileSync(RUNNER, vaultRunner);
  copyVibeVersionRule(vaultCheckout);
  fs.copyFileSync(
    path.join(__dirname, '..', 'outcome-score.cjs'),
    path.join(vaultCheckout, 'outcome-score.cjs'),
  );
  const vaultKeyTree = path.join(vaultCheckout, 'outcome-keys');
  fs.cpSync(path.join(__dirname, '..', 'outcome-keys'), vaultKeyTree, { recursive: true });
  const checkoutGitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
  const checkoutGitInit = spawnSync('git', ['init', '-q'], {
    cwd: vaultCheckout,
    env: checkoutGitEnv,
    encoding: 'utf8',
  });
  assert.equal(
    checkoutGitInit.status,
    0,
    'the disposable checkout initializes git; stderr: ' + checkoutGitInit.stderr,
  );
  const checkoutGitAdd = spawnSync('git', ['add', '-A'], {
    cwd: vaultCheckout,
    env: checkoutGitEnv,
    encoding: 'utf8',
  });
  assert.equal(
    checkoutGitAdd.status,
    0,
    'the disposable checkout tracks its key tree copy; stderr: ' + checkoutGitAdd.stderr,
  );
  const checkoutGitCommit = spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Bench',
    '-c', 'user.email=bench@example.invalid',
    'commit', '-qm', 'init',
  ], { cwd: vaultCheckout, env: checkoutGitEnv, encoding: 'utf8' });
  assert.equal(
    checkoutGitCommit.status,
    0,
    'the disposable checkout commits its key tree copy; stderr: ' + checkoutGitCommit.stderr,
  );
  const vaultKeyTreeRelative = 'outcome-keys';
  const vaultReviewKey = path.join(vaultKeyTree, 'ofx-review-001', 'key.json');
  const vaultBench = require(vaultRunner);
  const trackedVaultKeyFilesResult = gitRead(['ls-files', '--', vaultKeyTreeRelative], vaultCheckout);
  assert.equal(
    trackedVaultKeyFilesResult.status,
    0,
    'git ls-files resolves the disposable key tree; stderr: ' + trackedVaultKeyFilesResult.stderr,
  );
  const trackedVaultKeyFiles = trackedVaultKeyFilesResult.stdout
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
  assert.ok(trackedVaultKeyFiles.length > 0, 'the disposable key tree is tracked in git');
  assert.deepEqual(
    outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout).skipWorktreeLines,
    [],
    'no outcome-key file carries a skip-worktree flag before the staged run',
  );
  const createSyntheticKeyVault = () => {
    const vaultDir = fs.mkdtempSync(path.join(os.tmpdir(), 'behavior-bench-key-vault-'));
    fs.cpSync(vaultKeyTree, path.join(vaultDir, 'outcome-keys'), { recursive: true });
    fs.writeFileSync(
      path.join(vaultDir, 'vault-marker.json'),
      JSON.stringify({
        originalLocation: vaultKeyTree,
        ownerPid: 99999999,
        skipWorktreePaths: trackedVaultKeyFiles,
      }) + '\n',
      'utf8',
    );
    return vaultDir;
  };
  const vaultLeg = path.join(vaultRoot, 'vault-leg.cjs');
  fs.writeFileSync(vaultLeg, [
    "'use strict';",
    "const fs = require('node:fs');",
    "const os = require('node:os');",
    "const path = require('node:path');",
    "const originalParent = process.ppid;",
    "const vaultPrefix = 'behavior-bench-key-vault-';",
    "const markerName = 'vault-marker.json';",
    "const vaultDirs = fs.readdirSync(os.tmpdir(), { withFileTypes: true })",
    "  .filter((entry) => entry.isDirectory() && entry.name.startsWith(vaultPrefix))",
    "  .map((entry) => path.join(os.tmpdir(), entry.name))",
    "  .filter((dir) => {",
    "    try {",
    "      const marker = JSON.parse(fs.readFileSync(path.join(dir, markerName), 'utf8'));",
    "      return marker.originalLocation === process.env.VAULT_KEY_TREE && fs.existsSync(path.join(dir, 'outcome-keys'));",
    "    } catch {",
    "      return false;",
    "    }",
    "  });",
    "fs.writeFileSync(process.env.VAULT_PROBE, JSON.stringify({",
    "  vaultDirs,",
    "  treePresent: fs.existsSync(process.env.VAULT_KEY_TREE),",
    "}));",
    "process.stdout.write('BENCH-SMOKE-MARKER\\n');",
    "setInterval(() => {",
    "  if (fs.existsSync(process.env.VAULT_RELEASE) || process.ppid !== originalParent) process.exit(0);",
    "}, 25);",
  ].join('\n'));
  const vaultContract = loadSmokeContract();
  vaultContract.id = 'SMOKE-VAULT-RECOVERY';
  vaultContract.schema_version = 2;
  vaultContract.fixture = vaultFixtureDir;
  vaultContract.outcome = { key_id: 'ofx-review-001', family: 'review' };
  vaultContract.prompt = 'Review ' + vaultFixtureDir + ' :auto --spec-folder=' + vaultFixtureDir;
  const vaultScenarioPath = writeScenario(vaultRoot, vaultContract);
  const startPausedKeyedRun = (label) => {
    const probePath = path.join(vaultRoot, label + '-probe.json');
    const releasePath = path.join(vaultRoot, label + '-release');
    const child = spawn(process.execPath, [
      vaultRunner,
      '--scenario', vaultScenarioPath,
      '--leg', 'smoke',
      '--out-dir', path.join(vaultRoot, label + '-out'),
      '--repo-root', vaultCheckout,
      '--watchdog-ms', '60000',
    ], {
      env: {
        ...process.env,
        BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, vaultLeg]),
        VAULT_PROBE: probePath,
        VAULT_RELEASE: releasePath,
        VAULT_KEY_TREE: vaultKeyTree,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderrText = '';
    child.stderr.on('data', (chunk) => { stderrText += chunk; });
    return { child, probePath, releasePath, stderrText: () => stderrText };
  };

  try {
    for (const [signal, expectedCode] of [['SIGTERM', 143], ['SIGINT', 130]]) {
      const pausedRun = startPausedKeyedRun('signal-' + signal.toLowerCase());
      try {
        const probe = await waitForJsonFile(pausedRun.probePath);
        assert.equal(probe.treePresent, false, signal + ': the in-tree key tree is staged before spawn');
        assert.equal(probe.vaultDirs.length, 1, signal + ': the vault holds the staged tree while the run is paused');
        const vaultDir = probe.vaultDirs[0];
        const stagedState = outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout);
        assert.equal(
          stagedState.outcomeKeyStatusLines.length,
          0,
          signal + ': git status --porcelain shows no outcome-keys line while the tree is staged',
        );
        assert.equal(
          stagedState.skipWorktreeLines.length,
          trackedVaultKeyFiles.length,
          signal + ': every tracked outcome-key file is skip-worktree while staged',
        );
        assert.ok(
          stagedState.skipWorktreeLines.every((line) => line.startsWith('S ')),
          signal + ': staged outcome-key files carry the S flag',
        );
        pausedRun.child.kill(signal);
        const exit = await waitForChildExit(pausedRun.child);
        assert.equal(exit.code, expectedCode, signal + ' exits ' + expectedCode + '; stderr: ' + pausedRun.stderrText());
        assert.equal(
          fs.existsSync(vaultReviewKey),
          true,
          signal === 'SIGTERM'
            ? 'mid-flight SIGTERM restores the key tree and removes the vault'
            : 'mid-flight SIGINT restores the key tree and removes the vault',
        );
        assert.equal(fs.existsSync(vaultDir), false, signal + ': the vault is removed after restore');
        assert.deepEqual(
          outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout).skipWorktreeLines,
          [],
          signal + ': restore clears the skip-worktree flag under outcome-keys',
        );
      } finally {
        fs.writeFileSync(pausedRun.releasePath, 'release\n');
        if (pausedRun.child.exitCode === null && pausedRun.child.signalCode === null) {
          pausedRun.child.kill('SIGKILL');
          try {
            await waitForChildExit(pausedRun.child);
          } catch {
            // The child was already being torn down.
          }
        }
      }
    }

    // A detached subject child ignores its parent exiting, so a signal must
    // kill its process tree and wait for it to stop before restoring the key
    // tree; a child that outlives the runner could read the restored keys.
    const signalChildRoot = path.join(vaultRoot, 'signal-child');
    fs.mkdirSync(signalChildRoot, { recursive: true });
    const signalChildLeg = path.join(signalChildRoot, 'long-running-leg.cjs');
    const signalChildPidPath = path.join(signalChildRoot, 'child-pid.json');
    const signalChildSawTreePath = path.join(signalChildRoot, 'saw-restored-tree.txt');
    fs.writeFileSync(signalChildLeg, [
      "'use strict';",
      "const fs = require('node:fs');",
      'const pidPath = ' + JSON.stringify(signalChildPidPath) + ';',
      'const treePath = ' + JSON.stringify(vaultKeyTree) + ';',
      'const sawTreePath = ' + JSON.stringify(signalChildSawTreePath) + ';',
      "fs.writeFileSync(pidPath, JSON.stringify({ pid: process.pid }));",
      'setInterval(() => {',
      "  if (fs.existsSync(treePath)) fs.writeFileSync(sawTreePath, 'restored while subject alive\\n');",
      '}, 10);',
    ].join('\n'));
    const signalChildRunner = spawn(process.execPath, [
      vaultRunner,
      '--scenario', vaultScenarioPath,
      '--leg', 'smoke',
      '--out-dir', path.join(vaultRoot, 'signal-child-out'),
      '--repo-root', vaultCheckout,
      '--watchdog-ms', '60000',
    ], {
      env: {
        ...process.env,
        BEHAVIOR_BENCH_SPAWN_JSON: JSON.stringify([process.execPath, signalChildLeg]),
        VAULT_KEY_TREE: vaultKeyTree,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let signalChildStderr = '';
    signalChildRunner.stderr.on('data', (chunk) => { signalChildStderr += chunk; });
    let signalChildPid = null;
    try {
      const launched = await waitForJsonFile(signalChildPidPath);
      signalChildPid = launched.pid;
      assert.equal(Number.isInteger(signalChildPid), true, 'SIGTERM: the fake subject records its pid');
      assert.equal(fs.existsSync(vaultKeyTree), false, 'SIGTERM: the key tree is staged while the subject runs');
      signalChildRunner.kill('SIGTERM');
      const exit = await waitForChildExit(signalChildRunner);
      assert.equal(exit.code, 143, 'SIGTERM exits 143; stderr: ' + signalChildStderr);
      assert.throws(
        () => process.kill(signalChildPid, 0),
        (error) => Boolean(error) && error.code === 'ESRCH',
        'the subject child pid is gone before the key tree reappears',
      );
      assert.equal(fs.existsSync(vaultKeyTree), true, 'SIGTERM restores the key tree after the subject exits');
      assert.equal(
        fs.existsSync(signalChildSawTreePath),
        false,
        'the subject never lives to see the restored key tree',
      );
    } finally {
      if (signalChildPid) {
        try {
          process.kill(signalChildPid, 'SIGKILL');
        } catch {
          // The runner already killed the subject.
        }
      }
      if (signalChildRunner.exitCode === null && signalChildRunner.signalCode === null) {
        signalChildRunner.kill('SIGKILL');
        try {
          await waitForChildExit(signalChildRunner);
        } catch {
          // The runner was already being torn down.
        }
      }
    }

    const crashedRun = startPausedKeyedRun('sigkill');
    let crashedVault;
    try {
      const probe = await waitForJsonFile(crashedRun.probePath);
      assert.equal(probe.treePresent, false, 'SIGKILL: the in-tree key tree is staged before spawn');
      assert.equal(probe.vaultDirs.length, 1, 'SIGKILL: the vault holds the staged tree while the run is paused');
      const stagedState = outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout);
      assert.equal(
        stagedState.outcomeKeyStatusLines.length,
        0,
        'SIGKILL: git status --porcelain shows no outcome-keys line while the tree is staged',
      );
      assert.equal(
        stagedState.skipWorktreeLines.length,
        trackedVaultKeyFiles.length,
        'SIGKILL: every tracked outcome-key file is skip-worktree while staged',
      );
      crashedVault = probe.vaultDirs[0];
      crashedRun.child.kill('SIGKILL');
      const exit = await waitForChildExit(crashedRun.child);
      assert.equal(exit.signal, 'SIGKILL', 'the abrupt kill ends the runner by SIGKILL');
    } finally {
      fs.writeFileSync(crashedRun.releasePath, 'release\n');
      if (crashedRun.child.exitCode === null && crashedRun.child.signalCode === null) {
        crashedRun.child.kill('SIGKILL');
        try {
          await waitForChildExit(crashedRun.child);
        } catch {
          // The child was already being torn down.
        }
      }
    }
    assert.equal(fs.existsSync(vaultReviewKey), false, 'the abrupt kill leaves the in-tree key tree missing');
    const crashedMarkerPath = path.join(crashedVault, 'vault-marker.json');
    assert.equal(fs.existsSync(crashedMarkerPath), true, 'the abrupt kill leaves the vault marker behind');
    const crashedMarker = JSON.parse(fs.readFileSync(crashedMarkerPath, 'utf8'));
    assert.equal(crashedMarker.originalLocation, vaultKeyTree, 'the vault marker names the original tree location');
    assert.deepEqual(
      [...crashedMarker.skipWorktreePaths].sort(),
      [...trackedVaultKeyFiles].sort(),
      'the vault marker records the outcome-key files marked skip-worktree',
    );
    assert.equal(
      fs.existsSync(path.join(crashedVault, 'outcome-keys', 'ofx-review-001', 'key.json')),
      true,
      'the crashed run keeps the staged key tree inside the vault',
    );
    const crashedGitState = outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout);
    assert.equal(
      crashedGitState.outcomeKeyStatusLines.length,
      0,
      'the crashed run leaves git status --porcelain without an outcome-keys line',
    );
    assert.equal(
      crashedGitState.skipWorktreeLines.length,
      trackedVaultKeyFiles.length,
      'the abrupt kill leaves the skip-worktree flags set',
    );

    const restartRun = runBench([], {}, vaultRunner);
    assert.equal(restartRun.status, 2, 'the next invocation after recovery still requires its arguments; stderr: ' + restartRun.stderr);
    assert.match(restartRun.stderr, /--scenario, --leg and --out-dir are required/);
    assert.equal(
      fs.existsSync(vaultReviewKey),
      true,
      'crashed run self-heals the key tree on startup: ' + restartRun.stderr,
    );
    assert.equal(fs.existsSync(crashedVault), false, 'startup self-heal clears the crashed vault');
    assert.deepEqual(
      outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout).skipWorktreeLines,
      [],
      'startup self-heal clears the skip-worktree flag after a simulated crash',
    );
    assert.equal(
      outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout).outcomeKeyStatusLines.length,
      0,
      'startup self-heal leaves git status --porcelain without an outcome-keys line',
    );

    // A partial in-tree tree must not let startup recovery delete the vault
    // that still holds the complete key tree.
    const missingKeyRel = 'ofx-research-001/key.json';
    const missingKeyPath = path.join(vaultKeyTree, missingKeyRel);
    const partialBackup = path.join(rootTmp, 'partial-key-backup.json');
    const partialVault = createSyntheticKeyVault();
    fs.renameSync(missingKeyPath, partialBackup);
    try {
      assert.throws(
        () => vaultBench.recoverOutcomeKeyTree(),
        (error) => /incomplete or differs from vault/.test(error.message)
          && /keeping the vault and marker/.test(error.message),
        'recovery refuses a partial in-tree tree and keeps the vault and marker',
      );
      assert.equal(
        fs.existsSync(path.join(partialVault, 'vault-marker.json')),
        true,
        'partial-tree recovery keeps the vault marker',
      );
      assert.equal(
        fs.existsSync(path.join(partialVault, 'outcome-keys', missingKeyRel)),
        true,
        'partial-tree recovery keeps the complete key tree in the vault',
      );
      assert.equal(
        fs.existsSync(missingKeyPath),
        false,
        'the partial in-tree tree stays untouched for diagnosis',
      );
      fs.renameSync(partialBackup, missingKeyPath);
      assert.equal(
        vaultBench.recoverOutcomeKeyTree(),
        false,
        'recovery with a matching existing tree returns false',
      );
      assert.equal(
        fs.existsSync(partialVault),
        false,
        'a complete in-tree tree lets recovery remove the matching vault',
      );
    } finally {
      if (fs.existsSync(partialBackup)) {
        fs.renameSync(partialBackup, missingKeyPath);
      }
      if (fs.existsSync(partialVault)) fs.rmSync(partialVault, { recursive: true, force: true });
    }

    // A partial copy after staging keeps the vault and marker until restore can
    // rebuild the complete tree from it.
    const stage = vaultBench.stageOutcomeKeyTree();
    const stagedVaultDir = path.dirname(stage.root);
    try {
      fs.mkdirSync(path.join(vaultKeyTree, 'ofx-review-001'), { recursive: true });
      fs.copyFileSync(
        path.join(stage.root, 'ofx-review-001', 'key.json'),
        path.join(vaultKeyTree, 'ofx-review-001', 'key.json'),
      );
      assert.throws(
        () => stage.restore(),
        (error) => /incomplete or differs from vault/.test(error.message)
          && /keeping the vault and marker/.test(error.message),
        'restore refuses a partial in-tree tree and keeps the vault and marker',
      );
      assert.equal(
        fs.existsSync(path.join(stagedVaultDir, 'vault-marker.json')),
        true,
        'partial-tree restore keeps the vault marker',
      );
      assert.equal(
        fs.existsSync(path.join(stage.root, missingKeyRel)),
        true,
        'partial-tree restore keeps the complete key tree in the vault',
      );
    } finally {
      fs.rmSync(vaultKeyTree, { recursive: true, force: true });
      stage.restore();
    }
    assert.equal(
      fs.existsSync(missingKeyPath),
      true,
      'restore rebuilds the full key tree from the vault once the partial copy is removed',
    );
    assert.equal(
      fs.existsSync(stagedVaultDir),
      false,
      'restore removes the vault after the verified tree is complete',
    );

    // A git update-index failure while clearing skip-worktree flags keeps the
    // vault and marker with a clear error.
    const flagVault = createSyntheticKeyVault();
    const fakeGitBin = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-fake-git-'));
    const realGit = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
    assert.ok(realGit.length > 0, 'the real git binary resolves for the flag-clear test');
    const fakeGit = path.join(fakeGitBin, 'git');
    fs.writeFileSync(fakeGit, [
      '#!/bin/sh',
      'for arg in "$@"; do',
      '  if [ "$arg" = "--no-skip-worktree" ]; then',
      '    echo "simulated git update-index failure" >&2',
      '    exit 1',
      '  fi',
      'done',
      'exec ' + JSON.stringify(realGit) + ' "$@"',
    ].join('\n'));
    fs.chmodSync(fakeGit, 0o755);
    const previousPath = process.env.PATH;
    try {
      process.env.PATH = fakeGitBin + path.delimiter + previousPath;
      assert.throws(
        () => vaultBench.recoverOutcomeKeyTree(),
        (error) => /skip-worktree/.test(error.message)
          && /keeping the vault and marker/.test(error.message),
        'a failed skip-worktree clear keeps the vault and marker with a clear error',
      );
    } finally {
      process.env.PATH = previousPath;
    }
    assert.equal(
      fs.existsSync(path.join(flagVault, 'vault-marker.json')),
      true,
      'failed flag clear keeps the vault marker',
    );
    assert.equal(
      fs.existsSync(path.join(flagVault, 'outcome-keys', missingKeyRel)),
      true,
      'failed flag clear keeps the complete vault',
    );
    try {
      vaultBench.recoverOutcomeKeyTree();
      assert.equal(
        fs.existsSync(flagVault),
        false,
        'recovery removes the vault once the flag clear succeeds',
      );
    } finally {
      if (fs.existsSync(flagVault)) fs.rmSync(flagVault, { recursive: true, force: true });
      fs.rmSync(fakeGitBin, { recursive: true, force: true });
    }

    // An unresolvable git work tree while clearing skip-worktree flags fails
    // restore visibly and keeps the vault and marker instead of claiming the
    // flags were cleared.
    const unresolvedStage = vaultBench.stageOutcomeKeyTree();
    const unresolvedVaultDir = path.dirname(unresolvedStage.root);
    const unresolvedGitBin = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-unresolved-git-'));
    const unresolvedGit = path.join(unresolvedGitBin, 'git');
    fs.writeFileSync(unresolvedGit, [
      '#!/bin/sh',
      'for arg in "$@"; do',
      '  if [ "$arg" = "rev-parse" ]; then',
      '    echo "simulated unresolvable git work tree" >&2',
      '    exit 1',
      '  fi',
      'done',
      'exec ' + JSON.stringify(realGit) + ' "$@"',
    ].join('\n'));
    fs.chmodSync(unresolvedGit, 0o755);
    const previousUnresolvedPath = process.env.PATH;
    try {
      process.env.PATH = unresolvedGitBin + path.delimiter + previousUnresolvedPath;
      assert.throws(
        () => unresolvedStage.restore(),
        (error) => /skip-worktree/.test(error.message)
          && /cannot resolve the git work tree/.test(error.message)
          && /keeping the vault and marker/.test(error.message),
        'an unresolvable git work tree fails restore visibly and keeps the vault and marker',
      );
      assert.equal(
        fs.existsSync(path.join(unresolvedVaultDir, 'vault-marker.json')),
        true,
        'unresolved work-tree flag clear keeps the vault marker',
      );
      assert.equal(
        fs.existsSync(path.join(unresolvedStage.root, missingKeyRel)),
        true,
        'unresolved work-tree flag clear keeps the complete vault',
      );
      assert.ok(
        outcomeKeyGitState(vaultKeyTreeRelative, vaultCheckout).skipWorktreeLines.length > 0,
        'unresolved work-tree flag clear leaves the skip-worktree flags set instead of reporting them cleared',
      );
    } finally {
      process.env.PATH = previousUnresolvedPath;
    }
    try {
      unresolvedStage.restore();
      assert.equal(
        fs.existsSync(unresolvedVaultDir),
        false,
        'restore clears the vault once the git work tree resolves again',
      );
    } finally {
      if (fs.existsSync(unresolvedVaultDir)) fs.rmSync(unresolvedVaultDir, { recursive: true, force: true });
      fs.rmSync(unresolvedGitBin, { recursive: true, force: true });
    }

    vaultBench.recoverOutcomeKeyTree();
    const keyTreeBackup = path.join(rootTmp, 'outcome-keys-backup');
    fs.renameSync(vaultKeyTree, keyTreeBackup);
    let refusalRun;
    try {
      refusalRun = runBench([], {}, vaultRunner);
    } finally {
      if (!fs.existsSync(vaultKeyTree) && fs.existsSync(keyTreeBackup)) {
        fs.renameSync(keyTreeBackup, vaultKeyTree);
      }
    }
    assert.equal(
      refusalRun.status,
      2,
      'missing key tree and vault marker refuses to run: ' + refusalRun.stderr,
    );
    assert.match(refusalRun.stderr, /outcome key tree is missing/);
    assert.match(refusalRun.stderr, /no vault marker exists/);
  } finally {
    if (!fs.existsSync(vaultKeyTree)) {
      try {
        vaultBench.recoverOutcomeKeyTree();
      } catch {
        // Leave the original failure visible if no vault remains to recover from.
      }
    }
  }

  fs.rmSync(rootTmp, { recursive: true, force: true });
  console.log('behavior-bench-run.test.cjs: all assertions passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
