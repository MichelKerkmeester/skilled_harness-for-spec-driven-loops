// ───────────────────────────────────────────────────────────────────
// MODULE: Host Deploy Tests
// ───────────────────────────────────────────────────────────────────
//
// The host role and the deploy routine live under the user-level state
// root, never in a checkout. Every case builds a temp world with a fake
// scheduler and the stub executor, so no real host, schedule or executor
// is touched.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { listDriftedBots, redeploy } from '../lib/host-deploy.js';
import { installSchedule } from '../lib/installer.js';
import { drainQueue } from '../lib/request-drain.js';
import { enqueueFromCheckout, listInbox, queueFolders } from '../lib/request-queue.js';
import { runBot } from '../lib/runner.js';
import { hostFile, installFile, readHost, setHostRole, writeHost } from '../lib/state-root.js';
import { approveBots, botWorld, BOTS_CLI, commitAll, IDENTITY, runCli, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

import type { CommandResult, InstallerSeams } from '../lib/installer.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const DOMAIN = 'gui/501';

/** An in-memory scheduler that records calls and never reaches launchd. */
class FakeScheduler {
  loaded = new Set<string>();
  disabled = new Map<string, boolean>();
  calls: string[][] = [];

  launchctl = (args: string[]): CommandResult => {
    this.calls.push(['launchctl', ...args]);
    const [verb = '', target = '', path = ''] = args;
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
    plutil: (args) => {
      const run = spawnSync('/usr/bin/plutil', args, { encoding: 'utf8' });
      return { status: run.status, stdout: run.stdout, stderr: run.stderr };
    },
    checker: () => ({ exitCode: 0, lines: [] }),
  };
  return { world, seams };
}

function installBot(host: HostWorld, botId: string): void {
  const result = installSchedule({
    checkoutRoot: host.world.checkoutRoot,
    skilledTree: host.world.skilledTree,
    botId,
    env: host.world.env,
    seams: host.seams,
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
      seams: host.seams,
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

    const cliFire = spawnCli(world, ['run', 'tick', '--schedule-index', '0'], { SKILLED_BOTS_SCHEDULED_FIRE: '1' });
    expect(cliFire.status, cliFire.stderr).toBe(4);
    expect(cliFire.stderr).toContain('host-not-active');
    expect(stubRunCount(world)).toBe(0);

    const cliDrain = spawnCli(world, ['drain']);
    expect(cliDrain.status, cliDrain.stderr).toBe(4);
    expect(cliDrain.stderr).toContain('host-not-active');
    expect(listInbox(folders)).toHaveLength(1);

    const manual = await runBot(world.input('tick'));
    expect(manual.kind).toBe('completed');
    expect(stubRunCount(world)).toBe(1);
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
