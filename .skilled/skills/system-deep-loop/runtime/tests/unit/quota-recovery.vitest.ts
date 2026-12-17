// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Recovery Decider Tests
// ───────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';

// quota-recovery is CommonJS; pull the decider and its limits.
import {
  QUOTA_WAIT_CAP_MS,
  decideQuotaAction,
} from '../../scripts/lib/quota-recovery.cjs';

const NOW_MS = Date.UTC(2026, 11, 17, 10, 0, 0);
const EMPTY = { models: [] };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe('decideQuotaAction — rate limit ladder', () => {
  it.each([
    [[], 60_000],
    [[NOW_MS - 2 * MINUTE], 300_000],
    [[NOW_MS - 10 * MINUTE, NOW_MS - 2 * MINUTE], 900_000],
  ])('with recent recoveries %j delays %i ms', (recentRecoveryAtMs, delay) => {
    const decision = decideQuotaAction('rate_limit', null, EMPTY, { nowMs: NOW_MS, recentRecoveryAtMs });

    expect(decision.action).toBe('retry_after_delay');
    expect(decision.delay_ms).toBe(delay);
  });

  it('fails the fourth recovery inside one hour', () => {
    const recentRecoveryAtMs = [NOW_MS - 30 * MINUTE, NOW_MS - 20 * MINUTE, NOW_MS - 5 * MINUTE];
    const decision = decideQuotaAction('rate_limit', null, EMPTY, { nowMs: NOW_MS, recentRecoveryAtMs });

    expect(decision).toEqual({ action: 'fail', reason: 'hourly recovery cap of 3 reached' });
  });

  it('forgets recoveries older than an hour', () => {
    const recentRecoveryAtMs = [NOW_MS - 3 * HOUR, NOW_MS - 2 * HOUR, NOW_MS - 61 * MINUTE];
    const decision = decideQuotaAction('rate_limit', null, EMPTY, { nowMs: NOW_MS, recentRecoveryAtMs });

    expect(decision).toMatchObject({ action: 'retry_after_delay', delay_ms: 60_000 });
  });
});

describe('decideQuotaAction — known reset', () => {
  it('waits for a reset 2 hours out', () => {
    const resetAt = NOW_MS + 2 * HOUR;
    const decision = decideQuotaAction('rate_limit', resetAt, EMPTY, { nowMs: NOW_MS });

    expect(decision).toMatchObject({ action: 'wait_until_reset', delay_ms: 2 * HOUR, reset_at: resetAt });
  });

  it('fails a reset 7 hours out and names the reset time', () => {
    const resetAt = NOW_MS + 7 * HOUR;
    const decision = decideQuotaAction('rate_limit', resetAt, EMPTY, { nowMs: NOW_MS });

    expect(decision.action).toBe('fail');
    expect(decision.reason).toContain(new Date(resetAt).toISOString());
  });

  it('waits exactly at the 6-hour cap', () => {
    const decision = decideQuotaAction('quota', NOW_MS + QUOTA_WAIT_CAP_MS, EMPTY, { nowMs: NOW_MS });

    expect(decision.action).toBe('wait_until_reset');
  });
});

describe('decideQuotaAction — final classes', () => {
  it.each([
    ['exit', 'exit is not a provider limit'],
    ['needs_input', 'needs_input is not a provider limit'],
    ['made_up_class', 'unknown class'],
  ])('fails %s with no retry', (failureClass, reason) => {
    expect(decideQuotaAction(failureClass, null, EMPTY, { nowMs: NOW_MS })).toEqual({ action: 'fail', reason });
  });

  it('fails a quota with an empty registry: no separate pool', () => {
    expect(decideQuotaAction('quota', null, EMPTY, { nowMs: NOW_MS })).toEqual({ action: 'fail', reason: 'no separate-pool fallback configured' });
  });
});

describe('decideQuotaAction — reroute', () => {
  const registry = {
    models: [
      { id: 'go-a/deepseek', quota_pool: 'opencode-go-a', fallback_target: 'go-b/deepseek' },
      { id: 'go-b/deepseek', quota_pool: 'opencode-go-b', fallback_target: null },
    ],
  };

  it('reroutes a quota failure to the separate-pool target', () => {
    const decision = decideQuotaAction('quota', null, registry, { nowMs: NOW_MS, modelId: 'go-a/deepseek' });

    expect(decision).toMatchObject({ action: 'reroute', target: 'go-b/deepseek' });
  });

  it('does not reroute to a target in the same pool', () => {
    const samePool = {
      models: [
        { id: 'a1', quota_pool: 'p', fallback_target: 'a2' },
        { id: 'a2', quota_pool: 'p', fallback_target: null },
      ],
    };

    expect(decideQuotaAction('quota', null, samePool, { nowMs: NOW_MS, modelId: 'a1' }).action).toBe('fail');
  });
});
