// ───────────────────────────────────────────────────────────────────
// MODULE: Host Deploy Tests
// ───────────────────────────────────────────────────────────────────
//
// The host role and the deploy routine live under the user-level state
// root, never in a checkout. Every case builds a temp world with a fake
// scheduler and the stub executor, so no real host, schedule or executor
// is touched.

import { execFileSync, spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { adapterFor } from '../lib/event-adapters.js';
import { handleIntakeEvent } from '../lib/event-intake.js';
import { listDriftedBots, redeploy } from '../lib/host-deploy.js';
import { enableSchedule, installSchedule, readDrainBackoff, readInstallRecord } from '../lib/installer.js';
import { FULL_ACCESS_ENV } from '../lib/plist-render.js';
import { drainQueue } from '../lib/request-drain.js';
import { claimRequest, enqueueFromCheckout, listInbox, queueFolders } from '../lib/request-queue.js';
import { runBot } from '../lib/runner.js';
import { drainBackoffFile, hostFile, identityStatePaths, installFile, readHost, setHostRole, writeHost } from '../lib/state-root.js';
import { approveBots, botWorld, BOTS_CLI, commitAll, IDENTITY, runCli, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, writeConfig } from './support.js';

import type { CommandResult, InstallerSeams, InstallInput } from '../lib/installer.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const DOMAIN = 'gui/501';
const INTERCEPT = resolve(import.meta.dirname, 'fixtures', 'launchctl-intercept.cjs');

/** An in-memory scheduler that records calls and never reaches launchd. */
class FakeScheduler {
  loaded = new Set<string>();
  disabled = new Map<string, boolean>();
  calls: string[][] = [];
  failures = new Map<string, number>();

  launchctl = (args: string[]): CommandResult => {
    this.calls.push(['launchctl', ...args]);
    const [verb = '', target = '', path = ''] = args;
    const forced = this.failures.get(verb);
    if (forced !== undefined) return { status: forced, stdout: '', stderr: `forced ${verb} failure` };
    const label = target.split('/').slice(2).join('/');
    switch (verb) {
      case 'print-disabled': {
        const lines = [...this.disabled].map(([name, off]) => `\t"${name}" => ${off ? 'disabled' : 'enabled'}`);
        return { status: 0, stdout: `disabled services = {\n${lines.join('\n')}\n}\n`, stderr: '' };
      }
      case 'print':
        return this.loaded.has(label) ? { status: 0, stdout: `${label} = { state = waiting }`, stderr: '' } : { status: 113, stdout: '', stderr: 'Could not find service' };
      case 'bootout':
        if (!this.loaded.delete(label)) return { status: 3, stdout: '', stderr: 'No such process' };
        return { status: 0, stdout: '', stderr: '' };
      case 'bootstrap': {
        const name = path.split('/').at(-1)?.replace(/\.plist$/, '') ?? '';
        if (this.disabled.get(name) === true) return { status: 5, stdout: '', stderr: 'Bootstrap failed: 5: Input/output error' };
        this.loaded.add(name);
        return { status: 0, stdout: '', stderr: '' };
      }
      case 'enable':
        this.disabled.set(label, false);
        return { status: 0, stdout: '', stderr: '' };
      case 'disable':
        this.disabled.set(label, true);
        return { status: 0, stdout: '', stderr: '' };
      default:
        return { status: 64, stdout: '', stderr: `unknown verb ${verb}` };
    }
  };
}

/** A folder holding `.skilled/bin/bots.cjs` and an installed runtime, as a real tree would. */
function addRunnerTree(root: string): void {
  mkdirSync(join(root, '.skilled', 'bin'), { recursive: true });
  writeFileSync(join(root, '.skilled', 'bin', 'bots.cjs'), '// stand-in runner\n');
  const tsx = join(root, '.skilled', 'skills', 'system-skilled-bots', 'runtime', 'node_modules', 'tsx');
  mkdirSync(tsx, { recursive: true });
  writeFileSync(join(tsx, 'package.json'), '{}');
}

function cronBot(id: string, skill?: string): string {
  return [
    '---',
    `id: ${id}`,
    'trigger: {kind: cron, expression: "*/15 * * * *"}',
    ...(skill === undefined ? [] : [`skills: [${skill}]`]),
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    '---',
    `Do the ${id} work.`,
    '',
  ].join('\n');
}

interface HostWorld {
  world: BotWorld;
  seams: Partial<InstallerSeams>;
  scheduler: FakeScheduler;
}

function plutilSeam(): InstallerSeams['plutil'] {
  return (args) => {
    const run = spawnSync('/usr/bin/plutil', args, { encoding: 'utf8' });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
  };
}

function hostWorld(bots: Array<{ id: string; skill?: string }>, skillBody = 'Read the digest.\n'): HostWorld {
  const world = botWorld();
  addRunnerTree(world.checkoutRoot);
  const skillDir = join(world.skilledTree, '.skilled', 'skills', 'digest');
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(join(skillDir, 'SKILL.md'), skillBody);
  for (const bot of bots) writeBot(world, bot.id, cronBot(bot.id, bot.skill));
  commitAll(world.checkoutRoot);
  const scheduler = new FakeScheduler();
  const seams: Partial<InstallerSeams> = {
    agentsDir: tempDir('bots-agents-'),
    accountHome: world.home,
    domain: DOMAIN,
    launchctl: scheduler.launchctl,
    plutil: plutilSeam(),
    checker: () => ({ exitCode: 0, lines: [] }),
  };
  return { world, seams, scheduler };
}

function installBot(host: HostWorld, botId: string, extra: Partial<InstallInput> = {}): void {
  const result = installSchedule({
    checkoutRoot: host.world.checkoutRoot,
    skilledTree: host.world.skilledTree,
    botId,
    env: host.world.env,
    seams: host.seams,
    ...extra,
  });
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
}

function spawnCli(world: BotWorld, args: string[], extraEnv: NodeJS.ProcessEnv = {}) {
  return spawnSync(process.execPath, [BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
    cwd: world.checkoutRoot,
    env: { ...world.env, ...extraEnv },
    encoding: 'utf8',
    timeout: 60_000,
  });
}

/** Run the CLI with the scheduler and account home intercepted, so no real host is touched. */
function spawnCliIntercepted(world: BotWorld, args: string[], extraEnv: NodeJS.ProcessEnv = {}) {
  const log = join(tempDir('bots-launchctl-log-'), 'calls.jsonl');
  const run = spawnSync(process.execPath, ['--require', INTERCEPT, BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
    cwd: world.checkoutRoot,
    env: { ...world.env, BOTS_TEST_LAUNCHCTL_LOG: log, BOTS_TEST_ACCOUNT_HOME: world.home, ...extraEnv },
    encoding: 'utf8',
    timeout: 60_000,
  });
  const calls = existsSync(log)
    ? readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line) as string[])
    : [];
  return { ...run, calls };
}

