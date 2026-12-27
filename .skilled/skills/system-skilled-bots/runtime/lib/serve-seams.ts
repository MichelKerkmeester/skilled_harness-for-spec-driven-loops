// ───────────────────────────────────────────────────────────────────
// MODULE: Serve Scheduler Seams
// ───────────────────────────────────────────────────────────────────
//
// The installer reaches every scheduler through one seam, a launchctl
// call and a plutil call, and on a host without systemd neither program
// exists. This module answers the same calls through files under the
// account config home, so the install transaction stays one piece of
// code on every host. A job document lands beside a held-labels file
// and a loaded folder, and the serve process reads exactly those files.
//
// The scheduler environment is one owner-only host settings file in the
// shape of a systemd environment.d entry. A file any other account can
// read or write is refused, because a job starts with its values and a
// key nobody chose would then reach every run.

import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, fchmodSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { parsePlistXml, UNIT_NAME_PATTERN } from './systemd-render.js';

import type { CommandResult, InstallerSeams } from './installer.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The domain the serve seams report, where launchd reports `gui/<uid>`. */
export const SERVE_DOMAIN = 'serve';

/** The environment variable that names the serve config home in a container. */
export const SERVE_CONFIG_HOME_ENV = 'SKILLED_BOTS_SERVE_CONFIG_HOME';

/** The exit status launchd gives `print` for a label it does not hold. */
const NOT_FOUND = 113;

/** The exit status launchd gives `bootstrap` for a disabled label. */
const HELD = 5;

/** What the seams need to know: the account home, its config home and optionally the host settings file. */
export interface ServeSeamInput {
  accountHome: string;
  /** `<account home>/.config`, or the folder the container names for serve. */
  configHome: string;
  /** The one host settings file jobs start with. It reads as empty when it does not exist. */
  hostEnvironmentFile?: string;
}

const HOST_ENVIRONMENT_NAME = 'host-environment';
const HELD_LABELS_NAME = 'held-labels.json';
const LOADED_FOLDER_NAME = 'loaded';
const ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

// ───────────────────────────────────────────────────────────────────
// 2. PATHS
// ───────────────────────────────────────────────────────────────────

/** The account home as the user database records it, with the process home as a fallback. */
export function serveAccountHome(): string {
  try {
    return userInfo().homedir;
  } catch {
    return homedir();
  }
}

/**
 * The config home serve state lives under, so a container can name one
 * folder for the job documents and the process state together.
 *
 * @param input - The environment to read and the account home to fall back to.
 * @returns The named folder, else `<account home>/.config`.
 */
export function serveConfigHome(input: { env?: NodeJS.ProcessEnv; accountHome?: string } = {}): string {
  const named = input.env?.[SERVE_CONFIG_HOME_ENV]?.trim() ?? process.env[SERVE_CONFIG_HOME_ENV]?.trim();
  if (named !== undefined && named !== '') return resolve(named);
  return join(input.accountHome ?? serveAccountHome(), '.config');
}

/** The folder holding every installed job document. */
export function serveJobsDir(configHome: string): string {
  return join(configHome, 'skilled-bots', 'jobs');
}

/** The file naming the labels a first install or a kill switch holds disabled. */
export function serveHeldLabelsFile(configHome: string): string {
  return join(serveJobsDir(configHome), HELD_LABELS_NAME);
}

/** The folder holding one marker per loaded label. */
export function serveLoadedDir(configHome: string): string {
  return join(serveJobsDir(configHome), LOADED_FOLDER_NAME);
}

/** The marker file whose presence says a label is loaded. */
export function serveLoadedMarkerFile(configHome: string, label: string): string {
  return join(serveLoadedDir(configHome), `${label}.json`);
}

/** The state file the serve process writes and the health check reads. */
export function serveStateFile(configHome: string): string {
  return join(configHome, 'skilled-bots', 'serve-state.json');
}

/** The lock file that keeps two serve processes off one account. */
export function serveLockFile(configHome: string): string {
  return join(configHome, 'skilled-bots', 'serve.lock');
}

/** The one host settings file a job starts with, beside the job documents. */
export function serveHostEnvironmentFile(configHome: string): string {
  return join(configHome, 'skilled-bots', HOST_ENVIRONMENT_NAME);
}

// ───────────────────────────────────────────────────────────────────
// 3. HELD AND LOADED LABELS
// ───────────────────────────────────────────────────────────────────

/** The labels the held-labels file holds disabled, empty when there is none. */
export function readHeldLabels(configHome: string): Set<string> {
  try {
    const parsed = JSON.parse(readFileSync(serveHeldLabelsFile(configHome), 'utf8')) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

/**
 * Write one file by temp file and rename, owner-only from the first byte.
 * The temp file takes its owner-only mode before content lands, so a
 * reader that finds it mid-write never sees a wider mode.
 */
export function writeOwnerOnlyAtomicText(path: string, content: string): void {
  const temp = `${path}.tmp.${process.pid}.${randomBytes(6).toString('hex')}`;
  let fd: number | undefined;
  try {
    fd = openSync(temp, 'wx', 0o600);
    fchmodSync(fd, 0o600);
    writeFileSync(fd, content, 'utf8');
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(temp, path);
    try {
      const dirFd = openSync(dirname(path), 'r');
      try {
        fsyncSync(dirFd);
      } finally {
        closeSync(dirFd);
      }
    } catch {
      // A folder that refuses the sync still holds the renamed file.
    }
  } catch (error) {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // The close failed while handling the write failure.
      }
    }
    rmSync(temp, { force: true });
    throw error;
  }
}

