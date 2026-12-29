// ───────────────────────────────────────────────────────────────────
// MODULE: Serve Process
// ───────────────────────────────────────────────────────────────────
//
// One small process for a host with no systemd and no extra rights. It
// reads the installed job documents the serve seams wrote, starts each
// job by calendar, by interval, by waiting queue folder or all the
// time, and writes one state file a health check can read back. A job
// starts with its document environment, the values from the one host
// settings file and TZ, and nothing else from this process, so a shell
// variable can never reach a run. Calendar times are worked out in the
// host time zone, and a wall time a clock change removes is skipped
// while a repeated one fires at its first occurrence, as systemd does.

import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { accessSync, closeSync, constants, existsSync, linkSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { processStartToken } from './channel.js';
import { endDeadHostHolds, isHostHoldLive, leaseOwnerPids, readHostHolds } from './host-hold.js';
import { parseLabel } from './label.js';
import { scheduleFromPlist } from './plist-render.js';
import { parsePlistXml, systemdOnCalendar, UNIT_NAME_PATTERN } from './systemd-render.js';
import {
  readHeldLabels,
  readHostEnvironmentFile,
  serveConfigHome,
  serveHostEnvironmentFile,
  serveJobsDir,
  serveLoadedAtMs,
  serveLoadedDir,
  serveLockFile,
  serveStateFile,
  writeOwnerOnlyAtomic,
} from './serve-seams.js';

import type { CalendarEntry } from './cron-translator.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** How long a calendar search looks ahead before it answers no fire. */
const SEARCH_DAYS = 366 * 11;

/** How old serve state may be before the health check calls the clock stopped. */
const DEFAULT_STALE_STATE_MS = 15_000;

/** The least delay before a kept-alive job with no throttle starts again. */
const DEFAULT_RESTART_DELAY_MS = 10_000;

/** One running job as the exit and error listeners see it. */
export interface ServeChild {
  pid?: number;
  kill(signal?: string): boolean | void;
  on(event: 'exit', listener: (code: number | null, signal: string | null) => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
}

/** What a spawn receives: the document argv with its built environment. */
export interface ServeSpawnRequest {
  label: string;
  argv: string[];
  cwd?: string;
  env: NodeJS.ProcessEnv;
  document: Record<string, unknown>;
}

/** The signal source the process listens on, the real process by default. */
export interface ServeSignalSource {
  on(event: string, listener: () => void): unknown;
  off?(event: string, listener: () => void): unknown;
  removeListener?(event: string, listener: () => void): unknown;
}

/** Everything the serve process reaches outside its own scheduling. */
export interface ServeInput {
  /** The folder serve state lives under. It defaults to the account config home. */
  configHome?: string;
  /** The state root whose backup marks this process follows. Without one no backup can hold the jobs. */
  stateRoot?: string;
  /** The IANA time zone calendar jobs follow. It defaults to TZ, else the host zone. */
  timeZone?: string;
  /** The environment TZ and the config home override are read from. */
  env?: NodeJS.ProcessEnv;
  now?: () => number;
  monotonicNow?: () => number;
  pid?: number;
  pidAlive?: (pid: number) => boolean;
  /** The start token that tells a pid apart from a later process that received the same number. */
  processStartToken?: (pid: number) => string | null;
  spawnJob?: (request: ServeSpawnRequest) => ServeChild;
  signal?: ServeSignalSource;
  sleep?: (ms: number) => Promise<void>;
  out?: (line: string) => void;
  err?: (line: string) => void;
  pollIntervalMs?: number;
  stopGraceMs?: number;
  token?: string;
  /** Overrides for the state and lock files, for a caller that lays them out itself. */
  stateFilePath?: string;
  lockFilePath?: string;
}

/** One job row in a snapshot or health answer. */
export interface ServeJobSnapshot {
  label: string;
  status: string;
  detail?: string;
  running: boolean;
  childPid: number | null;
  nextFireAt: string | null;
  lastFireAt: string | null;
  lastExitCode: number | null;
}

/** What a snapshot holds: the process identity and every job it sees. */
export interface ServeSnapshot {
  pid: number;
  zone: string;
  started: boolean;
  clockStopped: boolean;
  jobs: ServeJobSnapshot[];
}

/** One failed part of a health check, named so an operator can fix that part. */
export interface ServeCheckFailure {
  kind: 'process' | 'clock' | 'state-write';
  detail: string;
}

/** What the health check reads for the serve process. */
export interface ServeCheckInput {
  configHome?: string;
  stateFile?: string;
  lockFile?: string;
  env?: NodeJS.ProcessEnv;
  now?: (() => number) | number;
  pidAlive?: (pid: number) => boolean;
  /** Reads the start token for a pid, so a reused number is not taken for the holder. */
  processStartToken?: (pid: number) => string | null;
  staleStateMs?: number;
}

/** The host probe fields a host row builder spreads into its probes. */
export interface ServeHostProbeFields {
  scheduler: 'systemd' | 'serve';
  serveCheck(): { ok: boolean; detail: string };
}

/** The health verdict: which of being alive, keeping time and writing state failed. */
export interface ServeCheckResult {
  ok: boolean;
  failures: ServeCheckFailure[];
  detail: string;
  pid: number | null;
  zone: string | null;
}

/** The handle a caller starts, ticks, stops and reads. */
export interface ServeHandle {
  start(): Promise<Result<{ zone: string }>>;
  tick(): Promise<void>;
  stop(): Promise<number>;
  run(): Promise<number>;
  snapshot(): ServeSnapshot;
}

/** The thrown error that ends the process when its clock stops keeping time. */
export class ServeClockStoppedError extends Error {
  readonly reason = 'clock-stopped';

  constructor(detail: string) {
    super(`clock-stopped: ${detail}`);
  }
}

type ServeJobKind = 'calendar' | 'interval' | 'queue' | 'keepalive';
type KeepAliveMode = 'always' | 'failure' | 'none';

interface InterpretedJob {
  kind: ServeJobKind;
  argv: string[];
  cwd?: string;
  environment: Record<string, string>;
  calendarEntries: CalendarEntry[];
  intervalMs: number | null;
  queueDirs: string[];
  keepAliveMode: KeepAliveMode;
  runAtLoad: boolean;
  throttleMs: number;
  stdoutPath?: string;
  stderrPath?: string;
}

interface PersistedJob {
  /** Every calendar time after this instant is still owed to the job. */
  dueAfterMs: number | null;
  lastFireMs: number | null;
  lastStartMs: number | null;
  lastExitCode: number | null;
}

interface RuntimeJob {
  label: string;
  signature: string;
  document: Record<string, unknown>;
  interpreted: InterpretedJob;
  nextFireMs: number | null;
  dueAfterMs: number;
  lastFireMs: number | null;
  lastStartMs: number | null;
  lastExitCode: number | null;
  child: ServeChild | null;
  childStopped: boolean;
  childStale: boolean;
  /** The child was asked to end for a backup, so it starts again when the backup is over. */
  heldStop: boolean;
  retiring: boolean;
  childExit: Promise<void> | null;
  resolveExit: (() => void) | null;
  startedOnce: boolean;
  stoppedAfterSuccess: boolean;
  pendingRestartAtMs: number | null;
  detail: string | null;
}

const WEEKDAY_NUMBERS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const DAY_MS = 86_400_000;

// ───────────────────────────────────────────────────────────────────
// 2. TIME ZONE
// ───────────────────────────────────────────────────────────────────

/**
 * Validate a time zone name through the runtime zone database.
 *
 * @returns The canonical zone name, or `time-zone-invalid` naming the cure.
 */
export function validateServeTimeZone(zone: string): Result<string> {
  const name = zone.trim().replace(/^:/, '');
  if (name === '') return { ok: false, reason: 'time-zone-invalid', detail: 'set TZ to an IANA time zone name such as Europe/Berlin or UTC' };
  try {
    const resolved = new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone;
    return { ok: true, value: resolved || name };
  } catch {
    return { ok: false, reason: 'time-zone-invalid', detail: `${zone} is not a known time zone; set TZ to an IANA name such as Europe/Berlin or UTC` };
  }
}

/** The zone a serve process follows: the named one, else the host zone it resolved. */
export function resolveServeTimeZone(zone?: string | null): Result<string> {
  if (zone !== undefined && zone !== null && zone.trim() !== '') return validateServeTimeZone(zone);
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (local === '') return { ok: false, reason: 'time-zone-invalid', detail: 'this host named no time zone; set TZ to an IANA name such as Europe/Berlin or UTC' };
  return validateServeTimeZone(local);
}

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** The wall-clock parts of an instant in a zone. */
function wallPartsAt(instantMs: number, zone: string): WallParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instantMs));
  const get = (type: string): number => Number(parts.find((part) => part.type === type)?.value ?? '0');
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute'), second: get('second') };
}

