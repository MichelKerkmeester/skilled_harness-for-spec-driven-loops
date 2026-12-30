// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Jobs
// ───────────────────────────────────────────────────────────────────
//
// Ordinary agent work on the server, driven from the Mac. One module
// holds every call of `claude` on the server and every trip the commits
// make back, because the background session surface is a research
// preview and may change under us. The program that runs there is sent
// with each call, so the image needs no rebuild when it changes, and a
// task or a package rides on standard input instead of a shell line.
//
// Nothing that comes back is trusted. Job ids, commit ids and JSON
// shapes are checked before use, and control signs are stripped before
// anything prints, because a session's output can hold anything. No
// login file content ever crosses this module, only whether a login
// exists. The one path rule that matters most is removal: work the Mac
// does not have yet is named and kept unless the operator says yes.
//
// A test replaces the transport with a local child process and a
// stand-in `claude`, so no case needs the network, a real container or
// a real session.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { diskSpaceLow } from './disk-space.js';
import { gitEnv } from './isolation.js';
import { defaultRepoConfig, readRepoConfig } from './repo-config.js';
import { isSafeSegment } from './state-root.js';

import type { FreeBytesReader } from './disk-space.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One parsed cloud call: the sub verb, its one target word and its options. */
export interface CloudCommand {
  action: string;
  /** The job id for the job verbs, or on, off or status for the app verb. */
  target?: string;
  options: Record<string, string | true>;
}

/** Where a cloud call writes and whether a person sits at a terminal. */
export interface CloudIo {
  out: (line: string) => void;
  err: (line: string) => void;
  stdinTty: boolean;
  stdoutTty: boolean;
}

/** The stored server connection. The target never stands in a tracked file. */
export interface CloudSettings {
  target: string;
  keyPath: string | null;
}

/** One local command whose standard output feeds a server call, so a pack streams and never stands in memory. */
export interface CloudProducer {
  file: string;
  args: string[];
  cwd: string;
  stdin?: string;
  env?: NodeJS.ProcessEnv;
}

/** One run of a server verb through the transport. */
export interface CloudTransportRequest {
  verb: string;
  args: string[];
  input: Buffer | null;
  /** A local command that produces the input instead of a buffer. Only the pack call sets it. */
  producer?: CloudProducer;
  /** A file the answer standard output streams into instead of memory. Only the fetch pack call sets it. */
  outputFile?: string;
  settings: CloudSettings;
  /** Only a test sets these. The container paths never change in the field. */
  agentsRoot: string;
  serverHome: string;
  containerName: string;
  workDir: string;
  timeoutMs: number;
}

/** What a transport call came back with. Standard output stays bytes, because a package is binary. */
export interface CloudTransportResult {
  status: number | null;
  stdout: Buffer;
  stderr: string;
}

/** Runs one server verb. Tests inject a local child process here. */
export type CloudTransport = (request: CloudTransportRequest) => Promise<CloudTransportResult>;

/** Test seams and run facts. None of these is a public option. */
export interface CloudRunOptions {
  env?: NodeJS.ProcessEnv;
  /** The Mac home the settings file lives under. Tests point it at a temp folder. */
  homeDir?: string;
  /** The server program text. Tests point it at a temp copy. */
  serverScriptPath?: string;
  transport?: CloudTransport;
  /** The server agents root and home, for the injected transport only. */
  agentsRoot?: string;
  serverHome?: string;
  containerName?: string;
  workDir?: string;
  /** The checkout to start from. The default resolves the current folder. */
  checkoutRoot?: string;
  /** The folder the checkout is looked up from, else the current one. */
  startFolder?: string;
  /** Bytes already read from standard input, for start and tell. */
  input?: Buffer | string;
  /** Replaces the server free space read. Only tests set it. */
  freeBytesAt?: FreeBytesReader;
  /** Answers the typed yes a removal asks for. Only tests set it. */
  confirm?: (question: string) => Promise<boolean>;
  /** Replaces the pause between two looks at the app process. Only tests set it. */
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
}

/** The one state word a job row carries. */
export type CloudJobState = 'starting' | 'working' | 'asks' | 'finished' | 'stopped' | 'failed';

/** One job as the list draws it. */
export interface CloudListRow {
  job: string;
  state: CloudJobState;
  startedAt: string | null;
  sessionId: string | null;
  baseCommit: string | null;
  tipCommit: string | null;
  dirtyFiles: string[];
  hasUnfetchedWork: boolean;
  sessionOnly: boolean;
  needs: string | null;
  reason: string | null;
}

const DEFAULT_CONTAINER = 'skilled-bots-agents-1';
const DEFAULT_WORK_DIR = '/srv/agents';
const DEFAULT_AGENTS_ROOT = '/srv/agents';
const DEFAULT_SERVER_HOME = '/home/bots';
// The app process lives a few seconds even when Claude Code is about to give up, so one look at a
// running process proves nothing. The start script waits thirty seconds between two starts, so the
// look for a first process outlasts that pause.
const APP_LOOK_MS = 1000;
const APP_STEADY_LOOKS = 10;
const APP_FIRST_LOOKS = 40;
const JOB_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SHA_PATTERN = /^([0-9a-f]{40}|[0-9a-f]{64})$/;
const HEX64_PATTERN = /^[0-9a-f]{64}$/;
const TARGET_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SHORT_TIMEOUT_MS = 15_000;
const READ_TIMEOUT_MS = 60_000;
const LONG_TIMEOUT_MS = 300_000;
/** The longest waits of the server in one start: a lock, the checkout, the setup, a look at the copy and the session. */
const START_TIMEOUT_MS = 2_700_000;
const TRANSFER_TIMEOUT_MS = 3_600_000;
const TRANSFER_IDLE_MS = 300_000;
/** An upload may first wait for one whole other upload of the same project. */
const PACK_TIMEOUT_MS = 2 * TRANSFER_TIMEOUT_MS;
/** The largest fetch package this Mac accepts, in bytes. */
export const FETCH_BUNDLE_MAX_BYTES = 2 * 1024 * 1024 * 1024;
const SHORT_VERBS = new Set(['check', 'hostcheck']);
// These read sessions or refs, which takes a busy server longer. The connect
// limit of ssh still ends a call to an unreachable server in 10 seconds. The
// list and show verbs are not here: they walk every file of a copy, and with a
// cold disk cache that alone can take a minute.
const READ_VERBS = new Set(['packbase', 'session']);
const ACTIONS = new Set(['setup', 'start', 'list', 'show', 'tell', 'open', 'stop', 'fetch', 'remove', 'app']);

/** A refusal with the exit code the verb answers. */
class CloudFailure extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. SETTINGS
// ───────────────────────────────────────────────────────────────────

/** The owner-only settings file of the stored server connection. */
export function cloudSettingsPath(homeDir: string): string {
  return join(homeDir, '.local', 'share', 'bots-cloud', 'server.json');
}

function homeDirFor(options: CloudRunOptions, env: NodeJS.ProcessEnv): string {
  if (options.homeDir !== undefined && options.homeDir !== '') return resolve(options.homeDir);
  const home = env.HOME?.trim();
  return resolve(home !== undefined && home !== '' ? home : homedir());
}

type SettingsRead = { ok: true; value: CloudSettings } | { ok: false; reason: 'missing' | 'invalid' };

function readSettings(path: string): SettingsRead {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return { ok: false, reason: 'missing' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, reason: 'invalid' };
  const row = parsed as Record<string, unknown>;
  if (typeof row.target !== 'string' || !TARGET_PATTERN.test(row.target)) return { ok: false, reason: 'invalid' };
  if (row.keyPath !== null && row.keyPath !== undefined && typeof row.keyPath !== 'string') return { ok: false, reason: 'invalid' };
  return { ok: true, value: { target: row.target, keyPath: typeof row.keyPath === 'string' ? row.keyPath : null } };
}

/** Writes the settings file at owner-only modes, because it names a private host. */
function writeSettings(path: string, settings: CloudSettings): void {
  const folder = dirname(path);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  try { chmodSync(folder, 0o700); } catch { /* The write below still lands at 0600. */ }
  const temp = `${path}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  writeFileSync(temp, `${JSON.stringify(settings)}\n`, { mode: 0o600 });
  chmodSync(temp, 0o600);
  renameSync(temp, path);
}

function expandKeyPath(key: string, homeDir: string): string {
  if (key === '~') return homeDir;
  if (key.startsWith('~/')) return join(homeDir, key.slice(2));
  return resolve(key);
}

const NO_SETTINGS_LINE = 'no server is stored. Run bots cloud setup --server user@host first.';
const LOCKED_LINE = 'the encrypted folder on the server is locked. Run mac-unlock.sh unlock, then run this command again.';

// ───────────────────────────────────────────────────────────────────
// 3. TRANSPORT
// ───────────────────────────────────────────────────────────────────

/** Shell quotes one text for a remote command line, because the program text rides inside it. */
function shellQuote(text: string): string {
  return `'${text.split("'").join(`'\\''`)}'`;
}

/**
 * The remote command for one server verb. Only safe segments and plain
 * numbers may stand here, because anything else could become a shell
 * instruction on the server.
 */
export function buildRemoteCommand(
  source: string,
  verb: string,
  args: readonly string[],
  opts: { containerName?: string; workDir?: string } = {},
): string {
  const container = opts.containerName ?? DEFAULT_CONTAINER;
  const workDir = opts.workDir ?? DEFAULT_WORK_DIR;
  if (!isSafeSegment(container)) throw new Error('the container name is not a safe segment');
  if (!/^\/[A-Za-z0-9._/-]*$/.test(workDir) || workDir.includes('..')) throw new Error('the work folder is not a safe path');
  if (!isSafeSegment(verb)) throw new Error('the verb is not a safe segment');
  for (const arg of args) {
    if (!isSafeSegment(arg) && !/^[0-9]+$/.test(arg)) throw new Error('a word for the server line is not safe');
  }
  // Packed, because Linux refuses a single argument of 128 KB or more and the program is close to that.
  const packed = gzipSync(source, { level: 9 }).toString('base64');
  const program = `eval(require("zlib").gunzipSync(Buffer.from("${packed}", "base64")).toString("utf8"))`;
  return `docker exec -i -w ${workDir} ${container} node -e ${shellQuote(program)} ${verb}${args.length > 0 ? ` ${args.join(' ')}` : ''}`;
}

