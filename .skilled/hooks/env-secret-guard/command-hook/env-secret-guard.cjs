#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Command-Hook env-secret-guard Adapter
// ───────────────────────────────────────────────────────────────────
// STATUS: wired through hook-registry.json as PreToolUse and PostToolUse hooks
// for Claude Code and Codex.
//
// The command reads the tool call as JSON on stdin. Claude and Codex take the
// PreToolUse deny envelope. Before a shell call it also records the project's
// dotenv files; after the call it undoes a dotenv write and reports a dotenv
// value in the output. The policy lives in the shared core. FAILS OPEN: a
// payload that cannot be read, or an internal error, allows the call, so a
// guard bug can never stop an agent from working.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const guardCore = require('../lib/env-secret-guard.cjs');
const guardWatch = require('../lib/env-secret-watch.cjs');
const { parseJsonFailOpen, readStdin } = require('../../shared/hook-adapter-shared.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function allow() {
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

// After a call nothing can be refused any more, so the notice travels as
// context the runtime shows the model.
function notify(message) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message },
  }));
  process.exit(0);
}

function isAfterCall(payload) {
  return /^posttooluse$/i.test(String(payload?.hook_event_name || ''));
}

function sessionDir(payload) {
  if (typeof payload?.cwd === 'string' && payload.cwd.trim()) return payload.cwd;
  const { CLAUDE_PROJECT_DIR, CODEX_PROJECT_DIR } = process.env;
  return CLAUDE_PROJECT_DIR || CODEX_PROJECT_DIR || process.cwd();
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. MAIN
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || !guardCore.isGuardEnabled()) return allow();
  const tool = payload?.tool_name;
  const cwd = sessionDir(payload);
  if (isAfterCall(payload)) {
    const output = payload?.tool_response ?? payload?.tool_output;
    const review = guardWatch.reviewToolResult({ tool, output, cwd });
    return review.message ? notify(review.message) : allow();
  }
  const result = guardCore.evaluateToolCall({ tool, input: payload?.tool_input, cwd });
  if (result.decision === 'deny') return deny(result.reason);
  if (guardCore.SHELL_TOOLS.has(String(tool || '').toLowerCase())) {
    try {
      guardWatch.snapshotDotenv(cwd);
    } catch {
      // No record means the after-call check reports nothing; the call still runs.
    }
  }
  return allow();
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. ENTRYPOINT
// ─────────────────────────────────────────────────────────────────────────────

main().catch((error) => {
  process.stderr.write(`env-secret-guard: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(0);
});
