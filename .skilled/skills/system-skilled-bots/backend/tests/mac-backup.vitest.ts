// ───────────────────────────────────────────────────────────────────
// MODULE: Mac Backup Script Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case runs the script with stand-ins for ssh, date, osascript,
// launchctl and plutil first on PATH. The date stand-in reads its time from
// a file, so a case moves the clock on by nights. The ssh stand-in sends the
// bytes a case wrote for it. No program of those names runs for real, and
// all folders of the script lie in a fresh test folder.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

afterEach(cleanupTemp);

const SCRIPT = join(dirname(new URL(import.meta.url).pathname), '..', 'scripts', 'mac-backup.sh');
const HOUR = 3600;
const DAY = 24 * HOUR;
/** Four in the morning in UTC, an hour after a backup falls due. */
const NIGHT = Date.parse('2027-01-05T04:00:00Z') / 1000;

const STUB_SOURCE = String.raw`#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const dir = path.dirname(process.argv[1]);
const tool = path.basename(process.argv[1]);
const argv = process.argv.slice(2);
const read = (name, fallback) => { try { return fs.readFileSync(path.join(dir, name)); } catch { return Buffer.from(fallback); } };
if (tool === 'date') {
  const at = new Date(Number(read('now', '0').toString()) * 1000).toISOString();
  const fields = { '%s': read('now', '0').toString(), '%Y': at.slice(0, 4), '%m': at.slice(5, 7), '%d': at.slice(8, 10), '%H': at.slice(11, 13), '%M': at.slice(14, 16), '%S': at.slice(17, 19) };
  process.stdout.write(argv[argv.length - 1].slice(1).replace(/%[a-zA-Z]/g, (name) => fields[name]) + '\n');
  process.exit(0);
}
fs.appendFileSync(path.join(dir, 'calls.jsonl'), JSON.stringify({ tool, argv, stdin: tool === 'ssh' ? fs.readFileSync(0, 'utf8') : '' }) + '\n');
if (tool === 'ssh') {
  const wait = Number(read('ssh-ms', '0').toString());
  if (wait > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
  fs.writeSync(2, read('ssh-stderr', ''));
  const body = read('ssh-stdout', '');
  for (let at = 0; at < body.length;) at += fs.writeSync(1, body, at);
  process.exit(Number(read('ssh-exit', '0').toString()));
}
if (tool === 'mv') {
  // A state file that cannot be written stands for a full disk.
  if (argv[argv.length - 1].endsWith('/backup.state') && read('disk-full', '').length > 0) process.exit(1);
  process.exit(require('node:child_process').spawnSync('/bin/mv', argv, { stdio: 'inherit' }).status);
}
process.exit(0);
`;

interface World {
  home: string;
  state: string;
  files: string;
  stubs: string;
}

function makeWorld(isPaired = true): World {
  const root = tempDir('mac-backup-');
  const home = join(root, 'home');
  const stubs = join(root, 'stubs');
  const unlock = join(home, '.local', 'share', 'bots-unlock');
  mkdirSync(unlock, { recursive: true });
  mkdirSync(stubs);
  for (const name of ['ssh', 'date', 'osascript', 'launchctl', 'plutil', 'mv']) writeFileSync(join(stubs, name), STUB_SOURCE, { mode: 0o755 });
  if (isPaired) {
    writeFileSync(join(unlock, 'ssh_key'), 'made-up\n');
    writeFileSync(join(unlock, 'known_hosts'), 'made-up\n');
    writeFileSync(join(unlock, 'server.conf'), 'SERVER_ADDR=100.64.0.5\nSERVER_NAME=bots\nPUBLIC_ADDR=203.0.113.10\n');
  }
  // Nothing may read the key of the vault, so a read of it fails here.
  writeFileSync(join(unlock, 'vault.key'), 'made-up-vault-key', { mode: 0o000 });
  const state = join(home, '.local', 'share', 'bots-backup');
  const world = { home, state, files: join(state, 'files'), stubs };
  setClock(world, NIGHT);
  return world;
}

