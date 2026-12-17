// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Pool Registry Unit Tests
// ───────────────────────────────────────────────────────────────────

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const { buildQuotaPoolRegistry } = requireCjs('../../scripts/lib/quota-pool-registry.cjs');
const { decideQuotaAction } = requireCjs('../../scripts/lib/quota-recovery.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';
const tempDirs: string[] = [];

function loggedInDataHome(): string {
  const dir = mkdtempSync(join(tmpdir(), 'quota-pool-home-'));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'opencode'), { recursive: true });
  writeFileSync(join(dir, 'opencode', 'auth.json'), '{}');
  return dir;
}

function twoPools(dataHome: string) {
  return buildQuotaPoolRegistry([
    { id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', fallback: 'go-b' },
    { id: 'go-b', model: MODEL, dataHome },
  ]);
}

afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

describe('quota-pool-registry', () => {
  it('builds one router profile per pool, keyed by model and pool', () => {
    const { registry } = twoPools(loggedInDataHome());

    expect(registry.models).toEqual([
      { id: `${MODEL}@go-a`, quota_pool: 'go-a', fallback_target: `${MODEL}@go-b` },
      { id: `${MODEL}@go-b`, quota_pool: 'go-b', fallback_target: null },
    ]);
  });

  it('hands the decider a profile id it reroutes on', () => {
    const pools = twoPools(loggedInDataHome());
    const lineage = { label: 'seat', model: MODEL };

    expect(decideQuotaAction('quota', null, pools.registry, { nowMs: 0, modelId: pools.profileIdOf(lineage) }))
      .toMatchObject({ action: 'reroute', target: `${MODEL}@go-b` });
  });

  it('moves a lineage to the second account and swaps its grant for that account alone', () => {
    const dataHome = loggedInDataHome();
    const pools = twoPools(dataHome);
    const lineage: Record<string, unknown> = { label: 'seat', model: MODEL };

    expect(pools.grantFor(lineage)).toEqual({
      poolId: 'go-a', grantId: 'env:OPENCODE_API_KEY', envGrant: ['OPENCODE_API_KEY'], extraEnv: {},
    });
    const outcome = pools.rerouteLineage(lineage);

    expect(outcome).toMatchObject({ applied: true, fromPool: 'go-a', toPool: 'go-b', model: MODEL, grantId: 'data-home:go-b' });
    expect(lineage.quotaPool).toBe('go-b');
    // No credential key at all, so an inherited first-account key cannot ride along.
    expect(pools.grantFor(lineage)).toEqual({
      poolId: 'go-b', grantId: 'data-home:go-b', envGrant: [], extraEnv: { XDG_DATA_HOME: dataHome },
    });
  });

  it('reroutes a lineage once and names both pools when the second is spent too', () => {
    const pools = twoPools(loggedInDataHome());
    const lineage = { label: 'seat', model: MODEL };
    pools.rerouteLineage(lineage);

    expect(pools.rerouteLineage(lineage)).toEqual({
      applied: false,
      reason: 'quota pools go-a and go-b both exhausted; a lineage reroutes once',
    });
  });

  it('returns the router reason when no separate pool is configured', () => {
    const pools = buildQuotaPoolRegistry([{ id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY' }]);

    expect(pools.rerouteLineage({ label: 'seat', model: MODEL })).toEqual({
      applied: false,
      reason: `go-a pool exhausted, no separate-pool fallback configured for ${MODEL}@go-a`,
    });
  });

  it('refuses a fallback that would change the model', () => {
    const pools = buildQuotaPoolRegistry([
      { id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', fallback: 'other' },
      { id: 'other', model: 'openai/gpt-5.5', credentialEnv: 'OPENCODE_OTHER_KEY' },
    ]);

    expect(pools.rerouteLineage({ label: 'seat', model: MODEL }).reason).toMatch(/unapproved substitution rejected$/);
  });

  it('leaves a lineage outside every pool untouched', () => {
    const pools = buildQuotaPoolRegistry(undefined);
    const lineage = { label: 'seat', model: MODEL };

    expect(pools.registry.models).toEqual([]);
    expect(pools.grantFor(lineage)).toBeNull();
    expect(pools.rerouteLineage(lineage)).toEqual({ applied: false, reason: 'lineage sits in no quota pool' });
  });

  it.each([
    [[{ id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', dataHome: '/x' }], /go-a \(entry 0\): name exactly one of credentialEnv or dataHome/],
    [[{ id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', fallback: 'go-z' }], /fallback go-z is not a declared pool/],
    [[{ id: 'go-a', model: MODEL, credentialEnv: 'K_A' }, { id: 'go-a', model: MODEL, credentialEnv: 'K_B' }], /duplicate pool id/],
    [[
      { id: 'go-a', model: MODEL, credentialEnv: 'K_A', fallback: 'go-b' },
      { id: 'go-b', model: MODEL, credentialEnv: 'K_B', fallback: 'go-a' },
    ], /fallback graph cycle detected/],
  ])('refuses a malformed pool list at build time (%#)', (pools, message) => {
    expect(() => buildQuotaPoolRegistry(pools)).toThrow(message);
  });

  it('refuses a data home with no OpenCode login and says how to make one', () => {
    const empty = mkdtempSync(join(tmpdir(), 'quota-pool-empty-'));
    tempDirs.push(empty);

    expect(() => buildQuotaPoolRegistry([{ id: 'go-b', model: MODEL, dataHome: empty }]))
      .toThrow(`log in once with: XDG_DATA_HOME=${empty} opencode auth login`);
  });
});
