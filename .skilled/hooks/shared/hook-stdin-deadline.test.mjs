// ───────────────────────────────────────────────────────────────────
// MODULE: ESM Hook Stdin Deadline Tests
// ───────────────────────────────────────────────────────────────────
// A host that never closes a hook's stdin must not hold the hook until the
// host's own timeout kills it. Every ESM adapter below reads stdin through the
// shared reader, so with stdin left open and never written it gives up at the
// deadline, exits 0 and prints its fail-open output. A second group of tests
// pins the payload path of the adapters that no other suite spawns; the goal,
// Codex dispatch and Fable adapters already have payload suites of their
// own (the goal adapter suites, the Codex shell-tool suite and the Fable
// subagent guard test under .opencode/plugins/tests).
// ───────────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.resolve(HOOKS_ROOT, '..', '..');

// The shared reader waits 3000 ms. A hook blocked on an open stdin cannot exit
// before that, so the lower bound shows the hook reached the read at all; the
// upper bound is the deadline plus room for startup with the hooks running
// concurrently; the kill timer only stops a regression from hanging the run.
const EARLIEST_EXIT_MS = 2900;
const LATEST_EXIT_MS = 8000;
const KILL_AFTER_MS = 12000;

const HOOKS = [
  { id: 'decision-capture/claude', file: 'decision-capture/claude/decision-capture-posttooluse.mjs', failOpen: '' },
  { id: 'cli-dispatch/claude preflight', file: 'cli-dispatch/claude/dispatch-preflight-lint.mjs', failOpen: '' },
  { id: 'cli-dispatch/codex preflight', file: 'cli-dispatch/codex/dispatch-preflight-lint.mjs', failOpen: '' },
  { id: 'cli-dispatch/claude audit', file: 'cli-dispatch/claude/dispatch-audit-posttooluse.mjs', failOpen: '' },
  { id: 'cli-dispatch/codex audit', file: 'cli-dispatch/codex/dispatch-audit-posttooluse.mjs', failOpen: '' },
  { id: 'subagent-dispatch-guard/claude fable', file: 'subagent-dispatch-guard/claude/fable-subagent-guard.mjs', failOpen: '' },
  { id: 'git-preflight/shared', file: 'git-preflight/shared/git-preflight-advisory.mjs', failOpen: '' },
  { id: 'git-message-gate/shared', file: 'git-message-gate/shared/git-message-gate.mjs', failOpen: '' },
];

// No kill-switch may leak in: a disabled hook exits at once without reading
// stdin, which would hide a missing deadline.
function hookEnv(extra = {}) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) {
    if (name.endsWith('_DISABLED')) delete env[name];
  }
  return { ...env, HOOK_FLAGS_CONFIG: path.join(os.tmpdir(), 'hook-stdin-deadline-absent.env'), ...extra };
}

// Spawns the hook and leaves its stdin pipe open: nothing is written and
// nothing is ended.
function runWithOpenStdin(file) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [path.join(HOOKS_ROOT, file)], {
      cwd: REPO_ROOT,
      env: hookEnv(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    const killer = setTimeout(() => child.kill('SIGKILL'), KILL_AFTER_MS);
    child.on('close', (code, signal) => {
      clearTimeout(killer);
      resolve({ code, signal, stdout, elapsedMs: Date.now() - started });
    });
  });
}

test('every ESM hook exits 0 at the stdin deadline when its host never closes stdin', async (t) => {
  const results = await Promise.all(HOOKS.map((hook) => runWithOpenStdin(hook.file)));
  for (const [index, hook] of HOOKS.entries()) {
    await t.test(hook.id, () => {
      const result = results[index];
      assert.equal(result.signal, null, 'the hook must exit on its own, not be killed');
      assert.equal(result.code, 0);
      assert.equal(result.stdout, hook.failOpen);
      assert.ok(result.elapsedMs >= EARLIEST_EXIT_MS, `exited after ${result.elapsedMs} ms, before it could have waited on stdin`);
      assert.ok(result.elapsedMs < LATEST_EXIT_MS, `exited after ${result.elapsedMs} ms, past the deadline plus margin`);
    });
  }
});

// A flagged dispatch trips one hard rule whose id the assertions look for.
const FLAGGED_DISPATCH = 'opencode run -m p/m "x" --share </dev/null';
const RULE_ID = 'share-requires-confirmation';

function runWithPayload(file, payload, env) {
  return spawnSync(process.execPath, [path.join(HOOKS_ROOT, file)], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: hookEnv(env),
    cwd: REPO_ROOT,
    timeout: 15000,
  });
}

// The host's own opencode would otherwise decide which family the hook's version probe
// reads. A stub that prints an OpenCode 2 version, placed first on PATH, pins it.
function pinnedOpencodeEnv(t, extra = {}) {
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-stdin-opencode-'));
  t.after(() => fs.rmSync(binDir, { recursive: true, force: true }));
  const stub = path.join(binDir, 'opencode');
  fs.writeFileSync(stub, "#!/bin/sh\nprintf '%s\\n' '2.3.2'\n");
  fs.chmodSync(stub, 0o755);
  return { ...extra, PATH: [binDir, process.env.PATH].filter(Boolean).join(path.delimiter) };
}

function recordedAuditLine(projectDir) {
  const logPath = path.join(projectDir, '.skilled', 'logs', 'cli-dispatch-audit.log');
  return JSON.parse(fs.readFileSync(logPath, 'utf8').trim().split('\n').pop());
}

test('the Claude preflight lint still flags a dispatch sent on a normal payload', (t) => {
  const claude = runWithPayload(
    'cli-dispatch/claude/dispatch-preflight-lint.mjs',
    { tool_name: 'Bash', cwd: REPO_ROOT, tool_input: { command: FLAGGED_DISPATCH } },
    pinnedOpencodeEnv(t, { CLAUDE_PROJECT_DIR: REPO_ROOT }),
  );
  assert.equal(claude.status, 0, claude.stderr);
  assert.equal(JSON.parse(claude.stdout).hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.ok(claude.stdout.includes(RULE_ID));

});

test('the Claude dispatch audit records a dispatch sent on a normal payload', (t) => {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-dispatch-audit-'));
  t.after(() => fs.rmSync(projectDir, { recursive: true, force: true }));
  const result = runWithPayload('cli-dispatch/claude/dispatch-audit-posttooluse.mjs', {
    tool_name: 'Bash',
    cwd: projectDir,
    session_id: 'stdin-deadline-session',
    tool_input: { command: FLAGGED_DISPATCH },
    tool_response: { stdout: 'done\n', stderr: '' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(recordedAuditLine(projectDir).runtime, 'claude');
});