function setClock(world: World, seconds: number): void {
  writeFileSync(join(world.stubs, 'now'), String(seconds));
}

function trailerOf(body: Buffer): string {
  return `\nbots-backup 1 ${String(body.length).padStart(15, '0')} ${createHash('sha256').update(body).digest('hex')}\n`;
}

/** What the server sends next. */
function answer(world: World, bytes: Buffer | string, code = 0, words = ''): void {
  writeFileSync(join(world.stubs, 'ssh-stdout'), bytes);
  writeFileSync(join(world.stubs, 'ssh-exit'), String(code));
  writeFileSync(join(world.stubs, 'ssh-stderr'), words);
}

/** A whole answer whose body holds every byte value, line ends and zeros included. */
function goodAnswer(world: World, mark = 'one'): Buffer {
  const body = Buffer.concat([Buffer.from(`made-up ${mark}\n`), Buffer.from(Array.from({ length: 70_000 }, (_, at) => at % 256))]);
  answer(world, Buffer.concat([body, Buffer.from(trailerOf(body))]));
  return body;
}

function envOf(world: World): NodeJS.ProcessEnv {
  return { PATH: `${world.stubs}:${process.env.PATH ?? ''}`, HOME: world.home };
}

function run(world: World, args: string[]) {
  const done = spawnSync('/bin/bash', [SCRIPT, ...args], { env: envOf(world), encoding: 'utf8', timeout: 30_000 });
  return { status: done.status, stdout: done.stdout, stderr: done.stderr };
}

