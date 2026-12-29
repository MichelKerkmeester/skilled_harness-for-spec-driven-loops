// ───────────────────────────────────────────────────────────────────
// MODULE: Setup Steps Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs in a temp state root with fake steps, so no step touches the
// host. The record's shape, its mode and its lock placement are proved here,
// and so is the rule that a run re-checks every step live instead of trusting
// what the record says about the host.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { setSecret } from '../lib/secrets.js';
import {
  BROWSER_HOST_STEP_ID,
  checkDocument,
  checkExit,
  checkSteps,
  HOST_STEP_IDS,
  hostCheckSteps,
  provenDetail,
  provenKinds,
  readSetupRecord,
  removalPlan,
  runSteps,
  SERVE_HOST_STEP_IDS,
  updateSetupScope,
} from '../lib/setup-steps.js';
import * as setupStepsModule from '../lib/setup-steps.js';
import { identityStatePaths, setupFile, setupLockFile } from '../lib/state-root.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BrowserFacts, CheckRow, HostProbes, SetupRecord, SetupStep, StepApply, StepCheck, StepState } from '../lib/setup-steps.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/widgets';

const SCOPE = 'channel:telegram';

/** The one clock every case runs with, so a record's stamps are comparable. */
function fixedNow(): Date {
  return new Date('2026-12-01T00:00:00.000Z');
}

