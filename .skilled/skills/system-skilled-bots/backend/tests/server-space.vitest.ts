// ───────────────────────────────────────────────────────────────────
// MODULE: Server Space Script Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs the script with SERVER_SPACE_TEST_ROOT pointing at a
// fresh folder and with stand-ins first on PATH for df, docker, dockerd,
// mountpoint and bots. The stand-ins record their arguments and follow
// control files in the test folder. No real disk is measured and no
// clean-up command ever runs.

import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const TESTS_DIR = dirname(new URL(import.meta.url).pathname);
const SCRIPT = join(TESTS_DIR, '..', 'scripts', 'server-space.sh');
const TMP_BASE = process.env.SERVER_SPACE_TMPDIR ?? tmpdir();

/** Picks the newest bash on the host so a case never skips a script for the interpreter. */
function pickBash(): string {
  for (const candidate of ['/opt/homebrew/bin/bash', '/usr/local/bin/bash', '/bin/bash']) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('no bash interpreter found on this host');
}
const BASH = pickBash();

/** Writes one small executable stand-in file. */
function stub(binDir: string, name: string, body: string): void {
  const path = join(binDir, name);
  writeFileSync(path, body);
  chmodSync(path, 0o755);
}

/** The recorder head every stand-in shares. It needs the log and control folders. */
function recorder(name: string): string {
  return [
    '#!/bin/sh',
    `LOG="$SPACE_STUB_LOGDIR/${name}"`,
    `CTL="$SPACE_STUB_CTL"`,
    `printf 'argv' >> "$LOG.argv"`,
    `for _a in "$@"; do printf ' <%s>' "$_a" >> "$LOG.argv"; done`,
    `printf '\\n' >> "$LOG.argv"`,
    `env | sort >> "$LOG.env"`,
  ].join('\n');
}

/** Makes every stand-in of one world. */
function writeStubs(binDir: string): void {
  mkdirSync(binDir, { recursive: true });

  stub(
    binDir,
    'df',
    [
      recorder('df'),
      `path=""`,
      `for _a in "$@"; do path="$_a"; done`,
      `ROOT="\${SERVER_SPACE_TEST_ROOT:-}"`,
      `case "$path" in "$ROOT"/*) path="\${path#$ROOT}" ;; esac`,
      `if [ -f "$CTL/df-fail" ]; then exit 1; fi`,
      `if [ -f "$CTL/df-fail-path" ] && [ "$(cat "$CTL/df-fail-path")" = "$path" ]; then exit 1; fi`,
      `printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\\n'`,
      `file=""`,
      `def=""`,
      `case "$path" in`,
      `  /var/lib/docker|/custom/docker|/) file="$CTL/df-server"; def='/dev/sda1 104857600 62914560 41943040 60% /' ;;`,
      `  /srv/bots-vault|/srv/bots-data) file="$CTL/df-bots"; def='/dev/mapper/bots-vault 52428800 10485760 41943040 20% /srv/bots-vault' ;;`,
      `  *) file="$CTL/df-server"; def='/dev/sda1 104857600 62914560 41943040 60% /' ;;`,
      `esac`,
      `if [ -f "$file" ]; then cat "$file"; else printf '%s\\n' "$def"; fi`,
      `exit 0`,
    ].join('\n'),
  );

  stub(
    binDir,
    'docker',
    [
      recorder('docker'),
      `if [ "\${1:-}" = "info" ]; then`,
      `  if [ -f "$CTL/docker-info-fail" ]; then exit 1; fi`,
      `  if [ -f "$CTL/docker-root" ]; then cat "$CTL/docker-root"; else printf '/var/lib/docker\\n'; fi`,
      `  exit 0`,
      `fi`,
      `if [ "\${1:-}" = "system" ] && [ "\${2:-}" = "df" ]; then`,
      `  if [ -f "$CTL/docker-system-df-fail" ]; then exit 1; fi`,
      `  if [ -f "$CTL/docker-system-df" ]; then cat "$CTL/docker-system-df"; else printf 'Images 2 2 1GB 0B\\n'; fi`,
      `  exit 0`,
      `fi`,
      `exit 0`,
    ].join('\n'),
  );

  stub(binDir, 'mountpoint', [recorder('mountpoint'), `if [ -f "$CTL/mounted" ]; then exit 0; else exit 1; fi`].join('\n'));
  stub(binDir, 'dockerd', [recorder('dockerd'), `if [ -f "$CTL/dockerd-fail" ]; then exit 1; else exit 0; fi`].join('\n'));
  stub(binDir, 'bots', [recorder('bots'), `exit 99`].join('\n'));
}