function calls(world: World, tool: string): Array<{ argv: string[]; stdin: string }> {
  const file = join(world.stubs, 'calls.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { tool: string; argv: string[]; stdin: string }).filter((call) => call.tool === tool);
}

const kept = (world: World): string[] => readdirSync(world.files).sort();

describe('mac-backup.sh run', () => {
  it('keeps a whole backup under its own name and closes the folder to others', () => {
    const world = makeWorld();
    const body = goodAnswer(world);
    const done = run(world, ['run']);
    expect(done.status, done.stderr).toBe(0);
    expect(done.stderr).toBe('');
    expect(kept(world)).toEqual(['bots-2027-01-05T040000Z.age']);
    const file = join(world.files, 'bots-2027-01-05T040000Z.age');
    expect(readFileSync(file).equals(body)).toBe(true);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(world.files).mode & 0o777).toBe(0o700);
    expect(statSync(world.state).mode & 0o777).toBe(0o700);
    const asked = calls(world, 'ssh');
    expect(asked).toHaveLength(1);
    expect(asked[0]?.argv.slice(-2)).toEqual(['bots-unlock@100.64.0.5', 'backup']);
    expect(asked[0]?.argv).toContain('StrictHostKeyChecking=yes');
    expect(asked[0]?.stdin).toBe('');
  });

  it('keeps the last good file when the next stream is cut, wrong or too short', () => {
    const world = makeWorld();
    goodAnswer(world);
    expect(run(world, ['run']).status).toBe(0);
    const good = readFileSync(join(world.files, 'bots-2027-01-05T040000Z.age'));
    const next = Buffer.from('the next made-up backup');
    const whole = Buffer.concat([next, Buffer.from(trailerOf(next))]);
    const flipped = Buffer.from(whole);
    flipped[3] = (flipped[3] ?? 0) ^ 1;
    const broken: Array<[string, Buffer, string]> = [
      ['cut in the middle', next.subarray(0, 10), 'was cut'],
      ['cut in the proof', whole.subarray(0, whole.length - 1), 'was cut'],
      ['a byte that changed', flipped, 'checksum'],
      ['bytes that went missing', whole.subarray(5), 'the server named'],
      ['nothing at all', Buffer.alloc(0), 'was cut'],
      ['an empty backup', Buffer.from(trailerOf(Buffer.alloc(0))), 'the server named'],
    ];
    for (const [name, bytes, words] of broken) {
      setClock(world, NIGHT + DAY);
      answer(world, bytes);
      const done = run(world, ['run']);
      expect(done.status, name).toBe(2);
      expect(done.stderr, name).toContain(words);
      expect(kept(world), name).toEqual(['bots-2027-01-05T040000Z.age']);
      expect(readFileSync(join(world.files, 'bots-2027-01-05T040000Z.age')).equals(good)).toBe(true);
    }
    // A failed command of the server counts, also when its bytes look whole.
    answer(world, whole, 4, 'server-vault: the bots made no backup\n');
    expect(run(world, ['run']).stderr).toContain('the server ended with 4: server-vault: the bots made no backup');
    expect(kept(world)).toEqual(['bots-2027-01-05T040000Z.age']);
  });

  it('leaves the newest 14 of 16 files and no other file is touched', () => {
    const world = makeWorld();
    mkdirSync(world.files, { recursive: true });
    const names = Array.from({ length: 15 }, (_, at) => `bots-2026-12-${String(at + 10)}T030000Z.age`);
    for (const name of [...names, 'my-own-copy.age', 'bots-keep-this.age']) writeFileSync(join(world.files, name), name);
    answer(world, 'broken');
    expect(run(world, ['run']).status).toBe(2);
    expect(kept(world)).toHaveLength(17);
    goodAnswer(world);
    expect(run(world, ['run']).status).toBe(0);
    expect(kept(world)).toEqual([...names.slice(2), 'bots-2027-01-05T040000Z.age', 'bots-keep-this.age', 'my-own-copy.age'].sort());
  });

  it('never removes the file of this run, also when the clock is behind', () => {
    const world = makeWorld();
    mkdirSync(world.files, { recursive: true });
    const names = Array.from({ length: 14 }, (_, at) => `bots-2027-02-${String(at + 10)}T030000Z.age`);
    for (const name of names) writeFileSync(join(world.files, name), name);
    goodAnswer(world);
    expect(run(world, ['run']).status).toBe(0);
    expect(kept(world)).toEqual(['bots-2027-01-05T040000Z.age', ...names.slice(1)]);
  });

  it('writes down what ssh said when no connection came', () => {
    const world = makeWorld();
    answer(world, '', 255, 'a warning before it\r\nHost key \u001b[31mverification failed.\r\n');
    expect(run(world, ['run'])).toMatchObject({ status: 2, stderr: 'no backup, ssh made no connection: Host key [31mverification failed.\n' });
    expect(readFileSync(join(world.state, 'backup.log'), 'utf8')).toContain('ssh made no connection: Host key [31mverification failed.\n');
  });

  it('removes what a killed run left and runs only once at a time', async () => {
    const world = makeWorld();
    mkdirSync(world.files, { recursive: true });
    writeFileSync(join(world.files, '.partial.abc123'), 'half');
    goodAnswer(world);
    writeFileSync(join(world.stubs, 'ssh-ms'), '1500');
    const first = spawn('/bin/bash', [SCRIPT, 'run'], { env: envOf(world), stdio: 'ignore' });
    const ended = new Promise((done) => first.once('close', done));
    while (calls(world, 'ssh').length === 0) await new Promise((done) => setTimeout(done, 20));
    expect(run(world, ['run'])).toMatchObject({ status: 2, stderr: expect.stringContaining('still busy') });
    expect(await ended).toBe(0);
    expect(kept(world)).toEqual(['bots-2027-01-05T040000Z.age']);
  });
});