/** The record as read, so a case never inlines the refusal check. */
function requireRecord(stateRoot: string): SetupRecord {
  const read = readSetupRecord(stateRoot, IDENTITY);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

/**
 * A step whose check and apply are scripted, so the order a run visits steps in
 * and the writes it makes are visible without touching the host. A check takes
 * the next scripted value, and the last one repeats when a step is checked again.
 */
function fakeStep(id: string, checks: StepCheck[], apply: StepApply, calls: string[]): SetupStep {
  return {
    id,
    commands: () => [`run ${id}`],
    check: async () => {
      calls.push(`check:${id}`);
      const next = checks.length > 1 ? checks.shift() : checks[0];
      if (next === undefined) throw new Error(`no-check:${id}`);
      return next;
    },
    apply: async () => {
      calls.push(`apply:${id}`);
      return apply;
    },
  };
}

/** The two steps a telegram setup starts with: the stored token and the channel entry that turns it on. */
function firstSteps(calls: string[]): SetupStep[] {
  return [
    fakeStep(
      'secret:telegram',
      [{ state: 'missing', detail: null }],
      { state: 'done', detail: 'stored telegram', undo: { kind: 'secret', name: 'telegram' } },
      calls,
    ),
    fakeStep('config', [{ state: 'done', detail: null }], { state: 'done', detail: null }, calls),
  ];
}

/** A --check row in the state a case needs, so the report's own rules are read without a step. */
function checkRow(id: string, state: StepState): CheckRow {
  return { id, state, by: null, detail: null, commands: [] };
}

describe('CS-02 the setup record and resume', () => {
  it('writes setup.json at 0600 in the identity folder, with its lock beside it and no value in it', async () => {
    const stateRoot = tempDir('bots-setup-');
    const PLANTED = 'planted-secret-value-7f3a';
    const calls: string[] = [];

    // The secret step really stores the value, so the record's own silence about it
    // is checked against a value the secrets folder does hold.
    const steps: SetupStep[] = [
      {
        id: 'secret:telegram',
        commands: () => ['run secret:telegram'],
        check: async () => {
          calls.push('check:secret:telegram');
          return { state: 'missing', detail: null };
        },
        apply: async () => {
          calls.push('apply:secret:telegram');
          const stored = setSecret({
            stateRoot,
            identity: IDENTITY,
            name: 'telegram',
            value: PLANTED,
            store: 'file',
            setBy: null,
            env: { PATH: '' },
          });
          expect(stored.ok).toBe(true);
          return { state: 'done', detail: 'stored telegram', undo: { kind: 'secret', name: 'telegram' } };
        },
      },
      fakeStep('config', [{ state: 'done', detail: null }], { state: 'done', detail: null }, calls),
    ];

    const outcome = await runSteps({ stateRoot, identity: IDENTITY, scope: SCOPE, steps, now: fixedNow });

    expect(outcome).toEqual({ kind: 'done' });
    expect(calls).toEqual(['check:secret:telegram', 'apply:secret:telegram', 'check:config']);

    const folder = identityStatePaths(stateRoot, IDENTITY).base;
    expect(dirname(setupFile(stateRoot, IDENTITY))).toBe(folder);
    expect(dirname(setupLockFile(stateRoot, IDENTITY))).toBe(folder);
    expect(basename(setupLockFile(stateRoot, IDENTITY))).toBe('setup.lock');
    expect(statSync(setupFile(stateRoot, IDENTITY)).mode & 0o777).toBe(0o600);
    expect(readFileSync(setupFile(stateRoot, IDENTITY), 'utf8')).not.toContain(PLANTED);
    const secrets = identityStatePaths(stateRoot, IDENTITY).secrets;
    const holding = readdirSync(secrets).filter((name) => readFileSync(join(secrets, name), 'utf8').includes(PLANTED));
    expect(holding).toContain('telegram.value');

    const record = requireRecord(stateRoot);
    expect(record.schemaVersion).toBe(1);
    expect(record.scopes[SCOPE]?.steps['secret:telegram']).toMatchObject({
      state: 'done',
      by: 'setup',
      undo: { kind: 'secret', name: 'telegram' },
    });
    expect(record.scopes[SCOPE]?.steps.config).toMatchObject({ state: 'done', by: 'found', undo: null });
  });

  it('resumes at the first step whose live check fails, even when the record says it was done', async () => {
    const stateRoot = tempDir('bots-setup-');

    const first: string[] = [];
    const stopped = await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      now: fixedNow,
      steps: [
        fakeStep(
          'secret:telegram',
          [{ state: 'missing', detail: null }],
          { state: 'done', detail: 'stored telegram', undo: { kind: 'secret', name: 'telegram' } },
          first,
        ),
        fakeStep('probe', [{ state: 'missing', detail: null }], { state: 'failed', detail: 'rejected' }, first),
      ],
    });
    expect(stopped).toEqual({ kind: 'failed', step: 'probe', detail: 'rejected' });
    expect(requireRecord(stateRoot).scopes[SCOPE]?.steps['secret:telegram']).toMatchObject({ state: 'done', by: 'setup' });

    const calls: string[] = [];
    const resumed = await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      now: fixedNow,
      steps: [
        fakeStep(
          'secret:telegram',
          [{ state: 'missing', detail: null }],
          { state: 'done', detail: 'stored telegram', undo: { kind: 'secret', name: 'telegram' } },
          calls,
        ),
        fakeStep('probe', [{ state: 'missing', detail: null }], { state: 'done', detail: null }, calls),
        fakeStep('link', [{ state: 'missing', detail: null }], { state: 'waiting', detail: 'setup-waiting' }, calls),
      ],
    });

    expect(calls).toEqual([
      'check:secret:telegram',
      'apply:secret:telegram',
      'check:probe',
      'apply:probe',
      'check:link',
      'apply:link',
    ]);
    expect(resumed).toEqual({ kind: 'waiting', step: 'link', detail: 'setup-waiting' });
    expect(requireRecord(stateRoot).scopes[SCOPE]?.steps.link).toMatchObject({ state: 'manual' });
  });

  it('stops at the first step that waits and never checks a later step', async () => {
    const stateRoot = tempDir('bots-setup-');
    const calls: string[] = [];

    const outcome = await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      now: fixedNow,
      steps: [
        fakeStep('A', [{ state: 'done', detail: null }], { state: 'done', detail: null }, calls),
        fakeStep('B', [{ state: 'missing', detail: null }], { state: 'waiting', detail: 'setup-waiting' }, calls),
        fakeStep('C', [{ state: 'missing', detail: null }], { state: 'done', detail: null }, calls),
      ],
    });

    expect(outcome).toEqual({ kind: 'waiting', step: 'B', detail: 'setup-waiting' });
    expect(calls).toEqual(['check:A', 'check:B', 'apply:B']);
    expect(calls).not.toContain('check:C');
  });

  it('keeps setup as the author of a step a later check finds done', async () => {
    const stateRoot = tempDir('bots-setup-');
    const undo = { kind: 'job', id: 'listen:telegram' } as const;

    const first: string[] = [];
    await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      now: fixedNow,
      steps: [fakeStep('job:listen:telegram', [{ state: 'missing', detail: null }], { state: 'done', detail: null, undo }, first)],
    });

    const second: string[] = [];
    const outcome = await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      now: fixedNow,
      steps: [fakeStep('job:listen:telegram', [{ state: 'done', detail: null }], { state: 'done', detail: null }, second)],
    });

    expect(outcome).toEqual({ kind: 'done' });
    expect(second).toEqual(['check:job:listen:telegram']);

    const scoped = requireRecord(stateRoot).scopes[SCOPE];
    if (scoped === undefined) throw new Error('setup-scope-missing');
    expect(scoped.steps['job:listen:telegram']).toMatchObject({ state: 'done', by: 'setup', undo });
    expect(removalPlan(scoped, ['job:listen:telegram'])).toEqual([{ id: 'job:listen:telegram', undo }]);
  });

  it('checks without applying or writing', async () => {
    const stateRoot = tempDir('bots-setup-');
    const setup: string[] = [];
    await runSteps({ stateRoot, identity: IDENTITY, scope: SCOPE, steps: firstSteps(setup), now: fixedNow });

    const path = setupFile(stateRoot, IDENTITY);
    const before = readFileSync(path, 'utf8');

    const calls: string[] = [];
    const checked = await checkSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      steps: [
        fakeStep('secret:telegram', [{ state: 'missing', detail: null }], { state: 'done', detail: null }, calls),
        fakeStep('config', [{ state: 'done', detail: null }], { state: 'done', detail: null }, calls),
      ],
    });
    if (!checked.ok) throw new Error(checked.reason);
    const rows = checked.value;

    expect(calls.filter((call) => call.startsWith('apply:'))).toEqual([]);
    expect(readFileSync(path, 'utf8')).toBe(before);
    expect(rows[0]).toMatchObject({ id: 'secret:telegram', state: 'missing', by: 'setup', commands: ['run secret:telegram'] });
    expect(rows[1]).toMatchObject({ id: 'config', state: 'done', by: 'found', commands: [] });
    expect(checkDocument(SCOPE, rows, 'bots setup channel telegram').next).toBe('bots setup channel telegram');
    expect(checkExit(rows)).toBe(1);
  });

  it('exits 0 and names no next step once every row is done or skipped', () => {
    const settled: CheckRow[] = [checkRow('secret:telegram', 'done'), checkRow('config', 'skipped')];

    expect(checkExit(settled)).toBe(0);
    expect(checkDocument(SCOPE, settled, 'x').next).toBeNull();

    // One unsettled row is enough to fail the report and to name the next command.
    const pending: CheckRow[] = [checkRow('secret:telegram', 'done'), checkRow('config', 'missing')];

    expect(checkExit(pending)).toBe(1);
    expect(checkDocument(SCOPE, pending, 'x').next).toBe('x');
  });

  it('refuses a malformed record and runs no step', async () => {
    const stateRoot = tempDir('bots-setup-');
    const path = setupFile(stateRoot, IDENTITY);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, 'not json');

    expect(readSetupRecord(stateRoot, IDENTITY)).toMatchObject({ ok: false, reason: 'setup-record-malformed' });

    const calls: string[] = [];
    const outcome = await runSteps({ stateRoot, identity: IDENTITY, scope: SCOPE, steps: firstSteps(calls), now: fixedNow });

    expect(outcome).toEqual({ kind: 'failed', step: 'secret:telegram', detail: 'setup-record-malformed' });
    expect(calls).toEqual([]);

    // A record of another schema version is refused too, so an older shape is never read as this one.
    writeFileSync(path, '{"schemaVersion":2,"scopes":{}}');
    expect(readSetupRecord(stateRoot, IDENTITY)).toEqual({ ok: false, reason: 'setup-record-malformed', detail: path });

    const laterCalls: string[] = [];
    const refused = await runSteps({
      stateRoot,
      identity: IDENTITY,
      scope: SCOPE,
      steps: firstSteps(laterCalls),
      now: fixedNow,
    });

    expect(refused).toEqual({ kind: 'failed', step: 'secret:telegram', detail: 'setup-record-malformed' });
    expect(laterCalls).toEqual([]);
  });

  it.each([
    '{"schemaVersion":1,"scopes":{"first-run":{}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"state":null}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"state":{"files":"x"}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"state":{"files":[{"path":1,"sha256":"a"}]}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":"job"}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":{"id":"drain"}}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":{"kind":"job"}}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":{"kind":"link"}}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":{"kind":"secret"}}}}}}',
    '{"schemaVersion":1,"scopes":{"first-run":{"steps":{"job:drain":{"state":"done","by":"setup","at":"x","detail":null,"undo":{"kind":"brew","tool":""}}}}}}',
  ])('refuses an inner shape it cannot read as malformed: %s', (text) => {
    const stateRoot = tempDir('bots-setup-');
    const path = setupFile(stateRoot, IDENTITY);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);

    expect(readSetupRecord(stateRoot, IDENTITY)).toEqual({ ok: false, reason: 'setup-record-malformed', detail: path });
  });

  it(
    'refuses with setup-busy while another setup holds the lock, and writes nothing',
    () => {
      const stateRoot = tempDir('bots-setup-');
      const lockFile = setupLockFile(stateRoot, IDENTITY);
      mkdirSync(dirname(lockFile), { recursive: true });
      writeFileSync(lockFile, JSON.stringify({ pid: process.pid, nonce: 'held', createdAt: new Date().toISOString() }));

      const written = updateSetupScope(stateRoot, IDENTITY, SCOPE, () => ({
        startedAt: 'x',
        updatedAt: 'x',
        steps: {},
      }));

      expect(written).toMatchObject({ ok: false, reason: 'setup-busy' });
      expect(existsSync(setupFile(stateRoot, IDENTITY))).toBe(false);
    },
    20_000,
  );
});