/** Every lease file or sidecar under a world's state root, if the folder exists yet. */
function leaseEntries(world: BotWorld): string[] {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  return existsSync(leases) ? readdirSync(leases) : [];
}

/** The changed-and-drifted fixture world used by the listing and reinstall cases. */
function driftWorld(): HostWorld {
  const host = hostWorld([{ id: 'clean-bot' }, { id: 'def-bot' }, { id: 'skill-bot', skill: 'digest' }]);
  for (const id of ['clean-bot', 'def-bot', 'skill-bot']) installBot(host, id);
  writeFileSync(join(host.world.checkoutRoot, 'bots', 'def-bot', 'BOT.md'), cronBot('def-bot').replace('Do the def-bot work.', 'Do the def-bot work after the pull.'));
  writeFileSync(join(host.world.skilledTree, '.skilled', 'skills', 'digest', 'SKILL.md'), 'Read the digest, then summarize it.\n');
  return host;
}

// ───────────────────────────────────────────────────────────────────
// HOST FILE
// ───────────────────────────────────────────────────────────────────

describe('the host file', () => {
  it('defaults to active with this hostname, and writes under the state root at mode 0600', () => {
    const stateRoot = tempDir('bots-host-state-');
    expect(readHost(stateRoot)).toEqual({ name: hostname(), role: 'active' });
    expect(existsSync(hostFile(stateRoot))).toBe(false);

    const written = setHostRole(stateRoot, 'standby');
    expect(written).toEqual({ name: hostname(), role: 'standby' });
    expect(hostFile(stateRoot)).toBe(join(stateRoot, 'host.json'));
    expect(statSync(hostFile(stateRoot)).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(hostFile(stateRoot), 'utf8'))).toEqual({ name: hostname(), role: 'standby' });

    writeHost(stateRoot, { name: 'box-1', role: 'active' });
    expect(readHost(stateRoot)).toEqual({ name: 'box-1', role: 'active' });

    const again = setHostRole(stateRoot, 'standby');
    expect(again).toEqual({ name: 'box-1', role: 'standby' });
  });
});

