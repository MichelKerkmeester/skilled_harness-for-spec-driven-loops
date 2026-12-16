#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Devin Spec Gate Question-Tool Answer
// ───────────────────────────────────────────────────────────────────
// PostToolUse on ask_user_question. The operator's choice comes back as a tool
// result that the prompt hook never sees, so this hook hands each answered
// question to the core, which binds, rebinds or skips the session only when
// the question asks about the spec folder. It prints nothing and always exits
// 0, so the tool result reaches the model unchanged.
import { bindQuestionToolAnswers, devinQuestionAnswers } from '../lib/spec-gate/question-tool-answers.mjs';
import { parseJsonFailOpen, readStdin } from '../lib/hook-adapter-shared.mjs';

const QUESTION_TOOL = 'ask_user_question';

function done() {
  process.exit(0);
}

async function main() {
  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || payload?.tool_name !== QUESTION_TOOL) return done();
  const sessionID = typeof payload.session_id === 'string' ? payload.session_id : '';
  if (sessionID.trim().length === 0) return done();
  const pairs = devinQuestionAnswers(payload.tool_input, payload.tool_response);
  if (pairs.length === 0) return done();
  const projectDir = (typeof payload.cwd === 'string' && payload.cwd.trim())
    ? payload.cwd
    : (process.env.DEVIN_PROJECT_DIR || process.cwd());
  bindQuestionToolAnswers(pairs, { sessionID, projectDir, env: process.env });
  return done();
}

main().catch((error) => {
  process.stderr.write(`spec-gate-answer: ${error instanceof Error ? error.message : String(error)}\n`);
  done();
});
