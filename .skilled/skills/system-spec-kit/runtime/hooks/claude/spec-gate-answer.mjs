#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Claude Spec Gate Question-Tool Answer
// ───────────────────────────────────────────────────────────────────
// PostToolUse on AskUserQuestion. The operator's choice comes back as a tool
// result that the prompt hook never sees, so this hook hands each answered
// question to the core, which binds, rebinds or skips the session only when
// the question asks about the spec folder. It prints nothing and always exits
// 0, so the tool result reaches the model unchanged.
import { bindQuestionToolAnswers, claudeQuestionAnswers } from '../lib/spec-gate/question-tool-answers.mjs';
import { parseJsonFailOpen, readStdin } from '../lib/hook-adapter-shared.mjs';

const QUESTION_TOOL = 'AskUserQuestion';

function done() {
  process.exit(0);
}

async function main() {
  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || payload?.tool_name !== QUESTION_TOOL) return done();
  const pairs = claudeQuestionAnswers(payload.tool_input, payload.tool_response);
  if (pairs.length === 0) return done();
  bindQuestionToolAnswers(pairs, {
    sessionID: payload.session_id,
    projectDir: payload.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd(),
    env: process.env,
  });
  return done();
}

main().catch((error) => {
  process.stderr.write(`spec-gate-answer: ${error instanceof Error ? error.message : String(error)}\n`);
  done();
});
