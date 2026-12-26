// ───────────────────────────────────────────────────────────────────
// MODULE: Session Handover Context Usage Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  readClaudeFill,
  readClaudeSettings,
  readClaudeUltracode,
  resolveWindow,
  capWindow,
  fillRatio,
  fillFromPiUsage,
  fillFromOpenCodeTokens,
  readCodexUsage,
  resolveCodexWindow,
  readVibeUsage,
  resolveVibeWindow,
} = require('../lib/context-usage.cjs');

const TRANSCRIPT_FIXTURE = path.join(__dirname, 'fixtures', 'transcript-usage.jsonl');
const PI_CAPTURE = require('./fixtures/pi-assistant-message-end.json');
const OPENCODE_CAPTURE = require('./fixtures/opencode-assistant-message-updated.json');
const CODEX_ROLLOUT_CAPTURE = require('./fixtures/codex-rollout-token-count.json');
const { withoutRelaunchSwitches } = require('./fixtures/relaunch-env.cjs');
// Third transcript fixture row is the sidechain entry: 100 + 899900 + 2.
const SIDECHAIN_FILL_TOKENS = 900002;

function createSandbox(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'session-handover-usage-'));
  const repoRoot = path.join(root, 'repo');
  const xdgRuntimeDir = path.join(root, 'runtime');
  const home = path.join(root, 'home');
  fs.mkdirSync(repoRoot, { recursive: true });
  fs.mkdirSync(xdgRuntimeDir, { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  const env = {
    ...withoutRelaunchSwitches(process.env),
    HOME: home,
    XDG_RUNTIME_DIR: xdgRuntimeDir,
    SESSION_HANDOVER_REPO_ROOT: repoRoot,
  };
  for (const key of [
    'SESSION_HANDOVER_WINDOW_TOKENS',
    'SYSTEM_SESSION_HANDOVER_DISABLED',
    'SKILLED_LOOP_ID',
    'SKILLED_LOOP_HOPS',
  ]) delete env[key];
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, repoRoot, xdgRuntimeDir, home, env };
}

function writeSettings(directory, fileName, autoCompactWindow) {
  const settingsPath = path.join(directory, '.claude', fileName);
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify({ autoCompactWindow }));
  return settingsPath;
}

function mainEntryFromFixture() {
  return fs.readFileSync(TRANSCRIPT_FIXTURE, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))[1];
}

test('readClaudeFill uses the last main-chain usage, not sidechain or cumulative usage', (t) => {
  const sandbox = createSandbox(t);
  const result = readClaudeFill(TRANSCRIPT_FIXTURE, { tailBytes: 262144, env: sandbox.env });
  assert.deepEqual(result, { fillTokens: 400843, model: 'claude-haiku-5-5' });
  assert.notEqual(result.fillTokens, SIDECHAIN_FILL_TOKENS);
});

test('resolveWindow gives SESSION_HANDOVER_WINDOW_TOKENS precedence over settings', (t) => {
  const sandbox = createSandbox(t);
  writeSettings(sandbox.repoRoot, 'settings.local.json', 710000);
  writeSettings(sandbox.repoRoot, 'settings.json', 620000);
  writeSettings(sandbox.home, 'settings.json', 590000);
  sandbox.env.SESSION_HANDOVER_WINDOW_TOKENS = '880000';
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    880000,
  );
});

test('resolveWindow prefers settings.local.json over project and home settings', (t) => {
  const sandbox = createSandbox(t);
  writeSettings(sandbox.repoRoot, 'settings.local.json', 710000);
  writeSettings(sandbox.repoRoot, 'settings.json', 620000);
  writeSettings(sandbox.home, 'settings.json', 590000);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    710000,
  );
});

test('resolveWindow uses project settings.json before the home setting', (t) => {
  const sandbox = createSandbox(t);
  writeSettings(sandbox.repoRoot, 'settings.json', 620000);
  writeSettings(sandbox.home, 'settings.json', 590000);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    620000,
  );
});

test('resolveWindow treats settings read errors as absent', (t) => {
  const sandbox = createSandbox(t);
  const unreadablePath = writeSettings(sandbox.repoRoot, 'settings.local.json', 710000);
  writeSettings(sandbox.repoRoot, 'settings.json', 620000);
  const originalReadFileSync = fs.readFileSync;
  fs.readFileSync = function (filePath, ...args) {
    if (filePath === unreadablePath) {
      const error = new Error('permission denied');
      error.code = 'EACCES';
      throw error;
    }
    return originalReadFileSync.call(this, filePath, ...args);
  };
  t.after(() => {
    fs.readFileSync = originalReadFileSync;
  });

  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    620000,
  );
});

