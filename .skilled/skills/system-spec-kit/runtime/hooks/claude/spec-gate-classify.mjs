#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Spec Gate Prompt Classifier
// ───────────────────────────────────────────────────────────────────
import * as guardCore from '../lib/spec-gate/spec-gate-core.mjs';
import { parseJsonFailOpen, readStdin, SHORT_HOST_STDIN_TIMEOUT_MS } from '../lib/hook-adapter-shared.mjs';

// Claude hands a background agent's or command's completion to the prompt
// hooks as a user turn wrapped in <task-notification>. That text is a report
// written by an agent, not the operator's words, so a path or a menu letter
// quoted in it must never open, answer, bind or skip the gate. Claude writes
// each tag on a line of its own, so the core strips a block only where its
// tag opens a line and ends only at a closing tag that stands alone on its
// line: the operator can name the tag in prose, and a report can quote the
// closing tag mid-sentence. An unclosed block runs to the end of the text.
const CLAUDE_REPORT_WRAPPERS = ['task-notification'];

function approve() {
  process.exit(0);
}

async function main() {
  // The host kills UserPromptSubmit hooks after 3 seconds, so the read ends
  // early enough to leave that budget to the gate after it.
  const payload = parseJsonFailOpen(await readStdin({ timeoutMs: SHORT_HOST_STDIN_TIMEOUT_MS }));
  if (payload === null) return approve(); // no/invalid payload -> fail open
  const prompt = typeof payload?.prompt === 'string' ? payload.prompt : '';
  const sessionID = payload?.session_id;
  const projectDir = payload?.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  // The gate still opens here, but the question is deliberately NOT emitted on
  // the turn: a question appended to the user's own message stalls
  // instruction-literal models and re-asks for a whole session. Delivery moved
  // to the first mutation (see spec-gate-enforce.mjs).
  guardCore.runClassifyGate({
    prompt,
    reportWrappers: CLAUDE_REPORT_WRAPPERS,
    sessionID,
    projectDir,
    env: process.env,
    runtimeLabel: 'Claude Code',
  });
  return approve();
}

main().catch((error) => {
  process.stderr.write(`spec-gate-classify: ${error instanceof Error ? error.message : String(error)}\n`);
  approve();
});
