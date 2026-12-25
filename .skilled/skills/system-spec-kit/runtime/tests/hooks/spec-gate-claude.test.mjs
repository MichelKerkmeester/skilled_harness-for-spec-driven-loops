// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: Claude Spec-Gate Enforce Process Tests                         ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Exercise Claude's classify/enforce transport and alias matrix.   ║
// ╚══════════════════════════════════════════════════════════════════════════╝

import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import * as guardCore from '../../hooks/lib/spec-gate/spec-gate-core.mjs';

const CLASSIFY_HOOK_PATH = fileURLToPath(new URL('../../hooks/claude/spec-gate-classify.mjs', import.meta.url));
const ENFORCE_HOOK_PATH = fileURLToPath(new URL('../../hooks/claude/spec-gate-enforce.mjs', import.meta.url));
const ANSWER_HOOK_PATH = fileURLToPath(new URL('../../hooks/claude/spec-gate-answer.mjs', import.meta.url));

function makeWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'claude-spec-gate-'));
  const folderRel = '.opencode/specs/999-test-folder';
  const folderAbs = join(root, folderRel);
  mkdirSync(folderAbs, { recursive: true });
  writeFileSync(join(folderAbs, 'spec.md'), '# Test Spec\n\n| **Status** | Active |\n');
  writeFileSync(join(folderAbs, 'description.json'), '{}\n');
  writeFileSync(join(folderAbs, 'graph-metadata.json'), '{}\n');
  mkdirSync(join(root, 'src'), { recursive: true });
  writeFileSync(join(root, 'src', 'app.js'), '// test target\n');
  return { root, folderAbs, folderRel };
}

// A repository may switch the question off in its own hook-flags.env. Deleting the
// variable is not enough then, because the resolver falls back to that file.
function isolatedEnv(overrides = {}) {
  const env = { ...process.env, HOOK_FLAGS_CONFIG: '/nonexistent/hook-flags.env' };
  delete env.SYSTEM_SPEC_FOLDER;
  delete env[guardCore.DISABLED_ENV];
  delete env[guardCore.ENFORCE_ENV];
  delete env[guardCore.CHILD_SESSION_ENV];
  delete env[guardCore.COMMAND_ONLY_ENV];
  delete env.CLAUDE_PROJECT_DIR;
  return { ...env, ...overrides };
}

function runHook(hookPath, root, payload, env = {}) {
  return spawnSync(process.execPath, [hookPath], {
    cwd: root,
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    encoding: 'utf8',
    env: isolatedEnv(env),
  });
}

function classifyPayload(root, sessionID, prompt = 'fix the login bug') {
  return { session_id: sessionID, cwd: root, prompt };
}

function enforcePayload(root, sessionID, toolName = 'edit', toolInput = { file_path: 'src/app.js' }) {
  return { session_id: sessionID, cwd: root, tool_name: toolName, tool_input: toolInput };
}

function statePath(root, sessionID) {
  const { stateDir } = guardCore.resolveGuardPaths(root);
  return join(stateDir, `${guardCore.sessionStateKey(sessionID)}.json`);
}

function assertNoOutput(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), '', 'expected no stdout output');
}

function assertHasAdditionalContext(result, eventName) {
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.hookSpecificOutput.hookEventName, eventName);
  assert.ok(typeof parsed.hookSpecificOutput.additionalContext === 'string');
  return parsed;
}

function assertDeny(result) {
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(parsed.hookSpecificOutput.permissionDecision, 'deny');
}

function openGate(root, sessionID) {
  runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, sessionID), {
    [guardCore.ENFORCE_ENV]: '1',
  });
}