test('resolveWindow falls back to the home Claude setting', (t) => {
  const sandbox = createSandbox(t);
  writeSettings(sandbox.home, 'settings.json', 590000);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    590000,
  );
});

test('resolveWindow selects a one-million-token window for a model containing [1m]', (t) => {
  const sandbox = createSandbox(t);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5[1m]',
    }),
    1000000,
  );
});

test('resolveWindow returns null when no setting and no model marker supplies a window', (t) => {
  const sandbox = createSandbox(t);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: '',
    }),
    null,
  );
});

test('resolveWindow returns null instead of the 200000 default', (t) => {
  const sandbox = createSandbox(t);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: sandbox.repoRoot,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    null,
  );
});

test('readClaudeFill finds a complete entry at the end of a long transcript', (t) => {
  const sandbox = createSandbox(t);
  const entry = mainEntryFromFixture();
  const targetLine = JSON.stringify(entry);
  const olderEntry = JSON.stringify({
    type: 'user',
    message: { content: 'older transcript entry' },
  });
  const padding = `${olderEntry}\n`.repeat(100);
  const transcriptPath = path.join(sandbox.repoRoot, 'large-transcript.jsonl');
  fs.writeFileSync(transcriptPath, `${padding}${targetLine}\n`);
  const result = readClaudeFill(transcriptPath, {
    tailBytes: Buffer.byteLength(targetLine) + 1,
    env: sandbox.env,
  });
  assert.deepEqual(result, { fillTokens: 400843, model: 'claude-haiku-5-5' });
});

test('readClaudeFill widens the tail past a final row larger than the default tail', (t) => {
  const sandbox = createSandbox(t);
  const targetLine = JSON.stringify(mainEntryFromFixture());
  const oversizedRow = JSON.stringify({
    type: 'user',
    message: { content: [{ type: 'tool_result', content: 'x'.repeat(600000) }] },
  });
  const transcriptPath = path.join(sandbox.repoRoot, 'oversized-transcript.jsonl');
  fs.writeFileSync(transcriptPath, `${targetLine}\n${oversizedRow}\n`);
  assert.deepEqual(readClaudeFill(transcriptPath), {
    fillTokens: 400843,
    model: 'claude-haiku-5-5',
  });
});

test('readClaudeFill treats transcript read errors as absent', (t) => {
  const sandbox = createSandbox(t);
  const transcriptPath = path.join(sandbox.repoRoot, 'unreadable-transcript.jsonl');
  const originalOpenSync = fs.openSync;
  fs.openSync = function (filePath, ...args) {
    if (filePath === transcriptPath) {
      const error = new Error('permission denied');
      error.code = 'EACCES';
      throw error;
    }
    return originalOpenSync.call(this, filePath, ...args);
  };
  t.after(() => {
    fs.openSync = originalOpenSync;
  });

  assert.equal(readClaudeFill(transcriptPath), null);
});

test('capWindow clamps a large window to 500000 by default and honors env and config ceilings', () => {
  assert.equal(capWindow(1_000_000, {}, {}), 500_000);
  assert.equal(capWindow(200_000, {}, {}), 200_000);
  const config = { SESSION_HANDOVER_MAX_TOKENS: '250000' };
  assert.equal(capWindow(1_000_000, config, {}), 250_000);
  assert.equal(capWindow(200_000, config, {}), 200_000);
  assert.equal(capWindow(1_000_000, {}, { SESSION_HANDOVER_MAX_TOKENS: '300000' }), 300_000);
  assert.equal(
    capWindow(1_000_000, config, { SESSION_HANDOVER_MAX_TOKENS: '300000' }),
    300_000,
  );
  assert.equal(capWindow(1_000_000, { SESSION_HANDOVER_MAX_TOKENS: '2000000' }, {}), 1_000_000);
  assert.equal(capWindow(1_000_000, { SESSION_HANDOVER_MAX_TOKENS: '0' }, {}), 500_000);
  assert.equal(capWindow(1_000_000, { SESSION_HANDOVER_MAX_TOKENS: 'abc' }, {}), 500_000);
  assert.equal(capWindow(null, config, {}), null);
});

test('fillRatio divides plainly and returns zero for a zero window', (t) => {
  assert.equal(fillRatio(400843, 500000), 400843 / 500000);
  assert.equal(fillRatio(400843, 0), 0);
});

test('fillFromPiUsage reads the assistant usage payload captured from Pi', () => {
  assert.equal(typeof fillFromPiUsage, 'function');
  assert.equal(fillFromPiUsage(PI_CAPTURE.usage), 1627);
});

test('fillFromOpenCodeTokens reads the completed assistant tokens captured from OpenCode', () => {
  assert.equal(typeof fillFromOpenCodeTokens, 'function');
  assert.equal(fillFromOpenCodeTokens(OPENCODE_CAPTURE.properties.info.tokens), 17444);
});

