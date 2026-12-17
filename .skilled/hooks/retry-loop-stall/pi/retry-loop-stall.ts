// ───────────────────────────────────────────────────────────────────
// MODULE: Pi Extension - Retry Loop Stall
// ───────────────────────────────────────────────────────────────────
// Feeds each tool_result into the retry-loop-stall core. Pi marks a failed
// call, a tool error or a non-zero shell exit, with isError. The one advisory
// is appended after the result's own content, which stays as it was, the same
// channel the post-edit-quality extension uses. Any error leaves the result
// untouched.

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { isHookEnabled } from '../../shared/hook-flags.mjs';

interface RetryLoopStallCore {
  CONCERN: string;
  observe(runtime: string, payload: unknown): { advisory: string | null };
}

/** Registers the retry-loop-stall observer on Pi's tool_result event. */
export default function retryLoopStall(pi: ExtensionAPI): void {
  if (!isHookEnabled('retry-loop-stall')) return undefined;
  let core: RetryLoopStallCore | null = null;
  pi.on('tool_result', async (event, ctx) => {
    try {
      if (core === null) {
        // A CommonJS module arrives as `default` under Node's loader, and some
        // loaders also spread its keys, so take `default` when it is there.
        const loaded = (await import('../lib/retry-loop-stall.cjs')) as { default?: RetryLoopStallCore };
        core = loaded.default ?? (loaded as unknown as RetryLoopStallCore);
      }
      const sessionId = ctx.sessionManager?.getSessionId?.();
      const { advisory } = core.observe('pi', { event, sessionId });
      if (!advisory) return undefined;
      return { content: [...event.content, { type: 'text', text: advisory }] };
    } catch {
      // Fail open: a counting bug must never change the result it observes.
      return undefined;
    }
  });
}
