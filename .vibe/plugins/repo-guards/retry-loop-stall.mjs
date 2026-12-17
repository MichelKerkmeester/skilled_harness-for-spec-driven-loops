#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: retry-loop-stall Vibe Hook
// ───────────────────────────────────────────────────────────────────
// A post_tool hook over the runtime-neutral retry-loop-stall core. It counts
// consecutive failures of one tool in the session and, at the third, appends
// one advisory to the tool result as additional_context, so the tool output
// stays intact. Every other call prints nothing. A core error allows and is
// reported on stderr.

import { createRequire } from 'node:module';

import { isHookEnabled } from '../../../.skilled/hooks/shared/hook-flags.mjs';
import { allow, readPayload, runGuard } from './lib/hook-io.mjs';

const require = createRequire(import.meta.url);
const core = require('../../../.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs');

async function main() {
  const payload = await readPayload();
  if (!payload || !isHookEnabled(core.CONCERN)) return allow();
  const { advisory } = core.observe('vibe', payload);
  if (!advisory) return allow();
  process.exitCode = 0;
  process.stdout.write(`${JSON.stringify({ hook_specific_output: { additional_context: advisory } })}\n`);
}

await runGuard(main, 'retry-loop-stall');