test('Pi and OpenCode usage helpers treat missing fields as zero', () => {
  assert.equal(typeof fillFromPiUsage, 'function');
  assert.equal(typeof fillFromOpenCodeTokens, 'function');
  assert.equal(fillFromPiUsage({}), 0);
  assert.equal(fillFromPiUsage({ input: 7 }), 7);
  assert.equal(fillFromOpenCodeTokens({}), 0);
  assert.equal(fillFromOpenCodeTokens({ input: 7 }), 7);
});

test('readCodexUsage selects the latest token_count and its last input usage', (t) => {
  const sandbox = createSandbox(t);
  const earlier = JSON.parse(JSON.stringify(CODEX_ROLLOUT_CAPTURE));
  earlier.payload.info.last_token_usage.input_tokens = 12000;
  const unrelated = { type: 'token_usage_record', payload: {} };
  const latest = JSON.parse(JSON.stringify(CODEX_ROLLOUT_CAPTURE));
  latest.payload.info.total_token_usage.input_tokens = 99000;
  latest.payload.info.last_token_usage.input_tokens = 13523;
  const transcriptPath = path.join(sandbox.repoRoot, 'codex-rollout.jsonl');
  fs.writeFileSync(
    transcriptPath,
    [earlier, unrelated, latest].map((entry) => JSON.stringify(entry)).join('\n') + '\n',
  );

  assert.deepEqual(readCodexUsage(transcriptPath), {
    fillTokens: 13523,
    modelContextWindow: 258400,
  });
});

test('readCodexUsage widens the tail past a final row larger than the default tail', (t) => {
  const sandbox = createSandbox(t);
  const tokenCount = JSON.stringify({
    type: 'event_msg',
    payload: {
      type: 'token_count',
      info: {
        last_token_usage: { input_tokens: 123456 },
        model_context_window: 272000,
      },
    },
  });
  const oversizedRow = JSON.stringify({
    type: 'response_item',
    payload: { output: 'x'.repeat(600000) },
  });
  const transcriptPath = path.join(sandbox.repoRoot, 'oversized-rollout.jsonl');
  fs.writeFileSync(transcriptPath, `${tokenCount}\n${oversizedRow}\n`);
  assert.deepEqual(readCodexUsage(transcriptPath), {
    fillTokens: 123456,
    modelContextWindow: 272000,
  });
});

test('readCodexUsage treats missing rollout files as absent', (t) => {
  const sandbox = createSandbox(t);
  const transcriptPath = path.join(sandbox.repoRoot, 'missing-codex-rollout.jsonl');
  assert.equal(readCodexUsage(transcriptPath), null);
});

test('resolveCodexWindow prefers the shared override to the rollout window', () => {
  assert.equal(
    resolveCodexWindow(258400, { SESSION_HANDOVER_WINDOW_TOKENS: '100000' }),
    100000,
  );
  assert.equal(resolveCodexWindow(258400, {}), 258400);
  assert.equal(resolveCodexWindow(null, {}), null);
});

const VIBE_GENERATION = '0000000000000061';

function createVibeSession(t) {
  const sessionRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'session-handover-vibe-'));
  t.after(() => fs.rmSync(sessionRoot, { recursive: true, force: true }));
  fs.writeFileSync(
    path.join(sessionRoot, 'CURRENT'),
    JSON.stringify({ generation: VIBE_GENERATION }),
  );
  const generationDirectory = path.join(sessionRoot, 'generations', VIBE_GENERATION);
  fs.mkdirSync(generationDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(generationDirectory, 'runtime-state.json'),
    JSON.stringify({
      core_settings: { context: { model_facts: { compaction_threshold: 256000, context_window: 1048576 } } },
    }),
  );
  fs.mkdirSync(path.join(sessionRoot, 'journal'), { recursive: true });
  return sessionRoot;
}

function vibeModelCall(inputTokens) {
  return JSON.stringify({
    type: 'action_result',
    payload: {
      result: {
        result: {
          usage: { input_tokens: inputTokens, output_tokens: 11, cached_input_tokens: 19200 },
        },
      },
    },
  });
}

function writeVibeSegment(sessionRoot, name, lines) {
  fs.writeFileSync(path.join(sessionRoot, 'journal', name), lines.map((line) => `${line}\n`).join(''));
}

// A compaction asks a summarizer to condense the whole pre-compaction context, and that call is
// journalled as an intent naming its compaction followed by its result.
function vibeCompactionCall(actionId, inputTokens) {
  return [
    JSON.stringify({
      type: 'action_intent',
      payload: {
        action_id: actionId,
        request: { action_id: actionId, compaction_id: actionId, type: 'llm_call' },
      },
    }),
    JSON.stringify({
      type: 'action_result',
      payload: {
        action_id: actionId,
        result: { result: { usage: { input_tokens: inputTokens } } },
      },
    }),
  ];
}

