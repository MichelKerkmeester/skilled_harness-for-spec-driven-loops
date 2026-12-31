// ───────────────────────────────────────────────────────────────────
// MODULE: Docker Start Script Tests
// ───────────────────────────────────────────────────────────────────
//
// The script under test is docker/start.sh in the docker folder of
// this skill. Every case runs it through /bin/bash with stand-ins first
// on PATH. The stand-ins cover stat and df and node and npm. The
// folders come from BOTS_CHECKOUT and SKILLED_BOTS_STATE_ROOT and
// HOME. No Docker runs here. No real tool and no browser starts here.
// The one case that stays up runs the real sleep of the host through
// the exec at the end of that path and kills only that child again.

import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const SCRIPT = join(dirname(new URL(import.meta.url).pathname), '..', '..', 'docker', 'start.sh');

/** Writes a small executable stand-in and returns its path. */
function stub(dir: string, name: string, body: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
}

interface Fixture {
  checkout: string;
  stateRoot: string;
  stateDir: string;
  homeDir: string;
  env: NodeJS.ProcessEnv;
  npmLog: string;
  serveLog: string;
}

/**
 * Makes a temp checkout and state folder and the stand-ins of one case.
 * The options pick the checkout content and the outcome each stand-in gives.
 */
function prepareStart(options: {
  checkoutSetup?: 'empty' | 'stray' | 'no-serve' | 'serve';
  stateRoot?: string;
  stateWritable?: boolean;
  freeKb?: number;
  packagesLoadFails?: boolean;
  npmCiFailsIn?: 'deep' | 'bots' | null;
  gitInit?: boolean;
  worktreeBase?: string;
}): Fixture {
  const dir = tempDir('docker-start-');
  const binDir = join(dir, 'bin');
  mkdirSync(binDir, { recursive: true });

  const checkout = join(dir, 'checkout');
  const stateDir = join(dir, 'state');
  const homeDir = join(dir, 'home');
  const stateRoot = options.stateRoot ?? stateDir;
  mkdirSync(checkout, { recursive: true });
  mkdirSync(stateDir, { recursive: true });
  mkdirSync(homeDir, { recursive: true });
  if (options.stateWritable === false) chmodSync(stateDir, 0o555);

  const botsCli = join(checkout, '.skilled', 'bin', 'bots.cjs');
  const botsRuntime = join(checkout, '.skilled', 'skills', 'system-skilled-bots', 'backend');
  const deepRuntime = join(checkout, '.skilled', 'skills', 'system-deep-loop', 'runtime');
  if (options.checkoutSetup === 'stray') writeFileSync(join(checkout, 'stray.txt'), 'kept\n');
  if (options.checkoutSetup === 'no-serve' || options.checkoutSetup === 'serve') {
    mkdirSync(dirname(botsCli), { recursive: true });
    writeFileSync(botsCli, 'stand-in\n');
  }
  if (options.checkoutSetup === 'serve') {
    mkdirSync(join(botsRuntime, 'lib'), { recursive: true });
    writeFileSync(join(botsRuntime, 'lib', 'serve.ts'), 'stand-in\n');
    mkdirSync(deepRuntime, { recursive: true });
  }

  const npmLog = join(dir, 'npm-calls.txt');
  const serveLog = join(dir, 'serve-args.txt');

  stub(binDir, 'stat', `printf '%s\\n' 'ext4'`);
  stub(
    binDir,
    'df',
    [
      `printf '%s\\n' 'Filesystem 1K-blocks Used Available Use% Mounted on'`,
      `printf '%s\\n' ${JSON.stringify(`fakefs 2097152 1048576 ${options.freeKb ?? 1048576} 50% /srv/bots/state`)}`,
    ].join('\n'),
  );
  stub(
    binDir,
    'node',
    [
      `case "$*" in *'host serve'*) printf '%s\\n' "$@" > ${JSON.stringify(serveLog)} ;; esac`,
      `case "$*" in *'--import'*) exit ${options.packagesLoadFails === true ? '1' : '0'} ;; esac`,
      'exit 0',
    ].join('\n'),
  );
  stub(
    binDir,
    'npm',
    [
      `printf '%s\\n' "$@" >> ${JSON.stringify(npmLog)}`,
      `case "$*" in *'system-deep-loop'*) exit ${options.npmCiFailsIn === 'deep' ? '1' : '0'} ;; esac`,
      `case "$*" in *'system-skilled-bots'*) exit ${options.npmCiFailsIn === 'bots' ? '1' : '0'} ;; esac`,
      'exit 0',
    ].join('\n'),
  );

  const env: NodeJS.ProcessEnv = {
    PATH: `${binDir}:${process.env.PATH ?? '/usr/bin:/bin'}`,
    BOTS_CHECKOUT: checkout,
    SKILLED_BOTS_STATE_ROOT: stateRoot,
    HOME: homeDir,
    TZ: 'UTC',
  };

  if (options.gitInit === true) spawnSync('git', ['init', '-q', checkout]);
  if (options.worktreeBase !== undefined) spawnSync('git', ['-C', checkout, 'config', 'speckit.worktreeBase', options.worktreeBase]);

  return { checkout, stateRoot, stateDir, homeDir, env, npmLog, serveLog };
}