describe('mac-backup.sh run --due', () => {
  it('fetches once a night, also at a late wake, and waits an hour after a busy host', () => {
    const world = makeWorld();
    goodAnswer(world);
    expect(run(world, ['run', '--due']).status).toBe(0);
    setClock(world, NIGHT + 20 * HOUR);
    expect(run(world, ['run', '--due']).status).toBe(0);
    setClock(world, NIGHT + 22.9 * HOUR);
    expect(run(world, ['run', '--due']).status).toBe(0);
    expect(calls(world, 'ssh')).toHaveLength(1);

    // The Mac slept until eleven and the host is busy then.
    const wake = NIGHT + DAY + 7 * HOUR;
    setClock(world, wake);
    answer(world, '', 5, 'server-vault: made up\n');
    expect(run(world, ['run', '--due'])).toMatchObject({ status: 2, stderr: expect.stringContaining('next try in an hour') });
    setClock(world, wake + 900);
    expect(run(world, ['run', '--due']).status).toBe(0);
    expect(calls(world, 'ssh')).toHaveLength(2);
    goodAnswer(world, 'two');
    setClock(world, wake + HOUR);
    expect(run(world, ['run', '--due']).status).toBe(0);
    expect(calls(world, 'ssh')).toHaveLength(3);
    expect(kept(world)).toHaveLength(2);
  });

  it('tries again at the next look when the server was out of reach', () => {
    const world = makeWorld();
    answer(world, '', 255);
    expect(run(world, ['run', '--due']).status).toBe(2);
    setClock(world, NIGHT + 900);
    expect(run(world, ['run', '--due']).status).toBe(2);
    expect(calls(world, 'ssh')).toHaveLength(2);
  });

  it('is not held up by a last good time that lies ahead, and still counts the nights', () => {
    const world = makeWorld();
    mkdirSync(world.state, { recursive: true });
    const ahead = NIGHT + 100 * DAY;
    writeFileSync(join(world.state, 'backup.state'), `FIRST_AT=${ahead}\nLAST_GOOD_AT=${ahead}\nLAST_TRY_AT=${ahead}\nNOTICED_AT=\n`);
    answer(world, '', 255);
    for (const [nights, notices] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) {
      setClock(world, NIGHT + nights * DAY);
      expect(run(world, ['run', '--due']).status).toBe(2);
      expect(calls(world, 'ssh')).toHaveLength(nights + 1);
      expect(calls(world, 'osascript')).toHaveLength(notices);
    }
  });

  it('gives no notice it cannot remember, and gives it once the disk has room', () => {
    const world = makeWorld();
    goodAnswer(world);
    expect(run(world, ['run', '--due']).status).toBe(0);
    answer(world, '', 255);
    writeFileSync(join(world.stubs, 'disk-full'), 'yes');
    for (const late of [0, 900, 1800]) {
      setClock(world, NIGHT + 2 * DAY + late);
      expect(run(world, ['run', '--due']).status).toBe(2);
    }
    expect(calls(world, 'osascript')).toHaveLength(0);
    writeFileSync(join(world.stubs, 'disk-full'), '');
    for (const late of [2700, 3600]) {
      setClock(world, NIGHT + 2 * DAY + late);
      expect(run(world, ['run', '--due']).status).toBe(2);
    }
    expect(calls(world, 'osascript')).toHaveLength(1);
  });

  it('gives one notice after two nights without a good file and a new one only after a good file', () => {
    const world = makeWorld();
    goodAnswer(world);
    expect(run(world, ['run', '--due']).status).toBe(0);
    const failAt = (seconds: number): void => {
      setClock(world, seconds);
      answer(world, '', 255);
      expect(run(world, ['run', '--due']).status).toBe(2);
    };
    failAt(NIGHT + DAY);
    failAt(NIGHT + DAY + 5 * HOUR);
    expect(calls(world, 'osascript')).toHaveLength(0);
    failAt(NIGHT + 2 * DAY);
    expect(calls(world, 'osascript')).toHaveLength(1);
    expect(calls(world, 'osascript')[0]?.argv.slice(-2)).toEqual(['Bots backup missing', 'bots: two nights without a good backup, see mac-backup.sh status']);
    failAt(NIGHT + 2 * DAY + 5 * HOUR);
    failAt(NIGHT + 3 * DAY);
    expect(calls(world, 'osascript')).toHaveLength(1);
    expect(readFileSync(join(world.state, 'backup.log'), 'utf8').split('two nights without')).toHaveLength(2);

    goodAnswer(world);
    setClock(world, NIGHT + 4 * DAY);
    expect(run(world, ['run', '--due']).status).toBe(0);
    failAt(NIGHT + 5 * DAY);
    expect(calls(world, 'osascript')).toHaveLength(1);
    failAt(NIGHT + 6 * DAY);
    expect(calls(world, 'osascript')).toHaveLength(2);
  });

  it('counts the nights from its first run when no backup ever came', () => {
    const world = makeWorld(false);
    for (const [nights, notices] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) {
      setClock(world, NIGHT + nights * DAY);
      expect(run(world, ['run', '--due'])).toMatchObject({ status: 2, stderr: expect.stringContaining('no server is paired') });
      expect(calls(world, 'osascript')).toHaveLength(notices);
    }
    expect(calls(world, 'ssh')).toHaveLength(0);
  });
});