test('readVibeUsage ignores a compaction summarizer and keeps the turn before it', (t) => {
  const sessionRoot = createVibeSession(t);
  writeVibeSegment(sessionRoot, '0000000000000001.jsonl', [
    vibeModelCall(9197),
    ...vibeCompactionCall('d95bb2db-5e4c-5126-9a1d-002ba102d8c4', 6307),
  ]);

  assert.deepEqual(readVibeUsage(sessionRoot), {
    fillTokens: 9197,
    compactionThreshold: 256000,
    contextWindow: 1048576,
  });
});

test('readVibeUsage returns null when the only model call is a compaction summarizer', (t) => {
  const sessionRoot = createVibeSession(t);
  writeVibeSegment(sessionRoot, '0000000000000001.jsonl', [
    ...vibeCompactionCall('d95bb2db-5e4c-5126-9a1d-002ba102d8c4', 6307),
  ]);

  assert.equal(readVibeUsage(sessionRoot), null);
});

test('readVibeUsage reports no threshold when the journal holds no CURRENT', (t) => {
  const sessionRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'session-handover-vibe-no-current-'));
  t.after(() => fs.rmSync(sessionRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(sessionRoot, 'journal'), { recursive: true });
  writeVibeSegment(sessionRoot, '0000000000000001.jsonl', [vibeModelCall(9197)]);

  assert.deepEqual(readVibeUsage(sessionRoot), {
    fillTokens: 9197,
    compactionThreshold: null,
    contextWindow: null,
  });
});

test('readVibeUsage takes the last model call of the newest non-empty segment', (t) => {
  const sessionRoot = createVibeSession(t);
  writeVibeSegment(sessionRoot, '0000000000000001.jsonl', [vibeModelCall(20001)]);
  writeVibeSegment(sessionRoot, '0000000000000002.jsonl', [
    vibeModelCall(18000),
    vibeModelCall(21000),
  ]);
  // The turn that opened the newest segment has not written its model call yet.
  writeVibeSegment(sessionRoot, '0000000000000003.jsonl', []);

  assert.deepEqual(readVibeUsage(sessionRoot), {
    fillTokens: 21000,
    compactionThreshold: 256000,
    contextWindow: 1048576,
  });
});

test('readVibeUsage returns null when the session folder is missing', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'session-handover-vibe-missing-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.equal(readVibeUsage(path.join(root, 'absent')), null);
});

test('resolveVibeWindow measures against the model window unless that nudges past compaction', () => {
  const usage = { compactionThreshold: 400000, contextWindow: 1048576 };
  const resolve = (facts, { config = {}, env = {}, share = 0.75 } = {}) => resolveVibeWindow(facts, {
    lastNudgeTokens: (size) => capWindow(size, config, env) * share, env,
  });
  assert.equal(resolve(usage), 1048576);
  assert.equal(capWindow(resolve(usage), {}, {}), 500000);
  // A raised ceiling would put the last nudge past the point where Vibe compacts.
  assert.equal(resolve(usage, { config: { SESSION_HANDOVER_MAX_TOKENS: '900000' } }), 400000);
  assert.equal(resolve(usage, { env: { SESSION_HANDOVER_MAX_TOKENS: '900000' } }), 400000);
  // A last nudge below compaction still falls back when it leaves too little room for a note.
  assert.equal(resolve({ compactionThreshold: 200000, contextWindow: 262144 }), 200000);
  assert.equal(resolve({ compactionThreshold: 256000, contextWindow: null }), 256000);
  assert.equal(resolve({ compactionThreshold: null, contextWindow: 1048576 }), null);
  assert.equal(resolve(usage, { env: { SESSION_HANDOVER_WINDOW_TOKENS: '100000' } }), 100000);
});

test('resolveWindow reads the repository settings from a subdirectory cwd', (t) => {
  const sandbox = createSandbox(t);
  fs.mkdirSync(path.join(sandbox.repoRoot, '.git'));
  writeSettings(sandbox.repoRoot, 'settings.json', 620000);
  writeSettings(sandbox.home, 'settings.json', 590000);
  const subdirectory = path.join(sandbox.repoRoot, 'packages', 'app');
  fs.mkdirSync(subdirectory, { recursive: true });
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: subdirectory,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    620000,
  );
  // A nearer settings file wins over the repository root's.
  writeSettings(path.join(sandbox.repoRoot, 'packages'), 'settings.local.json', 640000);
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: subdirectory,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    640000,
  );
});

