// ───────────────────────────────────────────────────────────────────
// MODULE: retry-loop-stall OpenCode Plugin Tests
// ───────────────────────────────────────────────────────────────────
// The core suite pins the streak policy and the OpenCode payload mapping. These
// cases pin the plugin's own wiring: advisories queue per session on
// tool.execute.after and drain once into the next system transform, a broken
// transform output fails open, and the kill switch keeps both hooks silent.
'use strict';

const assert = require('node:assert/strict');
const { existsSync, rmSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { afterEach, beforeEach, test } = require('node:test');

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const PLUGIN_PATH = join(REPO_ROOT, '.opencode/plugins/retry-loop-stall.js');
const core = require(join(REPO_ROOT, '.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs'));

const savedEnv = { ...process.env };
const sessions = [];

async function loadHooks() {
  const moduleUrl = `${pathToFileURL(PLUGIN_PATH).href}?test=${Date.now()}-${Math.random()}`;
  return (await import(moduleUrl)).default.factory();
}

function newSession(label) {
  const sessionID = `ses_opencode-${label}-${process.pid}-${Date.now()}`;
  sessions.push(sessionID);
  return sessionID;
}

function failedBash(sessionID) {
  return [{ sessionID, tool: 'bash' }, { metadata: { exit: 1 } }];
}

beforeEach(() => {
  process.env.HOOK_FLAGS_CONFIG = '/nonexistent/hook-flags.env';
  delete process.env.SYSTEM_RETRY_LOOP_STALL_DISABLED;
  delete process.env.SYSTEM_HOOKS_DISABLED;
});

afterEach(() => {
  process.env = { ...savedEnv };
  for (const sessionID of sessions.splice(0)) {
    rmSync(join(core.DEFAULT_STATE_DIR, `${core.sessionKey(sessionID)}.json`), { force: true });
  }
});

test('the third failure queues one advisory that the next transform drains once, for its own session only', async () => {
  const hooks = await loadHooks();
  const mine = newSession('drain');
  const other = newSession('other');
  for (let i = 0; i < 3; i += 1) await hooks['tool.execute.after'](...failedBash(mine));

  const otherOutput = { system: [] };
  await hooks['experimental.chat.system.transform']({ sessionID: other }, otherOutput);
  assert.deepEqual(otherOutput.system, []);

  const output = { system: ['base prompt'] };
  await hooks['experimental.chat.system.transform']({ sessionID: mine }, output);
  assert.equal(output.system.length, 2);
  assert.equal(output.system[0], 'base prompt');
  assert.match(output.system[1], /\[retry-loop-stall\].*`bash`.*3 times in a row/);

  const again = { system: [] };
  await hooks['experimental.chat.system.transform']({ sessionID: mine }, again);
  assert.deepEqual(again.system, []);
});

test('the tool output is never changed, and a transform with no usable output fails open', async () => {
  const hooks = await loadHooks();
  const sessionID = newSession('fail-open');
  const outputs = [];
  for (let i = 0; i < 3; i += 1) {
    const [input, output] = failedBash(sessionID);
    outputs.push(output);
    await hooks['tool.execute.after'](input, output);
  }
  for (const output of outputs) assert.deepEqual(output, { metadata: { exit: 1 } });

  await assert.doesNotReject(hooks['experimental.chat.system.transform']({ sessionID }, null));
  await assert.doesNotReject(hooks['tool.execute.after'](null, null));
  const output = { system: 'not a list' };
  await hooks['experimental.chat.system.transform']({ sessionID }, output);
  assert.equal(output.system.length, 1);
});

test('the kill switch keeps both hooks silent and writes no state', async () => {
  process.env.SYSTEM_RETRY_LOOP_STALL_DISABLED = '1';
  const hooks = await loadHooks();
  const sessionID = newSession('disabled');
  for (let i = 0; i < 3; i += 1) await hooks['tool.execute.after'](...failedBash(sessionID));
  const output = { system: [] };
  await hooks['experimental.chat.system.transform']({ sessionID }, output);
  assert.deepEqual(output.system, []);
  assert.equal(existsSync(join(core.DEFAULT_STATE_DIR, `${core.sessionKey(sessionID)}.json`)), false);
});