describe('mac-backup.sh job, status and use', () => {
  it('installs a job that looks for a due backup, shows it and removes it with the files kept', () => {
    const world = makeWorld();
    goodAnswer(world);
    expect(run(world, ['run']).status).toBe(0);
    writeFileSync(join(world.files, 'bots-my-own-copy.age'), 'mine');
    const installed = run(world, ['install-job']);
    expect(installed.status, installed.stderr).toBe(0);
    const plist = join(world.home, 'Library', 'LaunchAgents', 'com.skilled.bots-backup.plist');
    const text = readFileSync(plist, 'utf8');
    expect(text).toContain(`<string>${join(world.state, 'mac-backup.sh')}</string>\n        <string>run</string>\n        <string>--due</string>`);
    expect(text).toContain('<integer>900</integer>');
    expect(readFileSync(join(world.state, 'mac-backup.sh'), 'utf8')).toBe(readFileSync(SCRIPT, 'utf8'));
    const status = run(world, ['status']).stdout;
    expect(status).toContain(`job: ${plist}`);
    expect(status).toContain('server: bots');
    expect(status).toContain('backups: 1, newest: bots-2027-01-05T040000Z.age');
    const removed = run(world, ['remove-job']);
    expect(removed.status, removed.stderr).toBe(0);
    expect(existsSync(plist)).toBe(false);
    expect(kept(world)).toHaveLength(2);
    expect(calls(world, 'launchctl').map((call) => call.argv[0])).toEqual(['bootout', 'bootstrap', 'bootout']);
  });

  it('installs no job without a paired server', () => {
    const world = makeWorld(false);
    expect(run(world, ['install-job'])).toMatchObject({ status: 2, stderr: expect.stringContaining('mac-unlock.sh pair') });
    expect(calls(world, 'launchctl')).toHaveLength(0);
  });

  it('refuses a server outside Tailscale', () => {
    const world = makeWorld();
    writeFileSync(join(world.home, '.local', 'share', 'bots-unlock', 'server.conf'), 'SERVER_ADDR=203.0.113.10\n');
    expect(run(world, ['run']).status).toBe(2);
    expect(calls(world, 'ssh')).toHaveLength(0);
  });

  it('exits 1 on wrong use and calls nothing', () => {
    const world = makeWorld();
    for (const args of [[], ['fetch'], ['run', 'now'], ['status', 'x'], ['locked', 'run']]) expect(run(world, args).status, args.join(' ')).toBe(1);
    expect(calls(world, 'ssh')).toHaveLength(0);
  });

  it('works without the tools and options that macOS does not have', () => {
    const code = readFileSync(SCRIPT, 'utf8').split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
    for (const gnuOnly of [/date -d/, /\bstat -c/, /readlink -f/, /sed -i/, /head -c -/, /\btruncate\b/, /\btimeout\b/, /mapfile|readarray/, /declare -A/, /\$\{[a-z_]+(,,|\^\^)\}/, /grep -P/]) expect(code).not.toMatch(gnuOnly);
  });
});