test('resolveWindow stops at the repository boundary and walks nowhere outside a repository', (t) => {
  const sandbox = createSandbox(t);
  // A worktree marks its root with a .git file rather than a directory.
  fs.writeFileSync(path.join(sandbox.repoRoot, '.git'), 'gitdir: /elsewhere\n');
  writeSettings(sandbox.root, 'settings.json', 700000);
  const inside = path.join(sandbox.repoRoot, 'sub');
  fs.mkdirSync(inside);
  assert.equal(
    resolveWindow({ env: sandbox.env, cwd: inside, home: sandbox.home, model: 'claude-haiku-5-5' }),
    null,
  );

  const outside = path.join(sandbox.root, 'loose', 'dir');
  fs.mkdirSync(outside, { recursive: true });
  assert.equal(
    resolveWindow({
      env: sandbox.env,
      cwd: outside,
      home: sandbox.home,
      model: 'claude-haiku-5-5',
    }),
    null,
  );
});

// Claude writes a /model or /effort switch to the log the moment it is confirmed, as a local
// command entry and its stdout, before any assistant turn runs on the new values. These rows
// keep the shapes Claude Code 2.1.310 wrote.
function claudeAssistant(model, effort) {
  return { type: 'assistant', isSidechain: false, requestedModel: model, effort, message: { model } };
}

function claudeLocalCommand(name, args, stdout) {
  return [
    {
      type: 'user',
      isSidechain: false,
      isMeta: true,
      message: { role: 'user', content: '<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request.</local-command-caveat>' },
    },
    {
      type: 'user',
      isSidechain: false,
      message: {
        role: 'user',
        content: `<command-name>/${name}</command-name>\n            <command-message>${name}</command-message>\n            <command-args>${args}</command-args>`,
      },
    },
    {
      type: 'user',
      isSidechain: false,
      message: { role: 'user', content: `<local-command-stdout>${stdout}</local-command-stdout>` },
    },
  ];
}

function writeClaudeLog(t, entries) {
  const sandbox = createSandbox(t);
  const logPath = path.join(sandbox.root, 'session.jsonl');
  fs.writeFileSync(logPath, `${entries.map((entry) => JSON.stringify(entry)).join('\n')}\n`);
  return logPath;
}

const MODEL_SET = 'Set model to `Opus 5.5` and saved as your default for new sessions';
const EFFORT_SET = 'Set effort level to medium (saved as your default for new sessions): Balanced approach with standard implementation and testing';

test('readClaudeSettings takes a later /model switch and drops the old turn effort', (t) => {
  const logPath = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', 'claude-opus-5-5', MODEL_SET),
  ]);
  assert.deepEqual(readClaudeSettings(logPath), { model: 'claude-opus-5-5', effort: '', name: '' });

  const sameModel = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', 'claude-sonnet-5-5', 'Set model to `Sonnet 5.5` and saved as your default for new sessions'),
  ]);
  assert.deepEqual(readClaudeSettings(sameModel), { model: 'claude-sonnet-5-5', effort: 'low', name: '' });
});

test('readClaudeSettings pairs a later /model with a later /effort, in either order', (t) => {
  const modelFirst = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', 'claude-opus-5-5', MODEL_SET),
    ...claudeLocalCommand('effort', '', EFFORT_SET),
  ]);
  assert.deepEqual(readClaudeSettings(modelFirst), { model: 'claude-opus-5-5', effort: 'medium', name: '' });

  const effortFirst = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('effort', 'medium', 'Set effort level to medium (this session only): Balanced approach'),
    ...claudeLocalCommand('model', 'claude-opus-5-5', MODEL_SET),
  ]);
  assert.deepEqual(readClaudeSettings(effortFirst), { model: 'claude-opus-5-5', effort: 'medium', name: '' });
});

test('readClaudeSettings lets a turn after the switch speak for itself', (t) => {
  const logPath = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', 'claude-opus-5-5', MODEL_SET),
    claudeAssistant('claude-opus-5-5', 'high'),
  ]);
  assert.deepEqual(readClaudeSettings(logPath), { model: 'claude-opus-5-5', effort: 'high', name: '' });
});

test('readClaudeSettings ignores a cancelled switch and proves no model from a picker name', (t) => {
  const cancelled = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('effort', '', 'Cancelled'),
  ]);
  assert.deepEqual(readClaudeSettings(cancelled), { model: 'claude-sonnet-5-5', effort: 'low', name: '' });

  // The picker leaves the arguments empty and names the model for display only, so the
  // switch is proven but the new id is not, and the old pair no longer describes the session.
  const picker = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', '', MODEL_SET),
  ]);
  assert.deepEqual(readClaudeSettings(picker), { model: '', effort: '', name: '' });

  const pickerId = writeClaudeLog(t, [
    claudeAssistant('claude-sonnet-5-5', 'low'),
    ...claudeLocalCommand('model', '', 'Set model to `claude-opus-5-5` and saved as your default for new sessions'),
  ]);
  assert.deepEqual(readClaudeSettings(pickerId), { model: 'claude-opus-5-5', effort: '', name: '' });
});