/** Runs the start script once through /bin/bash and reads what the stand-ins recorded. */
function runStart(options: Parameters<typeof prepareStart>[0]): {
  status: number | null;
  stdout: string;
  stderr: string;
  npmCalls: string[];
  serveArgs: string[];
  checkout: string;
  stateRoot: string;
  stateDir: string;
  homeDir: string;
} {
  const fixture = prepareStart(options);
  const result = spawnSync('/bin/bash', [SCRIPT], {
    env: fixture.env,
    encoding: 'utf8',
    timeout: 30_000,
  });
  if (options.stateWritable === false) chmodSync(fixture.stateDir, 0o755);

  const lines = (path: string): string[] =>
    existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter((line) => line !== '') : [];

  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    npmCalls: lines(fixture.npmLog),
    serveArgs: lines(fixture.serveLog),
    checkout: fixture.checkout,
    stateRoot: fixture.stateRoot,
    stateDir: fixture.stateDir,
    homeDir: fixture.homeDir,
  };
}

afterEach(() => {
  cleanupTemp();
});

describe('docker/start.sh', () => {
  it('refuses a folder that holds something else than a checkout and gives a step that can work', () => {
    const run = runStart({ checkoutSetup: 'stray' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the folder ${run.checkout} holds no .skilled/bin/bots.cjs`);
    // The container is down here, so only a step that starts its own container can work.
    expect(run.stderr).toContain(`docker compose run --rm --entrypoint ls bots -A ${run.checkout}`);
    expect(run.stderr).toContain(`docker compose run --rm --entrypoint mv bots ${run.checkout}/<name> /home/bots/`);
    expect(readFileSync(join(run.checkout, 'stray.txt'), 'utf8')).toBe('kept\n');
  });

  it('stays up with no checkout and prints the clone step', async () => {
    const fixture = prepareStart({ checkoutSetup: 'empty' });
    const child = spawn('/bin/bash', [SCRIPT], { env: fixture.env });
    let stderr = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    try {
      const deadline = Date.now() + 5_000;
      while (!stderr.includes('no checkout') && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(stderr).toContain(`no checkout at ${fixture.checkout} yet`);
      expect(stderr).toContain(
        `next step: clone your repository into it with docker compose exec bots git clone <repository-url> ${fixture.checkout}`,
      );
      expect(stderr).toContain('then restart with docker compose restart bots');
      expect(child.exitCode).toBeNull();
    } finally {
      child.kill('SIGTERM');
    }
    await new Promise<void>((resolve) => {
      child.once('close', () => resolve());
    });
  });

  it('gives bot copies a folder on the home volume and keeps a base the operator chose', () => {
    const base = (checkout: string): string =>
      spawnSync('git', ['-C', checkout, 'config', '--get', 'speckit.worktreeBase'], { encoding: 'utf8' }).stdout.trim();
    const fresh = runStart({ checkoutSetup: 'serve', gitInit: true });
    expect(fresh.status).toBe(0);
    expect(base(fresh.checkout)).toBe(join(fresh.homeDir, 'worktrees'));

    const chosen = runStart({ checkoutSetup: 'serve', gitInit: true, worktreeBase: '/srv/elsewhere' });
    expect(chosen.status).toBe(0);
    expect(base(chosen.checkout)).toBe('/srv/elsewhere');
  });

  it('stops when the checkout has no bots host serve process yet', () => {
    const run = runStart({ checkoutSetup: 'no-serve' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the checkout in ${run.checkout} has no bots host serve process yet`);
    expect(run.stderr).toContain(
      `next step: update the checkout to a revision that ships bots host serve with git -C ${run.checkout} pull, then restart with docker compose restart bots`,
    );
    expect(run.serveArgs).toEqual([]);
    expect(run.npmCalls).toEqual([]);
  });

  it('names the npm ci commands for missing packages and starts host serve after they run', () => {
    const run = runStart({ checkoutSetup: 'serve' });
    const deepRuntime = join(run.checkout, '.skilled', 'skills', 'system-deep-loop', 'runtime');
    const botsRuntime = join(run.checkout, '.skilled', 'skills', 'system-skilled-bots', 'backend');
    expect(run.status).toBe(0);
    expect(run.stderr).toContain('the npm packages of the checkout do not load with this Node');
    expect(run.stderr).toContain('next step: run these commands, then restart with docker compose restart bots');
    expect(run.stderr).toContain(`npm ci --prefix ${deepRuntime}`);
    expect(run.stderr).toContain(`npm ci --prefix ${botsRuntime}`);
    expect(run.npmCalls.join(' ')).toContain(`ci --prefix ${deepRuntime}`);
    expect(run.npmCalls.join(' ')).toContain(`ci --prefix ${botsRuntime}`);
    expect(run.stdout).toContain(`host serve starting in ${run.checkout} with time zone UTC`);
    expect(run.serveArgs).toEqual([join(run.checkout, '.skilled', 'bin', 'bots.cjs'), 'host', 'serve']);
  });

  it('stops when npm ci fails for missing packages', () => {
    const run = runStart({ checkoutSetup: 'serve', npmCiFailsIn: 'deep' });
    const deepRuntime = join(run.checkout, '.skilled', 'skills', 'system-deep-loop', 'runtime');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`npm ci --prefix ${deepRuntime}`);
    expect(run.stderr).toContain(`npm ci failed in ${deepRuntime}`);
    expect(run.stderr).toContain(
      `next step: run npm ci --prefix ${deepRuntime} by hand, read its error, fix it and restart with docker compose restart bots`,
    );
    expect(run.serveArgs).toEqual([]);
  });

  it('stops when the packages still do not load after npm ci', () => {
    const run = runStart({ checkoutSetup: 'serve', packagesLoadFails: true });
    const deepRuntime = join(run.checkout, '.skilled', 'skills', 'system-deep-loop', 'runtime');
    const botsRuntime = join(run.checkout, '.skilled', 'skills', 'system-skilled-bots', 'backend');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('the npm packages of the checkout still do not load with this Node');
    expect(run.stderr).toContain(
      `next step: run npm ci --prefix ${deepRuntime} and npm ci --prefix ${botsRuntime} by hand, then restart with docker compose restart bots`,
    );
    expect(run.serveArgs).toEqual([]);
  });

  // A root user writes into a read-only folder anyway. That case then needs a non-root run.
  const runsAsRoot = process.geteuid !== undefined && process.geteuid() === 0;
  it.skipIf(runsAsRoot)('stops when the state folder cannot be written', () => {
    const run = runStart({ checkoutSetup: 'empty', stateWritable: false });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the folder ${run.stateDir} cannot be written by the bots user`);
    expect(run.stderr).toContain(
      'next step: make it writable by user 10001, then restart with docker compose restart bots',
    );
    expect(run.serveArgs).toEqual([]);
  });

  it('stops on a full disk and names the state folder', () => {
    const run = runStart({ checkoutSetup: 'empty', freeKb: 1024 });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`the disk under ${run.stateDir} has less than 512 MiB free`);
    expect(run.stderr).toContain(
      'next step: free disk space on the host, then restart with docker compose restart bots',
    );
    expect(run.serveArgs).toEqual([]);
  });

  it.each(['/Users/example/state', '/host/state', '/mnt/host/state'])(
    'stops when the state folder sits on a Mac mount at %s',
    (stateRoot) => {
      const run = runStart({ checkoutSetup: 'empty', stateRoot });
      expect(run.status).toBe(1);
      expect(run.stderr).toContain(
        `the state root ${stateRoot} sits on a Mac folder and would lose work or permissions`,
      );
      expect(run.stderr).toContain(
        'next step: use the named state volume from compose.yaml instead and restart with docker compose restart bots',
      );
      expect(run.serveArgs).toEqual([]);
    },
  );
});