/** Write one JSON file by temp file and rename, owner-only throughout. */
export function writeOwnerOnlyAtomic(path: string, data: unknown): void {
  const serialized = JSON.stringify(data, null, 2);
  if (typeof serialized !== 'string') throw new TypeError('State data must serialize to JSON.');
  writeOwnerOnlyAtomicText(path, `${serialized}\n`);
}

function writeHeldLabels(configHome: string, labels: Set<string>): void {
  mkdirSync(serveJobsDir(configHome), { recursive: true });
  writeOwnerOnlyAtomic(serveHeldLabelsFile(configHome), [...labels].sort());
}

/** Whether a label counts as loaded: its document is present and its marker stands. */
export function isServeLabelLoaded(configHome: string, label: string): boolean {
  return existsSync(join(serveJobsDir(configHome), `${label}.plist`)) && existsSync(serveLoadedMarkerFile(configHome, label));
}

function markLoaded(configHome: string, label: string): void {
  mkdirSync(serveLoadedDir(configHome), { recursive: true });
  writeOwnerOnlyAtomic(serveLoadedMarkerFile(configHome, label), { loadedAt: new Date().toISOString() });
}

/**
 * When a label was last loaded, or null when its marker does not say.
 * A load writes the marker anew and so does the end of a hold, so a job
 * is owed no fire from before this instant.
 */
