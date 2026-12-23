// ───────────────────────────────────────────────────────────────────
// MODULE: Runtime Payload Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// A guard that filters on a tool name goes quiet when the runtime renames the
// tool, and a unit test that builds its own payload keeps passing. These tests
// start from payloads the runtimes really sent, pick the bindings whose matcher
// fires for them and run the registered command, so a rename fails here.
//
// Each fixture is a recorded PreToolUse payload with its ids and paths replaced.
// A case changes only values inside tool_input, never a key or the tool name.
// Re-record a fixture when its runtime changes the payload.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { after, test } = require('node:test');

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const FIXTURES = path.join(__dirname, 'fixtures', 'runtime-payloads');
const RUNTIMES = {
  claude: { config: '.claude/settings.json', projectEnv: 'CLAUDE_PROJECT_DIR' },
  codex: { config: '.codex/hooks.json', projectEnv: 'CODEX_PROJECT_DIR' },
};
// Guards that only add context. They never refuse a call, so no refusal is asserted.
const ADVISORY_ONLY = ['git-preflight-advisory.mjs', 'mcp-route-guard.cjs'];
const OWNED_FILE = '.skilled/owned/target.txt';

const scratch = [];
after(() => {
  for (const dir of scratch) fs.rmSync(dir, { recursive: true, force: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function tempDir(label) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `runtime-payload-${label}-`)));
  scratch.push(dir);
  return dir;
}

function writeFile(root, relative, text) {
  const target = path.join(root, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
}

/** Every PreToolUse binding of a runtime with the script its command runs. */
function bindings(runtime) {
  const config = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, RUNTIMES[runtime].config), 'utf8'));
  return config.hooks.PreToolUse.flatMap((group) => group.hooks.map((hook) => ({
    matcher: group.matcher || '',
    command: hook.command,
    script: path.basename(/node (\S+\.[cm]?js)/.exec(hook.command)[1]),
  })));
}

function fires(matcher, toolName) {
  return matcher === '' || new RegExp(`^(?:${matcher})$`).test(toolName);
}

/** The caller's environment without any switch that could silence a guard. */
function cleanEnv(extra) {
  const env = { ...process.env, HOOK_FLAGS_CONFIG: path.join(os.tmpdir(), 'runtime-payload-absent-flags') };
  for (const name of Object.keys(env)) {
    if (/^(SYSTEM|SPECKIT|SPEC_KIT|SKGIT|MK)_|^AI_SESSION_CHILD$|_PROJECT_DIR$/.test(name)) delete env[name];
  }
  return { ...env, ...extra };
}