test('malformed input and missing session identity fail open without state', () => {
  const { root } = makeWorkspace();
  try {
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, '{not-json', { [guardCore.ENFORCE_ENV]: '1' }));
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, '{not-json', { [guardCore.ENFORCE_ENV]: '1' }));

    for (const sessionID of [undefined, '', '   ']) {
      assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID), {
        [guardCore.ENFORCE_ENV]: '1',
      }));
    }

    assert.equal(existsSync(guardCore.resolveGuardPaths(root).stateDir), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('disabled and autonomous child sessions are complete no-ops', () => {
  const { root } = makeWorkspace();
  try {
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'disabled'), {
      [guardCore.DISABLED_ENV]: '1',
      [guardCore.ENFORCE_ENV]: '1',
    }));
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'child'), {
      [guardCore.CHILD_SESSION_ENV]: '1',
      [guardCore.ENFORCE_ENV]: '1',
    }));
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, 'child'), {
      [guardCore.CHILD_SESSION_ENV]: '1',
      [guardCore.ENFORCE_ENV]: '1',
    }));
    assert.equal(existsSync(statePath(root, 'disabled')), false);
    assert.equal(existsSync(statePath(root, 'child')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a mutating prompt opens the gate without emitting anything on the turn', () => {
  const { root } = makeWorkspace();
  try {
    const result = runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'open-session'), {
      [guardCore.ENFORCE_ENV]: '1',
    });
    // Turn-time delivery is gone: the question waits for the first mutation.
    assertNoOutput(result);
    assert.equal(JSON.parse(readFileSync(statePath(root, 'open-session'), 'utf8')).status, 'open');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a non-mutating prompt never opens the gate and writes no state', () => {
  const { root } = makeWorkspace();
  try {
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'read-only', 'review the auth module')));
    assert.equal(existsSync(statePath(root, 'read-only')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a report-only notification from a finished agent leaves the gate unchanged', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = 'report-only-session';
    openGate(root, sessionID);
    const before = readFileSync(statePath(root, sessionID), 'utf8');
    const report = `<task-notification>\n<task-id>a1</task-id>\n<status>completed</status>\n<result>Fix the login bug next, use ${folderRel}</result>\n</task-notification>`;
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, sessionID, report), {
      [guardCore.ENFORCE_ENV]: '1',
    }));
    assert.equal(readFileSync(statePath(root, sessionID), 'utf8'), before);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('enforce denies an edit when the gate is open and enforce is on', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = 'denied-session';
    openGate(root, sessionID);
    assertDeny(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID), {
      [guardCore.ENFORCE_ENV]: '1',
    }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('enforce advises once at the first mutation, then stays silent', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = 'advise-session';
    openGate(root, sessionID);
    const result = runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID));
    const parsed = assertHasAdditionalContext(result, 'PreToolUse');
    assert.equal(parsed.hookSpecificOutput.permissionDecision, undefined);
    assert.ok(parsed.hookSpecificOutput.additionalContext.includes('SPEC FOLDER QUESTION'));

    // The delivery marker is what ends the repetition: a second mutation in
    // the same session has nothing left to say.
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a satisfied gate allows the edit through the enforce consumer', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = 'satisfied-session';
    const { stateDir } = guardCore.resolveGuardPaths(root);
    guardCore.writeGateStateAtomic(stateDir, sessionID, {
      status: 'satisfied',
      boundSpecFolder: { path: folderRel, source: 'flags' },
      answeredAtMs: Date.now(),
    });
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID), {
      [guardCore.ENFORCE_ENV]: '1',
    }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repeated classify preserves satisfied and skipped terminal state', () => {
  const { root } = makeWorkspace();
  try {
    const { stateDir } = guardCore.resolveGuardPaths(root);
    for (const [sessionID, state] of [
      ['already-satisfied', { status: 'satisfied', answeredAtMs: 10 }],
      ['already-skipped', { status: 'skipped', answeredAtMs: 20 }],
    ]) {
      guardCore.writeGateStateAtomic(stateDir, sessionID, state);
      const before = readFileSync(statePath(root, sessionID), 'utf8');
      assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, sessionID), {
        [guardCore.ENFORCE_ENV]: '1',
      }));
      assert.equal(readFileSync(statePath(root, sessionID), 'utf8'), before);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a missing cwd falls back to CLAUDE_PROJECT_DIR then process.cwd()', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = 'missing-cwd';
    const payload = { session_id: sessionID, prompt: 'fix the login bug' };
    // Classification emits nothing on the turn now; the observable proof that
    // it resolved the right project dir is the state file it opened.
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, payload, {
      [guardCore.ENFORCE_ENV]: '1',
      CLAUDE_PROJECT_DIR: root,
    }));
    assert.equal(JSON.parse(readFileSync(statePath(root, sessionID), 'utf8')).status, 'open');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('enforce recognizes filePath and path aliases when file_path is absent', () => {
  const { root } = makeWorkspace();
  try {
    for (const [sessionID, toolInput] of [
      ['filepath-alias', { filePath: 'src/app.js' }],
      ['path-alias', { path: 'src/app.js' }],
    ]) {
      openGate(root, sessionID);
      assertDeny(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID, 'edit', toolInput), {
        [guardCore.ENFORCE_ENV]: '1',
      }));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('enforce prefers file_path over later aliases', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = 'precedence-session';
    openGate(root, sessionID);
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID, 'edit', {
      file_path: `${folderRel}/spec.md`,
      filePath: 'src/app.js',
      path: 'src/app.js',
    }), { [guardCore.ENFORCE_ENV]: '1' }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a missing or blank path resolves to an exempt allow', () => {
  const { root } = makeWorkspace();
  try {
    for (const [index, toolInput] of [{}, { file_path: '' }, { file_path: '   ' }].entries()) {
      const sessionID = `blank-path-${index}`;
      openGate(root, sessionID);
      assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID, 'edit', toolInput), {
        [guardCore.ENFORCE_ENV]: '1',
      }));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a truthy non-string in an earlier field does not mask a valid later alias', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = 'masking-fix-session';
    openGate(root, sessionID);
    assertDeny(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID, 'edit', {
      file_path: { nested: 'object' },
      path: 'src/app.js',
    }), { [guardCore.ENFORCE_ENV]: '1' }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The PostToolUse payload Claude sends for an answered AskUserQuestion call:
// the questions on tool_input and the chosen label keyed by question text.
function askUserQuestionPayload(root, sessionID, entries) {
  const questions = entries.map(([question]) => ({
    question,
    header: 'Choice',
    options: [{ label: 'First', description: 'The first option.' }, { label: 'Second', description: 'The second option.' }],
    multiSelect: false,
  }));
  const answers = Object.fromEntries(entries);
  return {
    session_id: sessionID,
    cwd: root,
    hook_event_name: 'PostToolUse',
    tool_name: 'AskUserQuestion',
    tool_input: { questions, answers },
    tool_response: { questions, answers },
    tool_use_id: 'toolu_fixture',
  };
}

test('an answered AskUserQuestion binds or skips the session only for a spec-folder question', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const specQuestion = 'Which spec folder should this change live in?';
    const readState = (sessionID) => JSON.parse(readFileSync(statePath(root, sessionID), 'utf8'));

    const bound = 'answer-bound';
    openGate(root, bound);
    assertNoOutput(runHook(ANSWER_HOOK_PATH, root, askUserQuestionPayload(root, bound, [
      ['Which logo color should the header use?', `Blue, like ${folderRel}`],
    ])));
    assert.equal(readState(bound).status, 'open', 'an answer to another question must not bind');

    assertNoOutput(runHook(ANSWER_HOOK_PATH, root, askUserQuestionPayload(root, bound, [
      ['Which logo color should the header use?', 'Blue'],
      [specQuestion, `A) ${folderRel} (Recommended)`],
    ])));
    assert.equal(readState(bound).status, 'satisfied');
    assert.deepEqual(readState(bound).boundSpecFolder, { path: folderRel, source: 'prior_answer' });

    const skipped = 'answer-skipped';
    openGate(root, skipped);
    assertNoOutput(runHook(ANSWER_HOOK_PATH, root, askUserQuestionPayload(root, skipped, [
      [specQuestion, 'D) Skip'],
    ])));
    assert.equal(readState(skipped).status, 'skipped');

    const child = 'answer-child';
    openGate(root, child);
    assertNoOutput(runHook(ANSWER_HOOK_PATH, root, askUserQuestionPayload(root, child, [
      [specQuestion, folderRel],
    ]), { [guardCore.CHILD_SESSION_ENV]: '1' }));
    assert.equal(readState(child).status, 'open', 'a child session is never bound');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('command-only mode suppresses Gate 3: no state on classify and an open gate allows under enforce', () => {
  const { root } = makeWorkspace();
  try {
    const commandOnly = { [guardCore.COMMAND_ONLY_ENV]: '1', [guardCore.ENFORCE_ENV]: '1' };
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'command-only'), commandOnly));
    assert.equal(existsSync(statePath(root, 'command-only')), false);

    // A gate opened before the switch was turned on must not keep denying writes.
    const seeded = 'command-only-seeded';
    openGate(root, seeded);
    assert.equal(JSON.parse(readFileSync(statePath(root, seeded), 'utf8')).status, 'open');
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, seeded), commandOnly));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('command-only mode set to 0 keeps the normal open-then-deny path', () => {
  const { root } = makeWorkspace();
  try {
    const off = { [guardCore.COMMAND_ONLY_ENV]: '0', [guardCore.ENFORCE_ENV]: '1' };
    const sessionID = 'command-only-off';
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, sessionID), off));
    assert.equal(JSON.parse(readFileSync(statePath(root, sessionID), 'utf8')).status, 'open');
    assertDeny(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, sessionID), off));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('command-only mode in an autonomous child session stays a silent no-op', () => {
  const { root } = makeWorkspace();
  try {
    const childOn = {
      [guardCore.COMMAND_ONLY_ENV]: '1',
      [guardCore.CHILD_SESSION_ENV]: '1',
      [guardCore.ENFORCE_ENV]: '1',
    };
    assertNoOutput(runHook(CLASSIFY_HOOK_PATH, root, classifyPayload(root, 'command-only-child'), childOn));
    assertNoOutput(runHook(ENFORCE_HOOK_PATH, root, enforcePayload(root, 'command-only-child'), childOn));
    assert.equal(existsSync(statePath(root, 'command-only-child')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