/** The offset a zone holds at an instant, as wall time minus the instant itself. */
function zoneOffsetMs(instantMs: number, zone: string): number {
  const wall = wallPartsAt(instantMs, zone);
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second) - Math.floor(instantMs / 1000) * 1000;
}

/**
 * Every instant a wall time names in a zone: none in a spring gap, two
 * in a repeated hour, one otherwise. The caller keeps the first, which
 * is the single fire systemd lists for a repeated time.
 */
function wallInstants(year: number, month: number, day: number, hour: number, minute: number, second: number, zone: string): number[] {
  const wallUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsets = new Set<number>();
  for (const hours of [-48, -24, -12, 0, 12, 24, 48]) offsets.add(zoneOffsetMs(wallUtc + hours * 3_600_000, zone));
  const found = new Set<number>();
  for (const offset of offsets) {
    const candidate = wallUtc - offset;
    const wall = wallPartsAt(candidate, zone);
    if (wall.year === year && wall.month === month && wall.day === day && wall.hour === hour && wall.minute === minute && wall.second === second) found.add(candidate);
  }
  return [...found].sort((a, b) => a - b);
}

// ───────────────────────────────────────────────────────────────────
// 3. CALENDAR TIMES
// ───────────────────────────────────────────────────────────────────

interface ParsedCalendar {
  weekdays: number[] | null;
  months: number[];
  days: number[];
  hours: number[];
  minutes: number[];
  seconds: number[];
}

function expandField(text: string, low: number, high: number): number[] {
  if (text === '*') return Array.from({ length: high - low + 1 }, (_, index) => low + index);
  return [Number(text)];
}

/** One systemd OnCalendar line in the only shapes the renderer writes. */
function parseOnCalendar(expression: string): ParsedCalendar {
  const tokens = expression.trim().split(/\s+/);
  const [weekdayText, dateText, timeText] = tokens.length === 3 ? tokens : [undefined, tokens[0] ?? '', tokens[1] ?? ''];
  const [yearText = '*', monthText = '*', dayText = '*'] = dateText.split('-');
  void yearText;
  const [hourText = '*', minuteText = '*', secondText = '0'] = timeText.split(':');
  const weekdays = weekdayText === undefined ? null : weekdayText.split(',').map((name) => WEEKDAY_NUMBERS[name] ?? -1).filter((day) => day >= 0);
  // A year is written as * by the renderer, so only month and day decide here.
  return {
    weekdays,
    months: expandField(monthText, 1, 12),
    days: expandField(dayText, 1, 31),
    hours: expandField(hourText, 0, 23),
    minutes: expandField(minuteText, 0, 59),
    seconds: expandField(secondText, 0, 59),
  };
}

/**
 * The next instant after `afterMs` a set of calendar entries fires at
 * in the named zone, or null when none fires inside the search horizon.
 * Day and weekday keys split as systemd splits them, so an entry that
 * restricts both fires when either matches.
 */
export function nextCalendarFire(entries: readonly CalendarEntry[], afterMs: number, zone: string): number | null {
  if (!Number.isFinite(afterMs)) return null;
  const parsed = entries.flatMap((entry) => systemdOnCalendar(entry)).map(parseOnCalendar);
  if (parsed.length === 0) return null;
  const startWall = wallPartsAt(afterMs, zone);
  const startDayUtc = Date.UTC(startWall.year, startWall.month - 1, startWall.day);
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    const dayDate = new Date(startDayUtc + offset * DAY_MS);
    const year = dayDate.getUTCFullYear();
    const month = dayDate.getUTCMonth() + 1;
    const day = dayDate.getUTCDate();
    const weekday = dayDate.getUTCDay();
    let best: number | null = null;
    for (const expression of parsed) {
      if (expression.weekdays !== null && !expression.weekdays.includes(weekday)) continue;
      if (!expression.months.includes(month) || !expression.days.includes(day)) continue;
      for (const hour of expression.hours) {
        for (const minute of expression.minutes) {
          for (const second of expression.seconds) {
            const instants = wallInstants(year, month, day, hour, minute, second, zone);
            const first = instants[0];
            if (first !== undefined && first > afterMs && (best === null || first < best)) best = first;
          }
        }
      }
    }
    if (best !== null) return best;
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 4. JOB DOCUMENTS
// ───────────────────────────────────────────────────────────────────

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string') ? [...value] : null;
}

function hasControl(text: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(text);
}

/** The next step for a job document that cannot be run as it stands. */
const REINSTALL_STEP = 'install this job again with bots schedule install <bot-id>';