describe('executor login proof helpers', () => {
  it('round-trips the proven kinds detail and reads other details as none', () => {
    const kinds = ['cli-claude-code', 'cli-codex'];
    expect(provenKinds(provenDetail(kinds))).toEqual(kinds);
    expect(provenDetail(provenKinds(provenDetail(kinds)))).toBe(provenDetail(kinds));
    expect(provenKinds('not proven: cli-codex')).toEqual([]);
    expect(provenKinds('proven for ')).toEqual([]);
    expect(provenKinds(null)).toEqual([]);
    expect(provenKinds(undefined)).toEqual([]);
  });

  it('keeps the proven kinds readable when the detail carries a tool version per kind', () => {
    const kinds = ['cli-claude-code', 'cli-codex'];
    const versions = { 'cli-claude-code': '2.1.358', 'cli-codex': '0.180.0' };
    expect(provenDetail(kinds, versions)).toBe('proven for cli-claude-code@2.1.358, cli-codex@0.180.0');
    expect(provenKinds(provenDetail(kinds, versions))).toEqual(kinds);
    expect(provenKinds('proven for cli-codex@1.2.3')).toEqual(['cli-codex']);
  });

  it('keeps versions apart that differ only in a separator or a later line', () => {
    const detail = (version: string): string => provenDetail(['cli-codex'], { 'cli-codex': version });
    expect(detail('1.2.3')).toBe('proven for cli-codex@1.2.3');
    expect(detail('1 0')).not.toBe(detail('1-0'));
    expect(detail('a@b')).not.toBe(detail('a-b'));
    expect(detail('a,b')).not.toBe(detail('a-b'));
    expect(detail('a%b')).not.toBe(detail('a b'));
    expect(detail('1.0\nfoo')).not.toBe(detail('1.0\nbar'));
    expect(provenKinds(detail('a@b'))).toEqual(['cli-codex']);
    expect(provenKinds(detail('1.0\nfoo'))).toEqual(['cli-codex']);
  });

  it('reads the kinds proven at the present versions', () => {
    const atPresent = (setupStepsModule as unknown as Record<string, unknown>)['provenKindsAtVersions'];
    expect(typeof atPresent).toBe('function');
    const provenKindsAtVersions = atPresent as (detail: string | null | undefined, versions?: Readonly<Record<string, string | null | undefined>>) => string[];
    const kinds = ['cli-claude-code', 'cli-codex'];
    const detail = provenDetail(kinds, { 'cli-claude-code': '2.1.358', 'cli-codex': '0.180.0' });
    expect(provenKindsAtVersions(detail, { 'cli-claude-code': '2.1.358', 'cli-codex': '0.180.0' })).toEqual(kinds);
    expect(provenKindsAtVersions(detail, { 'cli-claude-code': '2.1.358', 'cli-codex': '0.181.0' })).toEqual(['cli-claude-code']);
    expect(provenKindsAtVersions(detail, { 'cli-claude-code': null, 'cli-codex': '0.180.0' })).toEqual(['cli-codex']);
    expect(provenKindsAtVersions(detail, {})).toEqual([]);
    expect(provenKindsAtVersions(provenDetail(['cli-codex'], { 'cli-codex': null }), { 'cli-codex': null })).toEqual(['cli-codex']);
    expect(provenKindsAtVersions('proven for cli-codex', { 'cli-codex': '0.180.0' })).toEqual([]);
    expect(provenKindsAtVersions('proven for cli-codex')).toEqual(['cli-codex']);
    expect(provenKindsAtVersions(null, { 'cli-codex': '0.180.0' })).toEqual([]);
    expect(provenKindsAtVersions('not proven: cli-codex', { 'cli-codex': '0.180.0' })).toEqual([]);
  });
});

