// ───────────────────────────────────────────────────────────────────
// MODULE: Pi retry-loop-stall Extension Tests
// ───────────────────────────────────────────────────────────────────
// The core suite pins the streak policy and the Pi payload mapping. These cases
// pin the extension's own wiring: it registers on tool_result, appends the one
// advisory after the result's own content at the third failure, leaves every
// other result alone, fails open on a malformed event, and registers nothing
// when its kill switch is on.

import { rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import retryLoopStall from './retry-loop-stall';

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

const require = createRequire(import.meta.url);
const core = require('../lib/retry-loop-stall.cjs') as {
  DEFAULT_STATE_DIR: string;
  sessionKey(sessionId: string): string;
};

type Handler = (event: unknown, context: unknown) => Promise<unknown>;

function fakePi() {
  const handlers = new Map<string, Handler>();
  const pi = { on(name: string, handler: Handler) { handlers.set(name, handler); } } as unknown as ExtensionAPI;
  return { pi, handlers };
}

function contextFor(sessionId: string) {
  return { sessionManager: { getSessionId: () => sessionId } };
}

function failedBash() {
  return { toolName: 'bash', isError: true, content: [{ type: 'text', text: 'exit 1' }] };
}

describe('pi retry-loop-stall extension', () => {
  const saved = { ...process.env };
  const sessions: string[] = [];
  const newSession = (label: string) => {
    const id = `pi-${label}-${process.pid}-${Date.now()}`;
    sessions.push(id);
    return id;
  };

  beforeEach(() => {
    process.env.HOOK_FLAGS_CONFIG = '/nonexistent/hook-flags.env';
    delete process.env.SYSTEM_RETRY_LOOP_STALL_DISABLED;
    delete process.env.SYSTEM_HOOKS_DISABLED;
  });
  afterEach(() => {
    process.env = { ...saved };
    for (const id of sessions.splice(0)) rmSync(join(core.DEFAULT_STATE_DIR, `${core.sessionKey(id)}.json`), { force: true });
  });

  it('appends the advisory after the result content at the third failure only', async () => {
    const { pi, handlers } = fakePi();
    retryLoopStall(pi);
    const onResult = handlers.get('tool_result')!;
    const context = contextFor(newSession('enabled'));
    expect(await onResult(failedBash(), context)).toBeUndefined();
    expect(await onResult(failedBash(), context)).toBeUndefined();
    const third = (await onResult(failedBash(), context)) as { content: Array<{ type: string; text: string }> };
    expect(third.content).toHaveLength(2);
    expect(third.content[0]).toEqual({ type: 'text', text: 'exit 1' });
    expect(third.content[1].text).toMatch(/`bash` tool has failed 3 times/);
  });

  it('fails open on an event with no content and a context with no session manager', async () => {
    const { pi, handlers } = fakePi();
    retryLoopStall(pi);
    const onResult = handlers.get('tool_result')!;
    const context = contextFor(newSession('fail-open'));
    await onResult(failedBash(), context);
    await onResult(failedBash(), context);
    expect(await onResult({ toolName: 'bash', isError: true }, context)).toBeUndefined();
    expect(await onResult(failedBash(), {})).toBeUndefined();
  });

  it('registers nothing when the kill switch is on', () => {
    process.env.SYSTEM_RETRY_LOOP_STALL_DISABLED = '1';
    const { pi, handlers } = fakePi();
    retryLoopStall(pi);
    expect(handlers.size).toBe(0);
  });
});
