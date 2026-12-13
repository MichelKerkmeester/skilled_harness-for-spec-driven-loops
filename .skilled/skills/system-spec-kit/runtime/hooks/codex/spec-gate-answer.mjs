#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Codex Spec Gate Question-Tool Answer
// ───────────────────────────────────────────────────────────────────
// PostToolUse on request_user_input. The operator's choice comes back as a
// tool result that the prompt hook never sees, so this hook hands each
// answered question to the core, which binds, rebinds or skips the session
// only when the question asks about the spec folder. It prints nothing and
// always exits 0: Codex discards a response with keys it does not define, and
// this hook has nothing to tell the model.
import { bindQuestionToolAnswers, codexQuestionAnswers } from '../lib/spec-gate/question-tool-answers.mjs';
import { parseJsonFailOpen, readStdin } from '../lib/hook-adapter-shared.mjs';

// The async variant only acknowledges the request and carries no answer.
const QUESTION_TOOL = 'request_user_input';

function done() {
  process.exit(0);
}

async function main() {
  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || payload?.tool_name !== QUESTION_TOOL) return done();
  const pairs = codexQuestionAnswers(payload.tool_input, payload.tool_response);
  if (pairs.length === 0) return done();
  bindQuestionToolAnswers(pairs, {
    sessionID: payload.session_id,
    projectDir: payload.cwd || process.env.CODEX_PROJECT_DIR || process.cwd(),
    env: process.env,
  });
  return done();
}

main().catch((error) => {
  process.stderr.write(`spec-gate-answer: ${error instanceof Error ? error.message : String(error)}\n`);
  done();
});