/** The browser facts of a host that can run the browser a bot asked for. */
const READY_BROWSER_FACTS: BrowserFacts = {
  platform: 'linux',
  egressEnforced: true,
  bubblewrap: true,
  userNamespace: true,
  chromium: true,
  agentBrowser: true,
  flock: true,
  startScript: true,
  forwardScript: true,
  chromiumHiddenBy: null,
};

/** Host reads that answer nothing a case does not name so no real host is touched. */
function hostProbes(overrides: Partial<HostProbes> = {}): HostProbes {
  return {
    user: 'ada',
    stateRoot: '/home/ada/state',
    loginctl: () => ({ status: 0, stdout: 'Linger=yes\n', stderr: '' }),
    mounts: () => '/dev/sda1 / ext4 rw 0 0\n',
    realPath: (path) => path,
    isContainer: () => false,
    sockets: () => '',
    ports: [],
    unitEnvironment: () => ({}),
    meteredKeys: [],
    meteredChosen: () => false,
    ...overrides,
  };
}

/** The host steps for one set of browser facts so the browser row is read through the same probe a caller passes. */
function browserSteps(facts: BrowserFacts | null): SetupStep[] {
  return hostCheckSteps(hostProbes({ browser: () => facts }));
}

describe('the browser host row', () => {
  it('host:browser stays out when no probe reports a bot that asks for the browser', () => {
    expect(hostCheckSteps(hostProbes()).map((step) => step.id)).toEqual([...HOST_STEP_IDS]);
    expect(browserSteps(null).map((step) => step.id)).toEqual([...HOST_STEP_IDS]);
    expect(BROWSER_HOST_STEP_ID).toBe('host:browser');
  });

  it('host:browser follows the host group and passes on a host that has everything', async () => {
    const steps = browserSteps(READY_BROWSER_FACTS);
    expect(steps.map((step) => step.id)).toEqual([...HOST_STEP_IDS, BROWSER_HOST_STEP_ID]);
    const row = steps.at(-1);
    if (row === undefined) throw new Error('browser-row-missing');
    expect(await row.check()).toEqual({ state: 'done', detail: 'on Linux with egress enforced and the browser tools installed' });
    expect(await row.apply()).toMatchObject({ state: 'done' });
    expect(row.commands()).toEqual([]);
  });

  it('host:browser still passes without flock and says a browser killed hard can block its profile', async () => {
    const row = browserSteps({ ...READY_BROWSER_FACTS, flock: false }).at(-1);
    if (row === undefined) throw new Error('browser-row-missing');
    const checked = await row.check();
    expect(checked.state).toBe('done');
    expect(checked.detail).toContain('no flock program was found');
    expect(checked.detail).toContain('a browser killed hard can block its profile');
    expect(row.commands()).toEqual([]);
  });

  it('host:browser follows the serve host group as well', () => {
    const steps = hostCheckSteps(hostProbes({
      browser: () => READY_BROWSER_FACTS,
      scheduler: 'serve',
      serveCheck: () => ({ ok: true, detail: 'bots host serve is running (pid 42, zone UTC)' }),
    }));
    expect(steps.map((step) => step.id)).toEqual([...SERVE_HOST_STEP_IDS, BROWSER_HOST_STEP_ID]);
  });

  it('host:browser names each missing setting with what fixes it', async () => {
    const cases: Array<{ name: string; facts: BrowserFacts; detail: string; fix: string }> = [
      {
        name: 'egress off',
        facts: { ...READY_BROWSER_FACTS, egressEnforced: false },
        detail: 'egress.enforce is off in bots/config.json',
        fix: 'set egress.enforce to true in bots/config.json',
      },
      {
        name: 'not Linux',
        facts: { ...READY_BROWSER_FACTS, platform: 'darwin' },
        detail: 'darwin',
        fix: 'run this bot on a Linux host',
      },
      {
        name: 'no bubblewrap',
        facts: { ...READY_BROWSER_FACTS, bubblewrap: false },
        detail: 'bubblewrap is not installed',
        fix: 'install bubblewrap',
      },
      {
        name: 'no user namespace for a normal user',
        facts: { ...READY_BROWSER_FACTS, userNamespace: false },
        detail: 'no user namespace works for a normal user',
        fix: 'allow unprivileged user namespaces for normal users',
      },
      {
        name: 'no Chromium',
        facts: { ...READY_BROWSER_FACTS, chromium: false },
        detail: 'no Chromium is installed',
        fix: 'install Chromium',
      },
      {
        name: 'no agent-browser',
        facts: { ...READY_BROWSER_FACTS, agentBrowser: false },
        detail: 'agent-browser is not installed',
        fix: 'install agent-browser',
      },
      {
        name: 'no Chromium start script',
        facts: { ...READY_BROWSER_FACTS, startScript: false },
        detail: 'the Chromium start script is not installed',
        fix: 'install the Chromium start script',
      },
      {
        name: 'Chromium in a folder a run covers',
        facts: { ...READY_BROWSER_FACTS, chromiumHiddenBy: '/home/ada' },
        detail: 'Chromium stands under /home/ada',
        fix: 'install Chromium outside your home folder',
      },
      {
        name: 'no forwarder',
        facts: { ...READY_BROWSER_FACTS, forwardScript: false },
        detail: 'forward.mjs is missing',
        fix: 'restore backend/browser/forward.mjs',
      },
    ];
    for (const item of cases) {
      const row = browserSteps(item.facts).at(-1);
      if (row === undefined) throw new Error(`browser-row-missing:${item.name}`);
      expect(row.id, item.name).toBe(BROWSER_HOST_STEP_ID);
      const checked = await row.check();
      expect(checked.state, item.name).toBe('failed');
      expect(checked.detail, item.name).toContain(item.detail);
      expect(checked.detail, item.name).toContain(`fix: ${item.fix}`);
      expect(row.commands(), item.name).toEqual([]);
      expect(await row.apply()).toEqual({ state: 'manual', detail: checked.detail });
    }
  });

  it('host:browser reads the probe again at check time so a bot that stopped asking passes', async () => {
    let current: BrowserFacts | null = READY_BROWSER_FACTS;
    const steps = hostCheckSteps(hostProbes({ browser: () => current }));
    const row = steps.at(-1);
    if (row === undefined) throw new Error('browser-row-missing');
    current = null;
    expect(await row.check()).toEqual({ state: 'done', detail: 'no bot asks for the browser' });
  });

  it('host:browser fails alone when its read throws', async () => {
    const steps = hostCheckSteps(hostProbes({ browser: () => { throw new Error('bot scan failed'); } }));
    expect(steps.map((step) => step.id)).toEqual([...HOST_STEP_IDS, BROWSER_HOST_STEP_ID]);
    expect(await steps.at(-1)?.check()).toMatchObject({ state: 'failed', detail: expect.stringContaining('bot scan failed') });
    expect(await steps[0]?.check()).toMatchObject({ state: 'done' });
  });

  it('host:browser fails the host check report while a setting is missing', async () => {
    const checked = await checkSteps({
      stateRoot: tempDir('bots-state-'),
      identity: IDENTITY,
      scope: 'host',
      steps: browserSteps({ ...READY_BROWSER_FACTS, bubblewrap: false }),
    });
    if (!checked.ok) throw new Error(checked.reason);
    const row = checked.value.find((entry) => entry.id === BROWSER_HOST_STEP_ID);
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('fix: install bubblewrap');
    expect(checkExit(checked.value)).toBe(1);
  });
});