/** Interpret one parsed job document, or name the key serve cannot express. */
function interpretJob(document: Record<string, unknown>): Result<InterpretedJob> {
  const invalid = (detail: string): Result<InterpretedJob> => ({ ok: false, reason: 'serve-job-invalid', detail });
  const label = document.Label;
  if (typeof label !== 'string' || !UNIT_NAME_PATTERN.test(label)) return invalid('Label');
  const argv = stringList(document.ProgramArguments);
  if (argv === null || argv.some(hasControl)) return invalid('ProgramArguments');

  const environment: Record<string, string> = {};
  const rawEnv = document.EnvironmentVariables;
  if (rawEnv !== undefined) {
    if (rawEnv === null || typeof rawEnv !== 'object' || Array.isArray(rawEnv)) return invalid('EnvironmentVariables');
    for (const [name, value] of Object.entries(rawEnv as Record<string, unknown>)) {
      if (!ENV_NAME_PATTERN.test(name) || typeof value !== 'string' || hasControl(value)) return invalid('EnvironmentVariables');
      environment[name] = value;
    }
  }

  const keepAliveRaw = document.KeepAlive;
  let keepAliveMode: KeepAliveMode = 'none';
  if (keepAliveRaw === true) keepAliveMode = 'always';
  else if (keepAliveRaw === undefined || keepAliveRaw === false) keepAliveMode = 'none';
  else if (
    keepAliveRaw !== null && typeof keepAliveRaw === 'object' && !Array.isArray(keepAliveRaw)
    && Object.keys(keepAliveRaw).length === 1 && (keepAliveRaw as Record<string, unknown>).SuccessfulExit === false
  ) keepAliveMode = 'failure';
  else return invalid('KeepAlive');

  const throttleRaw = document.ThrottleInterval;
  const throttleMs = typeof throttleRaw === 'number' && Number.isFinite(throttleRaw) && throttleRaw >= 1 ? throttleRaw * 1000 : DEFAULT_RESTART_DELAY_MS;
  const runAtLoad = document.RunAtLoad === true;
  const base = {
    argv,
    environment,
    calendarEntries: [] as CalendarEntry[],
    intervalMs: null as number | null,
    queueDirs: [] as string[],
    keepAliveMode,
    runAtLoad,
    throttleMs,
    ...(typeof document.WorkingDirectory === 'string' ? { cwd: document.WorkingDirectory } : {}),
    ...(typeof document.StandardOutPath === 'string' ? { stdoutPath: document.StandardOutPath } : {}),
    ...(typeof document.StandardErrorPath === 'string' ? { stderrPath: document.StandardErrorPath } : {}),
  };

  const interval = document.StartInterval;
  const calendar = document.StartCalendarInterval;
  if (typeof interval === 'number' || calendar !== undefined) {
    if (typeof interval === 'number') {
      if (!Number.isSafeInteger(interval) || interval < 1) return invalid('StartInterval');
      return { ok: true, value: { ...base, kind: 'interval', intervalMs: interval * 1000 } };
    }
    const translation = scheduleFromPlist(document);
    if (translation === null || translation.kind !== 'calendar' || translation.entries.length === 0) return invalid('StartCalendarInterval');
    for (const entry of translation.entries) {
      const ranges: Array<[number | undefined, number, number]> = [
        [entry.Month, 1, 12], [entry.Day, 1, 31], [entry.Weekday, 0, 7], [entry.Hour, 0, 23], [entry.Minute, 0, 59],
      ];
      if (ranges.some(([value, low, high]) => value !== undefined && (!Number.isInteger(value) || value < low || value > high))) return invalid('StartCalendarInterval');
    }
    return { ok: true, value: { ...base, kind: 'calendar', calendarEntries: translation.entries } };
  }

  const queues = document.QueueDirectories;
  if (queues !== undefined) {
    const dirs = stringList(queues);
    if (dirs === null || dirs.some(hasControl)) return invalid('QueueDirectories');
    return { ok: true, value: { ...base, kind: 'queue', queueDirs: dirs } };
  }

  if (keepAliveMode !== 'none' || runAtLoad) return { ok: true, value: { ...base, kind: 'keepalive' } };
  return invalid('StartCalendarInterval');
}

/** The search path a systemd user manager gives its jobs. Without one a job finds neither git nor the tools a shell script calls. */
export const SERVE_JOB_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';

/** A job environment: the home and search path every scheduler gives a job, host settings over them, then the document, then the zone. */
export function jobEnvironmentFor(document: Record<string, unknown>, hostEnvironment: Record<string, string>, zone: string): Record<string, string> {
  const fromDocument: Record<string, string> = {};
  const raw = document.EnvironmentVariables;
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === 'string' && ENV_NAME_PATTERN.test(name)) fromDocument[name] = value;
    }
  }
  return { HOME: homedir(), PATH: SERVE_JOB_PATH, ...hostEnvironment, ...fromDocument, TZ: zone };
}

// ───────────────────────────────────────────────────────────────────
// 5. REAL SPAWNING
// ───────────────────────────────────────────────────────────────────

function appendFd(path: string | undefined): number | undefined {
  if (path === undefined) return undefined;
  mkdirSync(dirname(path), { recursive: true });
  return openSync(path, 'a');
}

/** The real spawner: the document argv with its log files as stdout and stderr. */
function defaultSpawnJob(request: ServeSpawnRequest & { stdoutPath?: string; stderrPath?: string }): ServeChild {
  let outFd: number | undefined;
  let errFd: number | undefined;
  try {
    outFd = appendFd(request.stdoutPath);
    errFd = request.stderrPath === request.stdoutPath ? outFd : appendFd(request.stderrPath);
    const child = spawn(request.argv[0] as string, request.argv.slice(1), {
      cwd: request.cwd,
      env: request.env,
      stdio: ['ignore', outFd ?? 'ignore', errFd ?? 'ignore'],
    });
    return child as unknown as ServeChild;
  } finally {
    if (outFd !== undefined) closeSync(outFd);
    if (errFd !== undefined && errFd !== outFd) closeSync(errFd);
  }
}

function defaultPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'EPERM';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

/**
 * Whether a kept-alive job may run on while a backup packs. The credential gateway writes only when a
 * run calls it, and a run that is still busy needs it. The Signal daemon and the tunnel run a host
 * tool that keeps nothing in the state root. Stopping these three would only make the pause longer.
 */
function staysUpInHold(label: string): boolean {
  const parsed = parseLabel(label);
  return parsed.ok && ['gateway', 'daemon', 'tunnel'].includes(parsed.value.kind);
}

// ───────────────────────────────────────────────────────────────────
// 6. THE PROCESS
// ───────────────────────────────────────────────────────────────────

class ServeProcess implements ServeHandle {
  private readonly configHome: string;
  private readonly nowFn: () => number;
  private readonly monoFn: () => number;
  private readonly spawnFn: (request: ServeSpawnRequest & { stdoutPath?: string; stderrPath?: string }) => ServeChild;
  private readonly pidValue: number;
  private readonly pidAliveFn: (pid: number) => boolean;
  private readonly processStartTokenFn: (pid: number) => string | null;
  private readonly pollMs: number;
  private readonly graceMs: number;
  private readonly token: string;
  private zone = '';
  private started = false;
  private stopping = false;
  private stopRequested = false;
  private clockError: ServeClockStoppedError | null = null;
  private lockHeld = false;
  private ownStartToken: string | null = null;
  private startedAtMs = 0;
  private lastWallMs: number | null = null;
  private lastMonoMs: number | null = null;
  private firstScan = true;
  private stateWriteFailed = false;
  private heldFor: string | null = null;
  private holdFault: string | null = null;
  private readonly runtimes = new Map<string, RuntimeJob>();
  private readonly notes = new Map<string, { status: string; detail: string }>();
  private readonly persisted = new Map<string, PersistedJob>();

