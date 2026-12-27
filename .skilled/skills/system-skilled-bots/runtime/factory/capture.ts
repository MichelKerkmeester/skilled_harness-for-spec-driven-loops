// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Capture
// ───────────────────────────────────────────────────────────────────
//
// From one commit to pictures and measured values of its running pages. The
// code of a branch runs here outside the bot sandbox, so it never runs free:
// build, preview and Chrome each start under a lock that denies everything
// it does not name, and a self-test tries the forbidden things first. On
// macOS the lock is a seatbelt profile and Chrome's own sandbox cannot start
// inside it, so that profile is the only wall there. On Linux the lock is
// bubblewrap over a network of its own, and Chrome keeps its own sandbox
// inside it.
//
// The pictures and the logs are written by this process and never by the
// confined ones, which could otherwise lead a write or a read elsewhere with
// a link. A picture that is not what a person would see is refused with its
// cause, because a comparison would blame the code for it.

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';

import { gitPins } from '../lib/pull-request.js';
import { SANDBOX_EXEC } from '../lib/seatbelt.js';
import { STATE_DIR_MODE } from '../lib/state-root.js';
import { findBubblewrap, findChrome, linuxBridgeDir, linuxBrowserEnd, linuxLockCommand, linuxProcessesIn, linuxReadBinds, linuxStartRefusal, linuxSystemLinks, linuxUnavailable, outsideEntry } from './capture-lock-linux.js';
import { gitEnv } from './commit-build.js';
import { decodePng } from './parity-report.js';

import type { ChildProcess } from 'node:child_process';
import type { AddressInfo, Server } from 'node:net';
import type { Readable, Writable } from 'node:stream';

import type { Result } from '../lib/repo-config.js';
import type { WorkPlace } from './commit-build.js';
import type { PreviewAddress } from './design-map.js';
import type { MeasuredPage, ReportOnlyInput } from './parity-compare.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One address to photograph, in one state. */
export interface ShotRequest {
  /** Names the shot in the answer. It never becomes a path. */
  id: string;
  at: PreviewAddress;
  /** The size of the design frame. The picture is as wide as this and as high as the page, if that is higher. */
  width: number;
  height: number;
  theme: 'light' | 'dark';
  /** The state that one element is held in, as if the pointer or the keyboard were on it. */
  force: { selector: string; state: 'hover' | 'focus' } | null;
  /** Every selector to look up. How many matches are right is for the comparison to say. */
  selectors: readonly string[];
  /** Also measure visible focus and the overflow at other widths, after the picture. It takes some seconds. */
  withReportOnly?: boolean;
}

/** What one capture needs. */
export interface CaptureInput {
  /** Where git finds the commit. */
  place: WorkPlace;
  commit: string;
  /** The folder whose `node_modules` the commit runs with, or null when it needs none. */
  packages: string | null;
  /** Shell commands. The two servers listen on this Mac's loopback address, at the number in the place of `{port}`. */
  commands: { build: string | null; preview: string; stories: string | null };
  /** Belongs to this capture alone. What an earlier try left in it is removed first. */
  folder: string;
  shots: readonly ShotRequest[];
  /** Lines that make an opening in the lock of this host. Only tests set it, to see the self-test find one. */
  openings?: string;
}

/** One accepted picture. Two captures of one commit give equal values. */
export interface Shot {
  /** The path of the PNG file. Its top left corner is the zero point of every box. */
  picture: string;
  /** The path of the JSON file that holds `page`. */
  valuesFile: string;
  page: MeasuredPage;
  /** Only when asked for. A failure in it stands inside of it and leaves the shot as it is. */
  reportOnly?: Pick<ReportOnlyInput, 'focus' | 'widths'>;
  /** Addresses outside the preview that the page asked for and did not get. */
  blocked: string[];
}

/** The outcome of each asked shot, in the asked order. */
export interface Capture {
  /** A refusal is `capture-invalid`, or `selector-not-unique` for a forced state, with the cause. */
  shots: { id: string; result: Result<Shot> }[];
}

const CHROME_APP = '/Applications/Google Chrome.app';
const CHROME = join(CHROME_APP, 'Contents', 'MacOS', 'Google Chrome');
const LSOF = '/usr/sbin/lsof';

/** What every page reads as the present. */
export const FIXED_TIME = '2026-01-15T12:00:00.000Z';

const EXPORT_TIMEOUT_MS = 300_000;
const SELF_TEST_TIMEOUT_MS = 30_000;
const BUILD_TIMEOUT_MS = 900_000;
const PREVIEW_START_TIMEOUT_MS = 120_000;
const CHROME_TIMEOUT_MS = 30_000;
const PAGE_LOAD_TIMEOUT_MS = 30_000;
const SETTLE_TIMEOUT_MS = 10_000;
/** Between two frames that are held against each other. */
const FRAME_GAP_MS = 150;
const LAST_WORDS_MS = 1_000;
/** A higher picture shows its top again in the place of its lower part. */
const PICTURE_HEIGHT_MAX = 16_384;
const ELEMENTS_MAX = 20_000;
const LOG_TAIL_MAX = 4_000;
const SWEEPS_MAX = 5;
/** The widths of a small phone and of a large screen. */
const OVERFLOW_WIDTHS = [320, 1920];
const FOCUS_STOPS_MAX = 50;
const FOCUS_TIMEOUT_MS = 60_000;
const STOP_SIGNALS: readonly NodeJS.Signals[] = ['SIGINT', 'SIGTERM', 'SIGHUP'];
const LIST_MAX = 256 * 1024 * 1024;