/** The ssh arguments for one remote command, following the unlock script options. */
export function buildSshArgs(settings: CloudSettings, remoteCommand: string, opts: { tty?: boolean } = {}): string[] {
  const args: string[] = ['-F', '/dev/null'];
  if (settings.keyPath !== null) args.push('-i', settings.keyPath, '-o', 'IdentitiesOnly=yes');
  args.push(
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', 'ForwardAgent=no',
    '-o', 'ForwardX11=no',
    '-o', 'ConnectTimeout=10',
    '-o', 'ServerAliveInterval=5',
    '-o', 'ServerAliveCountMax=3',
  );
  if (opts.tty === true) args.push('-t');
  args.push(settings.target, remoteCommand);
  return args;
}

/**
 * The host question that tells a locked vault from a dead container.
 * The vault folder stays on the disk while it is locked, so only a
 * folder with nothing mounted on it counts as locked.
 */
export function buildHostCheckCommand(containerName: string): string {
  if (!isSafeSegment(containerName)) throw new Error('the container name is not a safe segment');
  return `l=false; c=false; test -d /srv/bots-vault && ! mountpoint -q /srv/bots-vault && l=true; docker inspect -f '{{.State.Running}}' ${containerName} 2>/dev/null | grep -q true && c=true; printf '{"vaultLocked":%s,"containerRunning":%s}\\n' "$l" "$c"`;
}

/** The interactive attach command for the terminal. */
export function buildAttachCommand(sessionId: string, opts: { containerName?: string; workDir?: string } = {}): string {
  const container = opts.containerName ?? DEFAULT_CONTAINER;
  const workDir = opts.workDir ?? DEFAULT_WORK_DIR;
  if (!isSafeSegment(container)) throw new Error('the container name is not a safe segment');
  if (!/^\/[A-Za-z0-9._/-]*$/.test(workDir) || workDir.includes('..')) throw new Error('the work folder is not a safe path');
  if (!isSafeSegment(sessionId)) throw new Error('the session id is not a safe segment');
  return `docker exec -it -w ${workDir} ${container} claude attach ${sessionId}`;
}

/** The command that asks the one-time Remote Control question where somebody can answer it. */
export function buildAppConsentCommand(opts: { containerName?: string; workDir?: string } = {}): string {
  const container = opts.containerName ?? DEFAULT_CONTAINER;
  const workDir = opts.workDir ?? DEFAULT_WORK_DIR;
  if (!isSafeSegment(container)) throw new Error('the container name is not a safe segment');
  if (!/^\/[A-Za-z0-9._/-]*$/.test(workDir) || workDir.includes('..')) throw new Error('the work folder is not a safe path');
  return `docker exec -it -w ${workDir}/jobs/app ${container} claude remote-control`;
}

let cachedServerSource: string | null = null;

function serverSource(options: CloudRunOptions): string {
  const file = options.serverScriptPath
    ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'cloud-server.cjs');
  if (options.serverScriptPath === undefined && cachedServerSource !== null) return cachedServerSource;
  // node -e refuses the interpreter line that a script file may begin with.
  const source = readFileSync(file, 'utf8').replace(/^#!.*\n/, '');
  if (options.serverScriptPath === undefined) cachedServerSource = source;
  return source;
}

interface SpawnStreamOptions {
  input: Buffer | null;
  producer?: CloudProducer;
  outputFile?: string;
  timeoutMs: number;
  env: NodeJS.ProcessEnv;
}

/**
 * Runs one command with its input from a buffer or a producer command
 * and its output to memory or a file. A transfer ends when nothing
 * moves for the idle limit, after the overall limit at the latest,
 * because a silent connection must not hold a start open for an hour.
 */