function run(command, args, payload, env) {
  return spawnSync(command, args, {
    cwd: REPO_ROOT, input: JSON.stringify(payload), encoding: 'utf8', env, timeout: 20_000,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. SETUPS
// ─────────────────────────────────────────────────────────────────────────────

/** A session on Fable, which the model guard reads from the transcript. */
function fableTranscript() {
  const file = path.join(tempDir('fable'), 'transcript.jsonl');
  fs.writeFileSync(file, `${JSON.stringify({ message: { model: 'claude-fable-5-2' } })}\n`);
  return { payload: { transcript_path: file } };
}

/** A project whose session was asked for a spec folder and has not answered. */
function openSpecGate(runtime) {
  const root = tempDir('spec-gate');
  writeFile(root, 'src/app.js', '// target\n');
  const env = { SYSTEM_SPEC_GATE_ENFORCE: '1' };
  const classify = path.join(REPO_ROOT, `.skilled/skills/system-spec-kit/runtime/hooks/${runtime}/spec-gate-classify.mjs`);
  const session = `runtime-payload-${runtime}`;
  run(process.execPath, [classify], { session_id: session, cwd: root, prompt: 'fix the login bug' }, cleanEnv(env));
  return { payload: { session_id: session, cwd: root }, env };
}

/** A vendored tree with one file an overlay owns. */
function overlayTree() {
  const root = tempDir('overlay');
  for (const relative of ['.skilled/hooks/overlay-guard', '.skilled/hooks/shared', '.skilled/commands/doctor/scripts/overlay-engine.cjs']) {
    fs.cpSync(path.join(REPO_ROOT, relative), path.join(root, relative), { recursive: true });
  }
  writeFile(root, OWNED_FILE, 'owned\n');
  writeFile(root, 'skilled-overlays/files/owned.txt', 'overlay version\n');
  writeFile(root, 'skilled-overlays/overlay-manifest.json', JSON.stringify({
    schemaVersion: 1,
    pin: { upstream: 'fixture', commit: 'pin-one' },
    overlays: [{ id: 'owned', scope: 'file', source: 'files/owned.txt', destination: OWNED_FILE }],
  }));
  return { payload: { cwd: root }, projectDir: root };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CASES
// ─────────────────────────────────────────────────────────────────────────────

// The spec gate lets a small edit to one file through, so its cases change more lines than that.
const LONG_TEXT = Array.from({ length: 40 }, (_, index) => `line ${index}`).join('\n');
const patch = (file) => ({
  command: `*** Begin Patch\n*** Update File: ${file}\n@@\n-// target\n${LONG_TEXT.replace(/^/gm, '+')}\n*** End Patch`,
});
const BAD_COMMIT = { command: 'git commit -m "update"' };

const CASES = [
  { runtime: 'claude', script: 'dispatch-preflight-lint.mjs', fixture: 'bash', input: { command: 'codex exec "review the diff"' } },
  { runtime: 'claude', script: 'git-message-gate.mjs', fixture: 'bash', input: BAD_COMMIT },
  { runtime: 'claude', script: 'handover-subagent-guard.mjs', fixture: 'bash-from-subagent', input: { command: 'node session-handover.cjs complete note.md' } },
  { runtime: 'claude', script: 'task-dispatch-guard.cjs', fixture: 'agent', input: { subagent_type: 'deep-review', prompt: 'mode=research do the thing' }, env: { SYSTEM_DEEP_LOOP_GUARD_REJECT: '1' } },
  { runtime: 'claude', script: 'fable-subagent-guard.mjs', fixture: 'agent', input: { model: 'haiku' }, setup: fableTranscript },
  { runtime: 'claude', script: 'spec-gate-enforce.mjs', fixture: 'write', input: { file_path: 'src/app.js' }, setup: () => openSpecGate('claude') },
  { runtime: 'claude', script: 'spec-gate-enforce.mjs', fixture: 'edit', input: { file_path: 'src/app.js', old_string: '// target', new_string: LONG_TEXT }, setup: () => openSpecGate('claude') },
  { runtime: 'claude', script: 'overlay-guard.cjs', fixture: 'write', input: { file_path: OWNED_FILE }, setup: overlayTree },
  { runtime: 'claude', script: 'env-secret-guard.cjs', fixture: 'read', input: { file_path: '.env' } },
  { runtime: 'claude', script: 'env-secret-guard.cjs', fixture: 'bash', input: { command: 'cat .env' } },
  { runtime: 'codex', script: 'dispatch-preflight-lint.mjs', fixture: 'bash', input: { command: 'opencode run "review the diff"' } },
  { runtime: 'codex', script: 'git-message-gate.mjs', fixture: 'bash', input: BAD_COMMIT },
  { runtime: 'codex', script: 'spec-gate-enforce.mjs', fixture: 'apply-patch', input: patch('src/app.js'), setup: () => openSpecGate('codex') },
  { runtime: 'codex', script: 'overlay-guard.cjs', fixture: 'apply-patch', input: patch(OWNED_FILE), setup: overlayTree },
  { runtime: 'codex', script: 'env-secret-guard.cjs', fixture: 'bash', input: { command: 'cat .env' } },
  { runtime: 'codex', script: 'env-secret-guard.cjs', fixture: 'apply-patch', input: patch('.env') },
];

for (const item of CASES) {
  test(`${item.runtime}: ${item.script} refuses a recorded ${item.fixture} call`, () => {
    const recorded = JSON.parse(fs.readFileSync(path.join(FIXTURES, item.runtime, `${item.fixture}.json`), 'utf8'));
    const setup = item.setup ? item.setup() : {};
    const payload = {
      ...recorded, cwd: REPO_ROOT, ...setup.payload, tool_input: { ...recorded.tool_input, ...item.input },
    };
    const registered = bindings(item.runtime)
      .filter((entry) => entry.script === item.script && fires(entry.matcher, recorded.tool_name));
    assert.ok(registered.length > 0, `no ${item.script} binding fires for the tool name ${recorded.tool_name}`);

    const env = cleanEnv({
      ...item.env, ...setup.env, [RUNTIMES[item.runtime].projectEnv]: setup.projectDir || REPO_ROOT,
    });
    const result = run('bash', ['-c', registered[0].command], payload, env);
    const output = result.stdout.trim();
    assert.ok(output, `the guard let the call through: status ${result.status}, stderr ${result.stderr}`);
    assert.equal(JSON.parse(output).hookSpecificOutput.permissionDecision, 'deny', output);
  });
}

test('every registered PreToolUse guard has a recorded payload or only advises', () => {
  for (const runtime of Object.keys(RUNTIMES)) {
    const covered = new Set(CASES.filter((item) => item.runtime === runtime).map((item) => item.script));
    const missing = bindings(runtime).map((entry) => entry.script)
      .filter((script) => !covered.has(script) && !ADVISORY_ONLY.includes(script));
    assert.deepEqual(missing, [], `${runtime} guards without a payload case`);
  }
});