  constructor(private readonly input: ServeInput) {
    this.configHome = input.configHome ?? serveConfigHome({ env: input.env ?? process.env });
    this.nowFn = input.now ?? (() => Date.now());
    this.monoFn = input.monotonicNow ?? input.now ?? (() => performance.now());
    this.spawnFn = input.spawnJob ?? defaultSpawnJob;
    this.pidValue = input.pid ?? process.pid;
    this.pidAliveFn = input.pidAlive ?? defaultPidAlive;
    this.processStartTokenFn = input.processStartToken ?? processStartToken;
    this.pollMs = input.pollIntervalMs ?? 1_000;
    this.graceMs = input.stopGraceMs ?? 10_000;
    this.token = input.token ?? randomUUID();
  }

  private out(line: string): void {
    (this.input.out ?? ((text: string) => process.stdout.write(`${text}\n`)))(line);
  }

  private err(line: string): void {
    (this.input.err ?? ((text: string) => process.stderr.write(`${text}\n`)))(line);
  }

  private get stateFile(): string {
    return this.input.stateFilePath ?? serveStateFile(this.configHome);
  }

  private get lockFile(): string {
    return this.input.lockFilePath ?? serveLockFile(this.configHome);
  }

  async start(): Promise<Result<{ zone: string }>> {
    if (this.started) return { ok: true, value: { zone: this.zone } };
    const zoneResult = resolveServeTimeZone(this.input.timeZone ?? this.input.env?.TZ ?? process.env.TZ);
    if (!zoneResult.ok) return zoneResult;
    this.zone = zoneResult.value;
    const lock = this.acquireLock();
    if (!lock.ok) return lock;
    this.started = true;
    this.stopRequested = false;
    this.stopping = false;
    this.startedAtMs = this.nowFn();
    this.out(`bots: host serve: time zone ${this.zone}`);
    this.loadPersisted();
    try {
      await this.tick();
    } catch (error: unknown) {
      if (error instanceof ServeClockStoppedError) return { ok: false, reason: error.reason, detail: error.message };
      throw error;
    }
    return { ok: true, value: { zone: this.zone } };
  }

  async tick(): Promise<void> {
    if (!this.started) return;
    if (this.clockError !== null) throw this.clockError;
    const nowMs = this.nowFn();
    const monoMs = this.monoFn();
    if (this.lastMonoMs !== null && this.lastWallMs !== null) {
      const monoDelta = monoMs - this.lastMonoMs;
      const wallDelta = nowMs - this.lastWallMs;
      const threshold = Math.max(10_000, this.pollMs * 10);
      if (monoDelta >= threshold && wallDelta < monoDelta / 2) {
        this.clockError = new ServeClockStoppedError(
          `the wall clock advanced ${Math.max(0, wallDelta)} ms while ${monoDelta} ms passed; ending so the starter can start this process again`,
        );
        throw this.clockError;
      }
    }
    this.lastWallMs = nowMs;
    this.lastMonoMs = monoMs;
    this.followHolds();
    this.scan(nowMs);
    this.writeState(nowMs);
    this.firstScan = false;
  }

  async stop(): Promise<number> {
    if (!this.started && !this.lockHeld) return 0;
    this.stopping = true;
    this.stopRequested = true;
    const running = [...this.runtimes.values()].filter((runtime) => runtime.child !== null);
    for (const runtime of running) this.askStop(runtime);
    const exits = running.map((runtime) => runtime.childExit).filter((promise): promise is Promise<void> => promise !== null);
    if (exits.length > 0) {
      await Promise.race([Promise.allSettled(exits), this.graceFn()]);
      const stillRunning = running.filter((runtime) => runtime.child !== null);
      for (const runtime of stillRunning) {
        try {
          runtime.child?.kill('SIGKILL');
        } catch {
          // A child that ended between the check and the kill needs no answer.
        }
      }
      if (stillRunning.length > 0) await Promise.race([Promise.allSettled(stillRunning.map((runtime) => runtime.childExit).filter((p): p is Promise<void> => p !== null)), this.graceFn()]);
    }
    // The state stays on disk, because the next start reads from it which
    // fires were missed. The health check proves the pid, so a state left
    // behind never reads as a living process.
    this.writeState(this.nowFn());
    this.releaseLock();
    this.started = false;
    this.stopping = false;
    return 0;
  }

  async run(): Promise<number> {
    const signal: ServeSignalSource = this.input.signal ?? process;
    let signalSeen = false;
    const onSignal = (): void => {
      signalSeen = true;
    };
    signal.on('SIGTERM', onSignal);
    signal.on('SIGINT', onSignal);
    try {
      const startedResult = await this.start();
      if (!startedResult.ok) {
        this.err(`bots: host serve: ${startedResult.reason}${startedResult.detail !== undefined ? `: ${startedResult.detail}` : ''}`);
        return 1;
      }
      while (!signalSeen && !this.stopRequested && this.clockError === null) {
        try {
          await this.tick();
        } catch (error: unknown) {
          if (error instanceof ServeClockStoppedError) break;
          throw error;
        }
        if (!signalSeen && !this.stopRequested) await this.sleepFn(this.pollMs);
      }
      await this.stop();
      if (this.clockError !== null) {
        this.err(`bots: host serve: ${this.clockError.message}`);
        return 1;
      }
      return 0;
    } finally {
      this.removeSignal(signal, 'SIGTERM', onSignal);
      this.removeSignal(signal, 'SIGINT', onSignal);
    }
  }

  snapshot(): ServeSnapshot {
    const jobs: ServeJobSnapshot[] = [];
    for (const runtime of this.runtimes.values()) {
      jobs.push({
        label: runtime.label,
        status: runtime.child !== null ? 'running' : this.clockError !== null ? 'clock-stopped' : 'waiting',
        ...(runtime.detail !== null ? { detail: runtime.detail } : {}),
        running: runtime.child !== null,
        childPid: typeof runtime.child?.pid === 'number' ? runtime.child.pid : null,
        nextFireAt: runtime.nextFireMs === null ? null : new Date(runtime.nextFireMs).toISOString(),
        lastFireAt: runtime.lastFireMs === null ? null : new Date(runtime.lastFireMs).toISOString(),
        lastExitCode: runtime.lastExitCode,
      });
    }
    for (const [label, note] of this.notes) {
      if (!this.runtimes.has(label)) jobs.push({ label, status: note.status, detail: note.detail, running: false, childPid: null, nextFireAt: null, lastFireAt: null, lastExitCode: null });
    }
    jobs.sort((a, b) => a.label.localeCompare(b.label));
    return { pid: this.pidValue, zone: this.zone, started: this.started, clockStopped: this.clockError !== null, jobs };
  }

  private removeSignal(signal: ServeSignalSource, event: string, listener: () => void): void {
    if (typeof signal.off === 'function') signal.off(event, listener);
    else if (typeof signal.removeListener === 'function') signal.removeListener(event, listener);
  }

  private sleepFn(ms: number): Promise<void> {
    return (this.input.sleep ?? sleep)(ms);
  }

  /** The wait for jobs that were asked to stop. The jobs keep this process alive, the timer must not outlive them. */
  private graceFn(): Promise<void> {
    if (this.input.sleep !== undefined) return this.input.sleep(this.graceMs);
    return new Promise((resolvePromise) => {
      setTimeout(resolvePromise, this.graceMs).unref();
    });
  }