function spawnStreaming(
  file: string,
  args: readonly string[],
  opts: SpawnStreamOptions,
): Promise<CloudTransportResult> {
  return new Promise((resolvePromise) => {
    let child;
    try {
      child = spawn(file, [...args], { env: opts.env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      resolvePromise({ status: null, stdout: Buffer.alloc(0), stderr: error instanceof Error ? error.message : String(error) });
      return;
    }
    const streaming = opts.producer !== undefined || opts.outputFile !== undefined;
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    const producerStderr: Buffer[] = [];
    let producerChild: ReturnType<typeof spawn> | null = null;
    let producerStatus: number | null = null;
    let settled = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const killBoth = () => {
      try { child.kill('SIGKILL'); } catch { /* The close event still answers. */ }
      try { producerChild?.kill('SIGKILL'); } catch { /* The close event still answers. */ }
    };
    const armIdle = () => {
      if (!streaming || settled) return;
      if (idleTimer !== null) clearTimeout(idleTimer);
      idleTimer = setTimeout(killBoth, TRANSFER_IDLE_MS);
    };
    let outputStream: ReturnType<typeof createWriteStream> | null = null;
    let outputDone: Promise<void> = Promise.resolve();
    if (opts.outputFile !== undefined) {
      outputStream = createWriteStream(opts.outputFile, { mode: 0o600 });
      outputDone = new Promise<void>((resolveDone) => {
        outputStream?.on('finish', () => resolveDone());
        outputStream?.on('error', () => resolveDone());
      });
      child.stdout.pipe(outputStream);
    }
    const timer = setTimeout(killBoth, opts.timeoutMs);
    const done = (result: CloudTransportResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (idleTimer !== null) clearTimeout(idleTimer);
      // The command can answer before it read the whole package. Nobody
      // reads the rest, so the producer would wait for ever.
      try { producerChild?.kill('SIGKILL'); } catch { /* It already ended. */ }
      resolvePromise(result);
    };
    armIdle();
    child.stdin.on('error', () => { /* The close event answers with the failure. */ });
    child.stdout.on('data', (chunk: Buffer) => {
      armIdle();
      if (opts.outputFile === undefined) stdout.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      armIdle();
      stderr.push(chunk);
    });
    child.on('error', (error) => done({ status: null, stdout: Buffer.concat(stdout), stderr: error.message }));
    child.on('close', (code) => {
      void outputDone.then(() => {
        let text = Buffer.concat(stderr).toString('utf8');
        if (producerStatus !== null && producerStatus !== 0) {
          const detail = Buffer.concat(producerStderr).toString('utf8').trim();
          text = `${text}\nthe local package command failed. ${detail}`.trim();
        }
        done({
          status: producerStatus !== null && producerStatus !== 0 && code === 0 ? null : code,
          stdout: opts.outputFile !== undefined ? Buffer.alloc(0) : Buffer.concat(stdout),
          stderr: text,
        });
      });
    });
    if (opts.producer !== undefined) {
      const producer = opts.producer;
      try {
        producerChild = spawn(producer.file, [...producer.args], {
          cwd: producer.cwd,
          env: producer.env ?? opts.env,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
      } catch (error) {
        producerStderr.push(Buffer.from(error instanceof Error ? error.message : String(error)));
        producerStatus = 1;
        child.stdin.end();
        return;
      }
      const maker = producerChild;
      if (maker.stdout !== null) {
        maker.stdout.on('data', () => armIdle());
        maker.stdout.pipe(child.stdin);
      }
      if (maker.stderr !== null) maker.stderr.on('data', (chunk: Buffer) => producerStderr.push(chunk));
      maker.on('error', (error) => {
        producerStatus = 1;
        producerStderr.push(Buffer.from(error.message));
      });
      maker.on('close', (code) => {
        producerStatus = code;
      });
      if (maker.stdin !== null) {
        maker.stdin.on('error', () => { /* The producer close event answers. */ });
        if (producer.stdin !== undefined) maker.stdin.write(producer.stdin);
        maker.stdin.end();
      }
    } else {
      if (opts.input !== null && opts.input.length > 0) child.stdin.write(opts.input);
      child.stdin.end();
    }
  });
}

/**
 * The field transport. It sends the server program text with each call
 * over the private connection, and standard input carries the task, the
 * message or the package.
 */
async function productionTransport(request: CloudTransportRequest, options: CloudRunOptions, env: NodeJS.ProcessEnv): Promise<CloudTransportResult> {
  let remote: string;
  try {
    remote = request.verb === 'hostcheck'
      ? buildHostCheckCommand(request.containerName)
      : buildRemoteCommand(serverSource(options), request.verb, request.args, {
        containerName: request.containerName,
        workDir: request.workDir,
      });
  } catch (error) {
    return { status: null, stdout: Buffer.alloc(0), stderr: error instanceof Error ? error.message : String(error) };
  }
  return spawnStreaming('ssh', buildSshArgs(request.settings, remote), {
    input: request.input,
    producer: request.producer,
    outputFile: request.outputFile,
    timeoutMs: request.timeoutMs,
    env,
  });
}

interface Ctx {
  command: CloudCommand;
  io: CloudIo;
  options: CloudRunOptions;
  env: NodeJS.ProcessEnv;
  homeDir: string;
  settingsPath: string;
  settings: CloudSettings | null;
  checkoutRootCache: string | null;
}

function optionText(command: CloudCommand, name: string): string | undefined {
  const value = command.options[name];
  return typeof value === 'string' ? value : undefined;
}

function timeoutFor(verb: string): number {
  if (verb === 'pack') return PACK_TIMEOUT_MS;
  if (verb === 'fetchpack') return TRANSFER_TIMEOUT_MS;
  if (verb === 'start') return START_TIMEOUT_MS;
  if (READ_VERBS.has(verb)) return READ_TIMEOUT_MS;
  return SHORT_VERBS.has(verb) ? SHORT_TIMEOUT_MS : LONG_TIMEOUT_MS;
}

interface CallRawOptions {
  producer?: CloudProducer;
  outputFile?: string;
}

/** Runs one server verb through the transport and normalizes the answer. */
async function callRaw(ctx: Ctx, verb: string, args: readonly string[], input: Buffer | null, opts: CallRawOptions = {}): Promise<CloudTransportResult> {
  if (ctx.settings === null) throw new CloudFailure(2, NO_SETTINGS_LINE);
  for (const arg of args) {
    if (!isSafeSegment(arg) && !/^[0-9]+$/.test(arg)) throw new CloudFailure(2, 'a word for the server line is not safe. Nothing was sent.');
  }
  const request: CloudTransportRequest = {
    verb,
    args: [...args],
    input,
    ...(opts.producer !== undefined ? { producer: opts.producer } : {}),
    ...(opts.outputFile !== undefined ? { outputFile: opts.outputFile } : {}),
    settings: ctx.settings,
    agentsRoot: ctx.options.agentsRoot ?? DEFAULT_AGENTS_ROOT,
    serverHome: ctx.options.serverHome ?? DEFAULT_SERVER_HOME,
    containerName: ctx.options.containerName ?? DEFAULT_CONTAINER,
    workDir: ctx.options.workDir ?? DEFAULT_WORK_DIR,
    timeoutMs: timeoutFor(verb),
  };
  const transport = ctx.options.transport ?? ((req: CloudTransportRequest) => productionTransport(req, ctx.options, ctx.env));
  const result = await transport(request);
  return {
    status: result.status,
    stdout: Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(String(result.stdout ?? '')),
    stderr: stripControls(result.stderr ?? ''),
  };
}

/** The host answer, or null when the host could not be asked. */
async function hostCheck(ctx: Ctx): Promise<{ vaultLocked: boolean; containerRunning: boolean } | null> {
  try {
    const result = await callRaw(ctx, 'hostcheck', [], null);
    if (result.status !== 0) return null;
    const parsed = parseJsonResult(result);
    if (!isPlainObject(parsed)) return null;
    return { vaultLocked: parsed.vaultLocked === true, containerRunning: parsed.containerRunning === true };
  } catch {
    return null;
  }
}

/** The locked vault refusal, when the host says the vault is locked and the container does not run. */
async function lockedFailure(ctx: Ctx): Promise<CloudFailure | null> {
  const host = await hostCheck(ctx);
  if (host !== null && host.vaultLocked && !host.containerRunning) return new CloudFailure(1, LOCKED_LINE);
  return null;
}

function looksLikeLockedVault(result: CloudTransportResult): boolean {
  const text = `${result.stderr}\n${result.stdout.toString('utf8')}`;
  return /container[^\n]*(not running|no such container)|no such container/i.test(text);
}

/** A refusal that already tells the reader what to do next. */
const NEXT_STEP_PATTERN = /(^|[.!?] )(Run|Use|Send|Start|Log in) /;

/** The server names what went wrong. Where it names no next step, the one of this verb follows. */
function withNextStep(detail: string, fallback: string): string {
  if (NEXT_STEP_PATTERN.test(detail)) return detail;
  return `${detail}${/[.!?]$/.test(detail) ? '' : '.'} ${fallback}`;
}

/**
 * Turns a failed transport result into the refusal this verb answers.
 * The connection tool ends 255 when the server cannot be reached, and
 * a null status means the call never ran. Any other code means the
 * server answered, so a failure that is not the server program
 * speaking means its container does not run. The vault probe runs
 * only when the failure looks like a stopped container, so an
 * unreachable server answers inside one timeout and always names the
 * target it tried.
 */
async function failFromTransport(ctx: Ctx, result: CloudTransportResult, fallback: string): Promise<CloudFailure> {
  const rawFirst = firstLine(result.stderr);
  const serverAnswered = rawFirst.startsWith('cloud-server:');
  const detail = rawFirst.replace(/^cloud-server:\s*/, '');
  const code = result.status === 2 ? 2 : 1;
  const target = ctx.settings?.target ?? 'the server';
  if (code === 2 || serverAnswered) {
    if (detail !== '') return new CloudFailure(code, withNextStep(detail, fallback));
    return new CloudFailure(code, `could not reach ${target}. ${fallback}`);
  }
  if (looksLikeLockedVault(result)) {
    const locked = await lockedFailure(ctx);
    if (locked !== null) return locked;
  }
  if (result.status === 255 || result.status === null) {
    if (detail !== '') return new CloudFailure(code, withNextStep(`could not reach ${target}. ${detail}`, fallback));
    return new CloudFailure(code, `could not reach ${target} in time. It is down or busy. ${fallback}`);
  }
  return new CloudFailure(1, `the agents container does not run on ${target}. Start the agents container on the server, then try again.`);
}

/** Parses the one JSON line a server verb answers, or null when it is not that shape. */
function parseJsonResult(result: CloudTransportResult): unknown {
  const text = result.stdout.toString('utf8');
  const whole = text.trim();
  if (whole === '') return null;
  try {
    return JSON.parse(whole) as unknown;
  } catch {
    const lines = whole.split('\n').map((line) => line.trim()).filter(Boolean);
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      try {
        return JSON.parse(lines[index] as string) as unknown;
      } catch {
        // Keep looking for the JSON line.
      }
    }
    return null;
  }
}

/** Runs a server verb that must answer, and parses its JSON line. */
async function callJson(ctx: Ctx, verb: string, args: readonly string[], input: Buffer | null, opts: CallRawOptions = {}): Promise<Record<string, unknown>> {
  const result = await callRaw(ctx, verb, args, input, opts);
  if (result.status !== 0) throw await failFromTransport(ctx, result, `Run bots cloud list to check the server, then try again.`);
  const parsed = parseJsonResult(result);
  if (!isPlainObject(parsed)) throw new CloudFailure(1, 'the server answer could not be read. Nothing was started or changed.');
  return parsed;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Removes escape sequences and control signs, because a session can print anything. */
export function stripControls(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
}

function firstLine(text: string): string {
  return stripControls(text).split('\n').map((line) => line.trim()).find(Boolean) ?? '';
}

/** One clean line of server text, because a needs line prints as a reason and must never steer a terminal. */
function cleanOneLine(text: string): string | null {
  const line = stripControls(text).split('\n').map((part) => part.trim()).find(Boolean);
  if (line === undefined) return null;
  const clean = line.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
  return clean === '' ? null : clean.slice(0, 200);
}

function needsField(row: Record<string, unknown>): string | null {
  const value = row.needs;
  return typeof value === 'string' ? cleanOneLine(value) : null;
}

function cleanLines(text: string, limit: number): string[] {
  return stripControls(text).split('\n').map((line) => line.trim()).filter(Boolean).slice(-limit);
}

function stringField(row: Record<string, unknown>, ...names: string[]): string | null {
  for (const name of names) {
    const value = row[name];
    if (typeof value === 'string' && value !== '') return stripControls(value);
  }
  return null;
}

function shaField(row: Record<string, unknown>, name: string): string | null {
  const value = row[name];
  return typeof value === 'string' && SHA_PATTERN.test(value) ? value : null;
}

function safeIdField(row: Record<string, unknown>, name: string): string | null {
  const value = row[name];
  return typeof value === 'string' && isSafeSegment(value) ? value : null;
}

// ───────────────────────────────────────────────────────────────────
// 4. LOCAL GIT
// ───────────────────────────────────────────────────────────────────

interface GitResult {
  status: number | null;
  stdout: Buffer;
  stderr: string;
}

function macGit(ctx: Ctx, cwd: string, args: readonly string[]): GitResult {
  const run = spawnSync('git', ['-C', cwd, '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', ...args], {
    env: gitEnv(ctx.env),
    encoding: null,
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120_000,
    killSignal: 'SIGKILL',
  });
  return {
    status: run.error ? null : run.status,
    stdout: Buffer.isBuffer(run.stdout) ? run.stdout : Buffer.alloc(0),
    stderr: run.stderr ? run.stderr.toString('utf8') : '',
  };
}

function gitText(ctx: Ctx, cwd: string, args: readonly string[]): string | null {
  const result = macGit(ctx, cwd, args);
  if (result.status !== 0) return null;
  return result.stdout.toString('utf8');
}

function checkoutRoot(ctx: Ctx): string {
  if (ctx.checkoutRootCache !== null) return ctx.checkoutRootCache;
  if (ctx.options.checkoutRoot !== undefined && ctx.options.checkoutRoot !== '') {
    ctx.checkoutRootCache = resolve(ctx.options.checkoutRoot);
    return ctx.checkoutRootCache;
  }
  const top = spawnSync('git', ['-C', resolve(ctx.options.startFolder ?? process.cwd()), 'rev-parse', '--show-toplevel'], { env: gitEnv(ctx.env), encoding: 'utf8' });
  if (top.status === 0 && typeof top.stdout === 'string' && top.stdout.trim() !== '') {
    ctx.checkoutRootCache = resolve(top.stdout.trim());
    return ctx.checkoutRootCache;
  }
  throw new CloudFailure(1, 'this folder is not a git checkout. Run the command inside the repository you want to start from.');
}

/** The main checkout folder, the same from a linked worktree, because both share one common folder. */
function mainCheckoutRoot(ctx: Ctx, root: string): string {
  const common = gitText(ctx, root, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common === null || common.trim() === '') return root;
  return dirname(resolve(common.trim()));
}

/**
 * The project name on the server for one checkout. It is the safe folder
 * name plus a short hash of the full path, so two checkouts with the same
 * folder name never share one bare repository.
 */
export function cloudProjectName(mainCheckoutPath: string): string {
  const resolved = resolve(mainCheckoutPath);
  let slug = basename(resolved).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+/, '').replace(/[.]+$/, '');
  slug = slug.replace(/^-+/, '');
  if (slug === '' || !/^[a-z0-9]/.test(slug)) slug = `repo-${slug}`;
  if (slug.includes('..')) slug = slug.split('..').join('-');
  const hash = createHash('sha256').update(resolved).digest('hex').slice(0, 8);
  return `${slug}-${hash}`;
}

function headCommit(ctx: Ctx, root: string): string {
  const sha = gitText(ctx, root, ['rev-parse', 'HEAD'])?.trim() ?? '';
  if (!SHA_PATTERN.test(sha)) throw new CloudFailure(1, 'this checkout has no commit to send. Make a commit first, then run the start again.');
  return sha;
}

function checkoutDirty(ctx: Ctx, root: string): boolean {
  // Without this option the check locks the index and can break a commit made at the same moment.
  const text = gitText(ctx, root, ['--no-optional-locks', 'status', '--porcelain=v1']);
  return text !== null && text.trim() !== '';
}

/**
 * Which of the named commits this checkout holds, asked in one batch
 * check. Only the commits in question are asked about, so a long
 * history is never walked for a list. Null when the check cannot run.
 * Unknown never reads as present.
 */
function localPresentCommits(ctx: Ctx, root: string, shas: readonly string[]): Set<string> | null {
  const wanted = [...new Set(shas.filter((sha) => SHA_PATTERN.test(sha)))];
  if (wanted.length === 0) return new Set();
  const run = spawnSync('git', ['-C', root, '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'cat-file', '--batch-check'], {
    env: gitEnv(ctx.env),
    encoding: 'utf8',
    input: `${wanted.join('\n')}\n`,
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120_000,
    killSignal: 'SIGKILL',
  });
  if (run.error || run.status !== 0 || typeof run.stdout !== 'string') return null;
  const present = new Set<string>();
  for (const line of run.stdout.split('\n')) {
    const parts = line.trim().split(/\s+/);
    const sha = parts[0] ?? '';
    if (SHA_PATTERN.test(sha) && parts[1] !== undefined && parts[1] !== 'missing') present.add(sha);
  }
  return present;
}

function localHasCommit(ctx: Ctx, root: string, sha: string): boolean {
  return macGit(ctx, root, ['cat-file', '-e', `${sha}^{commit}`]).status === 0;
}

function gitConfigValue(ctx: Ctx, root: string, key: string, fallback: string): string {
  const value = gitText(ctx, root, ['config', '--get', key])?.trim();
  return value !== undefined && value !== null && value !== '' ? stripControls(value) : fallback;
}

// ───────────────────────────────────────────────────────────────────
// 5. STATE MAPPING
// ───────────────────────────────────────────────────────────────────

interface RecordLite {
  job: string;
  baseCommit: string | null;
  sessionId: string | null;
  agentId: string | null;
  startedAt: string | null;
  lastActivityAt: string | null;
  phase: string | null;
  reason: string | null;
  broken?: boolean;
  /** A start that still runs, as distinct from one that was cut. */
  starting?: boolean;
  setup?: 'failed';
}

interface SessionLite {
  id: string | null;
  state: string | null;
  waitingFor: string | null;
  needs: string | null;
  sessionId: string | null;
  name: string | null;
  startedAt: string | null;
  pid: number | null;
}

/**
 * The one state word for a row. After a server restart a session that was
 * at work reads as failed for a while, so a job last touched before the
 * container started reads as stopped instead of failed.
 */
export function mapSessionState(sessionState: unknown, lastActivityAt: string | null, containerStartedAt: string | null): CloudJobState {
  const state = typeof sessionState === 'string' ? sessionState : null;
  if (containerStartedAt !== null && lastActivityAt !== null) {
    const startedMs = Date.parse(containerStartedAt);
    const activityMs = Date.parse(lastActivityAt);
    if (!Number.isNaN(startedMs) && !Number.isNaN(activityMs) && activityMs < startedMs && state !== 'done') {
      return 'stopped';
    }
  }
  if (state === 'working') return 'working';
  if (state === 'blocked') return 'asks';
  if (state === 'done') return 'finished';
  if (state === 'failed') return 'failed';
  if (state === 'stopped') return 'stopped';
  return 'failed';
}

/** The state word for one session row. A row without a pid has no process, whatever its state says. */
function stateForSession(session: SessionLite, lastActivityAt: string | null, containerStartedAt: string | null): CloudJobState {
  // A row without a pid has no process, so nothing works or waits there.
  if (session.pid === null && (session.state === 'working' || session.state === 'blocked')) return 'stopped';
  return mapSessionState(session.state, lastActivityAt, containerStartedAt);
}

function displayState(record: RecordLite, session: SessionLite | null, containerStartedAt: string | null): CloudJobState {
  if (record.broken === true) return 'failed';
  if (record.starting === true) return 'starting';
  if (record.phase === 'starting' || record.phase === 'failed') return 'failed';
  const lastActivity = record.lastActivityAt ?? record.startedAt;
  if (session !== null) return stateForSession(session, lastActivity, containerStartedAt);
  return 'stopped';
}

function recordReason(record: RecordLite): string | null {
  if (record.starting === true) return null;
  if (record.phase === 'starting') return record.reason ?? 'start did not finish';
  if (record.phase === 'failed') return record.reason ?? 'start failed';
  if (record.setup === 'failed') return 'setup failed';
  return null;
}

/** A start time in a list row, in the time zone of the Mac that reads it. */
function humanTime(value: string | null): string {
  if (value === null) return '-';
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return stripControls(value);
  const date = new Date(ms);
  const pad = (part: number): string => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const DANGEROUS_DIRS = new Set(['.claude', '.codex', '.opencode', '.pi', '.vibe', '.githooks', '.github', 'hooks', '.husky', '.cursor', '.vscode', '.devcontainer']);
const DANGEROUS_FILES = new Set(['agents.md', 'claude.md', '.mcp.json', 'package.json', 'claude.local.md', 'agents.override.md', 'bot.md']);

/**
 * Whether a fetched file can act on the Mac the moment a person lands
 * it. These names cover instruction files, tool settings, hooks in
 * effect and package scripts, because a fetch only brings commits in
 * and a landing is a separate human choice.
 */
export function cloudDangerousPath(path: string): boolean {
  const clean = stripControls(path).trim();
  if (clean === '') return false;
  // Compared without case, because a Mac folder keeps its first letter
  // case in a name but answers to any case when a tool opens it.
  const segments = clean.split('/').filter(Boolean).map((segment) => segment.toLowerCase());
  const base = segments[segments.length - 1] ?? '';
  if (DANGEROUS_FILES.has(base)) return true;
  return segments.slice(0, -1).some((segment) => DANGEROUS_DIRS.has(segment));
}

function recordFromRow(row: Record<string, unknown>): RecordLite | null {
  const job = row.job;
  if (typeof job !== 'string' || !JOB_PATTERN.test(job) || job.length > 64 || job.includes('..')) return null;
  const sessionId = safeIdField(row, 'sessionId');
  if (row.sessionId !== null && row.sessionId !== undefined && sessionId === null && row.sessionId !== '') return null;
  const agentId = safeIdField(row, 'agentId');
  if (row.agentId !== null && row.agentId !== undefined && agentId === null && row.agentId !== '') return null;
  const phaseRaw = stringField(row, 'phase');
  const reasonRaw = row.reason;
  return {
    job,
    baseCommit: shaField(row, 'baseCommit'),
    sessionId,
    agentId,
    startedAt: stringField(row, 'startedAt'),
    lastActivityAt: stringField(row, 'lastActivityAt'),
    phase: phaseRaw !== null && /^[a-z][a-z-]*$/.test(phaseRaw) ? phaseRaw : null,
    reason: typeof reasonRaw === 'string' ? cleanOneLine(reasonRaw) : null,
    ...(row.starting === true ? { starting: true } : {}),
    ...(row.setup === 'failed' ? { setup: 'failed' as const } : {}),
  };
}

function sessionFromRow(row: unknown): SessionLite | null {
  if (!isPlainObject(row)) return null;
  // A session start time is a number of milliseconds since the epoch.
  let startedAt = stringField(row, 'startedAt');
  const rawStart = row.startedAt;
  if (typeof rawStart === 'number' && Number.isFinite(rawStart) && rawStart >= 0) startedAt = new Date(rawStart).toISOString();
  else if (startedAt !== null && /^[0-9]+$/.test(startedAt)) startedAt = new Date(Number(startedAt)).toISOString();
  return {
    id: safeIdField(row, 'id'),
    state: stringField(row, 'state'),
    waitingFor: stringField(row, 'waitingFor'),
    needs: needsField(row),
    sessionId: safeIdField(row, 'sessionId'),
    name: stringField(row, 'name'),
    startedAt,
    pid: typeof row.pid === 'number' && Number.isFinite(row.pid) ? row.pid : null,
  };
}

function rowsFromListData(data: Record<string, unknown>, localCommits: Set<string> | null): CloudListRow[] {
  const containerStartedAt = stringField(data, 'containerStartedAt');
  const sessions: SessionLite[] = [];
  if (Array.isArray(data.sessions)) {
    for (const entry of data.sessions) {
      const session = sessionFromRow(entry);
      if (session !== null) sessions.push(session);
    }
  }
  const rows: CloudListRow[] = [];
  const matched = new Set<SessionLite>();
  const pushRecord = (record: RecordLite, raw: Record<string, unknown>) => {
    const session = sessions.find((candidate) => candidate.name === record.job)
      ?? (record.agentId !== null ? sessions.find((candidate) => candidate.id === record.agentId) : undefined)
      ?? (record.sessionId !== null ? sessions.find((candidate) => candidate.sessionId === record.sessionId) : undefined)
      ?? null;
    if (session !== null) matched.add(session);
    const tipCommit = shaField(raw, 'tipCommit');
    const dirtyFiles = Array.isArray(raw.dirtyFiles)
      ? raw.dirtyFiles.filter((value): value is string => typeof value === 'string').map((value) => stripControls(value))
      : [];
    const hasNewCommits = tipCommit !== null && record.baseCommit !== null && tipCommit !== record.baseCommit
      && (localCommits === null || !localCommits.has(tipCommit));
    const dirtyUnknown = stringField(raw, 'dirtyError') !== null;
    let branchMissing = false;
    if (Array.isArray(raw.branches)) {
      for (const entry of raw.branches) {
        if (!isPlainObject(entry)) continue;
        const sha = shaField(entry, 'sha');
        if (sha !== null && (localCommits === null || !localCommits.has(sha))) branchMissing = true;
      }
    }
    rows.push({
      job: record.job,
      state: displayState(record, session, containerStartedAt),
      startedAt: record.startedAt,
      sessionId: session?.sessionId ?? record.sessionId,
      baseCommit: record.baseCommit,
      tipCommit,
      dirtyFiles,
      hasUnfetchedWork: hasNewCommits || branchMissing || dirtyUnknown || dirtyFiles.length > 0,
      sessionOnly: false,
      needs: session?.needs ?? null,
      reason: recordReason(record),
    });
  };
  if (Array.isArray(data.records)) {
    for (const entry of data.records) {
      if (!isPlainObject(entry)) continue;
      const record = recordFromRow(entry);
      if (record === null) continue;
      pushRecord(record, entry);
    }
  }
  const brokenNames = new Set<string>();
  if (Array.isArray(data.broken)) {
    for (const entry of data.broken) {
      if (typeof entry !== 'string' || !JOB_PATTERN.test(entry)) continue;
      brokenNames.add(entry);
      const session = sessions.find((candidate) => candidate.name === entry);
      if (session !== undefined) matched.add(session);
      rows.push({
        job: entry,
        state: 'failed',
        startedAt: session?.startedAt ?? null,
        sessionId: session?.sessionId ?? null,
        baseCommit: null,
        tipCommit: null,
        dirtyFiles: [],
        hasUnfetchedWork: false,
        sessionOnly: false,
        needs: session?.needs ?? null,
        reason: session !== undefined ? 'start did not finish' : null,
      });
    }
  }
  for (const session of sessions) {
    if (matched.has(session)) continue;
    if (session.name === null || !JOB_PATTERN.test(session.name)) continue;
    // A broken folder with a live session is one failed job, not two rows.
    if (brokenNames.has(session.name)) continue;
    rows.push({
      job: session.name,
      state: stateForSession(session, session.startedAt, containerStartedAt),
      startedAt: session.startedAt,
      sessionId: session.sessionId,
      baseCommit: null,
      tipCommit: null,
      dirtyFiles: [],
      hasUnfetchedWork: false,
      sessionOnly: true,
      needs: session.needs,
      reason: null,
    });
  }
  rows.sort((a, b) => {
    const aTime = a.startedAt ?? '';
    const bTime = b.startedAt ?? '';
    if (aTime !== bTime) return aTime < bTime ? -1 : 1;
    return a.job < b.job ? -1 : a.job > b.job ? 1 : 0;
  });
  return rows;
}

// ───────────────────────────────────────────────────────────────────
// 6. SHARED VERB PIECES
// ───────────────────────────────────────────────────────────────────

function requireSettings(ctx: Ctx): CloudSettings {
  if (ctx.settings === null) throw new CloudFailure(2, NO_SETTINGS_LINE);
  return ctx.settings;
}

function requireJob(target: string | undefined, verb: string): string {
  if (target === undefined || target === '') throw new CloudFailure(2, `${verb} needs a job name. Run bots cloud list to see the jobs.`);
  if (!JOB_PATTERN.test(target) || target.length > 64 || target.includes('..') || !isSafeSegment(target)) {
    throw new CloudFailure(2, 'that job name is not valid. Use lowercase letters, digits and hyphens.');
  }
  return target;
}

async function readInputBytes(ctx: Ctx): Promise<Buffer> {
  const file = optionText(ctx.command, 'file');
  if (file !== undefined && file !== '') {
    try {
      return readFileSync(resolve(file));
    } catch {
      throw new CloudFailure(1, `could not read ${stripControls(file)}. Pass a file that exists.`);
    }
  }
  if (ctx.options.input !== undefined) {
    return Buffer.isBuffer(ctx.options.input) ? ctx.options.input : Buffer.from(String(ctx.options.input), 'utf8');
  }
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks);
}

function serverCheck(parsed: Record<string, unknown>): { claudeLogin: boolean; claudeFullLogin: boolean; opencodeLogin: boolean; freeBytes: number | null } {
  const free = parsed.freeBytes;
  return {
    claudeLogin: parsed.claudeLogin === true,
    claudeFullLogin: parsed.claudeFullLogin === true,
    opencodeLogin: parsed.opencodeLogin === true,
    freeBytes: typeof free === 'number' && Number.isFinite(free) && free >= 0 ? free : null,
  };
}

function minFreeGb(ctx: Ctx, root: string): number {
  const config = readRepoConfig(root);
  return config.ok ? config.value.minFreeDiskGb : defaultRepoConfig().minFreeDiskGb;
}

/** Refuses below the free space floor the disk rule asks for, read on the server where the copy lands. */
async function checkDiskSpace(ctx: Ctx, root: string): Promise<void> {
  const parsed = await callJson(ctx, 'check', [], null);
  const { freeBytes } = serverCheck(parsed);
  const floor = minFreeGb(ctx, root);
  const seam: FreeBytesReader = ctx.options.freeBytesAt ?? (() => freeBytes);
  if (diskSpaceLow({ places: ['server'], minFreeGb: floor, freeBytesAt: seam })) {
    throw new CloudFailure(1, `not enough free space on the server. It is below the ${floor} GB floor. Free space on the server or remove old jobs, then run the start again.`);
  }
}

function tempBundleFolder(): string {
  return mkdtempSync(join(tmpdir(), 'bots-cloud-'));
}

interface StartPlan {
  job: string;
  project: string;
  root: string;
  head: string;
  task: Buffer;
  startSession: boolean;
}

/**
 * Sends the one new commit into the bare repository as a streamed
 * pack, then starts the job there. History never goes along. When the
 * server already holds a complete commit this Mac also has, that
 * commit is the base the thin pack builds on, and no ancestor test is
 * asked. When the server already holds the new commit, nothing is sent.
 * When another start brings the same commit first, the server answers
 * before it read this pack, and that answer counts like any other.
 */
async function pushAndStart(ctx: Ctx, plan: StartPlan): Promise<{ sessionId: string | null; agentId: string | null }> {
  const noteSetup = (row: Record<string, unknown>): void => {
    if (row.setup === 'failed') ctx.io.out(`note: the setup of the copy failed, so packages or extensions can be missing. Run bots cloud show ${plan.job} to read why.`);
  };
  const base = await callJson(ctx, 'packbase', [plan.project, plan.head], null);
  const present = base.present === true;
  if (!present) {
    const candidates: string[] = [];
    if (Array.isArray(base.candidates)) {
      for (const value of base.candidates) {
        if (typeof value === 'string' && SHA_PATTERN.test(value) && !candidates.includes(value)) candidates.push(value);
      }
    }
    const last = candidates.find((sha) => localHasCommit(ctx, plan.root, sha)) ?? null;
    const revs = last !== null
      ? `--shallow ${last}\n--shallow ${plan.head}\n${plan.head}\n^${last}\n`
      : `--shallow ${plan.head}\n${plan.head}\n`;
    const packed = await callJson(ctx, 'pack', [plan.project, plan.job, plan.head, last ?? 'none'], null, {
      producer: {
        file: 'git',
        args: ['-C', plan.root, '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'pack-objects', '--revs', '--shallow', '--stdout', '--thin', '--delta-base-offset', '-q'],
        cwd: plan.root,
        stdin: revs,
        env: gitEnv(ctx.env),
      },
    });
    if (packed.job !== plan.job || shaField(packed, 'commit') !== plan.head) {
      throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see whether the job started.');
    }
  }
  const gitName = gitConfigValue(ctx, plan.root, 'user.name', 'bots operator');
  const gitMail = gitConfigValue(ctx, plan.root, 'user.email', 'operator@localhost');
  const header = `${JSON.stringify({ gitName, gitMail })}\n`;
  const framed = Buffer.concat([Buffer.from(header, 'utf8'), plan.task]);
  const before = await callRaw(ctx, 'showdata', [plan.job], null);
  const existedBefore = before.status === 0;
  const result = await callRaw(ctx, 'start', [plan.project, plan.job, plan.head, String(plan.task.length), plan.startSession ? '1' : '0'], framed);
  if (result.status !== 0) {
    // A broken connection may still have started the job. One recovered
    // check keeps the answer to one job or none, and a job that already
    // stood here never reads as this call starting it.
    const probe = existedBefore ? null : await callRaw(ctx, 'showdata', [plan.job], null);
    if (probe !== null && probe.status === 0) {
      const parsed = parseJsonResult(probe);
      if (isPlainObject(parsed) && isPlainObject(parsed.record) && parsed.record.job === plan.job) {
        const probed = recordFromRow(parsed.record);
        // A starting or failed record is a job this call did not start.
        if (probed !== null && probed.phase !== 'starting' && probed.phase !== 'failed') {
          noteSetup(parsed.record);
          return { sessionId: safeIdField(parsed.record, 'sessionId'), agentId: safeIdField(parsed.record, 'agentId') };
        }
      }
    }
    throw await failFromTransport(ctx, result, 'Run bots cloud list to see whether the job started, then try again.');
  }
  const parsed = parseJsonResult(result);
  if (!isPlainObject(parsed) || parsed.job !== plan.job) {
    throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see whether the job started.');
  }
  const sessionId = parsed.sessionId === null || parsed.sessionId === undefined ? null : safeIdField(parsed, 'sessionId');
  if (parsed.sessionId !== null && parsed.sessionId !== undefined && sessionId === null) {
    throw new CloudFailure(1, 'the server answer named a session that could not be read. Run bots cloud list to see the job.');
  }
  const agentId = parsed.agentId === null || parsed.agentId === undefined ? null : safeIdField(parsed, 'agentId');
  noteSetup(parsed);
  return { sessionId, agentId };
}

function generateJobId(task: Buffer): string {
  const first = task.toString('utf8').split('\n').map((line) => line.trim()).find(Boolean) ?? '';
  let slug = first.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').replace(/-+$/, '').slice(0, 24);
  slug = slug.replace(/-+$/, '');
  if (slug === '') slug = 'job';
  return `${slug}-${randomBytes(3).toString('hex')}`;
}

// ───────────────────────────────────────────────────────────────────
// 7. VERBS
// ───────────────────────────────────────────────────────────────────

async function verbSetup(ctx: Ctx): Promise<number> {
  const checkOnly = ctx.command.options.check === true;
  const givenServer = optionText(ctx.command, 'server');
  const givenKey = optionText(ctx.command, 'key');
  const { io } = ctx;
  let target: string | null = null;
  let keyPath: string | null = null;
  let settingsLine: string;
  let settingsOk = false;
  if (givenServer !== undefined && !TARGET_PATTERN.test(givenServer)) {
    io.err('bots cloud setup --server takes a user and host like user@host. Run bots cloud setup --server user@host.');
    return 2;
  }
  let keyFileBad = false;
  if (givenKey !== undefined && givenKey !== '') {
    keyPath = expandKeyPath(givenKey, ctx.homeDir);
    if (!existsSync(keyPath)) keyFileBad = true;
  }
  const stored = readSettings(ctx.settingsPath);
  if (givenServer !== undefined) {
    target = givenServer;
    if (!checkOnly && !keyFileBad) {
      const toStore: CloudSettings = { target: givenServer, keyPath: keyPath ?? (stored.ok ? stored.value.keyPath : null) };
      try {
        writeSettings(ctx.settingsPath, toStore);
        ctx.settings = toStore;
      } catch {
        io.out(`missing settings: the settings file could not be written at ${ctx.settingsPath}. Check the folder permissions, then run the setup again.`);
        return 1;
      }
      keyPath = toStore.keyPath;
      settingsOk = true;
      settingsLine = `ok settings: ${toStore.target}`;
    } else if (checkOnly) {
      ctx.settings = { target: givenServer, keyPath: keyPath ?? (stored.ok ? stored.value.keyPath : null) };
      settingsOk = !keyFileBad;
      settingsLine = keyFileBad
        ? 'missing settings: that key file does not exist. Point --key at the private key file.'
        : `ok settings: ${givenServer}`;
    } else {
      ctx.settings = { target: givenServer, keyPath };
      settingsOk = false;
      settingsLine = 'missing settings: that key file does not exist. Point --key at the private key file.';
    }
  } else if (stored.ok) {
    target = stored.value.target;
    keyPath = stored.value.keyPath;
    ctx.settings = stored.value;
    settingsOk = true;
    settingsLine = `ok settings: ${stored.value.target}`;
  } else {
    io.out('missing settings: no server is stored. Run bots cloud setup --server user@host.');
    return 1;
  }
  io.out(settingsLine);
  if (target === null) return 1;
  const checkResult = await callRaw(ctx, 'check', [], null);
  if (checkResult.status !== 0) {
    // The connection tool ends 255 when the server cannot be reached.
    // Any other code means the server answered, so the container is
    // the missing piece and the connection itself is fine.
    if (checkResult.status === 255 || checkResult.status === null) {
      io.out(`missing connection: could not reach ${target}. Check the address and that the server is up, then run bots cloud setup --check again.`);
      return 1;
    }
    const answered = firstLine(checkResult.stderr).replace(/^cloud-server:\s*/, '');
    io.out(`ok connection: ${target}`);
    if (answered !== '' && firstLine(checkResult.stderr).startsWith('cloud-server:')) {
      io.out(`missing container: the server answered but the check could not finish. ${answered}`);
      return 1;
    }
    const locked = looksLikeLockedVault(checkResult) ? await lockedFailure(ctx) : null;
    if (locked !== null) {
      io.out(`missing container: the agents container does not run. ${LOCKED_LINE}`);
    } else {
      io.out('missing container: the connection works but the agents container does not run. Start the agents container on the server, then run bots cloud setup --check again.');
    }
    return 1;
  }
  const parsed = parseJsonResult(checkResult);
  if (!isPlainObject(parsed)) {
    io.out(`missing connection: could not reach ${target}. Check the address and that the server is up, then run bots cloud setup --check again.`);
    return 1;
  }
  io.out(`ok connection: ${target}`);
  io.out('ok vault: open');
  io.out('ok container: agents is running');
  const check = serverCheck(parsed);
  let failed = !settingsOk;
  if (!check.claudeLogin) {
    io.out('missing Claude login: log in on the server in the agents container, then run bots cloud setup --check again.');
    failed = true;
  } else {
    io.out('ok Claude login: present');
  }
  if (!check.opencodeLogin) {
    io.out('warning OpenCode Go login: not found on the server. It is optional. Log in on the server if sessions should use it.');
  } else {
    io.out('ok OpenCode Go login: present');
  }
  return failed ? 1 : 0;
}

async function verbStart(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const root = checkoutRoot(ctx);
  const task = await readInputBytes(ctx);
  if (task.length === 0 || task.toString('utf8').trim() === '') {
    throw new CloudFailure(2, 'bots cloud start needs a task. Pipe text in or pass --file with a task file.');
  }
  const givenName = optionText(ctx.command, 'name');
  let job: string;
  if (givenName !== undefined && givenName !== '') {
    job = givenName;
    if (job === 'app') {
      throw new CloudFailure(2, 'app is a reserved job name. Run bots cloud app on to switch the Claude app server on.');
    }
    if (!JOB_PATTERN.test(job) || job.length > 64 || job.includes('..')) {
      throw new CloudFailure(2, 'that job name is not valid. Use lowercase letters, digits and hyphens, starting with a letter or digit.');
    }
  } else {
    job = generateJobId(task);
  }
  await checkDiskSpace(ctx, root);
  const head = headCommit(ctx, root);
  if (checkoutDirty(ctx, root)) {
    ctx.io.out(`note: this checkout has uncommitted changes. They do not go along. The job starts at ${head.slice(0, 12)}.`);
  }
  const project = cloudProjectName(mainCheckoutRoot(ctx, root));
  const result = await pushAndStart(ctx, { job, project, root, head, task, startSession: true });
  ctx.io.out(`started ${job}${result.sessionId !== null ? ` (${result.sessionId})` : ''}. Run bots cloud list to follow it.`);
  return 0;
}

function sessionsErrorFailure(data: Record<string, unknown>): CloudFailure | null {
  const error = stringField(data, 'sessionsError');
  if (error === null || error === '') return null;
  return new CloudFailure(1, `the session list could not be read on the server (${error}). Run bots cloud list again when the server answers.`);
}

async function verbList(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const data = await callJson(ctx, 'listdata', [], null);
  const sessionsFailure = sessionsErrorFailure(data);
  if (sessionsFailure !== null) throw sessionsFailure;
  let localCommits: Set<string> | null = null;
  try {
    const tips: string[] = [];
    if (Array.isArray(data.records)) {
      for (const entry of data.records) {
        if (!isPlainObject(entry)) continue;
        const tip = shaField(entry, 'tipCommit');
        if (tip !== null) tips.push(tip);
        if (Array.isArray(entry.branches)) {
          for (const branch of entry.branches) {
            if (!isPlainObject(branch)) continue;
            const sha = shaField(branch, 'sha');
            if (sha !== null) tips.push(sha);
          }
        }
      }
    }
    localCommits = localPresentCommits(ctx, checkoutRoot(ctx), tips);
  } catch {
    localCommits = null;
  }
  const rows = rowsFromListData(data, localCommits);
  if (ctx.command.options.json === true) {
    ctx.io.out(JSON.stringify({ jobs: rows }));
    return 0;
  }
  if (rows.length === 0) {
    ctx.io.out('no jobs on the server. Run bots cloud start to start one.');
    return 0;
  }
  for (const row of rows) {
    const mark = row.hasUnfetchedWork ? ' unfetched' : '';
    const reason = row.reason !== null ? ` (${row.reason})` : '';
    ctx.io.out(`${row.job} ${row.state} ${humanTime(row.startedAt)}${reason}${mark}`);
  }
  return 0;
}

async function verbShow(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud show');
  const data = await callJson(ctx, 'showdata', [job], null);
  const sessionsFailure = sessionsErrorFailure(data);
  if (sessionsFailure !== null) throw sessionsFailure;
  const recordRow = isPlainObject(data.record) ? data.record : null;
  if (recordRow === null) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the jobs.');
  const record = recordFromRow(recordRow);
  if (record === null) throw new CloudFailure(1, 'the server answer named a job that could not be read. Run bots cloud list to see the jobs.');
  const session = sessionFromRow(data.session);
  const containerStartedAt = stringField(data, 'containerStartedAt');
  const state = displayState(record, session, containerStartedAt);
  const { io } = ctx;
  io.out(`${job} ${state}`);
  io.out(`started ${record.startedAt ?? '-'}`);
  io.out(`base ${record.baseCommit ?? '-'}`);
  io.out(`session ${record.sessionId ?? 'none'}`);
  const title = stringField(recordRow, 'taskTitle');
  if (title !== null && title !== '') io.out(`task ${title}`);
  const reason = recordReason(record);
  if (reason !== null) io.out(`reason ${reason}`);
  const setupTail = Array.isArray(data.setupTail) ? data.setupTail.filter((line): line is string => typeof line === 'string').map((line) => stripControls(line)) : [];
  if (setupTail.length > 0) io.out('last lines of the setup:');
  for (const line of setupTail) io.out(line);
  const waitingText = session?.needs ?? session?.waitingFor ?? null;
  if (waitingText !== null && waitingText !== '') io.out(`waiting ${waitingText}`);
  else if (state === 'asks') io.out('waiting for an answer');
  const commits = Array.isArray(data.commits) ? data.commits.filter((line): line is string => typeof line === 'string').map((line) => stripControls(line)) : [];
  io.out('commits since the base:');
  if (commits.length === 0) io.out('none');
  for (const line of commits) io.out(line);
  const dirty = Array.isArray(recordRow.dirtyFiles) ? recordRow.dirtyFiles.filter((line): line is string => typeof line === 'string').map((line) => stripControls(line)) : [];
  io.out('uncommitted files:');
  if (dirty.length === 0) io.out('none');
  for (const line of dirty) io.out(line);
  const answers = Array.isArray(data.answers) ? data.answers.filter((line): line is string => typeof line === 'string').map((line) => stripControls(line)) : [];
  io.out('last answers:');
  if (answers.length === 0) {
    const answersError = stringField(data, 'answersError');
    io.out(answersError !== null ? answersError : 'none');
  }
  for (const line of answers) io.out(line);
  return 0;
}

async function verbTell(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud tell');
  const message = await readInputBytes(ctx);
  if (message.length === 0 || message.toString('utf8').trim() === '') {
    throw new CloudFailure(2, 'bots cloud tell needs a message. Pipe text in or pass --file with a message file.');
  }
  const shown = await callJson(ctx, 'showdata', [job], null);
  const sessionsFailure = sessionsErrorFailure(shown);
  if (sessionsFailure !== null) throw sessionsFailure;
  const recordRow = isPlainObject(shown.record) ? shown.record : null;
  const record = recordRow === null ? null : recordFromRow(recordRow);
  const session = sessionFromRow(shown.session);
  if (record !== null) {
    const state = displayState(record, session, stringField(shown, 'containerStartedAt'));
    // A row with a process that works or asks must be answered in its
    // terminal. A row without a pid has no process, whatever its
    // state says, so it may be continued.
    const liveBusy = session !== null && session.pid !== null && (session.state === 'working' || session.state === 'blocked');
    if (liveBusy) {
      const needsText = session.needs !== null ? ` It needs ${session.needs}.` : '';
      throw new CloudFailure(2, `${job} is ${session.state === 'blocked' ? 'asking a question' : 'working'}.${needsText} Run bots cloud open ${job} to answer it there.`);
    }
    if (session === null && (state === 'working' || state === 'asks')) {
      throw new CloudFailure(2, `${job} is ${state === 'asks' ? 'asking a question' : 'working'}. Run bots cloud open ${job} to answer it there.`);
    }
  }
  const parsed = await callJson(ctx, 'tell', [job, String(message.length)], message);
  if (parsed.job !== job) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud show ' + job + ' to see the job.');
  const sessionId = safeIdField(parsed, 'sessionId');
  ctx.io.out(`told ${job}${sessionId !== null ? ` (${sessionId})` : ''}.`);
  return 0;
}

async function verbOpen(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud open');
  if (!ctx.io.stdinTty || !ctx.io.stdoutTty) {
    throw new CloudFailure(2, `bots cloud open ${job} needs a terminal. Run it in a terminal, or run bots cloud show ${job} to read the log.`);
  }
  const parsed = await callJson(ctx, 'session', [job], null);
  // Attach takes the short session id, never the full session id.
  const sessionId = safeIdField(parsed, 'agentId');
  if (sessionId === null) {
    throw new CloudFailure(1, `job ${job} has no session to open. Run bots cloud list to see its state.`);
  }
  if (ctx.options.transport !== undefined) {
    const result = await callRaw(ctx, 'attach', [sessionId], null);
    for (const line of cleanLines(result.stdout.toString('utf8'), 200)) ctx.io.out(line);
    if (result.status !== 0) throw await failFromTransport(ctx, result, `Run bots cloud show ${job} to read the log.`);
    return 0;
  }
  const settings = requireSettings(ctx);
  const remote = buildAttachCommand(sessionId, {
    containerName: ctx.options.containerName ?? DEFAULT_CONTAINER,
    workDir: ctx.options.workDir ?? DEFAULT_WORK_DIR,
  });
  const code = await new Promise<number | null>((resolvePromise) => {
    const child = spawn('ssh', buildSshArgs(settings, remote, { tty: true }), {
      env: ctx.env,
      stdio: 'inherit',
    });
    child.on('error', () => resolvePromise(null));
    child.on('close', (value) => resolvePromise(value));
  });
  if (code !== 0) throw new CloudFailure(1, `the session could not be opened. Run bots cloud show ${job} to read the log.`);
  return 0;
}

async function verbStop(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud stop');
  const parsed = await callJson(ctx, 'stop', [job], null);
  if (parsed.job !== job) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the job.');
  ctx.io.out(parsed.stopped === true ? `stopped ${job}.` : `${job} is not running.`);
  return 0;
}

async function verbFetch(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud fetch');
  const root = checkoutRoot(ctx);
  const info = await callJson(ctx, 'fetchinfo', [job], null);
  if (info.job !== job) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the job.');
  const baseCommit = shaField(info, 'baseCommit');
  const tipCommit = shaField(info, 'tipCommit');
  const dirtyFiles = Array.isArray(info.dirtyFiles)
    ? info.dirtyFiles.filter((value): value is string => typeof value === 'string').map((value) => stripControls(value))
    : [];
  const otherBranches = Array.isArray(info.otherBranches)
    ? info.otherBranches.filter((value): value is string => typeof value === 'string' && stripControls(value).trim() !== '').map((value) => stripControls(value).trim())
    : [];
  const { io } = ctx;
  if (baseCommit === null || tipCommit === null || tipCommit === baseCommit) {
    io.out(`nothing to fetch for ${job}.`);
    if (dirtyFiles.length > 0) io.out(`uncommitted files on the server: ${dirtyFiles.join(', ')}`);
    for (const branch of otherBranches) io.out(`other branch ${branch} in the server copy has commits that are not in this job.`);
    return 0;
  }
  const folder = tempBundleFolder();
  const bundleFile = join(folder, 'fetched.bundle');
  try {
    // The bundle streams into this temp file and never through memory.
    const packed = await callRaw(ctx, 'fetchpack', [job, baseCommit, tipCommit], null, { outputFile: bundleFile });
    if (packed.status !== 0) throw await failFromTransport(ctx, packed, 'Run bots cloud list to see the job, then try again.');
    let bundleBytes = -1;
    try {
      bundleBytes = statSync(bundleFile).size;
    } catch {
      bundleBytes = -1;
    }
    if (bundleBytes < 0) {
      throw new CloudFailure(1, `the package from ${job} did not check out. Nothing was written. Run bots cloud fetch ${job} again.`);
    }
    if (bundleBytes > FETCH_BUNDLE_MAX_BYTES) {
      throw new CloudFailure(1, `the package from ${job} is ${bundleBytes} bytes and over the ${FETCH_BUNDLE_MAX_BYTES} byte limit. Nothing was written.`);
    }
    const verified = macGit(ctx, root, ['bundle', 'verify', bundleFile]);
    const heads = macGit(ctx, root, ['bundle', 'list-heads', bundleFile]);
    const headShas = heads.status === 0
      ? heads.stdout.toString('utf8').split('\n').map((line) => line.split(/\s+/)[0] ?? '').filter((line) => SHA_PATTERN.test(line))
      : [];
    if (verified.status !== 0 || !headShas.includes(tipCommit)) {
      throw new CloudFailure(1, `the package from ${job} did not check out. Nothing was written. Run bots cloud fetch ${job} again.`);
    }
    // Unbundling writes objects only and no ref, so a cut package fails
    // here with the ref still unwritten.
    const unbundled = macGit(ctx, root, ['bundle', 'unbundle', bundleFile]);
    if (unbundled.status !== 0) {
      throw new CloudFailure(1, `the package from ${job} did not check out. Nothing was written. Run bots cloud fetch ${job} again.`);
    }
    const updated = macGit(ctx, root, ['update-ref', `refs/cloud/${job}`, tipCommit]);
    if (updated.status !== 0) {
      throw new CloudFailure(1, `the fetched commits could not be stored. ${firstLine(updated.stderr)}`);
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  const countResult = gitText(ctx, root, ['rev-list', '--count', `${baseCommit}..${tipCommit}`]);
  const count = countResult !== null && /^[0-9]+$/.test(countResult.trim()) ? countResult.trim() : '?';
  io.out(`fetched ${job} to refs/cloud/${job} (${count} commits).`);
  io.out(`git diff --name-only ${baseCommit}..refs/cloud/${job}`);
  const diff = gitText(ctx, root, ['diff', '--name-only', `${baseCommit}..${tipCommit}`]) ?? '';
  const changedFiles = diff.split('\n').map((line) => stripControls(line).trim()).filter(Boolean);
  io.out(`${changedFiles.length} changed files in all.`);
  for (const file of changedFiles) {
    if (cloudDangerousPath(file)) io.out(`warning: ${file} can act on this Mac. Read it before you land these commits.`);
  }
  for (const branch of otherBranches) io.out(`other branch ${branch} in the server copy has commits that are not in this job.`);
  return 0;
}

async function defaultConfirm(ctx: Ctx, question: string): Promise<boolean> {
  ctx.io.err(question);
  const bytes: number[] = [];
  const one = Buffer.alloc(1);
  try {
    for (;;) {
      const read = readSync(0, one, 0, 1, null);
      if (read === 0) break;
      if (one[0] === 0x0a) break;
      bytes.push(one[0] as number);
    }
  } catch {
    return false;
  }
  return Buffer.from(bytes).toString('utf8').replace(/\r+$/, '').trim() === 'yes';
}

async function verbRemove(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const job = requireJob(ctx.command.target, 'bots cloud remove');
  const root = checkoutRoot(ctx);
  const info = await callJson(ctx, 'removeinfo', [job], null);
  if (info.job !== job) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the job.');
  // Every ref by its full name, with no name filtering. A name is
  // only printed here, never used as a path on this Mac.
  const refs: Array<[string, string]> = [];
  const refRows: unknown[] = Array.isArray(info.refs) ? info.refs : [];
  if (refRows.length === 0 && Array.isArray(info.branches)) {
    for (const entry of info.branches) {
      if (!isPlainObject(entry)) continue;
      const name = stringField(entry, 'name');
      const sha = shaField(entry, 'sha');
      if (name !== null && sha !== null) refs.push([`refs/heads/${name}`, sha]);
    }
  }
  for (const entry of refRows) {
    if (!isPlainObject(entry)) continue;
    const ref = stringField(entry, 'ref');
    const sha = shaField(entry, 'sha');
    if (ref !== null && sha !== null) refs.push([ref, sha]);
  }
  const stashes: string[] = [];
  if (Array.isArray(info.stashes)) {
    for (const value of info.stashes) {
      if (typeof value === 'string' && SHA_PATTERN.test(value) && !stashes.includes(value)) stashes.push(value);
    }
  }
  const legacyStash = shaField(info, 'stash');
  if (legacyStash !== null && !stashes.includes(legacyStash)) stashes.push(legacyStash);
  interface WorktreeLite { path: string; head: string | null; dirtyFiles: string[] }
  const worktrees: WorktreeLite[] = [];
  if (Array.isArray(info.worktrees)) {
    for (const entry of info.worktrees) {
      if (!isPlainObject(entry)) continue;
      const treePath = stringField(entry, 'path');
      if (treePath === null) continue;
      const treeDirty = Array.isArray(entry.dirtyFiles)
        ? entry.dirtyFiles.filter((value): value is string => typeof value === 'string').map((value) => stripControls(value))
        : [];
      worktrees.push({ path: treePath, head: shaField(entry, 'head'), dirtyFiles: treeDirty });
    }
  }
  const dirtyFiles = Array.isArray(info.dirtyFiles)
    ? info.dirtyFiles.filter((value): value is string => typeof value === 'string').map((value) => stripControls(value))
    : [];
  const ignoredFiles = Array.isArray(info.ignoredFiles)
    ? info.ignoredFiles.filter((value): value is string => typeof value === 'string').map((value) => stripControls(value))
    : [];
  // Ignored folders arrive as one entry with a file count, so the
  // question names the folder and its count instead of every file in it.
  interface IgnoredLite { path: string; folder: boolean; count: number | null; partial: boolean; limit: number | null }
  const ignoredEntries: IgnoredLite[] = [];
  if (Array.isArray(info.ignored)) {
    for (const entry of info.ignored) {
      if (!isPlainObject(entry)) continue;
      const entryPath = stringField(entry, 'path');
      if (entryPath === null) continue;
      const count = typeof entry.count === 'number' && Number.isFinite(entry.count) && entry.count >= 0 ? Math.floor(entry.count) : null;
      const limit = typeof entry.limit === 'number' && Number.isFinite(entry.limit) && entry.limit >= 0 ? Math.floor(entry.limit) : null;
      ignoredEntries.push({
        path: entryPath,
        folder: entryPath.endsWith('/') || entry.folder === true,
        count,
        partial: entry.partial === true,
        limit,
      });
    }
  }
  if (ignoredEntries.length === 0) {
    for (const file of ignoredFiles) {
      ignoredEntries.push({ path: file, folder: file.endsWith('/'), count: null, partial: false, limit: null });
    }
  }
  const head = shaField(info, 'head');
  const fingerprintText = stringField(info, 'fingerprint');
  if (fingerprintText === null || !HEX64_PATTERN.test(fingerprintText)) {
    throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the job.');
  }
  const candidates = [
    ...refs.map(([, sha]) => sha),
    ...stashes,
    ...worktrees.map((tree) => tree.head).filter((sha): sha is string => sha !== null),
    ...(head !== null ? [head] : []),
  ];
  const localCommits = localPresentCommits(ctx, root, candidates);
  const lost: string[] = [];
  const seenShas = new Set<string>();
  const missing = (sha: string | null) => sha === null || localCommits === null || !localCommits.has(sha);
  const refLabel = (ref: string): string => {
    if (ref.startsWith('refs/heads/')) return `branch ${ref.slice('refs/heads/'.length)}`;
    if (ref.startsWith('refs/tags/')) return `tag ${ref.slice('refs/tags/'.length)}`;
    return ref;
  };
  for (const [ref, sha] of refs.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (missing(sha)) lost.push(`${refLabel(ref)} at ${sha.slice(0, 12)}`);
    seenShas.add(sha);
  }
  if (head !== null && !seenShas.has(head) && missing(head)) lost.push(`detached commit ${head.slice(0, 12)}`);
  for (const sha of stashes) {
    if (missing(sha)) lost.push(`stash at ${sha.slice(0, 12)}`);
  }
  for (const tree of worktrees) {
    if (tree.head !== null && missing(tree.head)) lost.push(`linked worktree ${tree.path} at ${tree.head.slice(0, 12)}`);
    for (const file of tree.dirtyFiles) lost.push(`uncommitted file ${file} in linked worktree ${tree.path}`);
  }
  for (const file of dirtyFiles) lost.push(`uncommitted file ${file}`);
  for (const entry of ignoredEntries) {
    if (!entry.folder) {
      lost.push(`ignored file ${entry.path}`);
      continue;
    }
    const countText = entry.count !== null ? ` (${entry.count} ${entry.count === 1 ? 'file' : 'files'})` : '';
    const partialText = entry.partial
      ? `. Fingerprint past ${entry.limit !== null ? `${entry.limit} files` : 'the walk limit'} uses path, size and change time`
      : '';
    lost.push(`ignored folder ${entry.path}${countText}${partialText}`);
  }
  const { io } = ctx;
  if (lost.length > 0 && ctx.command.options.yes !== true) {
    io.err(`removing ${job} would lose work this Mac does not have:`);
    for (const line of lost.slice(0, 20)) io.err(`lost ${line}`);
    if (lost.length > 20) io.err(`lost and ${lost.length - 20} more`);
    const question = `Type yes to remove ${job} anyway: `;
    let confirmed = false;
    if (ctx.options.confirm !== undefined) {
      confirmed = await ctx.options.confirm(question);
    } else if (io.stdinTty) {
      confirmed = await defaultConfirm(ctx, question);
    }
    if (!confirmed) {
      throw new CloudFailure(2, `nothing was removed. Run bots cloud remove ${job} --yes to remove it anyway.`);
    }
  }
  const parsed = await callJson(ctx, 'remove', [job, fingerprintText], null);
  if (parsed.job !== job) throw new CloudFailure(1, 'the server answer could not be read. Run bots cloud list to see the job.');
  io.out(`removed ${job}.`);
  return 0;
}

function appLogTail(parsed: Record<string, unknown>): string[] {
  const tail = Array.isArray(parsed.logTail) ? parsed.logTail : [];
  return tail.filter((line): line is string => typeof line === 'string').map((line) => stripControls(line));
}

/** Waits until the app process stays up. Answers with null then, or with the last log lines when it does not. */
async function waitForApp(ctx: Ctx): Promise<string[] | null> {
  const sleep = ctx.options.sleep ?? ((ms: number) => new Promise<void>((done) => { setTimeout(done, ms); }));
  let steady = 0;
  let tail: string[] = [];
  for (let look = 0; steady > 0 || look < APP_FIRST_LOOKS; look += 1) {
    await sleep(APP_LOOK_MS);
    const parsed = await callJson(ctx, 'app', ['status'], null);
    tail = appLogTail(parsed);
    if (parsed.processRunning === true) {
      steady += 1;
      if (steady >= APP_STEADY_LOOKS) return null;
    } else if (steady > 0) {
      return tail;
    }
  }
  return tail;
}

async function verbApp(ctx: Ctx): Promise<number> {
  requireSettings(ctx);
  const action = ctx.command.target;
  const { io } = ctx;
  if (action === 'off') {
    await callJson(ctx, 'app', ['off'], null);
    io.out('app off.');
    return 0;
  }
  if (action === 'status') {
    const parsed = await callJson(ctx, 'app', ['status'], null);
    io.out(parsed.appOn === true ? 'app on.' : 'app off.');
    io.out(parsed.processRunning === true ? 'process running.' : 'process not running.');
    for (const line of appLogTail(parsed)) io.out(line);
    return 0;
  }
  if (action !== 'on') {
    throw new CloudFailure(2, 'bots cloud app takes on, off or status. Run bots cloud app status to see the switch.');
  }
  const root = checkoutRoot(ctx);
  const checkParsed = await callJson(ctx, 'check', [], null);
  const check = serverCheck(checkParsed);
  if (!check.claudeFullLogin) {
    throw new CloudFailure(1, 'the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.');
  }
  const shown = await callRaw(ctx, 'showdata', ['app'], null);
  const hasApp = shown.status === 0;
  if (!hasApp) {
    await checkDiskSpace(ctx, root);
    const head = headCommit(ctx, root);
    const project = cloudProjectName(mainCheckoutRoot(ctx, root));
    await pushAndStart(ctx, { job: 'app', project, root, head, task: Buffer.alloc(0), startSession: false });
  }
  await callJson(ctx, 'app', ['on'], null);
  const failedTail = await waitForApp(ctx);
  if (failedTail !== null) {
    await callJson(ctx, 'app', ['off'], null);
    for (const line of failedTail) io.err(line);
    const consent = buildAppConsentCommand({ containerName: ctx.options.containerName, workDir: ctx.options.workDir });
    throw new CloudFailure(1, `Claude Code did not keep running on the server, so the switch is off again. When the lines above ask to enable Remote Control, log in on the server, run ${consent}, answer y, stop it with Ctrl+C and run bots cloud app on again.`);
  }
  io.out('note: with the Claude app switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.');
  io.out('app on.');
  return 0;
}

// ───────────────────────────────────────────────────────────────────
// 8. ENTRY
// ───────────────────────────────────────────────────────────────────

/** Runs one cloud call and answers with its exit code. */
export async function runCloud(command: CloudCommand, io: CloudIo, options: CloudRunOptions = {}): Promise<number> {
  const env = options.env ?? process.env;
  const homeDir = homeDirFor(options, env);
  const ctx: Ctx = {
    command,
    io,
    options,
    env,
    homeDir,
    settingsPath: cloudSettingsPath(homeDir),
    settings: null,
    checkoutRootCache: null,
  };
  try {
    if (!ACTIONS.has(command.action)) {
      throw new CloudFailure(2, 'bots cloud takes setup, start, list, show, tell, open, stop, fetch, remove or app. Run bots help cloud to read them.');
    }
    if (command.action !== 'setup') {
      const read = readSettings(ctx.settingsPath);
      if (read.ok) ctx.settings = read.value;
      else if (read.reason === 'invalid') throw new CloudFailure(2, 'the stored server settings cannot be read. Run bots cloud setup --server user@host again.');
    }
    switch (command.action) {
      case 'setup': return await verbSetup(ctx);
      case 'start': return await verbStart(ctx);
      case 'list': return await verbList(ctx);
      case 'show': return await verbShow(ctx);
      case 'tell': return await verbTell(ctx);
      case 'open': return await verbOpen(ctx);
      case 'stop': return await verbStop(ctx);
      case 'fetch': return await verbFetch(ctx);
      case 'remove': return await verbRemove(ctx);
      case 'app': return await verbApp(ctx);
      default: return 2;
    }
  } catch (error) {
    if (error instanceof CloudFailure) {
      io.err(`bots cloud: ${stripControls(error.message)}`);
      return error.code;
    }
    io.err(`bots cloud: ${firstLine(error instanceof Error ? error.message : String(error))}`);
    return 1;
  }
}