// A /rename is written as a custom-title entry, and its position is independent of the
// assistant turns: it can land before the last turn, so it needs its own tail search.
test('readClaudeSettings returns the last custom title', (t) => {
  const logPath = writeClaudeLog(t, [
    { type: 'custom-title', customTitle: 'first title' },
    claudeAssistant('claude-sonnet-5-5', 'low'),
    { type: 'custom-title', customTitle: 'second title' },
    claudeAssistant('claude-opus-5-5', 'high'),
  ]);
  assert.deepEqual(readClaudeSettings(logPath), {
    model: 'claude-opus-5-5',
    effort: 'high',
    name: 'second title',
  });

  // A log that holds only a title still proves the name, so the caller gets an object.
  const titleOnly = writeClaudeLog(t, [
    { type: 'custom-title', customTitle: 'only title' },
  ]);
  assert.deepEqual(readClaudeSettings(titleOnly), {
    model: '',
    effort: '',
    name: 'only title',
  });
});

// A session nobody named still has the title Claude generated for it. That title is reported
// apart from the name, so a caller can rank a launch name above it.
test('readClaudeSettings returns the last generated title beside the name', (t) => {
  const logPath = writeClaudeLog(t, [
    { type: 'ai-title', aiTitle: 'first generated' },
    claudeAssistant('claude-opus-5-5', 'high'),
    { type: 'ai-title', aiTitle: 'second generated' },
  ]);
  assert.deepEqual(readClaudeSettings(logPath), {
    model: 'claude-opus-5-5',
    effort: 'high',
    name: '',
    generatedName: 'second generated',
  });

  const renamed = writeClaudeLog(t, [
    { type: 'custom-title', customTitle: 'renamed' },
    { type: 'ai-title', aiTitle: 'generated later' },
  ]);
  assert.deepEqual(readClaudeSettings(renamed), {
    model: '',
    effort: '',
    name: 'renamed',
    generatedName: 'generated later',
  });

  // A log that holds only a generated title still proves it, so the caller gets an object.
  const titleOnly = writeClaudeLog(t, [
    { type: 'ai-title', aiTitle: '  only generated  ' },
    { type: 'ai-title', aiTitle: '   ' },
  ]);
  assert.deepEqual(readClaudeSettings(titleOnly), {
    model: '',
    effort: '',
    name: '',
    generatedName: 'only generated',
  });
});

test('readClaudeSettings finds a custom title past the default tail', (t) => {
  const logPath = writeClaudeLog(t, [
    { type: 'custom-title', customTitle: 'early title' },
    { type: 'user', message: { content: 'x'.repeat(400000) } },
    claudeAssistant('claude-opus-5-5', 'high'),
  ]);
  assert.equal(readClaudeSettings(logPath).name, 'early title');
});

test('readClaudeSettings returns an empty name when the log holds no title', (t) => {
  const logPath = writeClaudeLog(t, [
    claudeAssistant('claude-opus-5-5', 'high'),
  ]);
  assert.deepEqual(readClaudeSettings(logPath), {
    model: 'claude-opus-5-5',
    effort: 'high',
    name: '',
  });
});

const ULTRACODE_ENTER = { type: 'attachment', isSidechain: false, attachment: { type: 'ultra_effort_enter', reminderType: 'full' } };
const ULTRACODE_EXIT = { type: 'attachment', isSidechain: false, attachment: { type: 'ultra_effort_exit' } };
// Links main-session entries the way Claude does, each to the one before it. An entry that
// names its own `parentUuid` keeps it.
function chainClaudeEntries(entries) {
  let parentUuid = null;
  return entries.map((entry, index) => {
    const chained = { uuid: `entry-${index}`, parentUuid, ...entry };
    if (entry.isSidechain !== true) parentUuid = chained.uuid;
    return chained;
  });
}

const ULTRACODE_KEYWORD = { type: 'attachment', isSidechain: false, attachment: { type: 'workflow_keyword_request' } };