export function serveLoadedAtMs(configHome: string, label: string): number | null {
  try {
    const parsed = JSON.parse(readFileSync(serveLoadedMarkerFile(configHome, label), 'utf8')) as { loadedAt?: unknown } | null;
    const at = typeof parsed?.loadedAt === 'string' ? Date.parse(parsed.loadedAt) : Number.NaN;
    return Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
}

function unmarkLoaded(configHome: string, label: string): void {
  rmSync(serveLoadedMarkerFile(configHome, label), { force: true });
}

// ───────────────────────────────────────────────────────────────────
// 4. HOST SETTINGS FILE
// ───────────────────────────────────────────────────────────────────

/**
 * Read host settings in environment.d shape: one `NAME=value` per line
 * with blank lines and `#` comments allowed. A value wrapped in double
 * quotes is read without them, so a space needs no shell around it.
 *
 * @returns The settings, or `host-environment-invalid` naming the line.
 */
export function parseHostEnvironment(text: string): Result<Record<string, string>> {
  const environment: Record<string, string> = {};
  for (const [index, raw] of text.split('\n').entries()) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    const at = line.indexOf('=');
    const name = at < 0 ? '' : line.slice(0, at).trim();
    if (at < 0 || !ENV_NAME_PATTERN.test(name)) {
      return { ok: false, reason: 'host-environment-invalid', detail: `line ${index + 1} is not NAME=value; fix that line. Nothing changed` };
    }
    let value = line.slice(at + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (/[\u0000-\u001f\u007f]/.test(value)) {
      return { ok: false, reason: 'host-environment-invalid', detail: `line ${index + 1} holds a control character; fix that line. Nothing changed` };
    }
    environment[name] = value;
  }
  return { ok: true, value: environment };
}

/**
 * The host settings file's values, or null when the file cannot be
 * trusted: a link, a folder, a file another account can reach, or a
 * line that does not read. A missing file reads as no settings.
 */
export function readHostEnvironmentFile(path: string): Record<string, string> | null {
  let stat;
  try {
    stat = lstatSync(path);
  } catch {
    return {};
  }
  if (!stat.isFile() || (stat.mode & 0o077) !== 0) return null;
  let parsed: Result<Record<string, string>>;
  try {
    parsed = parseHostEnvironment(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
  return parsed.ok ? parsed.value : null;
}

// ───────────────────────────────────────────────────────────────────
// 5. SEAMS
// ───────────────────────────────────────────────────────────────────

function ok(stdout = ''): CommandResult {
  return { status: 0, stdout, stderr: '' };
}

function fail(status: number, stderr: string): CommandResult {
  return { status, stdout: '', stderr };
}

/** The label a `<domain>/<label>` target names. */
function labelOf(target: string): string {
  const slash = target.indexOf('/');
  return slash < 0 ? target : target.slice(slash + 1);
}

/** A document shape the serve process can start, checked before any marker lands. */
function validDocument(document: Record<string, unknown>): string | null {
  const label = document.Label;
  if (typeof label !== 'string' || !UNIT_NAME_PATTERN.test(label)) return 'Label';
  const argv = document.ProgramArguments;
  if (!Array.isArray(argv) || argv.length === 0 || !argv.every((item) => typeof item === 'string' && !/[\u0000-\u001f\u007f]/.test(item))) return 'ProgramArguments';
  return null;
}

/** The last exit code a job recorded, for the print answer. */
function recordedExit(configHome: string, label: string): string {
  try {
    const parsed = JSON.parse(readFileSync(serveStateFile(configHome), 'utf8')) as { jobs?: Record<string, { lastExitCode?: unknown; running?: unknown }> };
    const job = parsed.jobs?.[label];
    return typeof job?.lastExitCode === 'number' ? String(job.lastExitCode) : '(never exited)';
  } catch {
    return '(never exited)';
  }
}

/**
 * The installer seams for a host without systemd, every scheduler call
 * answered through files under the config home. The checker belongs to
 * the caller, since it is not the scheduler concern.
 */
export function serveSeams(input: ServeSeamInput): Omit<InstallerSeams, 'checker'> {
  const jobsDir = serveJobsDir(input.configHome);
  const hostEnvironmentFile = input.hostEnvironmentFile ?? serveHostEnvironmentFile(input.configHome);

  const launchctl = (args: string[]): CommandResult => {
    const [verb = '', target = '', path = ''] = args;
    switch (verb) {
      case 'print-disabled': {
        const lines = [...readHeldLabels(input.configHome)].map((label) => `\t"${label}" => disabled`);
        return ok(`disabled services = {\n${lines.join('\n')}\n}\n`);
      }
      case 'disable': {
        const label = labelOf(target);
        const held = readHeldLabels(input.configHome);
        held.add(label);
        writeHeldLabels(input.configHome, held);
        return ok();
      }
      case 'enable': {
        const label = labelOf(target);
        const held = readHeldLabels(input.configHome);
        // A pause cut off half way leaves its marker behind, and a job that
        // was held is owed nothing from before this enable.
        if (held.delete(label) && isServeLabelLoaded(input.configHome, label)) markLoaded(input.configHome, label);
        writeHeldLabels(input.configHome, held);
        return ok();
      }
      case 'bootstrap': {
        let parsed;
        try {
          parsed = parsePlistXml(readFileSync(path, 'utf8'));
        } catch (error: unknown) {
          return fail(2, `bootstrap: ${String(error)}`);
        }
        if (!parsed.ok) return fail(2, `bootstrap: ${parsed.reason}: ${parsed.detail ?? ''}`);
        const invalid = validDocument(parsed.value);
        if (invalid !== null) return fail(2, `bootstrap: serve-job-invalid: ${invalid}`);
        const label = parsed.value.Label as string;
        // A held label loads nothing, so the serve process never sees a marker for it.
        if (readHeldLabels(input.configHome).has(label)) return fail(HELD, `held disabled: ${label}`);
        markLoaded(input.configHome, label);
        return ok();
      }
      case 'bootout': {
        const label = labelOf(target);
        if (!isServeLabelLoaded(input.configHome, label) && !existsSync(join(jobsDir, `${label}.plist`))) return fail(3, `no job for ${label}`);
        unmarkLoaded(input.configHome, label);
        return ok();
      }
      case 'print': {
        const label = labelOf(target);
        if (!isServeLabelLoaded(input.configHome, label)) return fail(NOT_FOUND, `Could not find service "${label}"`);
        const running = recordedRunning(input.configHome, label);
        return ok(`${label} = {\n\tstate = ${running ? 'running' : 'waiting'}\n\tlast exit code = ${recordedExit(input.configHome, label)}\n}\n`);
      }
      default:
        return fail(64, `launchctl ${verb} has no serve form; use print, print-disabled, disable, enable, bootstrap or bootout instead`);
    }
  };

  const plutil = (args: string[]): CommandResult => {
    const file = args.at(-1) ?? '';
    let parsed;
    try {
      parsed = parsePlistXml(readFileSync(file, 'utf8'));
    } catch (error: unknown) {
      return fail(1, String(error));
    }
    if (!parsed.ok) return fail(1, `${file}: ${parsed.detail ?? parsed.reason}`);
    if (args[0] === '-lint') return ok(`${file}: OK\n`);
    if (args[0] === '-convert' && args[1] === 'json') return ok(JSON.stringify(parsed.value));
    return fail(64, `plutil ${args[0] ?? ''} has no serve form; use -lint or -convert json instead`);
  };

  const schedulerEnvironment = (): Record<string, string> | null => readHostEnvironmentFile(hostEnvironmentFile);

  return { agentsDir: jobsDir, accountHome: input.accountHome, domain: SERVE_DOMAIN, launchctl, plutil, schedulerEnvironment };
}

/** Whether the serve state file says a label is running right now. */
function recordedRunning(configHome: string, label: string): boolean {
  try {
    const parsed = JSON.parse(readFileSync(serveStateFile(configHome), 'utf8')) as { jobs?: Record<string, { running?: unknown }> };
    return parsed.jobs?.[label]?.running === true;
  } catch {
    return false;
  }
}