interface World {
  root: string;
  binDir: string;
  logDir: string;
  ctlDir: string;
  env: NodeJS.ProcessEnv;
}

/** Makes one world folder with stand-ins and no settings at all. */
function makeWorld(): World {
  mkdirSync(TMP_BASE, { recursive: true });
  const root = mkdtempSync(join(TMP_BASE, 'space-world-'));
  const binDir = join(root, 'bin');
  const logDir = join(root, 'logs');
  const ctlDir = join(root, 'ctl');
  mkdirSync(logDir, { recursive: true });
  mkdirSync(ctlDir, { recursive: true });
  writeStubs(binDir);
  const env: NodeJS.ProcessEnv = {
    PATH: `${binDir}:${process.env.PATH ?? '/usr/bin:/bin'}`,
    SERVER_SPACE_TEST_ROOT: root,
    SPACE_STUB_LOGDIR: logDir,
    SPACE_STUB_CTL: ctlDir,
  };
  return { root, binDir, logDir, ctlDir, env };
}

const worlds: World[] = [];

/** Makes a world and marks it for the cleanup of this file. */
function trackedWorld(): World {
  const world = makeWorld();
  worlds.push(world);
  return world;
}

afterEach(() => {
  for (const world of worlds.splice(0)) {
    try {
      rmSync(world.root, { recursive: true, force: true });
    } catch {
      // A folder that no longer stands needs no cleanup.
    }
  }
});

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** Runs the script once with the world environment. */
function runSpace(world: World, args: string[], extraEnv: NodeJS.ProcessEnv = {}): RunResult {
  const result = spawnSync(BASH, [SCRIPT, ...args], {
    env: { ...world.env, ...extraEnv },
    encoding: 'utf8',
    input: '',
    timeout: 30_000,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

/** Sets one control file of the stand-ins. */
function ctl(world: World, name: string, content: string): void {
  writeFileSync(join(world.ctlDir, name), content);
}

/** Reads one recorded log file of a stand-in. An absent file reads as empty. */
function logOf(world: World, tool: string): string {
  const path = join(world.logDir, `${tool}.argv`);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

/** One df data line with whole gigabytes, so expectations stay readable. */
function dfLine(fs: string, sizeGb: number, freeGb: number, mount: string): string {
  const kb = 1024 * 1024;
  return `${fs} ${sizeGb * kb} ${(sizeGb - freeGb) * kb} ${freeGb * kb} 50% ${mount}\n`;
}

function setDfServer(world: World, sizeGb: number, freeGb: number, mount = '/', fs = '/dev/sda1'): void {
  ctl(world, 'df-server', dfLine(fs, sizeGb, freeGb, mount));
}

function setDfBots(world: World, sizeGb: number, freeGb: number, mount = '/srv/bots-vault', fs = '/dev/mapper/bots-vault'): void {
  ctl(world, 'df-bots', dfLine(fs, sizeGb, freeGb, mount));
}

/** Writes the settings file of the script under test. */
function writeConf(world: World, text: string): void {
  mkdirSync(join(world.root, 'etc'), { recursive: true });
  writeFileSync(join(world.root, 'etc', 'server-space.conf'), text);
}

/** Writes the vault settings file the check reads its mount point from. */
function writeVaultConf(world: World, mountPoint: string): void {
  mkdirSync(join(world.root, 'etc'), { recursive: true });
  writeFileSync(join(world.root, 'etc', 'server-vault.conf'), `MOUNT_POINT=${mountPoint}\n`);
}

/** Reads the settings file back as a map. */
function readConf(world: World): Record<string, string> {
  const path = join(world.root, 'etc', 'server-space.conf');
  const values: Record<string, string> = {};
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const at = line.indexOf('=');
    if (at > 0) values[line.slice(0, at)] = line.slice(at + 1);
  }
  return values;
}

function daemonPath(world: World): string {
  return join(world.root, 'etc', 'docker', 'daemon.json');
}

/** Writes daemon.json, from an object or as raw text. */
function writeDaemon(world: World, value: unknown): void {
  mkdirSync(join(world.root, 'etc', 'docker'), { recursive: true });
  const text = typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`;
  writeFileSync(daemonPath(world), text);
}

/** Parses daemon.json of a world. */
function readDaemon(world: World): Record<string, unknown> {
  return JSON.parse(readFileSync(daemonPath(world), 'utf8')) as Record<string, unknown>;
}

/**
 * A PATH with the stand-ins and the plain tools the script needs, but
 * without python3 anywhere on it, so the no-python3 branch is the one taken.
 */
function pathWithoutPython(world: World): string {
  const cleanDir = join(world.root, 'cleanbin');
  mkdirSync(cleanDir, { recursive: true });
  const tools = ['install', 'mkdir', 'chmod', 'mv', 'mktemp', 'rm', 'cp', 'cat', 'awk', 'grep', 'sed', 'head', 'dirname', 'id'];
  for (const tool of tools) {
    const target = join(cleanDir, tool);
    if (existsSync(target)) continue;
    for (const dir of ['/usr/bin', '/bin', '/usr/local/bin', '/opt/homebrew/bin']) {
      const found = join(dir, tool);
      if (existsSync(found)) {
        symlinkSync(found, target);
        break;
      }
    }
  }
  return `${world.binDir}:${cleanDir}`;
}

describe('server-space.sh check', () => {
  it('exits 0 above the stored limit and names free space, size and limit', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=40\n');
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['check']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('server: 50 GB free of 100 GB, limit 40 GB, ok');
  });

  it('exits 3 below the stored limit and points to show', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=40\n');
    setDfServer(world, 100, 39);
    const run = runSpace(world, ['check']);
    expect(run.status).toBe(3);
    expect(run.stdout).toContain('server: 39 GB free of 100 GB, limit 40 GB, low');
    expect(run.stdout).toContain('server-space show');
  });

  it('does not call space equal to the limit low', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=40\n');
    setDfServer(world, 100, 40);
    const run = runSpace(world, ['check']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('limit 40 GB, ok');
    expect(run.stdout).not.toContain('low');
  });

  it('warns below 15 percent of the disk when no limit stands', () => {
    const world = trackedWorld();
    setDfServer(world, 100, 14);
    const run = runSpace(world, ['check']);
    expect(run.status).toBe(3);
    expect(run.stdout).toContain('limit 15 GB, low');
  });

  it('prints one short line with only the server disk and no vault', () => {
    const world = trackedWorld();
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['check', '--short']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toBe('ok server 50 15\n');
  });

  it('leaves the bot data out while the vault is locked and says so in the long form', () => {
    const world = trackedWorld();
    writeVaultConf(world, '/srv/bots-vault');
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['check']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('not mounted');
    expect(run.stdout.split('GB free of')).toHaveLength(2);
    const short = runSpace(world, ['check', '--short']);
    expect(short.status, short.stderr).toBe(0);
    expect(short.stdout).toBe('ok server 50 15\n');
  });

  it('measures the bot data at the mounted vault place', () => {
    const world = trackedWorld();
    writeVaultConf(world, '/srv/bots-vault');
    ctl(world, 'mounted', '');
    writeConf(world, 'BOTS_FREE_GB=10\n');
    setDfServer(world, 100, 50);
    setDfBots(world, 50, 40);
    const run = runSpace(world, ['check']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('bots: 40 GB free of 50 GB, limit 10 GB, ok');
  });

  it('measures both disks once when they share one file system', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=10\nBOTS_FREE_GB=20\nBOTS_PATH=/srv/bots-data\n');
    setDfServer(world, 100, 50, '/', '/dev/sda1');
    setDfBots(world, 100, 50, '/', '/dev/sda1');
    const run = runSpace(world, ['check']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('server: 50 GB free of 100 GB, limit 20 GB, ok');
    expect(run.stdout).not.toContain('bots:');
    const short = runSpace(world, ['check', '--short']);
    expect(short.stdout).toBe('ok server 50 20\n');
  });

  it('holds a shared disk to the higher stored limit and never to a default over a stored one', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=10\nBOTS_FREE_GB=50\nBOTS_PATH=/srv/bots-data\n');
    setDfServer(world, 100, 20, '/', '/dev/sda1');
    setDfBots(world, 100, 20, '/', '/dev/sda1');
    const low = runSpace(world, ['check']);
    expect(low.status, low.stderr).toBe(3);
    expect(low.stdout).toContain('server: 20 GB free of 100 GB, limit 50 GB, low');
    writeConf(world, 'SERVER_FREE_GB=10\nBOTS_FREE_GB=\nBOTS_PATH=/srv/bots-data\n');
    expect(runSpace(world, ['check', '--short']).stdout).toBe('ok server 20 10\n');
  });

  it('prints exact short lines for ok and for low with both disks', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=10\nBOTS_FREE_GB=20\nBOTS_PATH=/srv/bots-data\n');
    setDfServer(world, 100, 50);
    setDfBots(world, 50, 40, '/srv/bots-data');
    const ok = runSpace(world, ['check', '--short']);
    expect(ok.status, ok.stderr).toBe(0);
    expect(ok.stdout).toBe('ok server 50 10 bots 40 20\n');
    setDfBots(world, 50, 5, '/srv/bots-data');
    const low = runSpace(world, ['check', '--short']);
    expect(low.status, low.stderr).toBe(3);
    expect(low.stdout).toBe('low server 50 10 bots 5 20\n');
  });

  it('falls back to the Docker folder when Docker does not answer', () => {
    const world = trackedWorld();
    ctl(world, 'docker-info-fail', '');
    mkdirSync(join(world.root, 'var', 'lib', 'docker'), { recursive: true });
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['check', '--short']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toBe('ok server 50 15\n');
    expect(logOf(world, 'df')).toContain(`<${join(world.root, 'var', 'lib', 'docker')}>`);
  });

  it('measures the Docker folder of the settings when Docker is silent, never another disk', () => {
    const world = trackedWorld();
    ctl(world, 'docker-info-fail', '');
    writeDaemon(world, { 'data-root': '/mnt/docker' });
    ctl(world, 'df-fail-path', '/mnt/docker');
    const run = runSpace(world, ['check']);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('df cannot read /mnt/docker');
  });

  it('falls back to the root folder when the Docker folder is missing', () => {
    const world = trackedWorld();
    ctl(world, 'docker-info-fail', '');
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['check', '--short']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toBe('ok server 50 15\n');
    expect(logOf(world, 'df')).toContain(`<${world.root}/>`);
  });

  it('exits 4 when df fails, in the long and the short form', () => {
    const world = trackedWorld();
    ctl(world, 'df-fail', '');
    const long = runSpace(world, ['check']);
    expect(long.status).toBe(4);
    expect(long.stderr).toContain('df cannot read');
    const short = runSpace(world, ['check', '--short']);
    expect(short.status).toBe(4);
    expect(short.stderr).toContain('df cannot read');
  });
});

describe('server-space.sh setup', () => {
  it('installs itself and writes the settings with their modes', () => {
    const world = trackedWorld();
    const run = runSpace(world, ['setup', '--server-gb', '20', '--bots-gb', '30', '--bots-path', '/srv/bots-data']);
    expect(run.status, run.stderr).toBe(0);
    const installed = join(world.root, 'usr', 'local', 'sbin', 'server-space');
    expect(existsSync(installed)).toBe(true);
    expect(statSync(installed).mode & 0o777).toBe(0o755);
    expect(readFileSync(installed, 'utf8')).toBe(readFileSync(SCRIPT, 'utf8'));
    const confPath = join(world.root, 'etc', 'server-space.conf');
    expect(statSync(confPath).mode & 0o777).toBe(0o644);
    expect(readConf(world)).toEqual({ SERVER_FREE_GB: '20', BOTS_FREE_GB: '30', BOTS_PATH: '/srv/bots-data' });
  });

  it('keeps a stored value that a later setup does not name', () => {
    const world = trackedWorld();
    expect(runSpace(world, ['setup', '--server-gb', '20', '--bots-gb', '30', '--bots-path', '/srv/bots-data']).status).toBe(0);
    expect(runSpace(world, ['setup', '--server-gb', '25']).status).toBe(0);
    expect(readConf(world)).toEqual({ SERVER_FREE_GB: '25', BOTS_FREE_GB: '30', BOTS_PATH: '/srv/bots-data' });
  });

  it('takes a stored limit away again for the value default', () => {
    const world = trackedWorld();
    expect(runSpace(world, ['setup', '--server-gb', '20', '--bots-gb', '30', '--bots-path', '/srv/bots-data']).status).toBe(0);
    expect(runSpace(world, ['setup', '--server-gb', 'default', '--bots-gb', 'default']).status).toBe(0);
    expect(readConf(world)).toEqual({ SERVER_FREE_GB: '', BOTS_FREE_GB: '', BOTS_PATH: '/srv/bots-data' });
  });

  it('changes nothing on wrong values', () => {
    const world = trackedWorld();
    writeDaemon(world, '{"keep":true}\n');
    const badRuns: string[][] = [
      ['setup', '--server-gb', '0'],
      ['setup', '--server-gb', 'abc'],
      ['setup', '--bots-gb', '100000'],
      ['setup', '--cache-gb', '0'],
      ['setup', '--cache-gb', '10', '--server-gb', '999999'],
      ['setup', '--bots-path', 'relative/path'],
      ['setup', '--bots-path', '/srv/bots\tdata'],
      ['setup', '--bogus', '3'],
      ['setup', '--server-gb'],
      ['setup', 'extra'],
    ];
    for (const args of badRuns) {
      expect(runSpace(world, args).status, args.join(' ')).toBe(1);
    }
    expect(readFileSync(daemonPath(world), 'utf8')).toBe('{"keep":true}\n');
    expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'))).toBe(false);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
    expect(logOf(world, 'dockerd')).toBe('');
  });

  it('keeps every other Docker setting, keeps the old file and prints the restart line', () => {
    const world = trackedWorld();
    const original = {
      'log-driver': 'json-file',
      'storage-driver': 'overlay2',
      builder: { gc: { enabled: false, defaultKeepStorage: '1GB', custom: true }, other: 7 },
    };
    writeDaemon(world, original);
    const originalText = readFileSync(daemonPath(world), 'utf8');
    const run = runSpace(world, ['setup', '--cache-gb', '10']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('sudo systemctl restart docker');
    expect(run.stdout).toContain('restarts every container');
    expect(run.stdout).toContain('look for running jobs first');
    expect(readDaemon(world)).toEqual({
      'log-driver': 'json-file',
      'storage-driver': 'overlay2',
      builder: { gc: { enabled: true, defaultKeepStorage: '10GB', custom: true }, other: 7 },
    });
    expect(readFileSync(`${daemonPath(world)}.before-server-space`, 'utf8')).toBe(originalText);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json', 'daemon.json.before-server-space']);
    expect(logOf(world, 'dockerd')).toContain('<--validate>');
    expect(logOf(world, 'dockerd')).toContain('<--config-file>');
    expect(logOf(world, 'dockerd')).toContain(join(world.root, 'etc', 'docker'));
  });

  it('says nothing changed on a second identical cache setup and keeps the first backup', () => {
    const world = trackedWorld();
    writeDaemon(world, { builder: { gc: { enabled: false, defaultKeepStorage: '1GB' } }, keep: 1 });
    const originalText = readFileSync(daemonPath(world), 'utf8');
    expect(runSpace(world, ['setup', '--cache-gb', '10']).status).toBe(0);
    const afterFirst = readFileSync(daemonPath(world), 'utf8');
    const again = runSpace(world, ['setup', '--cache-gb', '10']);
    expect(again.status, again.stderr).toBe(0);
    expect(again.stdout).toContain('nothing changed');
    expect(again.stdout).not.toContain('sudo systemctl restart docker');
    expect(readFileSync(daemonPath(world), 'utf8')).toBe(afterFirst);
    expect(readFileSync(`${daemonPath(world)}.before-server-space`, 'utf8')).toBe(originalText);
  });

  it('changes nothing when daemon.json is not a usable object', () => {
    const world = trackedWorld();
    for (const raw of ['{nope\n', '[1,2]\n', '"text"\n', '{"builder":"no"}\n']) {
      writeDaemon(world, raw);
      const run = runSpace(world, ['setup', '--cache-gb', '10']);
      expect(run.status, raw).toBe(4);
      expect(readFileSync(daemonPath(world), 'utf8')).toBe(raw);
      expect(existsSync(`${daemonPath(world)}.before-server-space`)).toBe(false);
      expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
      expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
    }
  });

  it('changes nothing when dockerd refuses the new file', () => {
    const world = trackedWorld();
    writeDaemon(world, { keep: true });
    ctl(world, 'dockerd-fail', '');
    const before = readFileSync(daemonPath(world), 'utf8');
    const run = runSpace(world, ['setup', '--cache-gb', '10']);
    expect(run.status).toBe(4);
    expect(readFileSync(daemonPath(world), 'utf8')).toBe(before);
    expect(existsSync(`${daemonPath(world)}.before-server-space`)).toBe(false);
    expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
  });

  it('leaves cache rules of the user alone, because they would switch the limit off', () => {
    for (const key of ['policy', 'defaultReservedSpace', 'defaultMaxUsedSpace', 'defaultMinFreeSpace']) {
      const world = trackedWorld();
      writeDaemon(world, { builder: { gc: { [key]: key === 'policy' ? [{ maxUsedSpace: '50GB' }] : '50GB' } } });
      const before = readFileSync(daemonPath(world), 'utf8');
      const run = runSpace(world, ['setup', '--cache-gb', '10']);
      expect(run.status, key).toBe(4);
      expect(run.stderr).toContain(key);
      expect(readFileSync(daemonPath(world), 'utf8')).toBe(before);
    }
  });

  it('keeps a closed daemon.json closed', () => {
    const world = trackedWorld();
    writeDaemon(world, { 'http-proxy': 'http://user:word@proxy.example' });
    chmodSync(daemonPath(world), 0o600);
    const run = runSpace(world, ['setup', '--cache-gb', '10']);
    expect(run.status).toBe(0);
    expect(statSync(daemonPath(world)).mode & 0o777).toBe(0o600);
  });

  it('stops before the replacement when the old daemon.json cannot be kept', () => {
    const world = trackedWorld();
    writeDaemon(world, { debug: true });
    const before = readFileSync(daemonPath(world), 'utf8');
    // A full disk leaves a part of the copy behind before cp fails.
    stub(world.binDir, 'cp', '#!/bin/sh\nfor last in "$@"; do :; done\nprintf part > "$last"\nexit 1\n');
    const run = runSpace(world, ['setup', '--server-gb', '20', '--cache-gb', '10']);
    expect(run.status).toBe(4);
    expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'))).toBe(false);
    expect(run.stdout).not.toContain('systemctl restart docker');
    expect(readFileSync(daemonPath(world), 'utf8')).toBe(before);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
  });

  it('changes nothing when the program itself cannot be installed', () => {
    const world = trackedWorld();
    writeDaemon(world, { debug: true });
    stub(world.binDir, 'install', '#!/bin/sh\nfor last in "$@"; do :; done\nprintf part > "$last"\nexit 1\n');
    const run = runSpace(world, ['setup', '--server-gb', '20', '--cache-gb', '10']);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('nothing changed');
    expect(readdirSync(join(world.root, 'usr', 'local', 'sbin'))).toEqual([]);
    expect(readdirSync(join(world.root, 'etc'))).toEqual(['docker']);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
  });

  it('changes nothing when the new daemon.json cannot take its place', () => {
    const world = trackedWorld();
    writeDaemon(world, { debug: true });
    const before = readFileSync(daemonPath(world), 'utf8');
    stub(world.binDir, 'mv', '#!/bin/sh\nfor last in "$@"; do :; done\ncase "$last" in */daemon.json) exit 1 ;; esac\nexec /bin/mv "$@"\n');
    const run = runSpace(world, ['setup', '--server-gb', '20', '--cache-gb', '10']);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('nothing changed');
    expect(readFileSync(daemonPath(world), 'utf8')).toBe(before);
    expect(readdirSync(join(world.root, 'usr', 'local', 'sbin'))).toEqual([]);
    expect(readdirSync(join(world.root, 'etc'))).toEqual(['docker']);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
  });

  it('replaces an older limit that is written in another case', () => {
    const world = trackedWorld();
    writeDaemon(world, { builder: { gc: { defaultkeepstorage: '20GB' } } });
    expect(runSpace(world, ['setup', '--cache-gb', '10']).status).toBe(0);
    expect(readDaemon(world)).toEqual({ builder: { gc: { enabled: true, defaultKeepStorage: '10GB' } } });
  });

  it('changes nothing when daemon.json is a symlink', () => {
    const world = trackedWorld();
    mkdirSync(join(world.root, 'etc', 'docker'), { recursive: true });
    const target = join(world.root, 'etc', 'docker', 'real.json');
    writeFileSync(target, '{"keep":true}\n');
    symlinkSync(target, daemonPath(world));
    const run = runSpace(world, ['setup', '--cache-gb', '10']);
    expect(run.status).toBe(4);
    expect(readFileSync(target, 'utf8')).toBe('{"keep":true}\n');
    expect(lstatSync(daemonPath(world)).isSymbolicLink()).toBe(true);
    expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json', 'real.json']);
  });

  it('creates daemon.json with the cache block when none stands', () => {
    const world = trackedWorld();
    const run = runSpace(world, ['setup', '--cache-gb', '7']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('sudo systemctl restart docker');
    expect(readDaemon(world)).toEqual({ builder: { gc: { enabled: true, defaultKeepStorage: '7GB' } } });
    expect(existsSync(`${daemonPath(world)}.before-server-space`)).toBe(false);
    expect(readdirSync(join(world.root, 'etc', 'docker'))).toEqual(['daemon.json']);
  });

  it('prints the block by hand and changes nothing without python3 when a file stands', () => {
    const world = trackedWorld();
    writeDaemon(world, '{"keep":true}\n');
    const run = runSpace(world, ['setup', '--cache-gb', '10'], { PATH: pathWithoutPython(world) });
    expect(run.status).toBe(4);
    expect(run.stdout + run.stderr).toContain('"defaultKeepStorage": "10GB"');
    expect(run.stdout + run.stderr).toContain('"enabled": true');
    expect(readFileSync(daemonPath(world), 'utf8')).toBe('{"keep":true}\n');
    expect(existsSync(join(world.root, 'etc', 'server-space.conf'))).toBe(false);
  });

  it('writes the block directly without python3 when no file stands', () => {
    const world = trackedWorld();
    const run = runSpace(world, ['setup', '--cache-gb', '10'], { PATH: pathWithoutPython(world) });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('sudo systemctl restart docker');
    expect(readDaemon(world)).toEqual({ builder: { gc: { enabled: true, defaultKeepStorage: '10GB' } } });
  });
});

describe('server-space.sh show', () => {
  it('prints the disks, docker system df, the cache limit and every clean-up line without running one', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=10\nBOTS_FREE_GB=20\nBOTS_PATH=/srv/bots-data\n');
    setDfServer(world, 100, 50);
    setDfBots(world, 50, 40, '/srv/bots-data');
    writeDaemon(world, { builder: { gc: { enabled: true, defaultKeepStorage: '12GB' } } });
    ctl(world, 'docker-system-df', 'TYPE TOTAL SIZE\nBuild Cache 1 3GB\n');
    const run = runSpace(world, ['show']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('server: 50 GB free of 100 GB, limit 10 GB, ok');
    expect(run.stdout).toContain('bots: 40 GB free of 50 GB, limit 20 GB, ok');
    expect(run.stdout).toContain('Build Cache 1 3GB');
    expect(run.stdout).toContain('cache limit: 12GB');
    expect(run.stdout).toContain('docker builder prune');
    expect(run.stdout).toContain('docker image prune');
    expect(run.stdout).toContain('bots cloud list');
    expect(run.stdout).toContain('bots cloud remove <job>');
    expect(run.stdout).toContain('bots host trees');
    expect(logOf(world, 'docker')).not.toContain('prune');
    expect(logOf(world, 'bots')).toBe('');
  });

  it('names the cache limit under each name Docker reads, with and without python3', () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ defaultReservedSpace: '10GB' }, '10GB'],
      [{ defaultReservedSpace: '10GB', defaultMaxUsedSpace: '30GB' }, '30GB'],
      [{ defaultKeepStorage: '10GB', policy: [{ maxUsedSpace: '50GB' }] }, 'set by your own cache rules in daemon.json'],
      [{ defaultReservedSpace: '10GB', defaultMinFreeSpace: '20GB' }, 'set by your own cache rules in daemon.json'],
    ];
    for (const [rules, shown] of cases) {
      const world = trackedWorld();
      writeDaemon(world, { builder: { gc: { enabled: true, ...rules } } });
      expect(runSpace(world, ['show']).stdout).toContain(`cache limit: ${shown}\n`);
    }
    const world = trackedWorld();
    writeDaemon(world, { builder: { gc: { enabled: true, defaultReservedSpace: '10GB' } } });
    expect(runSpace(world, ['show'], { PATH: pathWithoutPython(world) }).stdout).toContain('cache limit: unknown without python3');
  });

  it('still exits 0 when a disk is low', () => {
    const world = trackedWorld();
    writeConf(world, 'SERVER_FREE_GB=90\n');
    setDfServer(world, 100, 50);
    const run = runSpace(world, ['show']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('limit 90 GB, low');
  });

  it('says Docker is out of reach and prints the rest anyway', () => {
    const world = trackedWorld();
    setDfServer(world, 100, 50);
    ctl(world, 'docker-system-df-fail', '');
    const run = runSpace(world, ['show']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('Docker out of reach');
    expect(run.stdout).toContain('cache limit: no limit');
    expect(run.stdout).toContain('docker builder prune');
    expect(run.stdout).toContain('bots host trees');
    expect(logOf(world, 'docker')).not.toContain('prune');
  });
});