test('readClaudeUltracode takes the last state the log holds', (t) => {
  const cases = [
    ['on', [ULTRACODE_ENTER, claudeAssistant('m', 'high')], true],
    ['a later off wins', [ULTRACODE_ENTER, claudeAssistant('m', 'high'), ULTRACODE_EXIT], false],
    ['on again', [ULTRACODE_ENTER, ULTRACODE_EXIT, ULTRACODE_ENTER], true],
    ['never named', [claudeAssistant('m', 'xhigh')], null],
    ['the one-prompt keyword is no state', [ULTRACODE_KEYWORD, claudeAssistant('m', 'high')], null],
    ['the keyword after an off is no on', [ULTRACODE_EXIT, ULTRACODE_KEYWORD], false],
    ['a sub-agent state is not the session state', [{ ...ULTRACODE_ENTER, isSidechain: true }], null],
  ];
  for (const [label, entries, expected] of cases) {
    assert.equal(readClaudeUltracode(writeClaudeLog(t, chainClaudeEntries(entries))), expected, label);
  }
  assert.equal(readClaudeUltracode('/nonexistent/session.jsonl'), null);
});

test('readClaudeUltracode reads a switch confirmed after the last prompt', (t) => {
  const on = 'Ultracode on (this session only): orchestrates workflows';
  const off = 'Ultracode off. Effort stays high';
  const asSystem = (entries) => entries.map((entry) => ({
    type: 'system', subtype: 'local_command', isSidechain: false, content: entry.message.content,
  }));
  const cases = [
    ['off', [ULTRACODE_ENTER, ...claudeLocalCommand('effort', 'ultracode off', off)], false],
    ['on', [ULTRACODE_EXIT, ...claudeLocalCommand('effort', 'ultracode', on)], true],
    ['system entries', [ULTRACODE_ENTER, ...asSystem(claudeLocalCommand('effort', 'ultracode off', off))], false],
    ['a model that ends it', [ULTRACODE_ENTER, ...claudeLocalCommand('model', 'x', 'Set model to `x`. Ultracode off for this model')], false],
    ['a level switch leaves it', [ULTRACODE_ENTER, ...claudeLocalCommand('effort', 'high', EFFORT_SET)], true],
    ['the slider, level and ultracode at once', [ULTRACODE_EXIT, ...claudeLocalCommand('effort', '', `${EFFORT_SET} · Ultracode on`)], true],
    ['the slider, turned off', [ULTRACODE_ENTER, ...claudeLocalCommand('effort', '', `${EFFORT_SET} · Ultracode off`)], false],
    ['a refused switch', [ULTRACODE_EXIT, ...claudeLocalCommand('effort', 'ultracode', "Ultracode isn't available on x")], false],
    ['another command output', [ULTRACODE_ENTER, ...claudeLocalCommand('goal', 'x', 'Goal set: turn ultracode off')], true],
    ['a typed prompt', [ULTRACODE_ENTER, { type: 'user', message: { content: `please print ${off}` } }], true],
  ];
  for (const [label, entries, expected] of cases) {
    assert.equal(readClaudeUltracode(writeClaudeLog(t, chainClaudeEntries(entries))), expected, label);
  }
});

test('readClaudeUltracode drops a command output once a later prompt settled the state', (t) => {
  const prompt = { type: 'user', timestamp: '2026-01-01T00:01:00.000Z', message: { content: 'work' } };
  const switched = claudeLocalCommand('effort', 'ultracode', 'Ultracode on (this session only): orchestrates workflows');
  const refused = claudeLocalCommand('model', 'x', 'Set model to `x`. Ultracode off for this model');
  const read = (entries) => readClaudeUltracode(writeClaudeLog(t, chainClaudeEntries(entries)));
  assert.equal(read([...switched, prompt]), null, 'resumed and rewound to just after the command');
  assert.equal(read([prompt, ULTRACODE_ENTER, ...refused, prompt]), true, 'the model was switched back');
});

test('readClaudeUltracode finds a state far before the end, across read chunks', (t) => {
  const logPath = writeClaudeLog(t, chainClaudeEntries([
    { type: 'user', message: { content: 'x'.repeat(4 * 1024 * 1024 - 100) } },
    ULTRACODE_ENTER,
    ...Array.from({ length: 5 }, () => ({ type: 'user', message: { content: 'y'.repeat(4 * 1024 * 1024) } })),
  ]));
  assert.equal(readClaudeUltracode(logPath), true);
  fs.appendFileSync(logPath, JSON.stringify({ ...ULTRACODE_EXIT, uuid: 'last', parentUuid: 'entry-6' }));
  assert.equal(readClaudeUltracode(logPath), false, 'a last line without a line break still counts');
});

test('readClaudeUltracode ignores a state on a branch a rewind dropped', (t) => {
  const prompt = (content, parent) => ({ type: 'user', ...parent, message: { content } });
  const read = (entries) => readClaudeUltracode(writeClaudeLog(t, chainClaudeEntries(entries)));
  const dropped = [prompt('first'), ULTRACODE_ENTER, prompt('second')];
  assert.equal(read([...dropped, prompt('third', { parentUuid: 'entry-0' })]), null);
  assert.equal(read([ULTRACODE_EXIT, ...dropped, prompt('third', { parentUuid: 'entry-0' })]), false);
  assert.equal(
    read([...dropped, prompt('third', { parentUuid: 'entry-0' }), ULTRACODE_ENTER]), true,
    'a session that still has it on names it again on the new branch',
  );
});

