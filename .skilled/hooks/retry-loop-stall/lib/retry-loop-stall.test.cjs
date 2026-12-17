// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ TEST: retry-loop-stall core and Claude adapter                           ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Pin the streak policy (advise once at the third consecutive     ║
// ║          failure of one tool, re-arm on success), its fail-open paths,   ║
// ║          the kill switches, and the payload mapping of each runtime. The ║
// ║          fixtures are trimmed from live captures of each runtime.        ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const core = require('./retry-loop-stall.cjs');

const CLAUDE_ADAPTER = resolve(__dirname, '..', 'claude', 'retry-loop-stall.cjs');

function tempStateDir() {
  return mkdtempSync(join(tmpdir(), 'retry-loop-stall-test-'));
}

function fail(sessionId, tool) {
  return { sessionId, tool, ok: false };
}

function pass(sessionId, tool) {
  return { sessionId, tool, ok: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. STREAK POLICY
// ─────────────────────────────────────────────────────────────────────────────

test('the third consecutive failure advises once, and the first two and the fourth stay silent', () => {
  const stateDir = tempStateDir();
  try {
    const results = [1, 2, 3, 4].map(() => core.recordObservation(fail('s-threshold', 'bash'), { stateDir }));
    assert.deepEqual(results.map((r) => r.count), [1, 2, 3, 4]);
    assert.equal(results[0].advisory, null);
    assert.equal(results[1].advisory, null);
    assert.match(results[2].advisory, /\[retry-loop-stall\].*`bash`.*3 times in a row/);
    assert.equal(results[3].advisory, null);
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('a success clears the streak, so the third failure overall does not advise', () => {
  const stateDir = tempStateDir();
  try {
    core.recordObservation(fail('s-reset', 'bash'), { stateDir });
    core.recordObservation(fail('s-reset', 'bash'), { stateDir });
    assert.equal(core.recordObservation(pass('s-reset', 'bash'), { stateDir }).count, 0);
    const third = core.recordObservation(fail('s-reset', 'bash'), { stateDir });
    assert.equal(third.count, 1);
    assert.equal(third.advisory, null);
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('each tool keeps its own streak, and sessions never share one', () => {
  const stateDir = tempStateDir();
  try {
    core.recordObservation(fail('s-a', 'bash'), { stateDir });
    core.recordObservation(fail('s-a', 'read'), { stateDir });
    core.recordObservation(fail('s-b', 'bash'), { stateDir });
    assert.equal(core.recordObservation(fail('s-a', 'bash'), { stateDir }).count, 2);
    assert.equal(core.recordObservation(fail('s-a', 'read'), { stateDir }).count, 2);
    assert.equal(core.recordObservation(fail('s-b', 'bash'), { stateDir }).count, 2);
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('a success with no streak writes no state file', () => {
  const stateDir = tempStateDir();
  try {
    core.recordObservation(pass('s-clean', 'bash'), { stateDir });
    assert.deepEqual(readdirSync(stateDir), []);
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('the state file is named by a digest and holds only tool names, counters and a timestamp', () => {
  const stateDir = tempStateDir();
  try {
    core.recordObservation(fail('raw-session-id', 'bash'), { stateDir, now: 0 });
    const [name] = readdirSync(stateDir);
    assert.match(name, /^[0-9a-f]{16}\.json$/);
    assert.equal(name, `${core.sessionKey('raw-session-id')}.json`);
    const body = JSON.parse(readFileSync(join(stateDir, name), 'utf8'));
    assert.deepEqual(body, { version: 1, tools: { bash: 1 }, updatedAt: '1970-01-01T00:00:00.000Z' });
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. FAIL-OPEN PATHS
// ─────────────────────────────────────────────────────────────────────────────

test('a corrupt state file starts a fresh count instead of failing', () => {
  const stateDir = tempStateDir();
  try {
    writeFileSync(join(stateDir, `${core.sessionKey('s-corrupt')}.json`), '{not json', 'utf8');
    const result = core.observe('vibe', { session_id: 's-corrupt', tool_name: 'bash', tool_status: 'failure' }, { stateDir });
    assert.deepEqual(result, { advisory: null });
    const body = JSON.parse(readFileSync(join(stateDir, `${core.sessionKey('s-corrupt')}.json`), 'utf8'));
    assert.deepEqual(body.tools, { bash: 1 });
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('a payload with no session id is ignored and writes nothing', () => {
  const stateDir = tempStateDir();
  try {
    for (let i = 0; i < 3; i += 1) {
      assert.deepEqual(core.observe('claude', { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash' }, { stateDir }), { advisory: null });
    }
    assert.deepEqual(readdirSync(stateDir), []);
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

test('an unwritable state directory answers with no advisory', () => {
  const stateDir = tempStateDir();
  try {
    const blocked = join(stateDir, 'file-not-dir');
    writeFileSync(blocked, '', 'utf8');
    const payload = { session_id: 's-unwritable', tool_name: 'bash', tool_status: 'failure' };
    assert.deepEqual(core.observe('vibe', payload, { stateDir: blocked }), { advisory: null });
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. KILL SWITCHES (through the Claude adapter, as a host runs it)
// ─────────────────────────────────────────────────────────────────────────────

for (const [label, env] of [
  ['concern switch', { SYSTEM_RETRY_LOOP_STALL_DISABLED: '1' }],
  ['master switch', { SYSTEM_HOOKS_DISABLED: '1' }],
]) {
  test(`the ${label} silences the adapter and writes no state`, () => {
    const sessionId = `disabled-${label.replace(' ', '-')}-${process.pid}-${Date.now()}`;
    const stateFile = join(core.DEFAULT_STATE_DIR, `${core.sessionKey(sessionId)}.json`);
    const payload = JSON.stringify({ hook_event_name: 'PostToolUseFailure', session_id: sessionId, tool_name: 'Bash', is_interrupt: false });
    try {
      for (let i = 0; i < 3; i += 1) {
        const run = spawnSync(process.execPath, [CLAUDE_ADAPTER], { input: payload, encoding: 'utf8', env: { ...process.env, ...env } });
        assert.equal(run.status, 0);
        assert.equal(run.stdout, '');
      }
      assert.equal(existsSync(stateFile), false);
    } finally {
      rmSync(stateFile, { force: true });
    }
  });
}

test('the enabled Claude adapter prints one additionalContext envelope at the third failure', () => {
  const sessionId = `enabled-${process.pid}-${Date.now()}`;
  const stateFile = join(core.DEFAULT_STATE_DIR, `${core.sessionKey(sessionId)}.json`);
  const payload = JSON.stringify({ hook_event_name: 'PostToolUseFailure', session_id: sessionId, tool_name: 'Bash', is_interrupt: false });
  const env = { ...process.env };
  delete env.SYSTEM_RETRY_LOOP_STALL_DISABLED;
  delete env.SYSTEM_HOOKS_DISABLED;
  try {
    const outputs = [1, 2, 3].map(() => spawnSync(process.execPath, [CLAUDE_ADAPTER], { input: payload, encoding: 'utf8', env }));
    assert.deepEqual(outputs.map((o) => o.status), [0, 0, 0]);
    assert.equal(outputs[0].stdout, '');
    assert.equal(outputs[1].stdout, '');
    const envelope = JSON.parse(outputs[2].stdout);
    assert.equal(envelope.hookSpecificOutput.hookEventName, 'PostToolUseFailure');
    assert.match(envelope.hookSpecificOutput.additionalContext, /`bash` tool has failed 3 times/);
  } finally {
    rmSync(stateFile, { force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. PAYLOAD MAPPING, ONE BLOCK PER RUNTIME
// ─────────────────────────────────────────────────────────────────────────────

test('claude: PostToolUseFailure fails, PostToolUse passes, an interrupt is ignored', () => {
  const base = { session_id: 'c1', tool_name: 'Bash' };
  assert.deepEqual(core.payloadToObservation('claude', { ...base, hook_event_name: 'PostToolUseFailure', is_interrupt: false }), { sessionId: 'c1', tool: 'bash', ok: false });
  assert.deepEqual(core.payloadToObservation('claude', { ...base, hook_event_name: 'PostToolUse' }), { sessionId: 'c1', tool: 'bash', ok: true });
  assert.equal(core.payloadToObservation('claude', { ...base, hook_event_name: 'PostToolUseFailure', is_interrupt: true }), null);
});

test('codex: no adapter ships, so its payload maps to null', () => {
  assert.equal(core.payloadToObservation('codex', { session_id: 'x1', tool_name: 'exec', hook_event_name: 'PostToolUse' }), null);
});

test('opencode: metadata.error or a non-zero metadata.exit fails, a clean result passes', () => {
  const input = { tool: 'bash', sessionID: 'ses_o1', callID: 'c' };
  assert.equal(core.payloadToObservation('opencode', { input, output: { metadata: { error: { _tag: 'Tool.Error' } } } }).ok, false);
  assert.equal(core.payloadToObservation('opencode', { input, output: { metadata: { status: 'completed', exit: 1 } } }).ok, false);
  assert.deepEqual(core.payloadToObservation('opencode', { input, output: { metadata: { status: 'completed', exit: 0 } } }), { sessionId: 'ses_o1', tool: 'bash', ok: true });
});

test('pi: isError decides the outcome, and a missing isError is ignored', () => {
  assert.deepEqual(core.payloadToObservation('pi', { sessionId: 'p1', event: { toolName: 'bash', isError: true } }), { sessionId: 'p1', tool: 'bash', ok: false });
  assert.equal(core.payloadToObservation('pi', { sessionId: 'p1', event: { toolName: 'bash', isError: false } }).ok, true);
  assert.equal(core.payloadToObservation('pi', { sessionId: 'p1', event: { toolName: 'bash' } }), null);
});

test('vibe: tool_status failure or a non-zero returncode fails, any other status is ignored', () => {
  const base = { session_id: 'v1', tool_name: 'file_system.bash' };
  assert.equal(core.payloadToObservation('vibe', { ...base, tool_status: 'failure', tool_output: null }).ok, false);
  assert.equal(core.payloadToObservation('vibe', { ...base, tool_status: 'success', tool_output: { returncode: 1 } }).ok, false);
  assert.deepEqual(core.payloadToObservation('vibe', { ...base, tool_status: 'success', tool_output: { returncode: 0 } }), { sessionId: 'v1', tool: 'file_system.bash', ok: true });
  assert.equal(core.payloadToObservation('vibe', { ...base, tool_status: 'skipped' }), null);
});