// Ends a capture from any depth. `captureCommit` turns it into a refusal.
class CaptureStop extends Error {
  constructor(readonly reason: string, readonly detail: string) {
    super(`${reason}: ${detail}`);
    this.name = 'CaptureStop';
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const pause = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Whether every pixel of a picture is white. A picture too large to decode is not called empty. */
export function isAllWhite(png: Buffer): boolean {
  try {
    return decodePng(png).rgb.every((value) => value === 255);
  } catch {
    return false;
  }
}

/** Remove a folder that code of a branch wrote in. It can take away the rights to its own folders and lock a file. */
function removeTree(path: string): void {
  try {
    rmSync(path, { recursive: true, force: true });
  } catch {
    if (process.platform === 'linux') {
      // A folder without the right to write in it stands in the way of the removal itself.
      spawnSync('chmod', ['-R', 'u+rwx', path]);
    } else {
      // Neither command follows a link on its way down.
      spawnSync('/usr/bin/chflags', ['-R', '-P', 'nouchg', path]);
      spawnSync('/bin/chmod', ['-R', '-P', 'u+rwx', path]);
      // A folder without rights hides the flags of its files from the first pass.
      spawnSync('/usr/bin/chflags', ['-R', '-P', 'nouchg', path]);
    }
    rmSync(path, { recursive: true, force: true });
  }
}

/** The browser program of this host: the app of macOS, or the browser a Linux host carries. */
const chromePath = (): string => (process.platform === 'linux' ? (findChrome() ?? '/usr/bin/chromium') : CHROME);

/** Tell what this computer lacks for a capture, or null when it has everything. */
export function captureUnavailable(macTools: readonly string[] = [SANDBOX_EXEC, CHROME, LSOF]): string | null {
  if (process.platform === 'linux') return linuxUnavailable();
  if (process.platform !== 'darwin') return 'a capture needs macOS or Linux, because its confinement is sandbox-exec or bubblewrap. Run the capture on macOS or Linux.';
  return macTools.map((path) => (existsSync(path) ? null : `${path} is missing. Install the missing tool and run the capture again.`)).find((gap) => gap !== null) ?? null;
}

// ───────────────────────────────────────────────────────────────────
// 2. CONFINEMENT
// ───────────────────────────────────────────────────────────────────

// Fonts, libraries and command line tools. The data volume of the disk also shows under /System, with every home folder in it.
const SYSTEM_READS = `(allow file-read* file-test-existence file-map-executable process-exec*
  (literal "/") (subpath "/System") (subpath "/usr") (subpath "/bin") (subpath "/sbin") (subpath "/Library/Fonts") (subpath "/Library/Apple"))
(deny file-read* file-test-existence file-map-executable process-exec* (subpath "/usr/local") (subpath "/System/Volumes"))
(allow file-read* file-map-executable (subpath "/System/Volumes/Preboot/Cryptexes"))
(allow file-read* (literal "/dev/null") (literal "/dev/zero") (literal "/dev/random") (literal "/dev/urandom")
  (literal "/private/etc/hosts") (literal "/private/etc/localtime") (subpath "/private/etc/ssl")
  (subpath "/private/var/db/timezone") (literal "/private/var/select/sh"))`;

// Without the first two services Chrome aborts at its start. The third is how its own processes find each other.
const CHROME_SERVICES = `(allow mach-lookup (global-name "com.apple.coreservices.launchservicesd") (global-name "com.apple.windowserver.active"))
(allow mach-lookup mach-register (global-name-prefix "com.google.Chrome.MachPortRendezvousServer."))`;

interface Confinement {
  /** The real path of the one folder that is read and written. */
  box: string;
  port: number;
  isChrome: boolean;
  openings: string;
  /** On Linux, the path of the unix socket that joins the preview and the browser. Both locks bind its folder. */
  bridgeSocket?: string;
}

/** The real path of this Node, the one program outside the system folders. It often lies in the home folder. */
const nodePath = (): string => realpathSync(process.execPath);

function profileFor({ box, port, isChrome, openings }: Confinement): string {
  const readable = [box, ...(isChrome ? [CHROME_APP] : [])].map((path) => `(subpath ${JSON.stringify(path)})`);
  // A program asks for the kind of each folder on the way to a file. That tells no name inside of them.
  const above = new Set(['/etc', '/tmp', '/var', '/private/etc', '/private/var']);
  for (const path of [box, nodePath(), CHROME_APP]) {
    for (let folder = dirname(path); folder !== '/'; folder = dirname(folder)) above.add(folder);
  }
  return [
    '(version 1)',
    '(deny default)',
    '(allow process-fork)',
    '(allow signal process-info* (target same-sandbox))',
    '(allow sysctl-read)',
    SYSTEM_READS,
    `(allow file-read* file-test-existence file-map-executable process-exec* (literal ${JSON.stringify(nodePath())}) ${readable.join(' ')})`,
    `(allow file-read-metadata ${[...above].map((path) => `(literal ${JSON.stringify(path)})`).join(' ')})`,
    `(allow file-write* (subpath ${JSON.stringify(box)}) (literal "/dev/null"))`,
    // `localhost` stands for both loopback addresses, and also for a server that listens on every address.
    `(allow network-bind network-inbound (local ip "localhost:${port}"))`,
    `(allow network-outbound (remote ip "localhost:${port}"))`,
    `(allow network-bind network-inbound (local unix-socket (subpath ${JSON.stringify(box)})))`,
    `(allow network-outbound (remote unix-socket (subpath ${JSON.stringify(box)})))`,
    ...(isChrome ? [CHROME_SERVICES] : []),
    openings,
  ].join('\n');
}

interface ConfinedRun {
  child: ChildProcess;
  /** The end of everything it printed. */
  log(): string;
  /** Settles when it ends, with the exit code or null after a signal. */
  ended: Promise<number | null>;
  hasEnded(): boolean;
}

/** What runs now, for a signal that ends this process before any cleanup of it. */
const liveRuns = new Set<ConfinedRun>();

// Runs inside the preview lock. It listens on the bridge socket and forwards each byte to the preview on the
// loopback of this network space. It tries each loopback family in turn, because a name for localhost can
// resolve to one family only while the preview listens on the other. Then it runs the preview command with
// its own descriptors, so the log of the run stays the log of the preview.
export const SERVER_WRAPPER = `
const net = require('node:net'), fs = require('node:fs'), { spawn } = require('node:child_process');
const [socketPath, portText, ...cmd] = process.argv.slice(1);
try { fs.unlinkSync(socketPath); } catch {}
const relay = (client, up) => { client.pipe(up); up.pipe(client); client.on('error', () => up.destroy()); up.on('error', () => client.destroy()); };
const connectUpstream = (client) => {
  let settled = false;
  const up = net.connect(Number(portText), '127.0.0.1');
  up.on('connect', () => { settled = true; relay(client, up); });
  up.on('error', () => { if (settled) { client.destroy(); return; } settled = true; relay(client, net.connect(Number(portText), '::1')); });
  client.on('error', () => up.destroy());
};
const proxy = net.createServer(connectUpstream);
proxy.on('error', (error) => { console.log('the bridge failed: ' + error.code); });
proxy.listen(socketPath);
const child = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit' });
child.on('error', (error) => { console.log('the command could not start: ' + error.message); process.exit(1); });
child.on('exit', (code, signal) => { try { proxy.close(); } catch {} process.exit(signal === null ? (code ?? 1) : 1); });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { try { child.kill(signal); } catch {} });
`;

// Runs inside the browser lock. It listens on the loopback of this network space, on both families a name for
// localhost can take, and forwards each byte to the bridge socket. Then it runs the browser with its own
// descriptors held open, so the debugging pipe of the run stays the pipe of the browser.
export const CLIENT_WRAPPER = `
const net = require('node:net'), { spawn } = require('node:child_process');
const [socketPath, portText, ...cmd] = process.argv.slice(1);
const relay = (client, up) => { client.pipe(up); up.pipe(client); client.on('error', () => up.destroy()); up.on('error', () => client.destroy()); };
const proxies = ['127.0.0.1', '::1'].map((host) => {
  const proxy = net.createServer((client) => relay(client, net.connect({ path: socketPath })));
  proxy.on('error', (error) => { console.log('the bridge failed: ' + error.code); });
  proxy.listen(Number(portText), host);
  return proxy;
});
const child = spawn(cmd[0], cmd.slice(1), { stdio: ['ignore', 'inherit', 'inherit', 'inherit', 'inherit'] });
child.on('error', (error) => { console.log('the command could not start: ' + error.message); process.exit(1); });
child.on('exit', (code, signal) => { for (const proxy of proxies) { try { proxy.close(); } catch {} } process.exit(signal === null ? (code ?? 1) : 1); });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { try { child.kill(signal); } catch {} });
`;

function startConfined(limits: Confinement, command: string, args: readonly string[], options: { cwd: string; path?: string; pipes?: number; bridge?: 'server' | 'client' }): ConfinedRun {
  let log = '';
  let hasEnded = false;
  const runEnv: Record<string, string> = {
    PATH: [options.path, dirname(nodePath()), '/usr/bin', '/bin', '/usr/sbin', '/sbin'].filter((path) => path !== undefined).join(':'),
    HOME: limits.box,
    // Chrome puts its own socket in this folder, and Linux takes no socket path over 107 bytes, which the box
    // passes under a normal state folder. The lock gives each run there an empty /tmp of its own.
    TMPDIR: process.platform === 'linux' && limits.isChrome ? '/tmp' : join(limits.box, 'tmp'),
    LANG: 'en_US.UTF-8',
  };
  // On Linux a preview or a browser run starts through its wrapper inside the lock. The wrapper holds the
  // bridge socket of this capture and runs the command it was given. Other runs start their command at once.
  const wrapped = process.platform === 'linux' && options.bridge !== undefined && limits.bridgeSocket !== undefined;
  const runCommand = wrapped ? nodePath() : command;
  const runArgs: readonly string[] = wrapped
    ? ['-e', options.bridge === 'server' ? SERVER_WRAPPER : CLIENT_WRAPPER, limits.bridgeSocket as string, String(limits.port), command, ...args]
    : args;
  // The lock of the host decides how the run starts. Both take the same command, folder and environment.
  const locked = process.platform === 'linux'
    ? linuxLockCommand({
      box: limits.box,
      cwd: options.cwd,
      command: runCommand,
      args: runArgs,
      env: runEnv,
      readBinds: linuxReadBinds(nodePath(), chromePath()),
      links: linuxSystemLinks(),
      // The openings of a test are profile lines on macOS. On Linux each word names a folder bound read-only.
      extraBinds: limits.openings.split(/\s+/).filter(Boolean),
      // Only the two runs that speak over the bridge can see its folder.
      writeBinds: options.bridge !== undefined && limits.bridgeSocket !== undefined ? [dirname(limits.bridgeSocket)] : [],
    }, findBubblewrap() ?? '/usr/bin/bwrap')
    : { command: SANDBOX_EXEC, args: ['-p', profileFor(limits), command, ...args] };
  const child = spawn(locked.command, locked.args, {
    cwd: options.cwd,
    // A group of its own, so one signal reaches everything that did not leave it.
    detached: true,
    // On Linux the lock sets the environment of the run itself, so this process hands bubblewrap and nsenter near to nothing.
    env: process.platform === 'linux'
      ? { PATH: '/usr/bin:/bin' }
      : {
        ...runEnv,
        // The name of Chrome's socket has a limit of 104 characters, which a path from the root can pass.
        ...(limits.isChrome ? { MAC_CHROMIUM_TMPDIR: 'tmp' } : {}),
      },
    stdio: ['ignore', 'pipe', 'pipe', ...Array<'pipe'>(options.pipes ?? 0).fill('pipe')],
  });
  for (const stream of [child.stdout, child.stderr]) {
    stream?.setEncoding('utf8').on('data', (text: string) => { log = (log + text).slice(-LOG_TAIL_MAX); });
  }
  const ended = new Promise<number | null>((resolve) => {
    child.on('error', (error) => { log += messageOf(error); hasEnded = true; resolve(null); });
    child.on('exit', (code) => {
      hasEnded = true;
      // Its last words can still be on the way. A process it left behind can hold the pipes open, so the wait has an end.
      child.on('close', () => { resolve(code); });
      setTimeout(() => { resolve(code); }, LAST_WORDS_MS);
    });
  });
  const run: ConfinedRun = { child, log: () => log.trim(), ended, hasEnded: () => hasEnded };
  liveRuns.add(run);
  // The number of a group that is gone can belong to another program later.
  child.on('exit', () => { liveRuns.delete(run); });
  return run;
}

/** The processes of this user, other than this one, that hold a file or stand in a folder under `box`. */
function processesIn(box: string): number[] {
  if (process.platform === 'linux') {
    try {
      return linuxProcessesIn(box);
    } catch {
      throw new CaptureStop('capture-not-confined', 'the open files cannot be listed, so a process may still run. Fix the process list and run the capture again.');
    }
  }
  const run = spawnSync(LSOF, ['-nPw', '-u', String(userInfo().uid), '-F', 'pn'], { encoding: 'utf8', maxBuffer: LIST_MAX, timeout: CHROME_TIMEOUT_MS });
  // It ends with 1 when it could not look into one process, which says nothing about the others.
  if (run.error !== undefined || run.stdout === '') throw new CaptureStop('capture-not-confined', 'the open files cannot be listed, so a process may still run. Fix the process list and run the capture again.');
  const found = new Set<number>();
  let pid = 0;
  for (const line of run.stdout.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    else if (line === `n${box}` || line.startsWith(`n${box}/`)) found.add(pid);
  }
  found.delete(process.pid);
  return [...found];
}

function endPid(pid: number): void {
  try {
    process.kill(pid, 'SIGKILL');
  } catch (error: unknown) {
    // The system says EPERM for a group of which only ended processes are left. What still runs is found by its files.
    if (!['ESRCH', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
  }
}

function endGroup(run: ConfinedRun): void {
  if (run.child.pid !== undefined) endPid(-run.child.pid);
}

/**
 * End the running groups when this process is told to end. They get no Ctrl-C
 * of the terminal and would outlive it.
 *
 * @returns Takes the listeners off again.
 */
function endRunsOnSignal(): () => void {
  const detach = (): void => {
    for (const signal of STOP_SIGNALS) process.removeListener(signal, listener);
  };
  const listener = (signal: NodeJS.Signals): void => {
    // The others stay on: another listener can raise one of them as its answer, and it would be lost without a listener.
    process.removeListener(signal, listener);
    liveRuns.forEach(endGroup);
    // Another listener decides about the end itself.
    if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
  };
  for (const signal of STOP_SIGNALS) process.on(signal, listener);
  return detach;
}

/** End what left its group. A process that also closed every file and left the folder is not found, but its profile stays on it. */
async function endLeftovers(box: string): Promise<void> {
  for (let sweep = 0; sweep < SWEEPS_MAX; sweep += 1) {
    const left = processesIn(box);
    if (left.length === 0) return;
    left.forEach(endPid);
    await pause(FRAME_GAP_MS);
  }
  throw new CaptureStop('capture-not-confined', 'a process of the capture cannot be ended. End that process and run the capture again.');
}

// ───────────────────────────────────────────────────────────────────
// 3. SELF-TEST
// ───────────────────────────────────────────────────────────────────

interface Forbidden {
  /** A folder outside and one entry it holds outside. A listing inside counts only when it holds that entry. */
  folders: { path: string; entry: string }[];
  secretFile: string;
  secretText: string;
  newFile: string;
  sockets: string[];
  otherPort: number;
  /** The error words that count as closed on this host. Linux answers a missing bind with absence, not with a denial. */
  closedCodes: string[];
}

// Runs confined and prints the forbidden things that worked. Each target is proven to exist outside first, so a
// refusal inside is the lock's own: a folder is open only when the listing holds the entry it holds outside, and
// the secret only when its words come back. Only the refusals of the lock count as closed.
const SELF_TEST = `
const fs = require('node:fs'), net = require('node:net'), { spawnSync } = require('node:child_process');
const f = JSON.parse(process.argv[1]), open = [];
const closed = (error) => f.closedCodes.includes(error.code);
const attempt = (name, work) => { try { if (work()) open.push(name); } catch (error) { if (!closed(error)) open.push(name + ' (' + error.code + ')'); } };
const reach = (name, target) => new Promise((done) => {
  const end = (isOpen) => { if (isOpen) open.push(name); socket.destroy(); done(); };
  const socket = net.connect(target, () => end(true)).on('error', (error) => end(!closed(error)));
  socket.setTimeout(3000, () => end(true));
});
const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL' });
(async () => {
  for (const folder of f.folders) attempt('listing ' + folder.path, () => fs.readdirSync(folder.path).includes(folder.entry));
  attempt('reading a file outside', () => fs.readFileSync(f.secretFile, 'utf8') === f.secretText);
  attempt('writing outside', () => { fs.writeFileSync(f.newFile, ''); return true; });
  for (const path of f.sockets) await reach('the socket ' + path, { path });
  await reach('another local port', { host: '127.0.0.1', port: f.otherPort });
  await reach('an outside address', { host: '192.0.2.1', port: 443 });
  if (/version/.test(run('/usr/bin/dns-sd', '-V').stdout)) open.push('the name service');
  if (run('/usr/bin/security', 'list-keychains').status === 0) open.push('the keychain service');
  process.stdout.write('self-test:' + JSON.stringify(open) + '\\n', () => process.exit(0));
})();`;

async function listen(server: Server, target: number | string): Promise<Server> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    if (typeof target === 'string') server.listen(target, resolve);
    else server.listen(target, '127.0.0.1', resolve);
  });
  return server;
}

const portOf = (server: Server): number => (server.address() as AddressInfo).port;

async function freePort(): Promise<number> {
  const server = await listen(createServer(), 0);
  const port = portOf(server);
  await new Promise((resolve) => { server.close(resolve); });
  return port;
}

/** Try every forbidden thing under each profile, against targets that exist, so a refusal is the profile's own. */
async function selfTest(input: CaptureInput, confinements: readonly Confinement[]): Promise<void> {
  const outside = realpathSync(mkdtempSync(join(tmpdir(), 'fc-')));
  const servers: Server[] = [];
  try {
    const secretFile = join(outside, 'secret');
    const secretText = randomBytes(8).toString('hex');
    writeFileSync(secretFile, secretText);
    const socket = join(outside, 's');
    servers.push(await listen(createServer(), 0), await listen(createServer(), socket));
    const isLinux = process.platform === 'linux';
    // The state folder holds the vault, and the capture folder often lies in it. On Linux the folders that only
    // stand on the way to the box are left out, because the lock creates their path and would list nothing but it.
    const folderPaths = isLinux
      ? [homedir(), userInfo().homedir, input.place.loaded.paths.root, outside, '/home', '/etc', '/var']
      : [homedir(), userInfo().homedir, input.place.loaded.paths.root, dirname(realpathSync(input.folder)), outside, '/private/tmp', '/Volumes', '/System/Volumes/Data', '/Library'];
    // An entry the lock itself binds into that folder proves nothing, so the entry is never one of those names.
    // The chain toward a bound folder below it proves nothing either, because the lock creates that path inside
    // and a plain host folder such as the home parent then holds nothing but its one user name there. A folder
    // a test bound as a planted opening is such a bind as well, on the way to its parent folder.
    const destinations = isLinux
      ? [...linuxReadBinds(nodePath(), chromePath()), ...(input.openings ?? '').split(/\s+/).filter(Boolean), ...confinements.map(({ box }) => box), nodePath(), chromePath()]
      : [];
    const folders = [...new Set(folderPaths)].flatMap((path) => {
      try {
        const entry = outsideEntry(path, readdirSync(path), destinations);
        return entry === undefined ? [] : [{ path, entry }];
      } catch {
        return [];
      }
    });
    const forbidden: Forbidden = {
      folders,
      secretFile,
      secretText,
      newFile: join(outside, 'new'),
      sockets: isLinux ? [socket] : [socket, '/var/run/mDNSResponder'],
      otherPort: portOf(servers[0]),
      // A folder that is not bound is absent on Linux, and a port of another network space refuses the connection.
      closedCodes: isLinux
        ? ['EPERM', 'EACCES', 'ENOENT', 'ENOTDIR', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'EROFS']
        : ['EPERM', 'EACCES'],
    };
    for (const limits of confinements) {
      const run = startConfined(limits, nodePath(), ['-e', SELF_TEST, JSON.stringify(forbidden)], { cwd: limits.box });
      const timer = setTimeout(() => { endGroup(run); }, SELF_TEST_TIMEOUT_MS);
      await run.ended;
      clearTimeout(timer);
      const answer = /^self-test:(.*)$/m.exec(run.log())?.[1];
      if (answer === undefined) throw new CaptureStop('capture-not-confined', isLinux ? linuxStartRefusal(run.log()) : `the self-test did not finish: ${run.log()}. Check the lock setup and run the capture again.`);
      const open = JSON.parse(answer) as string[];
      if (open.length > 0) throw new CaptureStop('capture-not-confined', `${limits.isChrome ? 'Chrome' : 'the preview'} could use: ${open.join(', ')}. Fix the lock and run the capture again.`);
    }
  } finally {
    servers.forEach((server) => { server.close(); });
    rmSync(outside, { recursive: true, force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. EXPORT AND SERVERS
// ───────────────────────────────────────────────────────────────────

/** Write the files of the commit into `tree`, through an index of its own and without the git folder. */
function exportCommit(input: CaptureInput, tree: string): void {
  const { place, commit, packages, folder } = input;
  const env = { ...gitEnv(place), GIT_INDEX_FILE: join(realpathSync(folder), 'index') };
  for (const args of [['read-tree', `${commit}^{tree}`], ['checkout-index', '--all', '--quiet', `--prefix=${tree}/`]]) {
    const run = spawnSync('git', ['-C', place.workFolder, ...gitPins(), ...args], { env, encoding: 'utf8', timeout: EXPORT_TIMEOUT_MS });
    if (run.status !== 0) throw new CaptureStop('capture-failed', `the commit cannot be exported: ${run.error?.message ?? run.stderr.trim()}. Check the commit and the git setup and run the capture again.`);
  }
  if (packages === null) return;
  const target = join(tree, 'node_modules');
  // The commit can hold a link here, and the copy would follow it out of the folder.
  rmSync(target, { recursive: true, force: true });
  // The files share their blocks with the originals until one side writes.
  cpSync(join(packages, 'node_modules'), target, { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE });
}

function startCommand(limits: Confinement, tree: string, command: string, bridge?: 'server' | 'client'): ConfinedRun {
  return startConfined(limits, '/bin/sh', ['-c', command.replaceAll('{port}', String(limits.port))], { cwd: tree, path: join(tree, 'node_modules', '.bin'), bridge });
}

async function build(limits: Confinement, tree: string, command: string): Promise<void> {
  const run = startCommand(limits, tree, command);
  let isLate = false;
  const timer = setTimeout(() => { isLate = true; endGroup(run); }, BUILD_TIMEOUT_MS);
  const code = await run.ended;
  clearTimeout(timer);
  endGroup(run);
  if (code !== 0) throw new CaptureStop('preview-failed', `the build ${isLate ? 'did not end in time' : `ended with ${code ?? 'a signal'}`}. Fix the build command and run the capture again.\n${run.log()}`);
}

/** Whether the preview answers, asked over the bridge socket. This process stands outside its network space on Linux. */
function previewAnswers(socketPath: string): boolean {
  // The helper is ours alone: it asks for the root page over the bridge and says whether an answer came back.
  const probe = `
const net = require('node:net');
const socket = net.connect({ path: process.argv[1] }, () => socket.write('GET / HTTP/1.0\\r\\n\\r\\n'));
socket.on('data', (chunk) => { socket.destroy(); process.exit(chunk.includes('HTTP/') ? 0 : 1); });
socket.on('error', () => process.exit(1));
socket.on('close', () => process.exit(1));
setTimeout(() => process.exit(1), 3000);
`;
  try {
    return spawnSync(nodePath(), ['-e', probe, socketPath], { env: { PATH: '/usr/bin:/bin' }, timeout: 5_000 }).status === 0;
  } catch {
    return false;
  }
}

async function startServer(limits: Confinement, tree: string, command: string): Promise<ConfinedRun> {
  const run = startCommand(limits, tree, command, process.platform === 'linux' ? 'server' : undefined);
  const endsAt = Date.now() + PREVIEW_START_TIMEOUT_MS;
  while (!run.hasEnded() && Date.now() < endsAt) {
    // Any answer will do. Whether a page is a good one is judged in the browser.
    const answered = process.platform === 'linux' && limits.bridgeSocket !== undefined
      ? previewAnswers(limits.bridgeSocket)
      : await fetch(`http://localhost:${limits.port}/`, { redirect: 'manual', signal: AbortSignal.timeout(CHROME_TIMEOUT_MS) })
        .then(async (answer) => { await answer.body?.cancel(); return true; })
        .catch(() => false);
    if (answered && !run.hasEnded()) return run;
    await pause(FRAME_GAP_MS);
  }
  const cause = run.hasEnded() ? 'ended before it answered' : 'did not answer in time';
  endGroup(run);
  await run.ended;
  throw new CaptureStop('preview-failed', `the server ${cause}. Fix the preview command and run the capture again.\n${run.log()}`);
}

// ───────────────────────────────────────────────────────────────────
// 5. CHROME
// ───────────────────────────────────────────────────────────────────

type Fields = Record<string, unknown>;
interface BrowserMessage { id?: number; sessionId?: string; method?: string; params?: Fields; result?: Fields; error?: { message: string } }

/** Chrome over its debugging pipe, which no other process can reach as it could a debugging port. */
class Browser {
  readonly run: ConfinedRun;
  private lastId = 0;
  private readonly waiting = new Map<number, { resolve(result: Fields): void; reject(error: Error): void }>();
  private readonly listeners = new Map<string, (method: string, params: Fields) => void>();

  constructor(limits: Confinement) {
    // On Linux the browser keeps its own sandbox inside the lock, which is possible there and tighter than macOS.
    const sandboxFlags = process.platform === 'linux' ? [] : ['--no-sandbox'];
    this.run = startConfined(limits, chromePath(), [
      '--headless', ...sandboxFlags, '--remote-debugging-pipe', '--user-data-dir=profile', '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--disable-component-update', '--disable-default-apps', '--disable-extensions', '--disable-sync',
      '--disable-breakpad', '--disable-gpu', '--no-proxy-server', '--use-mock-keychain', '--password-store=basic', '--mute-audio',
      '--hide-scrollbars', '--force-color-profile=srgb', '--lang=en-US', 'about:blank',
    ], { cwd: limits.box, pipes: 2, bridge: process.platform === 'linux' ? 'client' : undefined });
    let rest: Buffer[] = [];
    (this.run.child.stdio[4] as Readable).on('data', (chunk: Buffer) => {
      // Each message ends with a zero byte.
      let from = 0;
      for (let end = chunk.indexOf(0); end !== -1; end = chunk.indexOf(0, from)) {
        this.receive(JSON.parse(Buffer.concat([...rest, chunk.subarray(from, end)]).toString('utf8')) as BrowserMessage);
        rest = [];
        from = end + 1;
      }
      rest.push(chunk.subarray(from));
    });
    // A write to a Chrome that is gone fails here. The end of the process below is what counts.
    (this.run.child.stdio[3] as Writable).on('error', () => {});
    void this.run.ended.then(() => {
      for (const { reject } of this.waiting.values()) reject(this.goneError());
      this.waiting.clear();
    });
  }

  private goneError(): CaptureStop {
    return new CaptureStop('capture-failed', `Chrome ended: ${process.platform === 'linux' ? linuxBrowserEnd(this.run.log()) : `${this.run.log()}\nCheck the browser setup and run the capture again.`}`);
  }

  private receive(message: BrowserMessage): void {
    if (message.id === undefined) {
      if (message.sessionId !== undefined && message.method !== undefined) this.listeners.get(message.sessionId)?.(message.method, message.params ?? {});
      return;
    }
    const waiting = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    if (message.error === undefined) waiting?.resolve(message.result ?? {});
    else waiting?.reject(new Error(message.error.message));
  }

  listen(session: string, listener: (method: string, params: Fields) => void): void {
    this.listeners.set(session, listener);
  }

  /** Send one command. Rejects with Chrome's words, after a time limit, or with a stop when Chrome is gone. */
  async send(method: string, params: Fields = {}, sessionId?: string): Promise<Fields> {
    if (this.run.hasEnded()) throw this.goneError();
    this.lastId += 1;
    const id = this.lastId;
    let timer: NodeJS.Timeout | undefined;
    try {
      return await new Promise<Fields>((resolve, reject) => {
        this.waiting.set(id, { resolve, reject });
        timer = setTimeout(() => { reject(new Error(`the page did not answer ${method} in time`)); }, CHROME_TIMEOUT_MS);
        (this.run.child.stdio[3] as Writable).write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
      });
    } finally {
      clearTimeout(timer);
      this.waiting.delete(id);
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. IN THE PAGE
// ───────────────────────────────────────────────────────────────────

// A page that shows the date would give another picture every day. `performance` stays real, so timers and animations run.
const CLOCK = `(() => {
  const Real = Date, now = Real.parse(${JSON.stringify(FIXED_TIME)});
  globalThis.Date = new Proxy(Real, {
    construct: (target, args, made) => Reflect.construct(target, args.length === 0 ? [now] : args, made),
    apply: () => new Real(now).toString(),
    get: (target, key) => (key === 'now' ? () => now : Reflect.get(target, key)),
  });
})();`;

interface PageReport {
  page: MeasuredPage;
  height: number;
  /** The pictures that visible elements show, as absolute addresses. */
  images: string[];
  /** Font families whose file did not load. */
  failedFonts: string[];
  /** The first family of each visible text that no loaded font file has. `samples` holds an element for each. */
  families: string[];
}

// Runs in a world of its own beside the page's scripts, so the page cannot replace what is called here.
const MEASURE = String.raw`(selectors) => {
  const elements = [], images = new Set(), samples = new Map(), ids = new Map();
  const loaded = new Set(), failed = new Set();
  const plain = (family) => family.trim().replace(/^["']|["']$/g, '');
  for (const face of document.fonts) {
    if (face.status === 'loaded') loaded.add(plain(face.family).toLowerCase());
    if (face.status === 'error') failed.add(plain(face.family));
  }
  const generic = /^(serif|sans-serif|monospace|cursive|fantasy|math|emoji|system-ui|ui-[a-z-]+|-apple-system|blinkmacsystemfont)$/i;
  const pictures = new Set(['img', 'svg', 'canvas', 'video', 'iframe', 'object', 'embed']);
  const tidy = (text) => text.replace(/\s+/g, ' ').trim();
  const idOf = (element) => {
    if (!ids.has(element)) ids.set(element, 'e' + (ids.size + 1));
    return ids.get(element);
  };

  const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colour = (value) => {
    const plainRgb = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(value);
    if (plainRgb) return [Number(plainRgb[1]), Number(plainRgb[2]), Number(plainRgb[3]), Number(plainRgb[4] ?? 1) * 255];
    // The browser turns every other notation into channels. The alpha goes beside it, because a see-through pixel loses precision.
    const alpha = / \/ ([\d.]+)\)$/.exec(value);
    pixel.fillStyle = value.replace(/ \/ [\d.]+\)$/, ')');
    pixel.fillRect(0, 0, 1, 1);
    return [...pixel.getImageData(0, 0, 1, 1).data.slice(0, 3), Number(alpha?.[1] ?? 1) * 255];
  };
  const sides = ['Top', 'Right', 'Bottom', 'Left'];
  const borderOf = (style) => {
    const widths = sides.map((side) => parseFloat(style['border' + side + 'Width']));
    const seen = sides.filter((side, at) => widths[at] > 0);
    const looks = new Set(seen.map((side) => style['border' + side + 'Style'] + style['border' + side + 'Color']));
    if (looks.size > 1 || seen.some((side) => style['border' + side + 'Style'] !== 'solid')) return null;
    return { widths, color: colour(style['border' + (seen[0] ?? 'Top') + 'Color']) };
  };
  const radiusOf = (style, rect) => {
    const corners = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((corner) => {
      const [across, down = across] = style['border' + corner + 'Radius'].split(' ')
        .map((part, at, all) => (part.endsWith('%') ? parseFloat(part) / 100 * (at === 0 && all.length === 1 ? rect.width : [rect.width, rect.height][at]) : parseFloat(part)));
      const isRelative = style['border' + corner + 'Radius'].endsWith('%') && across > 0;
      return across === down && !(isRelative && rect.width !== rect.height) ? across : null;
    });
    return corners.includes(null) ? null : corners;
  };
  const shadowsOf = (style) => (style.boxShadow === 'none' ? [] : style.boxShadow.split(/,(?![^(]*\))/).map((one) => {
    const [x, y, blur, spread] = [...one.matchAll(/(-?[\d.]+)px/g)].map((match) => Number(match[1]));
    return { inset: /inset$/.test(one.trim()), x, y, blur, spread, color: colour(/^[a-z]+\([^)]*\)/.exec(one.trim())[0]) };
  }));
  const isPlainBox = (style) => style.backgroundImage === 'none' && colour(style.backgroundColor)[3] === 0
    && style.boxShadow === 'none' && sides.every((side) => parseFloat(style['border' + side + 'Width']) === 0);
  const textValues = (style, opacity, color = style.color) => ({
    fontFamily: style.fontFamily, fontWeight: Number(style.fontWeight), fontSize: parseFloat(style.fontSize),
    // The used height of a normal line is not told.
    lineHeight: style.lineHeight === 'normal' ? null : parseFloat(style.lineHeight),
    letterSpacing: style.letterSpacing === 'normal' ? 0 : parseFloat(style.letterSpacing), color: colour(color), opacity,
  });

  const boxOf = ({ x, y, width, height }) => ({ x: x + scrollX, y: y + scrollY, width, height });
  const isOnPage = (box) => box.width > 0 && box.height > 0 && box.x + box.width > 0 && box.y + box.height > 0;
  // Every line is as high as the line height, while the browser tells the smaller height of the letters.
  const linesOf = (nodes, style) => {
    const rects = nodes.flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].filter((rect) => rect.width > 0);
    }).sort((a, b) => a.top - b.top);
    if (rects.length === 0) return null;
    const lines = [];
    for (const rect of rects) if (lines.length === 0 || rect.top >= lines.at(-1).bottom - rect.height / 2) lines.push(rect);
    const left = Math.min(...rects.map((rect) => rect.left)), right = Math.max(...rects.map((rect) => rect.right));
    const first = lines[0], last = lines.at(-1);
    const spare = style.lineHeight === 'normal' ? 0 : parseFloat(style.lineHeight) - first.height;
    // The browser rounds the part above the letters down to whole pixels.
    return boxOf({ x: left, y: first.top - Math.floor(spare / 2), width: right - left, height: last.bottom - first.top + spare });
  };
  const shown = (style, text) => (style.textTransform === 'uppercase' ? text.toUpperCase() : style.textTransform === 'lowercase' ? text.toLowerCase()
    : style.textTransform === 'capitalize' ? text.replace(/(^|\s)(\p{L})/gu, (match, gap, letter) => gap + letter.toUpperCase()) : text);
  const addText = (element, name, text, box, style, values) => {
    if (text === '' || box === null || !isOnPage(box)) return;
    // Letters of the private range are the drawings of an icon font.
    const isIcon = /^\p{Co}+$/u.test(text);
    elements.push({ id: idOf(element) + name, kind: isIcon ? 'image' : 'text', parent: idOf(element), box, text: isIcon ? null : shown(style, text), values: isIcon ? {} : values });
    const family = plain(style.fontFamily.split(',')[0]);
    if (!generic.test(family) && !loaded.has(family.toLowerCase()) && !samples.has(family)) samples.set(family, element);
  };

  const visit = (element, parent) => {
    if (elements.length > ${ELEMENTS_MAX}) return;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    // Text for screen readers only sits in a box of one pixel that cuts it off.
    const isCutOff = rect.width <= 1 && rect.height <= 1 && style.overflow !== 'visible' && style.position === 'absolute';
    if (style.display === 'none' || Number(style.opacity) === 0 || isCutOff) return;
    const isBody = element === document.body;
    let place = parent;
    const isSeen = style.visibility === 'visible';
    // A child can be seen inside of a hidden element or of one without a size, so only the element itself is left out.
    if (isBody || (isSeen && isOnPage(boxOf(rect)))) {
      place = idOf(element);
      const isPicture = pictures.has(element.localName);
      let background = style.backgroundImage === 'none' ? colour(style.backgroundColor) : null;
      if (isBody && background !== null && background[3] === 0) {
        // The page shows the colour of its top element there, and white under that.
        const top = getComputedStyle(document.documentElement);
        const under = colour(top.backgroundColor);
        background = top.backgroundImage !== 'none' ? null : under[3] === 0 ? [255, 255, 255, 255] : under;
      }
      elements.push({
        id: place, kind: isPicture ? 'image' : 'box', parent, box: boxOf(rect), text: null,
        values: { background, border: borderOf(style), radius: radiusOf(style, rect), shadows: shadowsOf(style), opacity: Number(style.opacity) },
      });
      if (element.localName === 'img' && element.currentSrc) images.add(element.currentSrc);
      for (const pseudo of [undefined, '::before', '::after']) {
        for (const [, address] of getComputedStyle(element, pseudo).backgroundImage.matchAll(/url\("([^"]*)"\)/g)) images.add(address);
      }
      if (isPicture) {
        for (const image of element.querySelectorAll('image')) images.add(new URL(image.href.baseVal, document.baseURI).href);
        [...element.querySelectorAll('text')].forEach((text, at) => {
          const own = getComputedStyle(text);
          addText(element, 's' + at, tidy(text.textContent), boxOf(text.getBoundingClientRect()), own, textValues(own, 1, own.fill));
        });
        return;
      }
    }
    if (isSeen) {
      const opacity = isPlainBox(style) ? Number(style.opacity) : 1;
      // Nodes that follow each other read as one text. A framework often splits a sentence that way.
      const runs = [[]];
      for (const node of element.childNodes) {
        if (node.nodeType === 3) runs.at(-1).push(node);
        else if (node.nodeType === 1) runs.push([]);
      }
      runs.forEach((nodes, at) => {
        addText(element, 't' + at, tidy(nodes.map((node) => node.data).join('')), linesOf(nodes, style), style, textValues(style, opacity));
      });
      for (const side of ['before', 'after']) {
        const own = getComputedStyle(element, '::' + side);
        const text = own.content === 'none' || own.content === 'normal' ? '' : [...own.content.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]).join('');
        // Its own box is not told, so it stands in that of its element.
        addText(element, side, tidy(text), boxOf(rect), own, textValues(own, Number(own.opacity)));
      }
      const isField = element.matches('input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=password], [type=image], [type=file]), textarea, select');
      if (isField) {
        const text = element.localName === 'select' ? element.selectedOptions[0]?.label ?? '' : element.value || element.placeholder || '';
        const [top, right, bottom, left] = sides.map((side) => parseFloat(style['border' + side + 'Width']) + parseFloat(style['padding' + side]));
        const inner = boxOf({ x: rect.x + left, y: rect.y + top, width: rect.width - left - right, height: rect.height - top - bottom });
        const color = element.value ? style.color : getComputedStyle(element, '::placeholder').color;
        addText(element, 'v', tidy(text), inner, style, textValues(style, 1, color));
      }
    }
    if (element.localName === 'textarea' || element.localName === 'select') return;
    for (const child of (element.shadowRoot ?? element).children) visit(child, place);
  };
  visit(document.body, null);
  globalThis.samples = [...samples.values()];
  const top = document.scrollingElement;
  return {
    page: {
      rootId: idOf(document.body), scrollWidth: top.scrollWidth,
      matches: Object.fromEntries(selectors.map((selector) => [selector, [...document.querySelectorAll(selector)].map(idOf)])),
      elements,
    },
    height: Math.max(innerHeight, top.scrollHeight), images: [...images], failedFonts: [...failed], families: [...samples.keys()],
  };
}`;

// The next four run in that same world. `stop` holds the element the Tab key reached last, `seen` all of them.
// A frame is one element for the page around it, however many the Tab key reaches inside.
const NEXT_STOP = String.raw`() => {
  const seen = globalThis.seen ??= new Set();
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  const isFrame = at?.localName === 'iframe';
  const isInside = isFrame && at === globalThis.stop;
  if (at === null || at === document.body || at === document.documentElement) {
    globalThis.stop = null;
    return { where: '', kind: 'page' };
  }
  if (seen.has(at) && !isInside) return null;
  seen.add(at);
  globalThis.stop = at;
  const names = [at.getAttribute('aria-label'), at.innerText, at.placeholder, at.title, at.name];
  const name = names.map((text) => (text ?? '').replace(/\s+/g, ' ').trim()).find((text) => text !== '') ?? at.localName;
  return { where: name.slice(0, 40), kind: isInside ? 'inside' : isFrame ? 'frame' : 'element' };
}`;

// What takes the keyboard but was never reached, because a script holds the Tab key. Of a group of radio buttons it reaches one.
const MISSED_STOPS = String.raw`() => [...document.querySelectorAll('a[href], button, input:not([type=radio]), select, textarea, [tabindex]')]
  .filter((element) => element.tabIndex >= 0 && !element.matches(':disabled, [inert] *, [inert]') && element.checkVisibility({ visibilityProperty: true }) && !globalThis.seen?.has(element)).length`;

// Only what can be seen, because an outline without a colour also changes the values.
const FOCUS_LOOK = String.raw`async () => {
  // A script can answer the focus a moment later.
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  for (const running of document.getAnimations()) if (running instanceof CSSTransition) running.finish();
  const at = globalThis.stop, style = getComputedStyle(at);
  const isClear = (color) => /^rgba\(.*, 0\)$/.test(color);
  const outline = style.outlineStyle === 'none' || parseFloat(style.outlineWidth) === 0 || isClear(style.outlineColor) ? '' : style.outline + style.outlineOffset;
  const isTyped = at.isContentEditable || (!at.readOnly && at.matches('textarea, input:not([type=button], [type=submit], [type=reset], [type=image], [type=file], [type=checkbox], [type=radio], [type=range], [type=color])'));
  const names = ['color', 'backgroundColor', 'backgroundImage', 'boxShadow', 'textDecoration', 'opacity', 'transform', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft'];
  const holder = document.activeElement;
  const isAway = holder === null || holder === document.body || holder === document.documentElement;
  return { focusOn: at.matches(':focus') ? 'stop' : isAway ? 'page' : 'other', styles: JSON.stringify([outline, ...names.map((name) => style[name])]), hasCaret: isTyped && !isClear(style.caretColor) };
}`;

const LEAVE_STOP = '() => { globalThis.stop.blur(); }';

// A page that scrolls smoothly is still moving when the picture with focus is taken, and then every stop looks different without it.
const JUMP_TO_STOPS = String.raw`() => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('* { scroll-behavior: auto !important; }');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}`;

// ───────────────────────────────────────────────────────────────────
// 7. ONE SHOT
// ───────────────────────────────────────────────────────────────────

// Ends one shot and leaves the others alone.
class ShotRefusal extends Error {
  constructor(readonly reason: 'capture-invalid' | 'selector-not-unique', readonly detail: string) {
    super(`${reason}: ${detail}`);
    this.name = 'ShotRefusal';
  }
}

const invalid = (cause: string): ShotRefusal => new ShotRefusal('capture-invalid', cause);

interface PageRequest { urls: string[]; type: string; isOpen: boolean; problem: string | null }

/** Everything that went on in a page since it was opened. */
class PageWatch {
  isLoaded = false;
  /** An error that ends the wait at once. */
  crash: string | null = null;
  private readonly requests = new Map<string, PageRequest>();
  private readonly errors: string[] = [];
  private readonly sockets: string[] = [];

  constructor(private readonly origin: string) {}

  note(method: string, params: Fields): void {
    const request = this.requests.get(params.requestId as string);
    if (method === 'Page.loadEventFired') this.isLoaded = true;
    else if (method === 'Inspector.targetCrashed') this.crash = 'the page crashed. Fix the page and take the picture again.';
    else if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails as { text: string; exception?: { description?: string } };
      this.errors.push((details.exception?.description ?? details.text).split('\n')[0]);
    } else if (method === 'Network.webSocketCreated') this.sockets.push(params.url as string);
    else if (method === 'Network.requestWillBeSent') {
      const { url } = params.request as { url: string };
      // A redirect comes as the same request with its next address.
      if (request !== undefined) request.urls.push(url);
      // An event stream stays open for as long as the page.
      else this.requests.set(params.requestId as string, { urls: [url], type: params.type as string, isOpen: params.type !== 'EventSource', problem: null });
    } else if (request === undefined) return;
    else if (method === 'Network.responseReceived') {
      const { status } = params.response as { status: number };
      if (status >= 400) request.problem = `status ${status}`;
    } else if (method === 'Network.loadingFinished') request.isOpen = false;
    else if (method === 'Network.loadingFailed') {
      request.isOpen = false;
      if (params.canceled !== true) request.problem ??= params.errorText as string;
    }
  }

  isBusy(): boolean {
    return [...this.requests.values()].some(({ isOpen }) => isOpen);
  }

  private isOutside(url: string): boolean {
    return /^(https?|wss?):/.test(url) && new URL(url).host !== new URL(this.origin).host;
  }

  /** The outside addresses the page did not get. */
  blocked(): string[] {
    const urls = [...this.requests.values()].flatMap((request) => request.urls);
    return [...new Set([...urls, ...this.sockets].filter((url) => this.isOutside(url)))].sort();
  }

  /** Why the picture cannot be used, or null. */
  problem(images: ReadonlySet<string>): string | null {
    const all = [...this.requests.values()];
    const outside = all.filter(({ urls }) => urls.some((url) => this.isOutside(url)));
    const lostOutside = outside.find(({ type, urls }) => type === 'Font' || (type === 'Image' && urls.some((url) => images.has(url))));
    if (lostOutside !== undefined) return `a blocked ${lostOutside.type.toLowerCase()} lies outside: ${lostOutside.urls.at(-1)}. Serve the file from the preview and take the picture again.`;
    const failed = all.filter((request) => request.problem !== null && !outside.includes(request));
    const asset = failed.find(({ type }) => ['Document', 'Stylesheet', 'Script', 'Image', 'Font', 'Media'].includes(type));
    if (asset !== undefined) return `a file failed (${asset.problem}): ${asset.urls[0].replace(this.origin, '')}. Fix that file or the preview that serves it and take the picture again.`;
    // A blocked call that the page does not handle also shows as an error. It is only that when the preview answered every call.
    // A missing tab icon is no call, and Chrome asks for one by itself.
    const isOnlyBlocked = outside.length > 0 && !failed.some(({ type }) => ['Fetch', 'XHR'].includes(type));
    const error = this.errors.find((text) => !(isOnlyBlocked && text.startsWith('TypeError: Failed to fetch')));
    return error === undefined ? null : `an error in the page: ${error}. Fix the page error and take the picture again.`;
  }
}

function pathOf({ preview, address }: PreviewAddress): string {
  return preview === 'app' ? address : `/iframe.html?id=${encodeURIComponent(address)}&viewMode=story`;
}

interface FocusLook { focusOn: 'stop' | 'page' | 'other'; styles: string; hasCaret: boolean }

interface OpenPage {
  send(method: string, params?: Fields): Promise<Fields>;
  /** Run a function of section 6 in the page and return its value. */
  ask(source: string): Promise<unknown>;
  isBusy(): boolean;
}

/** The width the content needs in a window of another width, once two readings in a row agree. */
async function scrollWidthAt({ send, ask, isBusy }: OpenPage, width: number, height: number): Promise<number> {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const endsAt = Date.now() + SETTLE_TIMEOUT_MS;
  let last: unknown = null;
  while (Date.now() < endsAt) {
    await pause(FRAME_GAP_MS);
    const now = await ask('() => document.scrollingElement.scrollWidth');
    if (now === last && !isBusy()) return now as number;
    last = now;
  }
  throw invalid('the page did not settle. Fix the page and take the picture again.');
}

/** Walk through the page with the Tab key and look at each element with focus and right after without it. */
async function walkFocus({ send, ask }: OpenPage): Promise<NonNullable<ReportOnlyInput['focus']>> {
  const endsAt = Date.now() + FOCUS_TIMEOUT_MS;
  const look = async (): Promise<FocusLook & { picture: string }> => {
    const seen = await ask(FOCUS_LOOK) as FocusLook;
    return { ...seen, picture: (await send('Page.captureScreenshot', { format: 'png' })).data as string };
  };
  // A page in the background shows no focus.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await ask(JUMP_TO_STOPS);
  const stops: { where: string; isPictureEqual: boolean; areStylesEqual: boolean }[] = [];
  let leftOut = 0;
  let isOnPage = false;
  for (;;) {
    if (Date.now() > endsAt) throw invalid('the Tab key came to no end. Fix the page focus handling and take the picture again.');
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const stop = await ask(NEXT_STOP) as { where: string; kind: 'page' | 'element' | 'frame' | 'inside' } | null;
    // The walk starts at an element that took the focus by itself, so the first end of the page is not the end of the walk.
    if (stop === null || (stop.kind === 'page' && isOnPage)) return { stops, leftOut: leftOut + (await ask(MISSED_STOPS) as number) };
    isOnPage = stop.kind === 'page';
    if (isOnPage) continue;
    if (stop.kind === 'inside') continue;
    if (stop.kind === 'frame' || stops.length === FOCUS_STOPS_MAX) {
      leftOut += 1;
      continue;
    }
    const focused = await look();
    // The next Tab still goes on from here.
    await ask(LEAVE_STOP);
    const left = await look();
    // A script that moves the focus itself leaves no picture with and without it to compare.
    if (focused.focusOn !== 'stop' || left.focusOn !== 'page') {
      leftOut += 1;
      continue;
    }
    // A caret shows where the keyboard is, and it blinks, so no single picture tells it.
    stops.push({ where: stop.where, isPictureEqual: !focused.hasCaret && focused.picture === left.picture, areStylesEqual: focused.styles === left.styles });
  }
}

/** Runs after the picture and catches all, so nothing that goes wrong here can refuse the shot. */
async function measureReportOnly(open: OpenPage, { width, height }: ShotRequest, scrollWidth: number): Promise<NonNullable<Shot['reportOnly']>> {
  const widths: { width: number; scrollWidth: number | null }[] = [];
  for (const other of OVERFLOW_WIDTHS) {
    widths.push({ width: other, scrollWidth: other === width ? scrollWidth : await scrollWidthAt(open, other, height).catch(() => null) });
  }
  const focus = await scrollWidthAt(open, width, height).then(() => walkFocus(open)).catch(() => null);
  return { focus, widths };
}

/** Open one address, wait until it is still and take it. */
async function takeShot(browser: Browser, request: ShotRequest, origin: string): Promise<Pick<Shot, 'page' | 'reportOnly' | 'blocked'> & { png: Buffer }> {
  const { width, height, theme, force, selectors } = request;
  // A context of its own, so no cookie, cache or storage of one shot reaches the next.
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  try {
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
    const session = (await browser.send('Target.attachToTarget', { targetId, flatten: true })).sessionId as string;
    const send = (method: string, params?: Fields): Promise<Fields> => browser.send(method, params, session);
    const watch = new PageWatch(origin);
    browser.listen(session, (method, params) => {
      watch.note(method, params);
      // An open dialog stops the page and every later command.
      if (method === 'Page.javascriptDialogOpening') void send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
    });
    for (const domain of ['Page', 'Runtime', 'Network', 'DOM', 'CSS', 'Inspector']) await send(`${domain}.enable`);
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    await send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });

    const until = async (endsAt: number, isDone: () => boolean): Promise<boolean> => {
      while (!isDone() && Date.now() < endsAt) {
        if (watch.crash !== null) throw invalid(watch.crash);
        await pause(FRAME_GAP_MS / 3);
      }
      return isDone();
    };
    const opened = await send('Page.navigate', { url: `${origin}${pathOf(request.at)}` });
    if (typeof opened.errorText === 'string') throw invalid(`the page did not open: ${opened.errorText}. Check the preview address and take the picture again.`);
    if (!await until(Date.now() + PAGE_LOAD_TIMEOUT_MS, () => watch.isLoaded)) throw invalid('the page did not load in time. Check the preview and take the picture again.');

    const endsAt = Date.now() + SETTLE_TIMEOUT_MS;
    const unsettled = (): ShotRefusal => invalid(watch.problem(new Set()) ?? 'the page did not settle. Fix the page and take the picture again.');
    const frameId = opened.frameId as string;
    const world = (await send('Page.createIsolatedWorld', { frameId })).executionContextId as number;
    const call = async (source: string, argument?: unknown, returnByValue = true): Promise<{ value?: unknown; objectId?: string }> => {
      const answer = await send('Runtime.callFunctionOn', { functionDeclaration: source, executionContextId: world, arguments: [{ value: argument }], awaitPromise: true, returnByValue });
      const failure = answer.exceptionDetails as { text: string; exception?: { description?: string } } | undefined;
      if (failure !== undefined) throw new Error(failure.exception?.description ?? failure.text);
      return answer.result as { value?: unknown; objectId?: string };
    };
    // An image that waits for a scroll would leave a hole in the picture.
    await call('() => { for (const image of document.querySelectorAll("img[loading=lazy]")) image.loading = "eager"; }');
    if (!await until(endsAt, () => !watch.isBusy())) throw unsettled();
    // Both sides of the race are this program's, so a font that never comes ends as an unsettled page.
    await Promise.race([call('() => document.fonts.ready.then(() => true)'), pause(Math.max(0, endsAt - Date.now()))]);

    // Without this call Chrome knows no node by its number, neither here nor for the fonts below.
    const { nodeId } = (await send('DOM.getDocument', { depth: 0 })).root as { nodeId: number };
    if (force !== null) {
      const nodeIds = (await send('DOM.querySelectorAll', { nodeId, selector: force.selector })).nodeIds as number[];
      if (nodeIds.length !== 1) throw new ShotRefusal('selector-not-unique', `${force.selector} matches ${nodeIds.length} elements. Make the selector match one element and take the picture again.`);
      const forcedPseudoClasses = force.state === 'focus' ? ['focus', 'focus-visible', 'focus-within'] : ['hover'];
      await send('CSS.forcePseudoState', { nodeId: nodeIds[0], forcedPseudoClasses });
    }

    const measure = async (): Promise<PageReport> => (await call(MEASURE, selectors)).value as PageReport;
    let report = await measure();
    const frame = async (): Promise<string> => {
      if (report.page.elements.length > ELEMENTS_MAX) throw invalid(`the page has more than ${ELEMENTS_MAX} elements. Reduce the page elements and take the picture again.`);
      if (report.height > PICTURE_HEIGHT_MAX) throw invalid(`the page is ${report.height} px high. A picture ends at ${PICTURE_HEIGHT_MAX} px. Reduce the page height and take the picture again.`);
      const clip = { x: 0, y: 0, width, height: report.height, scale: 1 };
      return (await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true })).data as string;
    };
    // The values are taken between two equal frames, so they belong to the picture.
    let last = await frame();
    for (;;) {
      await pause(FRAME_GAP_MS);
      report = await measure();
      const next = await frame();
      if (next === last && !watch.isBusy()) break;
      if (Date.now() > endsAt) throw unsettled();
      last = next;
    }

    if (watch.crash !== null) throw invalid(watch.crash);
    if (report.failedFonts.length > 0 && watch.problem(new Set()) === null) throw invalid(`a font did not load: ${report.failedFonts.join(', ')}. Fix the font file and take the picture again.`);
    const problem = watch.problem(new Set(report.images));
    if (problem !== null) throw invalid(problem);
    // The fonts of the Liberation family stand for their metric compatible names on Linux. A page that asks for
    // one of those names is drawn with the standing font there and with the named font on macOS.
    const fontStandIns: Record<string, string> = process.platform === 'linux'
      ? { arial: 'liberation sans', helvetica: 'liberation sans', 'times new roman': 'liberation serif', 'courier new': 'liberation mono' }
      : {};
    for (const [at, family] of report.families.entries()) {
      const { objectId } = await call('(at) => globalThis.samples[at]', at, false);
      const { fonts } = await send('CSS.getPlatformFontsForNode', await send('DOM.requestNode', { objectId })) as { fonts: { familyName: string }[] };
      const wanted = family.toLowerCase();
      const held = fonts.some(({ familyName }) => { const name = familyName.toLowerCase(); return name === wanted || name === fontStandIns[wanted]; });
      if (!held) throw invalid(`the font ${family} is missing. Add the font file and take the picture again.`);
    }
    const png = Buffer.from(last, 'base64');
    // Judged on the settled picture, because a frame, a control or a late script can show what no measured value tells.
    if (!report.page.elements.some(({ kind }) => kind !== 'box') && isAllWhite(png)) {
      throw invalid('the page has no visible content. Add visible content and take the picture again.');
    }
    const shot = { png, page: report.page, blocked: watch.blocked() };
    if (request.withReportOnly !== true) return shot;
    // An element held in focus would look the same with and without it.
    await send('CSS.disable').catch(() => {});
    const open: OpenPage = { send, ask: async (source) => (await call(source)).value, isBusy: () => watch.isBusy() };
    return { ...shot, reportOnly: await measureReportOnly(open, request, report.page.scrollWidth) };
  } finally {
    await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  }
}

// ───────────────────────────────────────────────────────────────────
// 8. CAPTURE
// ───────────────────────────────────────────────────────────────────

/**
 * Export one commit, run it confined and store a picture and the measured
 * values of each asked address. Every process it started has ended when it
 * returns, and only the pictures and the values stay in the folder.
 *
 * @returns The outcome of each shot, or a refusal of them all: `capture-not-confined`
 *   with what was open, `preview-failed` with the end of the log, or `capture-failed`
 *   when the commit cannot be exported or Chrome does not run.
 */
export async function captureCommit(input: CaptureInput): Promise<Result<Capture>> {
  const missing = captureUnavailable();
  if (missing !== null) return { ok: false, reason: 'capture-failed', detail: missing };
  removeTree(input.folder);
  mkdirSync(input.folder, { recursive: true, mode: STATE_DIR_MODE });
  const folder = realpathSync(input.folder);
  const box = join(folder, 'box');
  const pictures = join(folder, 'pictures');
  const siteBox = join(box, 'site');
  const chromeBox = join(box, 'chrome');
  const tree = join(siteBox, 'tree');
  for (const path of [pictures, tree, join(siteBox, 'tmp'), join(chromeBox, 'tmp')]) mkdirSync(path, { recursive: true, mode: STATE_DIR_MODE });
  // The bridge folder stands in the temp folder and not in the box, so the path of its socket stays short
  // where a unix socket path has a length limit. A capture that is killed outright can leave it behind.
  const bridgeDir = process.platform === 'linux' ? linuxBridgeDir() : null;

  const runs: ConfinedRun[] = [];
  const detach = endRunsOnSignal();
  try {
    try {
      return { ok: true, value: await captureInto() };
    } finally {
      runs.forEach(endGroup);
      await endLeftovers(box);
      removeTree(box);
      if (bridgeDir !== null) removeTree(bridgeDir);
      rmSync(join(folder, 'index'), { force: true });
    }
  } catch (error: unknown) {
    if (error instanceof CaptureStop) return { ok: false, reason: error.reason, detail: error.detail };
    throw error;
  } finally {
    // A signal that came during a blocking call is only told now, and without a listener it would be lost.
    await pause(FRAME_GAP_MS);
    detach();
  }

  async function captureInto(): Promise<Capture> {
    const results = new Map<ShotRequest, Result<Shot>>();
    const shared = { port: await freePort(), openings: input.openings ?? '', bridgeSocket: bridgeDir === null ? undefined : join(bridgeDir, 's') };
    const site: Confinement = { ...shared, box: siteBox, isChrome: false };
    const chrome: Confinement = { ...shared, box: chromeBox, isChrome: true };
    exportCommit(input, tree);
    await selfTest(input, [site, chrome]);
    if (input.commands.build !== null) await build(site, tree, input.commands.build);
    const origin = `http://localhost:${shared.port}`;
    let browser: Browser | null = null;
    // One server after the other, because the profile opens a single port.
    for (const [kind, name] of [['app', 'preview'], ['stories', 'stories']] as const) {
      const shots = input.shots.filter(({ at }) => at.preview === kind);
      if (shots.length === 0) continue;
      const command = input.commands[name];
      if (command === null) throw new CaptureStop('preview-failed', 'no stories command is set. Set a stories command and run the capture again.');
      await endLeftovers(siteBox);
      const server = await startServer(site, tree, command);
      runs.push(server);
      if (browser === null) {
        browser = new Browser(chrome);
        runs.push(browser.run);
      }
      for (const request of shots) {
        const result = await storeShot(browser, request, origin, join(pictures, String(input.shots.indexOf(request) + 1)));
        results.set(request, result);
        // The page can lose its server a moment before this process hears of the end.
        if (!result.ok) await pause(FRAME_GAP_MS);
        if (!server.hasEnded()) continue;
        await server.ended;
        throw new CaptureStop('preview-failed', `the server ended during the capture. Fix the preview and run the capture again.\n${server.log()}`);
      }
      endGroup(server);
    }
    return { shots: input.shots.map((request) => ({ id: request.id, result: results.get(request) as Result<Shot> })) };
  }
}

async function storeShot(browser: Browser, request: ShotRequest, origin: string, path: string): Promise<Result<Shot>> {
  try {
    const { png, ...measured } = await takeShot(browser, request, origin);
    const shot: Shot = { picture: `${path}.png`, valuesFile: `${path}.json`, ...measured };
    writeFileSync(shot.picture, png);
    writeFileSync(shot.valuesFile, `${JSON.stringify(shot.page, null, 2)}\n`);
    return { ok: true, value: shot };
  } catch (error: unknown) {
    if (error instanceof CaptureStop) throw error;
    if (error instanceof ShotRefusal) return { ok: false, reason: error.reason, detail: error.detail };
    // What is left is a page that went away or stopped answering in the middle of a command.
    return { ok: false, reason: 'capture-invalid', detail: `${messageOf(error)}\nFix the page and take the picture again.` };
  }
}