test('readClaudeUltracode keeps the state across a compaction', (t) => {
  const prompt = { type: 'user', message: { content: 'go on' } };
  const boundary = (logicalParentUuid, tailUuid) => ({
    type: 'system',
    subtype: 'compact_boundary',
    parentUuid: null,
    logicalParentUuid,
    compactMetadata: { trigger: 'auto', ...(tailUuid ? { preservedSegment: { tailUuid } } : {}) },
  });
  for (const [label, entry] of [
    ['kept messages', boundary('entry-2', 'entry-2')],
    ['a logical parent the log never got', boundary('unwritten', 'entry-2')],
    ['no kept messages', boundary('entry-2')],
  ]) {
    for (const [state, expected] of [[ULTRACODE_ENTER, true], [ULTRACODE_EXIT, false]]) {
      const entries = [prompt, state, claudeAssistant('m', 'high'), entry, prompt, entry, prompt];
      assert.equal(readClaudeUltracode(writeClaudeLog(t, chainClaudeEntries(entries))), expected, label);
    }
  }
});

test('readClaudeUltracode lets a command typed during the turn win over the log', (t) => {
  const at = (second) => new Date(Date.UTC(2026, 0, 1, 0, 0, second));
  const session = 'ses-one';
  const typed = (second, display, sessionId = session) => ({
    display, pastedContents: {}, timestamp: at(second).getTime(), project: '/p', sessionId,
  });
  const read = (entries, history) => {
    const config = createSandbox(t).root;
    const logPath = path.join(config, 'projects', '-p', `${session}.jsonl`);
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.writeFileSync(logPath, chainClaudeEntries(entries).map((entry) => `${JSON.stringify(entry)}\n`).join(''));
    if (typeof history === 'string') fs.writeFileSync(path.join(config, 'history.jsonl'), history);
    else if (history) fs.writeFileSync(path.join(config, 'history.jsonl'), history.map((entry) => `${JSON.stringify(entry)}\n`).join(''));
    return readClaudeUltracode(logPath);
  };
  const timed = (entry, second) => ({ ...entry, timestamp: at(second).toISOString() });
  const prompt = (second, extra = {}) => timed({ type: 'user', message: { content: 'work' }, ...extra }, second);
  const toolResult = timed({ type: 'user', message: { content: [{ type: 'tool_result', content: 'x' }] } }, 30);
  const turnOn = [prompt(10), timed(ULTRACODE_ENTER, 10), toolResult];
  const plainTurn = [prompt(10), toolResult];
  const off = '/effort ultracode off';

  for (const [label, entries, history, expected] of [
    ['off during the turn', turnOn, [typed(5, '/effort ultracode'), typed(20, off)], false],
    ['on during the turn', plainTurn, [typed(20, '/effort ultracode')], true],
    ['on, spelled out', plainTurn, [typed(20, '/effort Ultracode  on ')], true],
    ['off and on again', turnOn, [typed(20, off), typed(21, '/effort ultracode')], true],
    ['off before the last state', turnOn, [typed(5, off)], true],
    ['on, never reached the log and settled by a later prompt', plainTurn, [typed(5, '/effort ultracode')], null],
    ['a compaction summary settles nothing', [...turnOn, prompt(31, { isCompactSummary: true })], [typed(20, off)], false],
    ['a text Claude added settles nothing', [...turnOn, prompt(31, { isMeta: true })], [typed(20, off)], false],
    ['off, then a background task ends', [...turnOn, prompt(31, { queueSkipAttachments: true })], [typed(20, off)], false],
    ['on, then a background task ends', [...plainTurn, prompt(31, { queueSkipAttachments: true })], [typed(20, '/effort ultracode')], true],
    ['off, then a compaction repeats the old state', [...turnOn, timed(ULTRACODE_ENTER, 31)], [typed(20, off)], false],
    ['another session', turnOn, [typed(20, off, 'ses-two')], true],
    ['the slider leaves no choice', turnOn, [typed(20, '/effort')], true],
    ['a prompt that quotes the command', turnOn, [typed(20, `please run ${off}`)], true],
    ['a refused option', turnOn, [typed(20, '/effort ultracode x')], true],
    ['no history file', turnOn, null, true],
    ['a damaged history file', turnOn, `{"sessionId":"${session}","display":"${off}"\nnull\n`, true],
  ]) {
    assert.equal(read(entries, history), expected, label);
  }
});
