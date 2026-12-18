// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe retry-loop-stall Hook Tests (node --test)
// ───────────────────────────────────────────────────────────────────
// The core suite pins the streak policy and the Vibe payload mapping. These
// cases run the hook as Vibe does, over stdin, to pin its envelope: silent
// allows before the third failure, one additional_context object at it, a
// silent allow for a payload that is not JSON, and the kill switch.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOOK = join(HERE, '..', 'retry-loop-stall.mjs');
const require = createRequire(import.meta.url);
const core = require('../../../../.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs');

function hookEnv(extra = {}) {
  const env = { ...process.env, HOOK_FLAGS_CONFIG: '/nonexistent/hook-flags.env', ...extra };
  if (!('SYSTEM_RETRY_LOOP_STALL_DISABLED' in extra)) delete env.SYSTEM_RETRY_LOOP_STALL_DISABLED;
  delete env.SYSTEM_HOOKS_DISABLED;
  return env;
}

function runHook(input, env) {
  return spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8', env });
}

function failurePayload(sessionId) {
  return JSON.stringify({ session_id: sessionId, tool_name: 'bash', tool_status: 'success', tool_output: { returncode: 2 } });
}

function stateFile(sessionId) {
  return join(core.DEFAULT_STATE_DIR, `${core.sessionKey(sessionId)}.json`);
}

test('the third failure prints one additional_context envelope, the first two print nothing', () => {
  const sessionId = `vibe-enabled-${process.pid}-${Date.now()}`;
  try {
    const runs = [1, 2, 3].map(() => runHook(failurePayload(sessionId), hookEnv()));
    for (const run of runs) assert.equal(run.status, 0, run.stderr);
    assert.equal(runs[0].stdout, '');
    assert.equal(runs[1].stdout, '');
    const envelope = JSON.parse(runs[2].stdout);
    assert.deepEqual(Object.keys(envelope), ['hook_specific_output']);
    assert.match(envelope.hook_specific_output.additional_context, /`bash` tool has failed 3 times/);
  } finally {
    rmSync(stateFile(sessionId), { force: true });
  }
});

test('a payload that is not JSON allows silently', () => {
  const run = runHook('not json', hookEnv());
  assert.equal(run.status, 0);
  assert.equal(run.stdout, '');
});

test('the kill switch allows silently and writes no state', () => {
  const sessionId = `vibe-disabled-${process.pid}-${Date.now()}`;
  try {
    for (let i = 0; i < 3; i += 1) {
      const run = runHook(failurePayload(sessionId), hookEnv({ SYSTEM_RETRY_LOOP_STALL_DISABLED: '1' }));
      assert.equal(run.status, 0);
      assert.equal(run.stdout, '');
    }
    assert.equal(existsSync(stateFile(sessionId)), false);
  } finally {
    rmSync(stateFile(sessionId), { force: true });
  }
});
