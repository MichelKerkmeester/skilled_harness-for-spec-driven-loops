// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Guard Quota Class Tests
// ───────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';

// cli-guards is CommonJS; pull the refusal detector, the reset parser and the classifier.
import {
  classifyLineageFailure,
  detectQuotaExhaustion,
  parseQuotaResetAt,
} from '../../scripts/lib/cli-guards.cjs';

// The failure fan-out builds from a lineage's output, so each row runs the
// same detect-then-classify path the runner uses.
function classifyStderr(stderr: string) {
  const quota = detectQuotaExhaustion(stderr, '');
  return classifyLineageFailure({
    exitCode: 1,
    quotaExhausted: quota !== null,
    quotaKind: quota?.kind,
    quotaResetAt: parseQuotaResetAt(stderr, '', NOW_MS),
  });
}

// 2026-12-17T10:00:00Z, which is 11:00 in Amsterdam (CET, UTC+1).
const NOW_MS = Date.UTC(2026, 11, 17, 10, 0, 0);

describe('rate limit and quota split', () => {
  it.each([
    ['Error: 429 Too Many Requests'],
    ['429 Too Many Requests'],
    ['HTTP status 429 returned by provider'],
    ['Rate limit exceeded, slow down'],
  ])('classifies %j as a retryable rate limit', (stderr) => {
    const result = classifyStderr(stderr);

    expect(result.failure_class).toBe('rate_limit');
    expect(result.retryable).toBe(true);
    expect(result.retry_verdict).toBe('transient');
  });

  it.each([
    ['Error: quota exceeded for this month'],
    ['insufficient credits on this account'],
    ['RESOURCE_EXHAUSTED: try again later'],
    ['OpenCode Go monthly usage limit reached'],
  ])('classifies %j as a fatal quota', (stderr) => {
    const result = classifyStderr(stderr);

    expect(result.failure_class).toBe('quota');
    expect(result.retryable).toBe(false);
    expect(result.retry_verdict).toBe('fatal');
  });

  it('keeps output that says both a 429 and an exhausted quota as a quota', () => {
    const stderr = 'Error: 429 Too Many Requests\nmonthly quota exceeded';

    expect(detectQuotaExhaustion(stderr, '')).toEqual({ cause: 'monthly quota exceeded', kind: 'quota' });
  });

  it('does not read a line number or count of 429 as a rate limit', () => {
    expect(detectQuotaExhaustion('processed 429 files in 3s', '')).toBeNull();
  });

  it('returns reset_at null on a failure with no quota signal', () => {
    expect(classifyLineageFailure({ exitCode: 1 }).reset_at).toBeNull();
  });
});

describe('parseQuotaResetAt', () => {
  it.each([
    ['retry-after: 60', NOW_MS + 60_000],
    ['{"retryAfterMs": 90000}', NOW_MS + 90_000],
    ['Please retry after 2 minutes', NOW_MS + 120_000],
    [`x-ratelimit-reset: ${Math.floor(NOW_MS / 1000) + 3600}`, NOW_MS + 3_600_000],
    [`reset_at=${NOW_MS + 1_800_000}`, NOW_MS + 1_800_000],
    ['limit resets 12:50pm (Europe/Amsterdam)', Date.UTC(2026, 11, 17, 11, 50)],
    ['limit resets 10:30am (Europe/Amsterdam)', Date.UTC(2026, 11, 18, 9, 30)],
    ['resets at 14:00 (UTC)', Date.UTC(2026, 11, 17, 14, 0)],
  ])('reads %j', (line, expected) => {
    expect(parseQuotaResetAt(line, '', NOW_MS)).toBe(expected);
  });

  it.each([
    ['Error: 429 Too Many Requests'],
    ['retry-after: 1171152'],
    [`reset_at=${NOW_MS - 60_000}`],
    ['resets 12:50pm (Not/A_Zone)'],
    ['resets 25:00'],
  ])('returns null for %j', (line) => {
    expect(parseQuotaResetAt(line, '', NOW_MS)).toBeNull();
  });

  it('never throws on input that is not text', () => {
    expect(parseQuotaResetAt(undefined as unknown as string, null as unknown as string, NOW_MS)).toBeNull();
    expect(parseQuotaResetAt('retry-after: 60', '', Number.NaN)).toBeNull();
  });

  it('carries the parsed reset onto the classified failure', () => {
    expect(classifyStderr('Error: 429 Too Many Requests\nretry-after: 30').reset_at).toBe(NOW_MS + 30_000);
  });
});
