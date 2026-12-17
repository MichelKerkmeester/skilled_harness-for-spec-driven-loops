#!/usr/bin/env node
// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: Claude retry-loop-stall adapter                               ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Feed each tool result into the retry-loop-stall core and print  ║
// ║          its one advisory as context.                                    ║
// ╚══════════════════════════════════════════════════════════════════════════╝
// Claude Code reports a failed call on PostToolUseFailure and a successful one
// on PostToolUse, so this adapter is registered on both: the first counts the
// streak, the second clears it. The advisory is additionalContext only, never a
// decision, and any error exits 0 with no output.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const core = require('../lib/retry-loop-stall.cjs');
const { isHookEnabled } = require('../../shared/hook-flags.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. MAIN
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  if (!isHookEnabled(core.CONCERN)) return;
  const payload = await core.readPayload();
  const { advisory } = core.observe('claude', payload);
  if (!advisory) return;
  process.stdout.write(`${JSON.stringify({
    hookSpecificOutput: { hookEventName: payload.hook_event_name, additionalContext: advisory },
  })}\n`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. ENTRYPOINT
// ─────────────────────────────────────────────────────────────────────────────

// The exit code is set rather than forced, so a pending stdout write to the
// host's pipe finishes before the process ends.
main().catch(() => {}).finally(() => { process.exitCode = 0; });
