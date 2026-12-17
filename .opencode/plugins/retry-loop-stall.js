// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: retry-loop-stall OpenCode Plugin (adapter)                    ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Feed each tool result into the retry-loop-stall core and hand   ║
// ║          its one advisory to the next system transform. The tool output  ║
// ║          is never changed, and nothing is written to stdout or stderr,   ║
// ║          which OpenCode's TUI paints onto the prompt line. Fail-open on  ║
// ║          every path.                                                     ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

import { createRequire } from 'node:module';
import { definePlugin } from './lib/v2-bridge.js';

const require = createRequire(import.meta.url);
const core = require('../hooks/retry-loop-stall/lib/retry-loop-stall.cjs');
const { isHookEnabled } = require('../hooks/shared/hook-flags.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 1. PLUGIN FACTORY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create the retry-loop-stall OpenCode plugin hooks.
 *
 * @returns {Promise<object>} Hooks object for the OpenCode plugin loader.
 */
async function RetryLoopStallPlugin() {
  // Pending advisories per session, so a parallel session never receives
  // another session's streak. A list, because two tools can each reach their
  // third failure before the next transform drains them.
  const pending = new Map();

  return {
    async 'tool.execute.after'(input, output) {
      try {
        if (!isHookEnabled(core.CONCERN)) return;
        const { advisory } = core.observe('opencode', { input, output });
        if (!advisory || typeof input?.sessionID !== 'string') return;
        const queued = pending.get(input.sessionID) ?? [];
        queued.push(advisory);
        pending.set(input.sessionID, queued);
      } catch (_) {
        // Fail open: a counting bug must never disturb the tool it observed.
      }
    },

    async 'experimental.chat.system.transform'(input, output) {
      try {
        if (!isHookEnabled(core.CONCERN)) return;
        const sessionID = input?.sessionID;
        if (typeof sessionID !== 'string' || !pending.has(sessionID)) return;
        if (!output || typeof output !== 'object') return;
        output.system = Array.isArray(output.system) ? output.system : [];
        output.system.push(...pending.get(sessionID));
        pending.delete(sessionID);
      } catch (_) {
        // Fail open: a transform error must never block the turn.
      }
    },
  };
}

export default definePlugin('retry-loop-stall', RetryLoopStallPlugin);
