#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: spec-gate-answer Vibe Hook
// ───────────────────────────────────────────────────────────────────
// A non-strict post_tool hook on ask_user_question over the runtime-neutral
// spec-gate core. The operator's choice comes back as a tool result that the
// pre_agent classify hook never sees, so this hook hands each answered
// question to the core, which binds, rebinds or skips the session only when
// the question asks about the spec folder. It prints nothing and every path
// exits 0, so the tool result reaches the model unchanged and a guard bug
// never blanks it.
//
// The session key and the child signals match the classify hook: a parent
// session id in the payload or the inherited AI_SESSION_CHILD=1 marks a child,
// which the core never binds. SYSTEM_SPEC_GATE_DISABLED and the spec-gate
// hook flag silence it.

import { allow, readPayload, runGuard, sessionDirFor } from './lib/hook-io.mjs';
import { isHookEnabled } from '../../../.skilled/hooks/shared/hook-flags.mjs';

const CORE_PATH = '../../../.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs';
const ANSWERS_PATH = '../../../.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs';

// The question tool belongs to the runtime's `ui` group, so a payload may name
// it bare or group-qualified.
const QUESTION_TOOL = /^(?:[A-Za-z0-9_]+\.)?ask_user_question$/;

function sessionEnv(core, payload) {
  const env = { ...process.env };
  const parent = payload.parent_session_id;
  if (typeof parent === 'string' && parent.trim()) env[core.CHILD_SESSION_ENV] = '1';
  return env;
}

async function main() {
  const payload = await readPayload();
  if (!payload || !isHookEnabled('spec-gate')) return allow();
  if (typeof payload.tool_name !== 'string' || !QUESTION_TOOL.test(payload.tool_name)) return allow();

  const answers = await import(ANSWERS_PATH);
  // tool_output is the question result's structured content.
  const pairs = answers.vibeQuestionAnswers(payload.tool_output);
  if (pairs.length === 0) return allow();

  const core = await import(CORE_PATH);
  answers.bindQuestionToolAnswers(pairs, {
    sessionID: core.resolveSessionKey({ sessionId: payload.session_id }),
    projectDir: sessionDirFor(payload.cwd),
    env: sessionEnv(core, payload),
  });
  return allow();
}

await runGuard(main, 'spec-gate-answer');