// ───────────────────────────────────────────────────────────────────
// DRIFT LISTING & REINSTALL
// ───────────────────────────────────────────────────────────────────

describe('host redeploy drift listing', () => {
  it('lists exactly the two drifted bots with their reasons', async () => {
    const host = driftWorld();
    const drifted = listDriftedBots({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
    });
    expect(drifted.map(({ botId, reason }) => ({ botId, reason }))).toEqual([
      { botId: 'def-bot', reason: 'definition-drifted' },
      { botId: 'skill-bot', reason: 'skill-changed' },
    ]);

    const run = runCli(host.world, ['host', 'redeploy', '--dry-run', '--json']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const document = JSON.parse(run.stdout) as { version: number; dryRun: boolean; bots: Array<{ botId: string; reason: string }> };
    expect(document.version).toBe(1);
    expect(document.dryRun).toBe(true);
    expect(document.bots.map(({ botId, reason }) => ({ botId, reason }))).toEqual([
      { botId: 'def-bot', reason: 'definition-drifted' },
      { botId: 'skill-bot', reason: 'skill-changed' },
    ]);

    const prose = runCli(host.world, ['host', 'redeploy', '--dry-run']);
    expect(prose.status, prose.stderr).toBe(0);
    expect(prose.stdout).toContain('def-bot');
    expect(prose.stdout).toContain('definition-drifted');
    expect(prose.stdout).toContain('skill-bot');
    expect(prose.stdout).toContain('skill-changed');
    expect(prose.stdout).not.toContain('clean-bot');
  });

  it('lists nothing and exits 0 when no bot is installed', () => {
    const world = botWorld();
    const run = runCli(world, ['host', 'redeploy', '--dry-run', '--json']);
    expect(run.status, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout)).toEqual({ version: 1, dryRun: true, bots: [] });
    const prose = runCli(world, ['host', 'redeploy', '--dry-run']);
    expect(prose.status, prose.stderr).toBe(0);
    expect(prose.stdout).toBe('');
  });
});