  private readLockHolder(path: string): { pid: number | null; token: string | null; processStartToken: string | null } | null {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as { pid?: unknown; token?: unknown; processStartToken?: unknown };
      return {
        pid: typeof parsed.pid === 'number' ? parsed.pid : null,
        token: typeof parsed.token === 'string' ? parsed.token : null,
        processStartToken: typeof parsed.processStartToken === 'string' && parsed.processStartToken.length > 0 ? parsed.processStartToken : null,
      };
    } catch {
      return null;
    }
  }

  /** Whether the recorded holder still runs as the process its pid now names. */
  private lockHolderStillRuns(holder: { pid: number | null; token: string | null; processStartToken: string | null }): boolean {
    const pid = holder.pid;
    if (pid === null || !Number.isInteger(pid) || pid <= 0) return false;
    if (!this.pidAliveFn(pid)) return false;
    if (holder.processStartToken !== null) {
      const current = this.processStartTokenFn(pid);
      if (current !== null && current !== holder.processStartToken) return false;
    }
    return true;
  }

  private sameLockHolder(
    a: { pid: number | null; token: string | null; processStartToken: string | null } | null,
    b: { pid: number | null; token: string | null; processStartToken: string | null } | null,
  ): boolean {
    if (a === null || b === null) return a === b;
    return a.pid === b.pid && a.token === b.token && a.processStartToken === b.processStartToken;
  }

  /** Whether two paths name the same file, so a changed lock is never unlinked by mistake. */
  private sameFile(a: string, b: string): boolean {
    try {
      const left = statSync(a, { bigint: true });
      const right = statSync(b, { bigint: true });
      return left.dev === right.dev && left.ino === right.ino;
    } catch {
      return false;
    }
  }

  /**
   * Claim a stale lock by hard-linking it first, while the lock path keeps
   * naming the observed record. Only a claim that still names the observed
   * file is unlinked, so a successor record is never moved aside or dropped.
   * The caller then creates its own lock with wx, and a starter that wins
   * that create is the only holder.
   */
  private tryReclaimStaleLock(observed: { pid: number | null; token: string | null; processStartToken: string | null } | null): boolean {
    const claimPath = `${this.lockFile}.reclaiming.${this.pidValue}.${this.token}`;
    rmSync(claimPath, { force: true });
    try {
      linkSync(this.lockFile, claimPath);
    } catch {
      return false;
    }
    try {
      if (!this.sameFile(this.lockFile, claimPath)) return false;
      if (!this.sameLockHolder(this.readLockHolder(claimPath), observed)) return false;
      if (!this.sameFile(this.lockFile, claimPath)) return false;
      rmSync(this.lockFile);
      return true;
    } catch {
      return false;
    } finally {
      rmSync(claimPath, { force: true });
    }
  }

  private acquireLock(): Result<null> {
    mkdirSync(dirname(this.lockFile), { recursive: true, mode: 0o700 });
    const startToken = this.processStartTokenFn(this.pidValue);
    this.ownStartToken = startToken;
    const record = {
      pid: this.pidValue,
      token: this.token,
      startedAt: new Date(this.nowFn()).toISOString(),
      ...(startToken !== null ? { processStartToken: startToken } : {}),
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        writeFileSync(this.lockFile, `${JSON.stringify(record)}\n`, { flag: 'wx', mode: 0o600 });
        this.lockHeld = true;
        return { ok: true, value: null };
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') {
          return { ok: false, reason: 'serve-lock-unavailable', detail: `${this.lockFile}: ${String(error)}; fix the folder permissions, then start this process again` };
        }
      }
      const holder = this.readLockHolder(this.lockFile);
      if (holder !== null && holder.pid !== null && holder.pid !== this.pidValue && this.lockHolderStillRuns(holder)) {
        return { ok: false, reason: 'serve-already-running', detail: `serve pid ${holder.pid} already runs on this account (${this.lockFile}); verify that pid ${holder.pid} is really a serve process before stopping anything, and if it is not one remove ${this.lockFile} and start again. Nothing started` };
      }
      this.tryReclaimStaleLock(holder);
    }
    return { ok: false, reason: 'serve-lock-unavailable', detail: `${this.lockFile} could not be taken; remove a stale lock only when no serve process runs, then start again` };
  }

  private releaseLock(): void {
    if (!this.lockHeld) return;
    this.lockHeld = false;
    try {
      const parsed = JSON.parse(readFileSync(this.lockFile, 'utf8')) as { token?: unknown };
      if (parsed.token === this.token) rmSync(this.lockFile, { force: true });
    } catch {
      // A lock already gone needs no release.
    }
  }

  private loadPersisted(): void {
    try {
      const parsed = JSON.parse(readFileSync(this.stateFile, 'utf8')) as { updatedAt?: unknown; jobs?: Record<string, { nextFireAt?: unknown; dueAfterAt?: unknown; lastFireAt?: unknown; lastStartAt?: unknown; lastExitCode?: unknown }> };
      const updated = typeof parsed.updatedAt === 'string' ? Date.parse(parsed.updatedAt) : Number.NaN;
      for (const [label, job] of Object.entries(parsed.jobs ?? {})) {
        const fire = typeof job.lastFireAt === 'string' ? Date.parse(job.lastFireAt) : Number.NaN;
        const start = typeof job.lastStartAt === 'string' ? Date.parse(job.lastStartAt) : Number.NaN;
        const due = typeof job.dueAfterAt === 'string' ? Date.parse(job.dueAfterAt) : Number.NaN;
        const anchors = [due, fire, start].filter((value) => Number.isFinite(value));
        // A state written before this field existed says of a job that never
        // ran only that it still waited at the last write.
        if (anchors.length === 0 && typeof job.nextFireAt === 'string' && Number.isFinite(updated)) anchors.push(updated);
        this.persisted.set(label, {
          dueAfterMs: anchors.length > 0 ? Math.max(...anchors) : null,
          lastFireMs: Number.isFinite(fire) ? fire : null,
          lastStartMs: Number.isFinite(start) ? start : null,
          lastExitCode: typeof job.lastExitCode === 'number' ? job.lastExitCode : null,
        });
      }
    } catch {
      // No state yet means no fire is owed and the first tick anchors every job at now.
    }
  }

  private persist(label: string, patch: Partial<PersistedJob>): void {
    const current = this.persisted.get(label) ?? { dueAfterMs: null, lastFireMs: null, lastStartMs: null, lastExitCode: null };
    this.persisted.set(label, { ...current, ...patch });
  }

  private scan(nowMs: number): void {
    const jobsDir = serveJobsDir(this.configHome);
    const loadedDir = serveLoadedDir(this.configHome);
    const held = readHeldLabels(this.configHome);
    const loaded = new Set<string>();
    try {
      for (const name of readdirSync(loadedDir)) if (name.endsWith('.json')) loaded.add(name.slice(0, -'.json'.length));
    } catch {
      // No loaded folder yet means no job is loaded.
    }
    let names: string[] = [];
    try {
      names = readdirSync(jobsDir).filter((name) => name.endsWith('.plist')).sort();
    } catch {
      names = [];
    }
    this.notes.clear();
    const active = new Map<string, { document: Record<string, unknown>; signature: string; interpreted: InterpretedJob }>();
    for (const name of names) {
      const fallback = name.slice(0, -'.plist'.length);
      let text: string;
      try {
        text = readFileSync(join(jobsDir, name), 'utf8');
      } catch (error: unknown) {
        this.notes.set(fallback, { status: 'unreadable', detail: `cannot read ${name}: ${(error as NodeJS.ErrnoException | null)?.code ?? String(error)}; ${REINSTALL_STEP}` });
        continue;
      }
      const parsed = parsePlistXml(text);
      if (!parsed.ok) {
        this.notes.set(fallback, { status: 'unreadable', detail: `${name} does not read: ${parsed.detail ?? parsed.reason}; ${REINSTALL_STEP}` });
        continue;
      }
      const label = typeof parsed.value.Label === 'string' ? parsed.value.Label : fallback;
      if (held.has(label)) {
        this.notes.set(label, { status: 'held', detail: 'held disabled' });
        continue;
      }
      if (!loaded.has(label)) {
        this.notes.set(label, { status: 'waiting', detail: 'not loaded' });
        continue;
      }
      const interpreted = interpretJob(parsed.value);
      if (!interpreted.ok) {
        this.notes.set(label, { status: 'unreadable', detail: `${name}: ${interpreted.detail ?? interpreted.reason} is not valid; ${REINSTALL_STEP}` });
        continue;
      }
      active.set(label, { document: parsed.value, signature: createHash('sha256').update(text).digest('hex'), interpreted: interpreted.value });
    }

    for (const [label, runtime] of [...this.runtimes]) {
      const next = active.get(label);
      if (next === undefined) {
        // Keep the runtime until its child ends. Dropping it here would let a
        // re-added job spawn a second copy while the first ignores SIGTERM.
        if (runtime.child !== null) {
          runtime.retiring = true;
          this.askStop(runtime);
        } else {
          this.runtimes.delete(label);
        }
        continue;
      }
      if (next.signature !== runtime.signature) {
        if (runtime.child !== null) {
          runtime.signature = next.signature;
          runtime.document = next.document;
          runtime.interpreted = next.interpreted;
          runtime.childStale = true;
          runtime.retiring = false;
          runtime.nextFireMs = null;
          runtime.pendingRestartAtMs = null;
          this.askStop(runtime);
        } else {
          this.runtimes.delete(label);
        }
      }
    }

    for (const [label, job] of active) {
      if (!this.runtimes.has(label)) this.runtimes.set(label, this.newRuntime(label, job, nowMs));
    }
    if (this.heldFor !== null) {
      this.holdJobs();
      return;
    }
    for (const runtime of this.runtimes.values()) this.act(runtime, nowMs);
  }

  /**
   * Give the role back for each backup that died, then read whether a living one holds the jobs.
   * This runs before the jobs are looked at, so the first start after a crash already has its role.
   */
  private followHolds(): void {
    const { stateRoot } = this.input;
    if (stateRoot === undefined) return;
    try {
      for (const ended of endDeadHostHolds(stateRoot)) {
        this.out(`bots: host serve: backup ${ended.id} ended before it gave the role back; the role is ${ended.role}`);
      }
      this.heldFor = readHostHolds(stateRoot).find(isHostHoldLive)?.id ?? null;
      this.holdFault = null;
    } catch (error: unknown) {
      const fault = error instanceof Error ? error.message : String(error);
      if (this.holdFault !== fault) this.err(`bots: host serve: cannot follow the backup mark: ${fault}`);
      this.holdFault = fault;
    }
  }

  /**
   * Start nothing while a backup packs, and end the kept-alive jobs that write bot data: the channel
   * listeners, the event intake, the bridge and any kind not named below. A due job stays due and
   * runs once when the hold ends. A child that runs a bot right now is left alone until that run is
   * over, because the signal would end the run in some of these jobs.
   */
  private holdJobs(): void {
    const owners = leaseOwnerPids(this.input.stateRoot as string);
    for (const runtime of this.runtimes.values()) {
      if (runtime.child === null || runtime.interpreted.kind !== 'keepalive' || staysUpInHold(runtime.label)) continue;
      if (runtime.childStopped || (typeof runtime.child.pid === 'number' && owners.has(runtime.child.pid))) continue;
      runtime.heldStop = true;
      this.askStop(runtime);
    }
  }

  private newRuntime(label: string, job: { signature: string; document: Record<string, unknown>; interpreted: InterpretedJob }, nowMs: number): RuntimeJob {
    const persisted = this.persisted.get(label);
    const runtime: RuntimeJob = {
      label,
      signature: job.signature,
      document: job.document,
      interpreted: job.interpreted,
      nextFireMs: null,
      dueAfterMs: nowMs,
      lastFireMs: persisted?.lastFireMs ?? null,
      lastStartMs: persisted?.lastStartMs ?? null,
      lastExitCode: persisted?.lastExitCode ?? null,
      child: null,
      childStopped: false,
      childStale: false,
      heldStop: false,
      retiring: false,
      childExit: null,
      resolveExit: null,
      startedOnce: false,
      stoppedAfterSuccess: false,
      pendingRestartAtMs: null,
      detail: null,
    };
    const known = [persisted?.dueAfterMs ?? null, serveLoadedAtMs(this.configHome, label)].filter((value): value is number => value !== null);
    this.schedule(runtime, nowMs, this.firstScan && known.length > 0 ? Math.max(...known) : null, this.firstScan ? (persisted?.lastStartMs ?? null) : null);
    // A job seen after the first scan owes nothing from before it was seen.
    if (!this.firstScan) runtime.lastFireMs = null;
    return runtime;
  }

  private schedule(runtime: RuntimeJob, nowMs: number, dueAfterMs: number | null, lastStartMs: number | null): void {
    const { interpreted } = runtime;
    runtime.stoppedAfterSuccess = false;
    runtime.pendingRestartAtMs = null;
    if (interpreted.kind === 'calendar') {
      // A job seen for the first time is owed every fire from now on. An
      // instant shortly ahead means the clock was set back, and the fires up
      // to it already ran. One far ahead is a broken clock and would silence
      // the job until then.
      runtime.dueAfterMs = dueAfterMs === null || dueAfterMs - nowMs > DAY_MS ? nowMs : dueAfterMs;
      this.persist(runtime.label, { dueAfterMs: runtime.dueAfterMs });
      runtime.nextFireMs = nextCalendarFire(interpreted.calendarEntries, runtime.dueAfterMs, this.zone);
    } else if (interpreted.kind === 'interval' && interpreted.intervalMs !== null) {
      const base = lastStartMs !== null && lastStartMs + interpreted.intervalMs > nowMs ? lastStartMs : nowMs;
      runtime.nextFireMs = base + interpreted.intervalMs;
    } else {
      runtime.nextFireMs = null;
    }
  }

  private act(runtime: RuntimeJob, nowMs: number): void {
    if (runtime.child !== null) return;
    if (runtime.retiring) return;
    const { interpreted } = runtime;
    if (interpreted.kind === 'calendar' || interpreted.kind === 'interval') {
      if (runtime.nextFireMs !== null && runtime.nextFireMs <= nowMs) this.startNow(runtime, runtime.nextFireMs, nowMs);
      return;
    }
    if (interpreted.kind === 'queue') {
      if (runtime.pendingRestartAtMs !== null && nowMs < runtime.pendingRestartAtMs) return;
      const waiting = interpreted.queueDirs.some((folder) => {
        try {
          return readdirSync(folder).length > 0;
        } catch {
          return false;
        }
      });
      const throttlePassed = runtime.lastStartMs === null || nowMs - runtime.lastStartMs >= interpreted.throttleMs;
      if (waiting && throttlePassed) this.startNow(runtime, nowMs, nowMs);
      return;
    }
    if (runtime.stoppedAfterSuccess) return;
    if (runtime.pendingRestartAtMs !== null) {
      if (nowMs >= runtime.pendingRestartAtMs) this.startNow(runtime, nowMs, nowMs);
      return;
    }
    if (!runtime.startedOnce && interpreted.runAtLoad) this.startNow(runtime, nowMs, nowMs);
  }

  /**
   * Record a refused start once per episode and hold the next try back by
   * the job throttle. Without the hold a settings refusal retries on every
   * poll and writes one log line per poll.
   */
  private refuseStart(runtime: RuntimeJob, detail: string, nowMs: number): void {
    const newEpisode = runtime.detail !== detail;
    runtime.detail = detail;
    if (newEpisode) this.err(`bots: host serve: ${runtime.label}: ${detail}`);
    const { interpreted } = runtime;
    if (interpreted.kind === 'calendar') runtime.nextFireMs = nextCalendarFire(interpreted.calendarEntries, nowMs, this.zone);
    else if (interpreted.kind === 'interval' && interpreted.intervalMs !== null) runtime.nextFireMs = nowMs + interpreted.intervalMs;
    else runtime.pendingRestartAtMs = nowMs + interpreted.throttleMs;
  }

  private startNow(runtime: RuntimeJob, scheduledMs: number, nowMs: number): void {
    const hostEnvironment = readHostEnvironmentFile(serveHostEnvironmentFile(this.configHome));
    if (hostEnvironment === null) {
      this.refuseStart(runtime, 'the host settings file does not read as owner-only settings; fix its permissions and lines', nowMs);
      return;
    }
    const document = runtime.document;
    const env = jobEnvironmentFor(document, hostEnvironment, this.zone);
    let child: ServeChild;
    try {
      child = this.spawnFn({
        label: runtime.label,
        argv: runtime.interpreted.argv,
        ...(runtime.interpreted.cwd !== undefined ? { cwd: runtime.interpreted.cwd } : {}),
        env,
        document,
        stdoutPath: runtime.interpreted.stdoutPath,
        stderrPath: runtime.interpreted.stderrPath,
      });
    } catch (error: unknown) {
      this.refuseStart(runtime, `cannot start: ${error instanceof Error ? error.message : String(error)}`, nowMs);
      return;
    }
    runtime.child = child;
    runtime.childStopped = false;
    runtime.startedOnce = true;
    runtime.detail = null;
    runtime.pendingRestartAtMs = null;
    runtime.lastStartMs = nowMs;
    runtime.lastExitCode = null;
    this.persist(runtime.label, { lastStartMs: nowMs });
    runtime.childExit = new Promise<void>((resolvePromise) => {
      runtime.resolveExit = resolvePromise;
    });
    // A spawn failure arrives as an error event rather than an exit and can
    // arrive without any exit at all. Settling both through one path keeps
    // a missing binary from taking every other job down with it.
    const settle = (code: number | null, signalCode: string | null, spawnError: string | null): void => {
      if (runtime.child !== child) return;
      runtime.child = null;
      runtime.lastExitCode = code;
      this.persist(runtime.label, { lastExitCode: code });
      const atMs = this.nowFn();
      const wasHeldStop = runtime.heldStop;
      runtime.heldStop = false;
      if (spawnError !== null) {
        const detail = `cannot start: ${spawnError}`;
        const newEpisode = runtime.detail !== detail;
        runtime.detail = detail;
        if (newEpisode) this.err(`bots: host serve: ${runtime.label}: ${detail}`);
        if (runtime.interpreted.kind === 'queue') runtime.pendingRestartAtMs = atMs + runtime.interpreted.throttleMs;
      }
      if (runtime.retiring) {
        this.runtimes.delete(runtime.label);
      } else if (runtime.childStale) {
        runtime.childStale = false;
        runtime.lastFireMs = null;
        this.schedule(runtime, atMs, null, null);
        if (runtime.interpreted.kind === 'keepalive' && runtime.interpreted.keepAliveMode !== 'none' && runtime.interpreted.runAtLoad) runtime.pendingRestartAtMs = atMs;
      } else if (runtime.interpreted.kind === 'keepalive' && !this.stopping) {
        // A listener ends with code 0 on the signal of a hold, which must not read as a stop for good.
        if (wasHeldStop) runtime.pendingRestartAtMs = atMs;
        else if (runtime.interpreted.keepAliveMode === 'always') runtime.pendingRestartAtMs = atMs + runtime.interpreted.throttleMs;
        else if (runtime.interpreted.keepAliveMode === 'failure') {
          if (code === 0 && signalCode === null && spawnError === null) runtime.stoppedAfterSuccess = true;
          else runtime.pendingRestartAtMs = atMs + runtime.interpreted.throttleMs;
        } else runtime.stoppedAfterSuccess = true;
      }
      runtime.resolveExit?.();
      runtime.resolveExit = null;
      runtime.childExit = null;
    };
    child.on('exit', (code, signalCode) => settle(code, signalCode, null));
    child.on('error', (error) => settle(null, null, error instanceof Error ? error.message : String(error)));
    if (runtime.interpreted.kind === 'calendar') {
      runtime.lastFireMs = scheduledMs;
      // One start stands for every fire missed so far, so a later restart
      // must not start the job again for the rest of them.
      runtime.dueAfterMs = nowMs;
      this.persist(runtime.label, { dueAfterMs: nowMs, lastFireMs: scheduledMs });
      runtime.nextFireMs = nextCalendarFire(runtime.interpreted.calendarEntries, nowMs, this.zone);
    } else if (runtime.interpreted.kind === 'interval' && runtime.interpreted.intervalMs !== null) {
      runtime.nextFireMs = nowMs + runtime.interpreted.intervalMs;
    }
  }

  private askStop(runtime: RuntimeJob): void {
    if (runtime.child === null || runtime.childStopped) return;
    runtime.childStopped = true;
    try {
      runtime.child.kill('SIGTERM');
    } catch {
      // A child that ended between listing and killing needs no answer.
    }
  }

  private writeState(nowMs: number): void {
    const jobs: Record<string, unknown> = {};
    for (const [label, job] of this.persisted) {
      jobs[label] = {
        dueAfterAt: job.dueAfterMs === null ? null : new Date(job.dueAfterMs).toISOString(),
        lastFireAt: job.lastFireMs === null ? null : new Date(job.lastFireMs).toISOString(),
        lastStartAt: job.lastStartMs === null ? null : new Date(job.lastStartMs).toISOString(),
        lastExitCode: job.lastExitCode,
        running: false,
      };
    }
    for (const runtime of this.runtimes.values()) {
      jobs[runtime.label] = {
        ...(runtime.interpreted.kind === 'calendar' ? { dueAfterAt: new Date(runtime.dueAfterMs).toISOString() } : {}),
        lastFireAt: runtime.lastFireMs === null ? null : new Date(runtime.lastFireMs).toISOString(),
        lastStartAt: runtime.lastStartMs === null ? null : new Date(runtime.lastStartMs).toISOString(),
        lastExitCode: runtime.lastExitCode,
        running: runtime.child !== null,
        status: runtime.child !== null ? 'running' : 'waiting',
        ...(runtime.nextFireMs === null ? {} : { nextFireAt: new Date(runtime.nextFireMs).toISOString() }),
        ...(runtime.detail !== null ? { detail: runtime.detail } : {}),
      };
    }
    for (const [label, note] of this.notes) {
      if (!Object.hasOwn(jobs, label)) jobs[label] = { lastFireAt: null, lastStartAt: null, lastExitCode: null, running: false, status: note.status, detail: note.detail };
    }
    try {
      mkdirSync(dirname(this.stateFile), { recursive: true, mode: 0o700 });
      writeOwnerOnlyAtomic(this.stateFile, {
        schemaVersion: 1,
        pid: this.pidValue,
        ...(this.ownStartToken !== null ? { processStartToken: this.ownStartToken } : {}),
        zone: this.zone,
        startedAt: new Date(this.startedAtMs).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
        // The backup reads here that nothing starts any more and which jobs it still has to wait for.
        ...(this.heldFor !== null
          ? { hold: { id: this.heldFor, waitsFor: [...this.runtimes.values()].filter((runtime) => runtime.child !== null && !staysUpInHold(runtime.label)).map((runtime) => runtime.label) } }
          : {}),
        jobs,
      });
      this.stateWriteFailed = false;
    } catch (error: unknown) {
      if (!this.stateWriteFailed) {
        this.stateWriteFailed = true;
        this.err(`bots: host serve: cannot write state ${this.stateFile}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
}

/** Create the serve process handle a caller starts and ticks. */
export function createServe(input: ServeInput): ServeHandle {
  return new ServeProcess(input);
}

/** Run the serve process until a signal stops it or its clock stops. */
export async function runServe(input: ServeInput): Promise<number> {
  return createServe(input).run();
}

/**
 * The host probe fields for the env a host row builder runs under.
 * The setting alone picks the serve form, so a container check never
 * reaches for a user manager that does not exist there.
 */
export function serveHostProbeFields(env: NodeJS.ProcessEnv = process.env): ServeHostProbeFields {
  return {
    scheduler: env.SKILLED_BOTS_SCHEDULER === 'serve' ? 'serve' : 'systemd',
    serveCheck: () => {
      const checked = checkServe({ configHome: serveConfigHome({ env }) });
      return { ok: checked.ok, detail: checked.detail };
    },
  };
}

/**
 * The serve health check behind `bots host serve --check`. It answers
 * which part failed: the process no longer lives, its time no longer
 * keeps pace, or its state folder cannot be written.
 */
export function checkServe(input: ServeCheckInput = {}): ServeCheckResult {
  const configHome = input.configHome ?? serveConfigHome({ env: input.env ?? process.env });
  const stateFile = input.stateFile ?? serveStateFile(configHome);
  const nowMs = typeof input.now === 'function' ? input.now() : (input.now ?? Date.now());
  const staleMs = input.staleStateMs ?? DEFAULT_STALE_STATE_MS;
  const pidAlive = input.pidAlive ?? defaultPidAlive;
  const tokenFor = input.processStartToken ?? processStartToken;
  const failures: ServeCheckFailure[] = [];
  let pid: number | null = null;
  let zone: string | null = null;

  let state: { pid?: unknown; zone?: unknown; updatedAt?: unknown; processStartToken?: unknown } | null = null;
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8')) as { pid?: unknown; zone?: unknown; updatedAt?: unknown; processStartToken?: unknown };
  } catch {
    failures.push({ kind: 'process', detail: `no serve state at ${stateFile}; start it with bots host serve` });
  }
  if (state !== null) {
    pid = typeof state.pid === 'number' ? state.pid : null;
    zone = typeof state.zone === 'string' ? state.zone : null;
    let recordedStartToken = typeof state.processStartToken === 'string' && state.processStartToken.length > 0 ? state.processStartToken : null;
    if (pid !== null && recordedStartToken === null) {
      // A state written before the token landed can still be proved against
      // the lock record for the same pid.
      try {
        const lockPath = input.lockFile ?? serveLockFile(configHome);
        const lock = JSON.parse(readFileSync(lockPath, 'utf8')) as { pid?: unknown; processStartToken?: unknown };
        if (lock.pid === pid && typeof lock.processStartToken === 'string' && lock.processStartToken.length > 0) {
          recordedStartToken = lock.processStartToken;
        }
      } catch {
        // No lock record leaves the token unread, so the check fails closed below.
      }
    }
    if (pid === null || !pidAlive(pid)) {
      failures.push({ kind: 'process', detail: pid === null ? 'the serve state names no pid; start it with bots host serve' : `serve pid ${pid} is not running; start it with bots host serve` });
    } else if (recordedStartToken === null) {
      failures.push({ kind: 'process', detail: `the serve state for pid ${pid} carries no start token, so this state cannot prove that pid is the serve process; start it again with bots host serve` });
    } else {
      const currentStartToken = tokenFor(pid);
      if (currentStartToken === null) {
        failures.push({ kind: 'process', detail: `the start of serve pid ${pid} cannot be read, so this state cannot prove that pid is the serve process; start it again with bots host serve` });
      } else if (currentStartToken !== recordedStartToken) {
        failures.push({ kind: 'process', detail: `serve pid ${pid} is not the process that wrote this state, so its number was reused; start it with bots host serve` });
      }
    }
    const updatedMs = typeof state.updatedAt === 'string' ? Date.parse(state.updatedAt) : Number.NaN;
    if (!Number.isFinite(updatedMs) || nowMs - updatedMs > staleMs) {
      failures.push({ kind: 'clock', detail: `the serve state at ${stateFile} is stale; the process is not keeping time, so restart it with bots host serve` });
    }
    if (zone !== null && !validateServeTimeZone(zone).ok) {
      failures.push({ kind: 'clock', detail: `the serve state names the unknown time zone ${zone}; set TZ to an IANA name and restart` });
    }
  }

  const stateDir = dirname(stateFile);
  if (existsSync(stateDir)) {
    try {
      accessSync(stateDir, constants.W_OK);
      if (existsSync(stateFile)) accessSync(stateFile, constants.W_OK);
      statSync(stateDir);
    } catch {
      failures.push({ kind: 'state-write', detail: `the serve state folder ${stateDir} is not writable; fix its permissions so serve can write ${stateFile}` });
    }
  }

  const ok = failures.length === 0;
  return {
    ok,
    failures,
    detail: ok ? `bots host serve is running (pid ${String(pid)}, zone ${zone ?? 'unknown'})` : failures.map((failure) => `${failure.kind}: ${failure.detail}`).join('; '),
    pid,
    zone,
  };
}
