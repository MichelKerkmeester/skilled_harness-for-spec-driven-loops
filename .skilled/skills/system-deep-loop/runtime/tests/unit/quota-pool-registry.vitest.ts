// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Pool Registry Unit Tests
// ───────────────────────────────────────────────────────────────────

import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const { buildQuotaPoolRegistry, resolveQuotaPoolsSource } = requireCjs('../../scripts/lib/quota-pool-registry.cjs');
const { DatabaseSync } = requireCjs('node:sqlite');
const { decideQuotaAction } = requireCjs('../../scripts/lib/quota-recovery.cjs');
const { createQuotaAccountState } = requireCjs('../../scripts/lib/quota-account-state.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';
const tempDirs: string[] = [];

function loggedInDataHome(): string {
  const dir = mkdtempSync(join(tmpdir(), 'quota-pool-home-'));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'opencode'), { recursive: true });
  writeFileSync(join(dir, 'opencode', 'auth.json'), '{}');
  return dir;
}

// OpenCode 2 keeps a login as a row in opencode.db, not in auth.json.
function dbDataHome(credentialRows: number): string {
  const dir = mkdtempSync(join(tmpdir(), 'quota-pool-db-home-'));
  tempDirs.push(dir);
  mkdirSync(join(dir, 'opencode'), { recursive: true });
  const db = new DatabaseSync(join(dir, 'opencode', 'opencode.db'));
  db.exec('CREATE TABLE credential (id text PRIMARY KEY, integration_id text, label text NOT NULL, value text NOT NULL)');
  for (let i = 0; i < credentialRows; i += 1) {
    db.prepare('INSERT INTO credential VALUES (?, ?, ?, ?)').run(`cred_${i}`, 'opencode', 'Default', '{}');
  }
  db.close();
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
    [[{ id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', dataHome: '/x' }], /go-a \(entry 0\): name exactly one of credentialEnv, dataHome or vibeHome/],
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
      .toThrow(`log in once with: XDG_DATA_HOME=${empty} opencode --standalone auth login`);
  });

  it('accepts a data home whose login is a credential row in opencode.db', () => {
    const pools = buildQuotaPoolRegistry([{ id: 'go-b', model: MODEL, dataHome: dbDataHome(1) }]);

    expect(pools.pools.map((pool: { id: string }) => pool.id)).toEqual(['go-b']);
  });

  it('waits out a brief lock on opencode.db instead of reading it as no login', async () => {
    const home = dbDataHome(1);
    const dbPath = join(home, 'opencode', 'opencode.db');
    const marker = join(home, 'locked');
    const holder = spawn(process.execPath, ['-e', `
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(${JSON.stringify(dbPath)});
      db.exec('BEGIN EXCLUSIVE');
      require('node:fs').writeFileSync(${JSON.stringify(marker)}, '');
      setTimeout(() => { db.exec('COMMIT'); db.close(); }, 400);
    `]);
    const exited = new Promise((resolve) => holder.on('exit', resolve));
    while (!existsSync(marker)) await new Promise((resolve) => setTimeout(resolve, 10));

    const pools = buildQuotaPoolRegistry([{ id: 'go-b', model: MODEL, dataHome: home }]);
    await exited;

    expect(pools.pools.map((pool: { id: string }) => pool.id)).toEqual(['go-b']);
  });

  it('refuses a data home whose opencode.db holds no credential', () => {
    expect(() => buildQuotaPoolRegistry([{ id: 'go-b', model: MODEL, dataHome: dbDataHome(0) }]))
      .toThrow(/go-b \(entry 0\): dataHome has no OpenCode login/);
  });

  it('leaves a pi lineage out of a pool whose data home holds no pi agent key', () => {
    const pools = twoPools(loggedInDataHome());

    expect(pools.grantFor({ label: 'pi-seat', kind: 'cli-pi', model: MODEL })).toBeNull();
    expect(pools.grantFor({ label: 'oc-seat', kind: 'cli-opencode', model: MODEL })).toMatchObject({ poolId: 'go-a' });
  });

  it('starts a lineage on the next account when the first is known to be exhausted', () => {
    const homeA = loggedInDataHome();
    const homeB = loggedInDataHome();
    const accountState = createQuotaAccountState({ filePath: null });
    const pools = buildQuotaPoolRegistry([
      { id: 'go-a', model: MODEL, dataHome: homeA, fallback: 'go-b' },
      { id: 'go-b', model: MODEL, dataHome: homeB },
    ], { accountState });

    pools.markPoolExhausted(pools.pools[0], Date.now() + 60_000);

    expect(pools.poolForLineage({ label: 'seat', model: MODEL }).id).toBe('go-b');
    expect(pools.grantFor({ label: 'seat', model: MODEL })).toMatchObject({ extraEnv: { XDG_DATA_HOME: homeB } });
  });

  it('refuses a reroute onto an account already known to be exhausted', () => {
    const homeB = loggedInDataHome();
    const pools = buildQuotaPoolRegistry([
      { id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY', fallback: 'go-b' },
      { id: 'go-b', model: MODEL, dataHome: homeB },
    ]);
    pools.markPoolExhausted(pools.pools[1], Date.now() + 60_000);
    const lineage = { label: 'seat', model: MODEL, quotaPool: 'go-a' };

    expect(pools.rerouteLineage(lineage)).toMatchObject({ applied: false });
    expect(lineage.quotaPool).toBe('go-a');
  });

  it('serves a pi lineage from the pi agent folder in the data home, linking the operator\'s other pi files', () => {
    const home = loggedInDataHome();
    mkdirSync(join(home, 'pi-agent'), { recursive: true });
    writeFileSync(join(home, 'pi-agent', 'auth.json'), '{}');
    const piSource = mkdtempSync(join(tmpdir(), 'quota-pool-pi-source-'));
    tempDirs.push(piSource);
    writeFileSync(join(piSource, 'models.json'), '{}');
    writeFileSync(join(piSource, 'auth.json'), '{"other":"account"}');
    const pools = buildQuotaPoolRegistry([{ id: 'go-a', model: MODEL, dataHome: home }], { piSourceDir: piSource });

    expect(pools.grantFor({ label: 'pi-seat', kind: 'cli-pi', model: MODEL })).toEqual({
      poolId: 'go-a', grantId: 'pi-agent:go-a', envGrant: [], extraEnv: { PI_CODING_AGENT_DIR: join(home, 'pi-agent') },
    });
    expect(lstatSync(join(home, 'pi-agent', 'models.json')).isSymbolicLink()).toBe(true);
    // The account's own key stays; the operator's key file is never linked over it.
    expect(lstatSync(join(home, 'pi-agent', 'auth.json')).isSymbolicLink()).toBe(false);
    expect(existsSync(join(home, 'pi-agent', 'auth.json'))).toBe(true);
  });
});

function signedInVibeHome(signedIn = true): string {
  const dir = mkdtempSync(join(tmpdir(), 'quota-pool-vibe-home-'));
  tempDirs.push(dir);
  if (signedIn) writeFileSync(join(dir, 'oidc_tokens.json'), '{}');
  return dir;
}

describe('quota-pool-registry vibe accounts', () => {
  it('serves a vibe lineage only from vibe homes and never an opencode or pi lineage from one', () => {
    const homeA = signedInVibeHome();
    const homeB = signedInVibeHome();
    const pools = buildQuotaPoolRegistry([
      { id: 'vibe-a', model: 'deepseek-flash', vibeHome: homeA, fallback: 'vibe-b' },
      { id: 'vibe-b', model: 'deepseek-flash', vibeHome: homeB },
      { id: 'go-a', model: 'deepseek-flash', dataHome: loggedInDataHome() },
    ]);

    expect(pools.poolsForModel('deepseek-flash', 'cli-mistral-vibe').map((pool: { id: string }) => pool.id)).toEqual(['vibe-a', 'vibe-b']);
    expect(pools.poolsForModel('deepseek-flash').map((pool: { id: string }) => pool.id)).toEqual(['go-a']);
    expect(pools.poolsForModel('deepseek-flash', 'cli-pi')).toEqual([]);

    const lineage: Record<string, unknown> = { label: 'v1', kind: 'cli-mistral-vibe', model: 'deepseek-flash' };
    expect(pools.grantFor(lineage)).toEqual({
      poolId: 'vibe-a',
      grantId: 'vibe-home:vibe-a',
      envGrant: [],
      extraEnv: { VIBE_TOKEN_STORE: 'file', VIBE_TEST_DISABLE_KEYRING: '1', VIBE_CLI_OIDC_ENABLED: '1' },
      vibeHome: homeA,
    });
    expect(pools.grantKeysFor(lineage)).toEqual([]);

    const moved = pools.rerouteLineage(lineage);
    expect(moved).toMatchObject({ applied: true, fromPool: 'vibe-a', toPool: 'vibe-b', grantId: 'vibe-home:vibe-b' });
    expect(pools.grantFor(lineage).vibeHome).toBe(homeB);
  });

  it('refuses a vibe home with no sign-in and prints the sign-in command', () => {
    const home = signedInVibeHome(false);
    expect(() => buildQuotaPoolRegistry([{ id: 'vibe-a', model: 'deepseek-flash', vibeHome: home }]))
      .toThrow(`env -u MISTRAL_API_KEY VIBE_TOKEN_STORE=file VIBE_TEST_DISABLE_KEYRING=1 VIBE_CLI_OIDC_ENABLED=1 VIBE_HOME=${home} vibe`);
  });

  it('refuses a pool naming a vibe home beside another credential source', () => {
    expect(() => buildQuotaPoolRegistry([
      { id: 'mixed', model: 'deepseek-flash', vibeHome: signedInVibeHome(), credentialEnv: 'MISTRAL_API_KEY' },
    ])).toThrow(/exactly one of credentialEnv, dataHome or vibeHome/);
  });
});

describe('resolveQuotaPoolsSource', () => {
  function homeWithPoolsFile(contents: string): string {
    const home = mkdtempSync(join(tmpdir(), 'quota-pool-file-home-'));
    tempDirs.push(home);
    const dir = join(home, '.local', 'share', 'opencode-pools');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'quota-pools.json'), contents);
    return home;
  }
  const filePools = [{ id: 'go-a', model: MODEL, credentialEnv: 'OPENCODE_API_KEY' }];

  it('reads the default pools file when the config names no quotaPools', () => {
    const home = homeWithPoolsFile(JSON.stringify({ quotaPools: filePools }));

    expect(resolveQuotaPoolsSource({ executors: [] }, { HOME: home })).toEqual({
      pools: filePools,
      source: join(home, '.local', 'share', 'opencode-pools', 'quota-pools.json'),
    });
  });

  it('keeps the config\'s own quotaPools, even an empty list, over the file', () => {
    const home = homeWithPoolsFile(JSON.stringify(filePools));

    expect(resolveQuotaPoolsSource({ quotaPools: [] }, { HOME: home })).toEqual({ pools: [], source: 'config' });
  });

  it('turns the default off with an empty override', () => {
    const home = homeWithPoolsFile(JSON.stringify(filePools));

    expect(resolveQuotaPoolsSource({}, { HOME: home, DEEP_LOOP_QUOTA_POOLS_FILE: '' })).toEqual({ pools: null, source: null });
  });

  it('names the file when it is not valid JSON', () => {
    const home = homeWithPoolsFile('{ not json');

    expect(() => resolveQuotaPoolsSource({}, { HOME: home })).toThrow(/quotaPools file .*quota-pools\.json is not valid JSON/);
  });
});