describe('host redeploy reinstall', () => {
  it('reinstalls the drifted bots, lets their next fire run and leaves the clean record bytes the same', async () => {
    const host = driftWorld();
    const cleanBefore = readFileSync(installFile(host.world.stateRoot, IDENTITY, 'clean-bot'));

    const refused = await runBot(host.world.input('def-bot', { request: { kind: 'scheduled', scheduleIndex: 0 } }));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'definition-drifted' });
    expect(stubRunCount(host.world)).toBe(0);

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: host.seams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.dryRun).toBe(false);
    expect(result.value.bots.map(({ botId, ok, reason }) => ({ botId, ok, reason }))).toEqual([
      { botId: 'def-bot', ok: true, reason: 'definition-drifted' },
      { botId: 'skill-bot', ok: true, reason: 'skill-changed' },
    ]);

    const cleanAfter = readFileSync(installFile(host.world.stateRoot, IDENTITY, 'clean-bot'));
    expect(cleanAfter.equals(cleanBefore)).toBe(true);

    expect((await runBot(host.world.input('def-bot', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
    expect((await runBot(host.world.input('skill-bot', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
    expect(stubRunCount(host.world)).toBe(2);
  });

  it('lists and reinstalls every bot when every installed bot drifted', async () => {
    const host = hostWorld([{ id: 'alpha' }, { id: 'beta' }]);
    installBot(host, 'alpha');
    installBot(host, 'beta');
    for (const id of ['alpha', 'beta']) {
      writeFileSync(join(host.world.checkoutRoot, 'bots', id, 'BOT.md'), cronBot(id).replace(`Do the ${id} work.`, `Do the ${id} work after the pull.`));
    }
    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: host.seams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots.map(({ botId, ok, reason }) => ({ botId, ok, reason }))).toEqual([
      { botId: 'alpha', ok: true, reason: 'definition-drifted' },
      { botId: 'beta', ok: true, reason: 'definition-drifted' },
    ]);
    expect((await runBot(host.world.input('alpha', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
    expect((await runBot(host.world.input('beta', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
  });

  it('reports one failed reinstall and still reinstalls the rest', async () => {
    const host = hostWorld([{ id: 'bad-bot' }, { id: 'good-bot' }]);
    installBot(host, 'bad-bot');
    installBot(host, 'good-bot');
    writeFileSync(
      join(host.world.checkoutRoot, 'bots', 'bad-bot', 'BOT.md'),
      ['---', 'id: bad-bot', 'trigger: {kind: cron, expression: "*/15 * * * *"}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'unknown_key: true', '---', 'Do the bad-bot work.', ''].join('\n'),
    );
    writeFileSync(join(host.world.checkoutRoot, 'bots', 'good-bot', 'BOT.md'), cronBot('good-bot').replace('Do the good-bot work.', 'Do the good-bot work after the pull.'));

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: {
        ...host.seams,
        checker: (_checkoutRoot, _env, botId) =>
          botId === 'good-bot'
            ? { exitCode: 0, lines: [] }
            : { exitCode: 1, lines: ['FAIL: definition.unknown-key: bots/bad-bot/BOT.md: unknown_key'] },
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots.map(({ botId, ok }) => ({ botId, ok }))).toEqual([
      { botId: 'bad-bot', ok: false },
      { botId: 'good-bot', ok: true },
    ]);
    const bad = result.value.bots[0];
    expect(bad.refusal).not.toBeNull();
    expect((await runBot(host.world.input('good-bot', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
  });
});

describe('host redeploy keeps install grants and metered consent', () => {
  it('keeps a drifted cron bot full-access grant in the record and rendered job', () => {
    const host = hostWorld([{ id: 'access-bot' }]);
    installBot(host, 'access-bot', { fullAccess: true });
    writeFileSync(join(host.world.checkoutRoot, 'bots', 'access-bot', 'BOT.md'), cronBot('access-bot').replace('Do the access-bot work.', 'Do the access-bot work after the pull.'));

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: host.seams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots).toMatchObject([{ botId: 'access-bot', ok: true }]);
    const record = readInstallRecord(host.world.stateRoot, IDENTITY, 'access-bot');
    expect(record?.fullAccess).toBe(true);
    const plist = readFileSync(record?.plistPaths[0] as string, 'utf8');
    expect(plist).toContain(`<key>${FULL_ACCESS_ENV}</key>`);
    expect(plist).toContain('<string>1</string>');
  });

  it('reinstalls a non-cron recorded-only full-access bot', () => {
    const host = hostWorld([]);
    const manual = ['---', 'id: grant-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Do the grant-bot work.', ''].join('\n');
    writeBot(host.world, 'grant-bot', manual);
    commitAll(host.world.checkoutRoot);
    const installed = installSchedule({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      botId: 'grant-bot',
      env: host.world.env,
      seams: host.seams,
      fullAccess: true,
    });
    expect(installed.ok).toBe(true);
    if (!installed.ok) return;
    expect(installed.value.recordedOnly).toEqual({ triggerKind: 'manual' });
    writeFileSync(join(host.world.checkoutRoot, 'bots', 'grant-bot', 'BOT.md'), manual.replace('Do the grant-bot work.', 'Do the grant-bot work after the pull.'));

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: host.seams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots).toMatchObject([{ botId: 'grant-bot', ok: true }]);
    expect(readInstallRecord(host.world.stateRoot, IDENTITY, 'grant-bot')).toMatchObject({ fullAccess: true, labels: [] });
  });

  it('keeps metered consent on a drifted bot when the scheduler holds a metered key', () => {
    const host = hostWorld([{ id: 'metered-bot' }]);
    const meteredSeams = { ...host.seams, schedulerEnvironment: () => ({ OPENAI_API_KEY: 'metered-value-never-read' }) };
    installBot(host, 'metered-bot', { metered: true, seams: meteredSeams });
    writeFileSync(join(host.world.checkoutRoot, 'bots', 'metered-bot', 'BOT.md'), cronBot('metered-bot').replace('Do the metered-bot work.', 'Do the metered-bot work after the pull.'));

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: meteredSeams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots).toMatchObject([{ botId: 'metered-bot', ok: true }]);
    const record = readInstallRecord(host.world.stateRoot, IDENTITY, 'metered-bot');
    expect(record?.metered).toBe(true);
    expect(existsSync(record?.plistPaths[0] as string)).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// FAILED REINSTALL AFTER BOOTOUT
// ───────────────────────────────────────────────────────────────────

describe('a failed reinstall after bootout', () => {
  it('names the left state in the redeploy row with the restore command', () => {
    const host = hostWorld([{ id: 'half-bot' }]);
    installBot(host, 'half-bot');
    const enabled = enableSchedule({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      botId: 'half-bot',
      env: host.world.env,
      seams: host.seams,
    });
    expect(enabled.ok).toBe(true);
    const label = readInstallRecord(host.world.stateRoot, IDENTITY, 'half-bot')?.labels[0] as string;
    expect(host.scheduler.loaded.has(label)).toBe(true);
    writeFileSync(join(host.world.checkoutRoot, 'bots', 'half-bot', 'BOT.md'), cronBot('half-bot').replace('Do the half-bot work.', 'Do the half-bot work after the pull.'));
    host.scheduler.failures.set('bootstrap', 5);

    const result = redeploy({
      checkoutRoot: host.world.checkoutRoot,
      skilledTree: host.world.skilledTree,
      stateRoot: host.world.stateRoot,
      identity: IDENTITY,
      env: host.world.env,
      seams: host.seams,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.bots[0]).toMatchObject({
      botId: 'half-bot',
      ok: false,
      refusal: { reason: 'install-step-failed' },
      leftState: 'old job stopped, new job not loaded',
      restoreCommand: 'bots schedule install half-bot',
    });
    expect(host.scheduler.loaded.has(label)).toBe(false);
  });

  it('prints the bots install command that restores it from bots host redeploy', () => {
    const world = botWorld();
    addRunnerTree(world.checkoutRoot);
    writeBot(world, 'half-bot', cronBot('half-bot'));
    commitAll(world.checkoutRoot);
    const scheduler = new FakeScheduler();
    const seams: Partial<InstallerSeams> = {
      agentsDir: join(world.home, 'Library', 'LaunchAgents'),
      accountHome: world.home,
      domain: DOMAIN,
      launchctl: scheduler.launchctl,
      plutil: plutilSeam(),
      checker: () => ({ exitCode: 0, lines: [] }),
    };
    const installed = installSchedule({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      botId: 'half-bot',
      env: world.env,
      seams,
    });
    expect(installed.ok).toBe(true);
    const enabled = enableSchedule({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      botId: 'half-bot',
      env: world.env,
      seams,
    });
    expect(enabled.ok).toBe(true);
    writeFileSync(join(world.checkoutRoot, 'bots', 'half-bot', 'BOT.md'), cronBot('half-bot').replace('Do the half-bot work.', 'Do the half-bot work after the pull.'));

    const run = spawnCliIntercepted(world, ['host', 'redeploy'], { BOTS_TEST_LAUNCHCTL_FAIL_BOOTSTRAP: '1' });
    expect(run.status, run.stderr).toBe(1);
    expect(run.stderr).toContain('half-bot not reinstalled');
    expect(run.stderr).toContain('old job stopped, new job not loaded');
    expect(run.stderr).toContain('bots schedule install half-bot');
  });
});

// ───────────────────────────────────────────────────────────────────
// STANDBY HOST
// ───────────────────────────────────────────────────────────────────

describe('a standby host', () => {
  it('refuses a scheduled fire and a drain with host-not-active, while a manual run still runs', async () => {
    const world = botWorld();
    writeBot(world, 'tick', cronBot('tick'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    setHostRole(world.stateRoot, 'standby');

    const fired = await runBot(world.input('tick', { request: { kind: 'scheduled', scheduleIndex: 0 } }));
    expect(fired).toMatchObject({ kind: 'refused', cause: 'host-not-active' });
    expect(stubRunCount(world)).toBe(0);
    if (fired.kind === 'refused') {
      expect(fired.recordPath).not.toBeNull();
      const record = JSON.parse(readFileSync(fired.recordPath as string, 'utf8')) as { exit: { reason: string; refusal: { cause: string } } };
      expect(record.exit.refusal.cause).toBe('host-not-active');
    }
    expect(leaseEntries(world)).toEqual([]);

    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'tick', source: 'test', eventId: 'evt-standby', prompt: '' }, world.env);
    expect(sent.ok).toBe(true);
    const drained = await drainQueue({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      env: world.env,
      runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
    });
    expect(drained).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(stubRunCount(world)).toBe(0);
    const folders = queueFolders(world.stateRoot, IDENTITY);
    expect(listInbox(folders)).toHaveLength(1);
    expect(leaseEntries(world)).toEqual([]);

    const cliFire = spawnCli(world, ['run', 'tick', '--schedule-index', '0'], { SKILLED_BOTS_SCHEDULED_FIRE: '1' });
    expect(cliFire.status, cliFire.stderr).toBe(4);
    expect(cliFire.stderr).toContain('host-not-active');
    expect(stubRunCount(world)).toBe(0);
    expect(leaseEntries(world)).toEqual([]);

    const cliDrain = spawnCli(world, ['drain']);
    expect(cliDrain.status, cliDrain.stderr).toBe(4);
    expect(cliDrain.stderr).toContain('host-not-active');
    expect(listInbox(folders)).toHaveLength(1);
    expect(leaseEntries(world)).toEqual([]);

    const manual = await runBot(world.input('tick'));
    expect(manual.kind).toBe('completed');
    expect(stubRunCount(world)).toBe(1);
  });

  it('refuses bots drain --scheduled with host-not-active and opens no backoff window', () => {
    const world = botWorld();
    writeBot(world, 'tick', cronBot('tick'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    setHostRole(world.stateRoot, 'standby');
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'tick', source: 'test', eventId: 'evt-scheduled', prompt: '' }, world.env);
    expect(sent.ok).toBe(true);

    const run = spawnCliIntercepted(world, ['drain', '--scheduled']);
    expect(run.status, run.stderr).toBe(4);
    expect(run.stderr).toContain('host-not-active');
    expect(readDrainBackoff(world.stateRoot, IDENTITY)).toBeNull();
    expect(existsSync(drainBackoffFile(world.stateRoot, IDENTITY))).toBe(false);
    expect(listInbox(queueFolders(world.stateRoot, IDENTITY))).toHaveLength(1);
    expect(leaseEntries(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  });

  it('leaves a claimed recovery request in claimed/ and starts no executor', async () => {
    const world = botWorld();
    writeBot(world, 'tick', cronBot('tick'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    setHostRole(world.stateRoot, 'standby');
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'tick', source: 'test', eventId: 'evt-claimed', prompt: '' }, world.env);
    expect(sent.ok).toBe(true);
    if (!sent.ok) return;
    const folders = queueFolders(world.stateRoot, IDENTITY);
    const name = `${sent.value.requestId}.json`;
    const inboxPath = join(folders.inbox, name);
    const stored = JSON.parse(readFileSync(inboxPath, 'utf8')) as Record<string, unknown>;
    writeFileSync(inboxPath, JSON.stringify({ ...stored, recovery: { runId: null, at: [new Date().toISOString()] } }));
    expect(claimRequest(folders, name).ok).toBe(true);

    const drained = await drainQueue({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      env: world.env,
      runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
    });
    expect(drained).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(existsSync(join(folders.claimed, name))).toBe(true);
    expect(existsSync(join(folders.quarantine, name))).toBe(false);
    expect(listInbox(folders)).toEqual([]);
    expect(leaseEntries(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  });

  it('refuses a chat and listener drain pass without claiming either request', async () => {
    const world = botWorld();
    writeBot(world, 'tick', cronBot('tick'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    setHostRole(world.stateRoot, 'standby');
    const chat = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'tick', source: 'chat', eventId: 'msg-1', prompt: 'hi', conversationId: 'notes-1' }, world.env);
    const listener = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'tick', source: 'chat', eventId: 'msg-2', prompt: 'hey', origin: 'channel slack C1', conversationId: 'notes-2' }, world.env);
    expect(chat.ok).toBe(true);
    expect(listener.ok).toBe(true);
    const folders = queueFolders(world.stateRoot, IDENTITY);

    const drained = await drainQueue({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      env: world.env,
      runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
    });
    expect(drained).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(listInbox(folders)).toHaveLength(2);
    expect(readdirSync(folders.claimed)).toEqual([]);
    expect(leaseEntries(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  });

  it('keeps an intake-enqueued request in the inbox with zero stub runs', async () => {
    const world = botWorld();
    writeBot(world, 'review-bot', readFileSync(resolve(import.meta.dirname, 'fixtures', 'event-intake', 'review-bot.md'), 'utf8'));
    commitAll(world.checkoutRoot);
    setHostRole(world.stateRoot, 'standby');
    const body = readFileSync(resolve(import.meta.dirname, 'fixtures', 'event-intake', 'clickup-task-status.json'));
    const secret = 'host-deploy-intake-secret';
    const answer = handleIntakeEvent(
      {
        adapter: adapterFor('clickup'),
        checkoutRoot: world.checkoutRoot,
        identity: IDENTITY,
        stateRoot: world.stateRoot,
        secret,
        now: () => new Date('2026-12-01T12:00:00.000Z'),
      },
      body,
      { 'x-signature': createHmac('sha256', secret).update(body).digest('hex') },
    );
    expect(answer.status).toBe(200);
    expect((answer.body.bots as Array<{ outcome: string }>)[0]?.outcome).toBe('enqueued');
    const folders = queueFolders(world.stateRoot, IDENTITY);
    expect(listInbox(folders)).toHaveLength(1);

    const drained = await drainQueue({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      env: world.env,
      runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
    });
    expect(drained).toMatchObject({ ok: false, reason: 'host-not-active' });
    expect(listInbox(folders)).toHaveLength(1);
    expect(readdirSync(folders.claimed)).toEqual([]);
    expect(leaseEntries(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(0);
  });
});

// ───────────────────────────────────────────────────────────────────
// CLI, GIT AND CHILD REFUSAL
// ───────────────────────────────────────────────────────────────────

describe('the host verb', () => {
  it('prints name and role, writes only under the state root and leaves git clean', () => {
    const world = botWorld();
    const initial = runCli(world, ['host', 'status', '--json']);
    expect(initial.status, initial.stderr).toBe(0);
    expect(JSON.parse(initial.stdout)).toEqual({ version: 1, name: hostname(), role: 'active' });

    const role = runCli(world, ['host', 'role', 'standby']);
    expect(role.status, role.stderr).toBe(0);
    expect(role.stdout).toContain(hostname());
    expect(role.stdout).toContain('standby');
    expect(hostFile(world.stateRoot).startsWith(world.checkoutRoot)).toBe(false);
    expect(existsSync(hostFile(world.stateRoot))).toBe(true);
    expect(statSync(hostFile(world.stateRoot)).mode & 0o777).toBe(0o600);
    expect(readHost(world.stateRoot)).toEqual({ name: hostname(), role: 'standby' });

    const git = execFileSync('git', ['-C', world.checkoutRoot, 'status', '--short'], { encoding: 'utf8', env: isolatedEnv() });
    expect(git).toBe('');

    const shown = runCli(world, ['host', 'status', '--json']);
    expect(shown.status, shown.stderr).toBe(0);
    expect(JSON.parse(shown.stdout)).toEqual({ version: 1, name: hostname(), role: 'standby' });
    const prose = runCli(world, ['host', 'status']);
    expect(prose.status, prose.stderr).toBe(0);
    expect(prose.stdout).toContain(hostname());
    expect(prose.stdout).toContain('standby');
  });

  it('refuses every host form inside a bot run', () => {
    const world = botWorld();
    for (const args of [['host', 'role', 'standby'], ['host', 'redeploy'], ['host', 'status']]) {
      const run = spawnCli(world, args, { AI_SESSION_CHILD: '1' });
      expect(run.status, args.join(' ')).toBe(2);
      expect(run.stderr).toContain('child-write-refused');
    }
    expect(readHost(world.stateRoot)).toEqual({ name: hostname(), role: 'active' });
    expect(existsSync(hostFile(world.stateRoot))).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// INVALID HOST FILE
// ───────────────────────────────────────────────────────────────────

describe('an invalid host file', () => {
  const INVALID: Array<[string, string]> = [
    ['malformed JSON', '{not json'],
    ['empty file', ''],
    ['unknown role', JSON.stringify({ name: 'box', role: 'standby ' })],
    ['wrong-typed role', JSON.stringify({ name: 'box', role: 1 })],
  ];

  it('refuses scheduled fires and drains with host-file-invalid, reports status invalid, and role rewrites it', async () => {
    const world = botWorld();
    writeBot(world, 'tick', cronBot('tick'));
    commitAll(world.checkoutRoot);
    approveBots(world);
    const folders = queueFolders(world.stateRoot, IDENTITY);

    for (const [name, content] of INVALID) {
      writeFileSync(hostFile(world.stateRoot), content);
      const fired = await runBot(world.input('tick', { request: { kind: 'scheduled', scheduleIndex: 0 } }));
      expect(fired, name).toMatchObject({ kind: 'refused', cause: 'host-file-invalid' });
      if (fired.kind === 'refused') {
        expect(fired.recordPath, name).not.toBeNull();
        const record = JSON.parse(readFileSync(fired.recordPath as string, 'utf8')) as { exit: { refusal: { cause: string } } };
        expect(record.exit.refusal.cause, name).toBe('host-file-invalid');
      }
      const sent = enqueueFromCheckout(
        world.checkoutRoot,
        { workflowId: 'tick', source: 'test', eventId: `evt-invalid-${name.replace(/\s+/g, '-')}`, prompt: '' },
        world.env,
      );
      expect(sent.ok, name).toBe(true);
      const drained = await drainQueue({
        checkoutRoot: world.checkoutRoot,
        skilledTree: world.skilledTree,
        env: world.env,
        runOptions: { guard: { ancestryCmdlines: [], statePaths: [] } },
      });
      expect(drained, name).toMatchObject({ ok: false, reason: 'host-file-invalid' });
      if (sent.ok) expect(listInbox(folders), name).toContain(`${sent.value.requestId}.json`);

      const status = spawnCliIntercepted(world, ['host', 'status', '--json']);
      expect(status.status, name).toBe(4);
      expect(status.stdout, name).toBe('');
      expect(status.stderr, name).toContain('host-file-invalid');
      if (name === 'malformed JSON') {
        const prose = spawnCliIntercepted(world, ['host', 'status']);
        expect(prose.status, prose.stderr).toBe(4);
        expect(prose.stderr).toContain('host-file-invalid');
      }

      expect(leaseEntries(world), name).toEqual([]);
      expect(stubRunCount(world), name).toBe(0);
      const role = spawnCliIntercepted(world, ['host', 'role', 'standby']);
      expect(role.status, name).toBe(0);
      expect(JSON.parse(readFileSync(hostFile(world.stateRoot), 'utf8')), name).toEqual({ name: hostname(), role: 'standby' });
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// HOST FILE PLACEMENT
// ───────────────────────────────────────────────────────────────────

describe('a host file inside the checkout', () => {
  it('refuses a config stateRoot inside the checkout and writes nothing there', () => {
    const world = botWorld();
    const inside = join(world.checkoutRoot, '.bots-state');
    writeConfig(world.checkoutRoot, { identity: IDENTITY, stateRoot: inside });
    const run = spawnCliIntercepted(world, ['host', 'role', 'standby']);
    expect(run.status, run.stderr).toBe(4);
    expect(run.stderr).toContain('host-file-in-checkout');
    expect(existsSync(join(inside, 'host.json'))).toBe(false);
    expect(existsSync(hostFile(world.stateRoot))).toBe(false);
  });

  it('refuses an env-pinned state root inside the checkout and writes nothing there', () => {
    const world = botWorld();
    const inside = join(world.checkoutRoot, '.pinned-state');
    const run = spawnCliIntercepted(world, ['host', 'role', 'standby'], { SKILLED_BOTS_STATE_ROOT: inside });
    expect(run.status, run.stderr).toBe(4);
    expect(run.stderr).toContain('host-file-in-checkout');
    expect(existsSync(join(inside, 'host.json'))).toBe(false);
    expect(existsSync(hostFile(world.stateRoot))).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// CLI REDEPLOY ENVIRONMENT
// ───────────────────────────────────────────────────────────────────

describe('host redeploy under the job environment', () => {
  it('reinstalls under the pinned job state root when the shell resolves another root', async () => {
    const world = botWorld();
    addRunnerTree(world.checkoutRoot);
    writeBot(world, 'def-bot', cronBot('def-bot'));
    commitAll(world.checkoutRoot);
    const seams: Partial<InstallerSeams> = {
      agentsDir: join(world.home, 'Library', 'LaunchAgents'),
      accountHome: world.home,
      domain: DOMAIN,
      launchctl: new FakeScheduler().launchctl,
      plutil: plutilSeam(),
      checker: () => ({ exitCode: 0, lines: [] }),
    };
    const installed = installSchedule({
      checkoutRoot: world.checkoutRoot,
      skilledTree: world.skilledTree,
      botId: 'def-bot',
      env: world.env,
      seams,
    });
    expect(installed.ok).toBe(true);
    writeFileSync(join(world.checkoutRoot, 'bots', 'def-bot', 'BOT.md'), cronBot('def-bot').replace('Do the def-bot work.', 'Do the def-bot work after the pull.'));

    const otherHome = tempDir('bots-shell-state-');
    const run = spawnCliIntercepted(world, ['host', 'redeploy'], { XDG_STATE_HOME: otherHome });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout, run.stderr).toContain('def-bot reinstalled');
    expect(existsSync(join(otherHome, 'system-skilled-bots'))).toBe(false);
    expect((await runBot(world.input('def-bot', { request: { kind: 'scheduled', scheduleIndex: 0 } }))).kind).toBe('completed');
  });
});
