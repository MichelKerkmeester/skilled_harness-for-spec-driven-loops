// ───────────────────────────────────────────────────────────────────
// MODULE: launchd Installer
// ───────────────────────────────────────────────────────────────────
//
// The one module that writes a job file into ~/Library/LaunchAgents or calls
// launchctl. On Linux the same seam is answered by systemd user units, so a
// job file there is a property list beside the units it renders to. A schedule is the moment an unattended agent gains a trigger, so
// every install reruns a preflight (runner, switches, identity, checker,
// posture) and refuses before it writes anything, and every write goes
// through one transaction: render to a private temp file, lint it, boot out
// the old job, move the file into place, bootstrap, print, read back.
//
// A first install is held disabled. The hold is the scheduler's own disable
// override, set before the job file lands, so a login that loads every file
// in the folder still skips it. Whether that hold came from a first install
// or from an operator's kill switch is kept in the install record, because
// the scheduler's disabled list shows both the same way. A kill switch is
// never lifted here without `bots enable`, and no path uses the load
// subcommand, whose write flag overrides a disable and whose force flag
// ignores it.
//
// Each install also writes an install record under the user-level state
// root: what the job runs, the real path it resolved to, the kind of
// `.skilled` and a vendored tree's pin. A moved checkout, a retargeted link
// or a re-pin leaves the job file stale without moving it, so a read-only
// check compares each record with the tree as it is now and names what
// needs a reinstall.
//
// launchd starts a job with its bare PATH, the account's home and the job
// file's own values, never the installing shell's environment. Any input the
// identity or state-root resolvers read from a shell (a CI repository name,
// an overridden HOME, a git variable) could make a fired job land elsewhere
// than the verbs that steer it. So the job's environment is built in one
// place, the install compares what the shell and that environment resolve
// and refuses when they differ, and every verb resolves under that built
// environment rather than the shell's.
//
// A channel listener's kept-alive job, installed as `listen:<channel>`, goes
// through the same transaction as the drain job. It has no definition, so
// the preflight checks only what every job needs, and its install record
// sits under a key no bot id can take. The Signal daemon and the WhatsApp
// tunnel go through the same transaction, and each pins the absolute path
// of the tool it runs. One provider's event intake, installed as
// `intake:<provider>`, goes through the same transaction as a listener, and
// its job names the provider and never its signing secret.

import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { writeStateAtomic, writeTextAtomic } from '../engine/atomic-state.js';
import { EXECUTOR_ADAPTER_CAPABILITIES } from '../engine/executor-config.js';
import { PINNED_OPERATOR_ENV, resolveActor } from './actor.js';
import { approveDefinition, digestOf } from './approval.js';
import { readWorkflowWithDigest, workflowFilePath } from './chain.js';
import { translateCron, translateCronStarts } from './cron-translator.js';
import { BOT_ID_PATTERN, definitionPath, parseDefinition } from './definition.js';
import { METERED_KEYS } from './dispatch.js';
import { INTAKE_PROVIDERS } from './event-adapters.js';
import { DEFAULT_INTAKE_PORT, pollStartExpressions } from './event-intake.js';
import { CLICKUP_TEAM_ID_PATTERN } from './event-poll-clickup.js';
import { findOnPath, HOST_TOOLS } from './host-tools.js';
import { identityGuard, identityKey, PINNED_IDENTITY_ENV, shellIdentityGuard } from './identity.js';
import { buildBotLabel, buildDaemonLabel, buildDrainLabel, buildGatewayLabel, buildIntakeLabel, buildListenLabel, buildTunnelLabel, FACTORY_SUFFIX, GATEWAY_SUFFIX, identityFromSlug, identitySlug, LABEL_PREFIX, parseLabel, RESERVED_BOT_IDS } from './label.js';
import { renderBridgePlist } from './bridge.js';
import { FULL_ACCESS_ENV, pinnedFromPlist, QUICK_TUNNEL_WARNING, renderBotPlist, renderDaemonPlist, renderDrainPlist, renderFactoryPlist, renderGatewayPlist, renderIntakePlist, renderListenPlist, renderTunnelPlist, sameSchedule, scheduleFromPlist, SIGNAL_DAEMON_ADDRESS, stateHomeFromPlist, SMS_LISTEN_PORT, TEAMS_LISTEN_PORT, TUNNEL_NAME, TUNNEL_NAME_PATTERN, WEBPUSH_LISTEN_PORT, WHATSAPP_LISTEN_PORT } from './plist-render.js';
import { GATEWAY_PORT } from './gateway.js';
import { validatePosture } from './posture.js';
import { processStopping } from './process-stop.js';
import { IDENTITY_PATTERN, readRepoConfig } from './repo-config.js';
import { listClaimed, listInbox, queueFolders } from './request-queue.js';
import { checkStartsFloor, cronExpressions } from './routine.js';
import { resolveBotContext } from './run-context.js';
import { loadSkillReferences, loadSkills } from './skills.js';
import { schedulePeriodSeconds } from './slot-accounting.js';
import {
  agentLogFile,
  checkRunFolder,
  drainBackoffFile,
  ensureIdentityState,
  identityStatePaths,
  installFile,
  PINNED_STATE_ROOT_ENV,
  readHostResult,
  readRegisteredRoots,
  registerRoot,
  REQUEST_FOLDERS,
  sharedStatePaths,
  slotSnapshotFile,
  STATE_DIR_MODE,
  userStateRoot,
  workflowApprovalFile,
  writeStateFile,
} from './state-root.js';
import { readSwitch } from './switches.js';
import { parsePlistXml } from './systemd-render.js';
import { runSystemctl, SYSTEMD_DOMAIN, systemdSeams } from './systemd-seams.js';
import { SERVE_DOMAIN, serveConfigHome, serveSeams } from './serve-seams.js';

import type { Translation } from './cron-translator.js';
import type { BotDefinition } from './definition.js';
import type { PinnedJobValues, TunnelSpec } from './plist-render.js';
import type { ParsedLabel } from './label.js';
import type { RepoConfig, Result } from './repo-config.js';
import type { DrainInput, DrainReport } from './request-drain.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The id an install, enable or uninstall uses for the repository's queue-drain job. */
export const DRAIN_ID = RESERVED_BOT_IDS[0] as string;

/** The id an install, enable or uninstall uses for the repository's kept-alive credential gateway job. */
export const GATEWAY_ID = GATEWAY_SUFFIX;

/** The id an install, enable or uninstall uses for the repository's kept-alive executor bridge job. */
export const BRIDGE_ID = 'bridge';

/** The id an install, enable or uninstall uses for the repository's kept-alive software factory job. */
export const FACTORY_ID = FACTORY_SUFFIX;

/** The label parts of a bridge or factory job, kept beside the shared label parser so neither needs a label change. */
type SingleLabelParts = { kind: 'bridge'; identity: string } | { kind: 'factory'; identity: string };

type HubLabel = ParsedLabel | SingleLabelParts;

function buildSingleLabel(identity: string, id: SingleLabelParts['kind']): Result<string> {
  if (!IDENTITY_PATTERN.test(identity)) return { ok: false, reason: 'identity-invalid', detail: 'expected owner/name' };
  return { ok: true, value: `${LABEL_PREFIX}${identitySlug(identity)}.${id}` };
}

function parseSingleLabel(label: string): SingleLabelParts | null {
  if (!label.startsWith(LABEL_PREFIX)) return null;
  const parts = label.slice(LABEL_PREFIX.length).split('.');
  const kind = parts[1];
  if (parts.length !== 2 || (kind !== BRIDGE_ID && kind !== FACTORY_ID)) return null;
  const identity = identityFromSlug(parts[0] ?? '');
  return identity !== null && IDENTITY_PATTERN.test(identity) ? { kind: kind as SingleLabelParts['kind'], identity } : null;
}

function parseHubLabel(label: string): Result<HubLabel> {
  const single = parseSingleLabel(label);
  if (single !== null) return { ok: true, value: single };
  return parseLabel(label);
}

/** The prefix of the id an install, enable or uninstall uses for one channel listener's kept-alive job, as in `listen:telegram`. */
export const LISTEN_ID_PREFIX = 'listen:';

/** The prefix of the id an install, enable or uninstall uses for the Signal daemon's kept-alive job, as in `daemon:signal`. */
export const DAEMON_ID_PREFIX = 'daemon:';

/** The prefix of the id an install, enable or uninstall uses for a tunnel's kept-alive job, as in `tunnel:whatsapp` or `tunnel:intake`. */
export const TUNNEL_ID_PREFIX = 'tunnel:';

/** The id of the event intake's tunnel job, the public side GitHub and the other providers post their webhooks through. */
export const INTAKE_TUNNEL_ID = `${TUNNEL_ID_PREFIX}intake`;

/**
 * The named tunnel the intake's tunnel job runs when its install names none.
 * It is not the WhatsApp tunnel's name: two jobs running one named tunnel
 * would each take part of its traffic, and each job sends every request to
 * its own listener.
 */
export const INTAKE_TUNNEL_NAME = 'skilled-bots-intake';

/** The prefix of the id an install, enable or uninstall uses for one provider's event intake job, as in `intake:clickup`. */
export const INTAKE_ID_PREFIX = 'intake:';

/** The lowest port an installed intake job may bind, since a lower one needs a privilege the job does not hold. */
export const INTAKE_PORT_MIN = 1024;

/** The highest port an installed intake job may bind. */
export const INTAKE_PORT_MAX = 65535;

/**
 * The ports the hub's own service jobs bind, each with the job that holds it.
 * An intake job on one of them would leave whichever starts second restarting every minute.
 */
export const SERVICE_PORTS: ReadonlyArray<readonly [number, string]> = Object.freeze([
  [Number(SIGNAL_DAEMON_ADDRESS.slice(SIGNAL_DAEMON_ADDRESS.lastIndexOf(':') + 1)), 'the Signal daemon'],
  [WHATSAPP_LISTEN_PORT, 'the WhatsApp listener'],
  [SMS_LISTEN_PORT, 'the SMS listener'],
  [WEBPUSH_LISTEN_PORT, 'the web push page server'],
  [TEAMS_LISTEN_PORT, 'the Teams listener'],
  [GATEWAY_PORT, 'the credential gateway'],
] as const);

/** The same ports as a lookup. A list feeds it, so a duplicate port stays visible to a test instead of being folded into one key. */
const RESERVED_INTAKE_PORTS: ReadonlyMap<number, string> = new Map(SERVICE_PORTS);

/** The channel a `listen:<channel>` id names, or null for any other id. The listener label refuses a channel no listener job runs. */
export function listenChannel(botId: string): string | null {
  return botId.startsWith(LISTEN_ID_PREFIX) ? botId.slice(LISTEN_ID_PREFIX.length) : null;
}

/** The provider an `intake:<provider>` id names, or null for any other id. The intake label refuses a provider the intake does not serve. */
export function intakeProvider(botId: string): string | null {
  return botId.startsWith(INTAKE_ID_PREFIX) ? botId.slice(INTAKE_ID_PREFIX.length) : null;
}

/**
 * The kind of service job an id names, with the channel it serves, or null
 * for any other id. `daemon:x` names the Signal daemon's job and `tunnel:x`
 * a tunnel's, the WhatsApp channel's or the event intake's.
 */
export function serviceJob(botId: string): { kind: 'daemon' | 'tunnel'; channel: string } | null {
  if (botId.startsWith(DAEMON_ID_PREFIX)) return { kind: 'daemon', channel: botId.slice(DAEMON_ID_PREFIX.length) };
  if (botId.startsWith(TUNNEL_ID_PREFIX)) return { kind: 'tunnel', channel: botId.slice(TUNNEL_ID_PREFIX.length) };
  return null;
}

/** Which tunnel a tunnel job runs: a quick tunnel to the local listener or a named tunnel the operator created. */
export type { TunnelSpec } from './plist-render.js';

/**
 * Whether an id names a bot, rather than the drain job, a listener job, a
 * service job or an event intake job. This is the one rule for which installed
 * ids are bots, so a new job kind is added here and nowhere else.
 */
export function isBotId(botId: string): boolean {
  return botId !== DRAIN_ID && botId !== GATEWAY_ID && botId !== BRIDGE_ID && botId !== FACTORY_ID && listenChannel(botId) === null && serviceJob(botId) === null && intakeProvider(botId) === null;
}

/**
 * The install record key of an id. A listener, service or intake id's colon
 * becomes a dot, which no bot id may hold, so the key is a safe file name that
 * never names a bot.
 */
function recordKey(botId: string): string {
  const channel = listenChannel(botId);
  if (channel !== null) return `listen.${channel}`;
  const provider = intakeProvider(botId);
  if (provider !== null) return `intake.${provider}`;
  const service = serviceJob(botId);
  return service === null ? botId : `${service.kind}.${service.channel}`;
}

/** The id a parsed hub label stands for: a bot id, `drain`, `listen:<channel>`, `daemon:<channel>`, `tunnel:<channel>`, `intake:<provider>`, `bridge` or `factory`. */
function idOfLabel(parsed: HubLabel): string {
  if (parsed.kind === 'drain') return DRAIN_ID;
  if (parsed.kind === 'gateway') return GATEWAY_ID;
  // Both ids are their own kind word.
  if (parsed.kind === 'bridge' || parsed.kind === 'factory') return parsed.kind;
  if (parsed.kind === 'listen') return `${LISTEN_ID_PREFIX}${parsed.channel}`;
  if (parsed.kind === 'daemon') return `${DAEMON_ID_PREFIX}${parsed.channel}`;
  if (parsed.kind === 'tunnel') return `${TUNNEL_ID_PREFIX}${parsed.channel}`;
  if (parsed.kind === 'intake') return `${INTAKE_ID_PREFIX}${parsed.provider}`;
  return parsed.botId;
}

/** The label an id is installed under for one identity: a bot's first schedule, the drain job, a listener job, a service job or an event intake job. */
function labelFor(identity: string, botId: string): Result<string> {
  if (botId === DRAIN_ID) return buildDrainLabel(identity);
  if (botId === GATEWAY_ID) return buildGatewayLabel(identity);
  if (botId === BRIDGE_ID) return buildSingleLabel(identity, 'bridge');
  if (botId === FACTORY_ID) return buildSingleLabel(identity, 'factory');
  const channel = listenChannel(botId);
  if (channel !== null) return buildListenLabel(identity, channel);
  const provider = intakeProvider(botId);
  if (provider !== null) return buildIntakeLabel(identity, provider);
  const service = serviceJob(botId);
  if (service?.kind === 'daemon') return buildDaemonLabel(identity, service.channel);
  if (service?.kind === 'tunnel') return buildTunnelLabel(identity, service.channel);
  return buildBotLabel(identity, botId, 0);
}

/** Least seconds between two starts of the drain job. launchd's own default is 10. */
export const DRAIN_THROTTLE_SECONDS = 60;

/** Least seconds between two starts of a channel listener's job, so a listener that exits at once is relaunched at most once a minute. */
export const LISTEN_THROTTLE_SECONDS = 60;

/** Least seconds between two starts of a service job, so a Signal daemon or a WhatsApp tunnel that exits at once is relaunched at most once a minute. */
export const SERVICE_THROTTLE_SECONDS = 60;

/** A scheduled drain that stopped on a setup fault waits this long, doubling per fault, up to the cap. */
export const DRAIN_BACKOFF_BASE_SECONDS = 300;

/** The cap on the drain back-off window, in seconds. */
export const DRAIN_BACKOFF_MAX_SECONDS = 3_600;

/** The next fire time is never computed: no launchd surface reports it. */
export const NEXT_FIRE_UNKNOWN = 'UNKNOWN';

/** An install from a shell whose state root differs from the one the installed jobs use. */
export const STATE_HOME_CHANGED = 'state-home-changed';

/** An install from a checkout whose installed job carries a label built from an identity other than the one resolved now. */
export const IDENTITY_CHANGED = 'identity-changed';

/** An install whose job, under its own environment, would resolve another identity or state root than the installing shell. */
export const JOB_ENV_DIVERGES = 'job-env-diverges';

/** An install whose job environment would carry a metered provider key the operator did not choose. */
export const METERED_KEY_IN_UNIT = 'metered-key-in-unit';

/** An install whose scheduler environment could not be read, so a metered key in it could not be ruled out. */
export const SCHEDULER_ENV_UNREADABLE = 'scheduler-env-unreadable';

export { METERED_KEYS };

/** The PATH launchd gives a per-user job. */
export const LAUNCHD_PATH = '/usr/bin:/bin:/usr/sbin:/sbin';

/** The reason a transaction step failed after the preflight passed. */
export const INSTALL_STEP_FAILED = 'install-step-failed';

/** Where the hub's CLI sits under a repository root. */
const RUNNER_RELATIVE = join('.skilled', 'bin', 'bots.cjs');

/** Where the software factory's program sits under a Skilled tree. */
const FACTORY_RELATIVE = join('.skilled', 'skills', 'system-skilled-bots', 'scripts', 'factory.cjs');

/** The executors the factory's bots run on, which its job has to find. */
const FACTORY_EXECUTORS = ['cli-codex', 'cli-claude-code'] as const;

/** The runtime package the CLI loads, relative to the CLI's real folder. */
const RUNTIME_FROM_BIN = join('..', 'skills', 'system-skilled-bots', 'backend');

/** The definition checker, beside this runtime. */
const CHECKER_PATH = resolve(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs');

const OVERLAY_SETTING_FILE = '.skilled-overlays.json';
const DEFAULT_OVERLAY_FOLDER = 'skilled-overlays';
const OVERLAY_MANIFEST_FILE = 'overlay-manifest.json';

const COMMAND_TIMEOUT_MS = 30_000;
const CHECKER_TIMEOUT_MS = 120_000;
const PREFLIGHT_RUN_ID = 'install-preflight';

/** How `.skilled` reaches a repository: its own folder, a link to a Skilled checkout, or a vendored copy. */
export const SKILLED_KINDS = ['checkout', 'symlink', 'vendored'] as const;

/** One of the kinds `.skilled` reaches a repository as. */
export type SkilledKind = (typeof SKILLED_KINDS)[number];

/**
 * Why a job is held disabled. `first-install` and `definition` are holds the
 * installer set itself; `operator` is a kill switch set by `bots disable`.
 */
export type Hold = 'first-install' | 'definition' | 'operator';

/** The reasons the read-only check gives for a schedule that needs a reinstall. */
export const REINSTALL_REASONS = ['runner-missing', 'runner-retargeted', 'kind-changed', 'pin-changed', 'record-missing', 'identity-changed', 'state-root-changed', 'executor-missing', 'restart-rule-changed'] as const;

/** One of the reasons the read-only check gives for a schedule that needs a reinstall. */
export type ReinstallReason = (typeof REINSTALL_REASONS)[number];

/** One process call's outcome. */
export interface CommandResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Everything that reaches outside the process. Tests replace each with a
 * stub in a temp folder; the defaults are the real host.
 */
export interface InstallerSeams {
  /** The per-user agents folder. */
  agentsDir: string;
  /** The account's home from the user database: the HOME launchd gives a job. */
  accountHome: string;
  /** The launchd domain of the current user, such as `gui/501`. */
  domain: string;
  launchctl(args: string[]): CommandResult;
  plutil(args: string[]): CommandResult;
  /** Runs the definition checker over a checkout, or over one bot when a bot id is given. */
  checker(checkoutRoot: string, env: NodeJS.ProcessEnv, botId?: string): { exitCode: number; lines: string[] };
  /**
   * The variables the scheduler gives every job it starts beside the job file's own, or null when they
   * cannot be read. systemd's user manager hands its whole environment to every user unit. launchd hands
   * a job what `launchctl setenv` set, which has no listing, so the launchd seams read only the metered
   * key names. Values stay in memory and are never written.
   */
  schedulerEnvironment?(): Record<string, string> | null;
}

/** What `.skilled` resolves to in one repository. */
export interface SkilledTreeInfo {
  kind: SkilledKind;
  /** `<repo root>/.skilled/bin/bots.cjs`. */
  repoRunnerPath: string;
  /** The real path that resolves to. */
  repoRunnerRealPath: string;
  /** The folder that really holds `.skilled`. */
  treeRoot: string;
  /** The overlay manifest's `pin.commit`, for a vendored tree only. */
  pinCommit: string | null;
}

/** One install record per bot, one for the drain job, one per channel listener job, one per service job and one per event intake job. */
export interface InstallRecord {
  schemaVersion: 1;
  agent: 'bot' | 'drain' | 'gateway' | 'bridge' | 'factory' | 'listen' | 'daemon' | 'tunnel' | 'intake';
  botId: string;
  identity: string;
  labels: string[];
  plistPaths: string[];
  checkoutRoot: string;
  interpreter: string;
  /** The runner path written into the job file: the real path at install time. */
  plistRunnerPath: string;
  repoRunnerPath: string;
  repoRunnerRealPath: string;
  treeRoot: string;
  /** The Skilled tree passed to the runner, whose run root takes the run folders. */
  skilledTree: string;
  skilledKind: SkilledKind;
  pinCommit: string | null;
  /**
   * The bot's executor as the installing shell resolved it. launchd starts a job
   * with a bare PATH, so a scheduled fire finds its executor through this path;
   * null for the drain job, and the path is null when the shell could not resolve it.
   * Absent in records written before the field existed.
   */
  executor?: ExecutorPin | null;
  /**
   * The drain job's executors: every kind whose binary the installing shell
   * resolved, since the queue may hold a request for any enabled bot, and the
   * two the factory job needs. Absent on a bot's record.
   */
  executors?: ExecutorPin[];
  /** The tunnel a tunnel job runs. Absent on every other record. */
  tunnel?: TunnelSpec;
  /**
   * The port an intake job's listener binds, or the port the intake's tunnel
   * sends to. Absent on every other record, and an intake record written
   * before the field reads as DEFAULT_INTAKE_PORT.
   */
  port?: number;
  /** The ClickUp team an intake:clickup job polls. Absent on every other record and on an intake that polls nothing. */
  team?: string;
  /**
   * The bot's cron schedule, or null for a job that fires on no calendar.
   * `expressions` holds every cron start of the bot in start order, which the
   * job fires on merged. Absent on a record written before the field, which
   * then reads as the one `expression`.
   */
  schedule: { expression: string; expressions?: string[]; scheduleIndex: number } | null;
  hold: Hold | null;
  installedAt: string;
  enabledAt: string | null;
  /** The installing operator, the actor a scheduled run of this bot records. Absent in a record written before installs named anyone, which reads as null. */
  operator?: string | null;
  /** True only when the operator installed the bot with full access. Absent reads as false, so a declared danger-full-access is capped. */
  fullAccess?: boolean;
  /** True when the operator chose metered billing at install. Preserved on reinstall so the consent is not lost. */
  metered?: boolean;
  /** The SHA-256 hex of every skill body the definition names, read at install, keyed by skill name. A run whose body differs refuses skill-changed. Absent on the drain job and on a record written before the field. */
  skillDigests?: Record<string, string>;
}

/** An executor kind and the absolute path its binary resolved to at install. */
export interface ExecutorPin {
  kind: string;
  path: string | null;
}

/** One step of a transaction, as the report shows it. */
export interface StepRecord {
  step: string;
  status: number | null;
  detail: string | null;
}

/** The input an install, enable or uninstall takes. */
export interface InstallInput {
  checkoutRoot: string;
  /** The Skilled tree the job's runs use; never a linked worktree. */
  skilledTree: string;
  /** A bot id, `drain` for the repository's queue-drain job, `factory` for its software factory job, `listen:<channel>` for one channel listener's kept-alive job, `daemon:<channel>` for the Signal daemon's job, `tunnel:<channel>` for the WhatsApp tunnel's job or `intake:<provider>` for one provider's event intake job. */
  botId: string;
  env?: NodeJS.ProcessEnv;
  /** The interpreter written into the job; defaults to this process's own. */
  interpreter?: string;
  /** The absolute path of the host tool a daemon or tunnel job runs, resolved from the installing shell's PATH and pinned in the job. */
  toolPath?: string;
  /** Which tunnel a tunnel job runs. Required for tunnel:whatsapp; tunnel:intake defaults to the named INTAKE_TUNNEL_NAME. */
  tunnel?: TunnelSpec;
  /** The port an intake job's listener binds, or the one the intake's tunnel sends to, from bots schedule install <id> --port. */
  port?: number;
  /** The ClickUp team an intake:clickup job polls, from bots schedule install intake:clickup --team. */
  team?: string;
  /** The operator's full-access grant, from bots schedule install --full-access. The command line refuses it without a tty. */
  fullAccess?: boolean;
  /** The operator's choice of metered billing, from bots schedule install --metered, so a metered provider key may reach the job. */
  metered?: boolean;
  seams?: Partial<InstallerSeams>;
  now?: Date;
}

/** What an install reports: the labels, the steps, the record and the check. */
export interface InstallReport {
  botId: string;
  labels: string[];
  plistPaths: string[];
  hold: Hold | null;
  loaded: boolean;
  steps: StepRecord[];
  nextFire: typeof NEXT_FIRE_UNKNOWN;
  record: InstallRecord;
  check: InstallCheck;
  /** Set when only the full-access grant was recorded, for a bot whose trigger is not cron, so no job file was written. */
  recordedOnly?: { triggerKind: string };
  /** Lines the caller prints to stderr beside its own output. The install went ahead either way. */
  warnings: string[];
}

/** The check's verdict for one bot. */
export interface InstallCheck {
  botId: string;
  labels: string[];
  status: 'ok' | 'needs-reinstall';
  reasons: ReinstallReason[];
}

interface Preflight {
  agent: 'bot' | 'drain' | 'gateway' | 'bridge' | 'factory' | 'listen' | 'daemon' | 'tunnel' | 'intake';
  identity: string;
  stateRoot: string;
  /**
   * The XDG state home the job file carries: the state root's parent whenever
   * the config names no state root. A job started by launchd does not inherit
   * the shell's environment, so it carries this value to resolve the same root.
   */
  stateHome: string | null;
  config: RepoConfig;
  checkoutRoot: string;
  skilledTree: string;
  interpreter: string;
  tree: SkilledTreeInfo;
  definition: BotDefinition | null;
  /** The digest of the definition bytes the preflight vetted; null for the drain job. */
  definitionDigest: string | null;
  /** The digest of each skill body the definition names, read from the Skilled tree at install; null for the drain job. */
  skillDigests: Record<string, string> | null;
  translation: Translation | null;
  label: string;
}

// ───────────────────────────────────────────────────────────────────
// 2. SEAMS
// ───────────────────────────────────────────────────────────────────

function runCommand(file: string, args: string[]): CommandResult {
  const run = spawnSync(file, args, { encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS });
  return {
    status: run.error !== undefined ? null : run.status,
    stdout: typeof run.stdout === 'string' ? run.stdout : '',
    stderr: run.error !== undefined ? run.error.message : typeof run.stderr === 'string' ? run.stderr : '',
  };
}

export function runChecker(checkoutRoot: string, env: NodeJS.ProcessEnv, botId?: string): { exitCode: number; lines: string[] } {
  const args = botId === undefined ? [CHECKER_PATH, checkoutRoot] : [CHECKER_PATH, checkoutRoot, '--bot', botId];
  const run = spawnSync(process.execPath, args, { env, encoding: 'utf8', timeout: CHECKER_TIMEOUT_MS });
  const lines = (typeof run.stdout === 'string' ? run.stdout : '').split('\n').filter((line) => line !== '');
  return { exitCode: run.status ?? 2, lines };
}

/**
 * The account's home as the user database records it. launchd gives a job
 * this home, never a shell's `HOME`, which an operator or a harness can
 * override. With no user database entry the process's own home is the only
 * answer left.
 */
export function accountHome(): string {
  try {
    return userInfo().homedir;
  } catch {
    return homedir();
  }
}

/**
 * The real host. On macOS: the account's agents folder, the GUI domain, `/bin/launchctl` and
 * `/usr/bin/plutil`. On Linux the same seam answers through systemd user units, so every
 * transaction below stays one piece of code on both systems.
 */
export function defaultSeams(platform: NodeJS.Platform = process.platform): InstallerSeams {
  const home = accountHome();
  if (platform === 'linux') {
    // Only the explicit serve setting picks the file-backed form, so a host with systemd is never moved by a guess.
    if (process.env.SKILLED_BOTS_SCHEDULER === 'serve') {
      return { ...serveSeams({ accountHome: home, configHome: serveConfigHome({ accountHome: home }) }), checker: runChecker };
    }
    return { ...systemdSeams({ accountHome: home, configHome: join(home, '.config'), systemctl: runSystemctl }), checker: runChecker };
  }
  const uid = typeof process.getuid === 'function' ? process.getuid() : 0;
  return {
    agentsDir: join(home, 'Library', 'LaunchAgents'),
    accountHome: home,
    domain: `gui/${uid}`,
    launchctl: (args) => runCommand('/bin/launchctl', args),
    plutil: (args) => runCommand('/usr/bin/plutil', args),
    checker: runChecker,
    schedulerEnvironment: () => launchdEnvironment((args) => runCommand('/bin/launchctl', args)),
  };
}

/**
 * The metered key names launchd would hand a job, read with `launchctl getenv` one name at a
 * time, because launchd lists no environment of its own.
 *
 * @param launchctl - Runs `launchctl` with the given arguments.
 * @returns The keys set, or null when a read failed, so a failure never reads as no keys.
 */
export function launchdEnvironment(launchctl: (args: string[]) => CommandResult): Record<string, string> | null {
  const found: Record<string, string> = {};
  for (const name of METERED_KEYS) {
    const read = launchctl(['getenv', name]);
    if (read.status !== 0) return null;
    const value = read.stdout.trim();
    if (value !== '') found[name] = value;
  }
  return found;
}

function seamsFor(input: { seams?: Partial<InstallerSeams> }): InstallerSeams {
  const seams: InstallerSeams = { ...defaultSeams(), ...input.seams };
  // The environment read belongs to the scheduler the launchctl seam reaches, so a caller that
  // stands in for launchctl without one never has the real scheduler's environment read.
  if (input.seams?.launchctl !== undefined && input.seams.schedulerEnvironment === undefined) delete seams.schedulerEnvironment;
  return seams;
}

/**
 * The values a job file carries in its environment: the state home, whenever
 * the config names no state root, so a fired job never falls back to a home
 * the installing shell did not use. A config state root needs none.
 */
export function jobEnvironmentVariables(config: Pick<RepoConfig, 'stateRoot'>, stateRoot: string): Record<string, string> {
  // The state root is the state home plus the tool folder, so its parent is the resolved, absolute state home.
  return config.stateRoot === null ? { XDG_STATE_HOME: dirname(stateRoot) } : {};
}

/**
 * Exactly the environment launchd starts a job with: the bare PATH, the
 * account's home and the job file's own values. Nothing comes from the
 * invoking shell, so whatever resolves under it is what a fired job resolves.
 */
export function launchdJobEnv(input: { accountHome: string; environmentVariables?: Record<string, string> | null }): NodeJS.ProcessEnv {
  return { PATH: LAUNCHD_PATH, HOME: input.accountHome, ...(input.environmentVariables ?? {}) };
}

// ───────────────────────────────────────────────────────────────────
// 3. SKILLED TREE KIND
// ───────────────────────────────────────────────────────────────────

function isWithin(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel) && !rel.startsWith(`..${sep}`));
}

/** The overlay manifest of a vendored tree, found the way the overlay engine finds it. */
function overlayManifestPath(treeRoot: string): string {
  let folder = DEFAULT_OVERLAY_FOLDER;
  try {
    const setting = JSON.parse(readFileSync(join(treeRoot, OVERLAY_SETTING_FILE), 'utf8')) as { overlayDir?: unknown };
    if (typeof setting.overlayDir === 'string' && setting.overlayDir.trim() !== '') folder = setting.overlayDir;
  } catch {
    // No setting file, or one that does not read: the default folder applies, as it does for the engine.
  }
  return resolve(treeRoot, folder, OVERLAY_MANIFEST_FILE);
}

function readPinCommit(manifestPath: string): string | null {
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { pin?: { commit?: unknown } };
    return typeof manifest.pin?.commit === 'string' ? manifest.pin.commit : null;
  } catch {
    return null;
  }
}

/**
 * Decide how `.skilled` reaches a repository.
 *
 * The kind comes from where the runner's real path lands, not from `.skilled`
 * itself, so a merged link (a real `.skilled` folder whose entries are links)
 * reads as `symlink` like a whole link does. A runner inside the repository
 * is `vendored` when an overlay manifest is found, and `checkout` otherwise.
 *
 * @returns The kind and the paths it was decided from, or `runner-unresolved`.
 */
export function detectSkilledTree(checkoutRoot: string): Result<SkilledTreeInfo> {
  const repoRunnerPath = join(resolve(checkoutRoot), RUNNER_RELATIVE);
  let repoRunnerRealPath: string;
  let repoReal: string;
  try {
    repoRunnerRealPath = realpathSync(repoRunnerPath);
    repoReal = realpathSync(checkoutRoot);
  } catch {
    return { ok: false, reason: 'runner-unresolved', detail: `${repoRunnerPath} is missing; install Skilled in that checkout or link its .skilled folder, then run this again` };
  }
  const treeRoot = dirname(dirname(dirname(repoRunnerRealPath)));
  if (!isWithin(repoReal, repoRunnerRealPath)) {
    return { ok: true, value: { kind: 'symlink', repoRunnerPath, repoRunnerRealPath, treeRoot, pinCommit: null } };
  }
  const manifest = overlayManifestPath(treeRoot);
  if (existsSync(manifest)) {
    return { ok: true, value: { kind: 'vendored', repoRunnerPath, repoRunnerRealPath, treeRoot, pinCommit: readPinCommit(manifest) } };
  }
  return { ok: true, value: { kind: 'checkout', repoRunnerPath, repoRunnerRealPath, treeRoot, pinCommit: null } };
}

/**
 * Resolve the Skilled tree a verb uses: the flag, then the repository's
 * configured key, then the fallback the caller already resolves.
 *
 * @returns The resolved path and which of the three named it.
 */
export function resolveSkilledTree(input: { flag?: string | null; configured?: string | null; fallback: string }): { path: string; source: 'flag' | 'config' | 'default' } {
  const flag = input.flag?.trim() ?? '';
  if (flag !== '') return { path: resolve(flag), source: 'flag' };
  const configured = input.configured?.trim() ?? '';
  if (configured !== '') return { path: resolve(configured), source: 'config' };
  return { path: resolve(input.fallback), source: 'default' };
}

// ───────────────────────────────────────────────────────────────────
// 4. PREFLIGHT
// ───────────────────────────────────────────────────────────────────

/** Escape a literal for a regular expression, so a bot id never reads as a pattern. */
function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isExecutableFile(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * Check everything a scheduled fire will need, writing nothing outside the
 * user-level state root and nothing into the agents folder.
 *
 * Order: identity, runner and interpreter, the Skilled tree's run root, the
 * switches, the registered-roots file, then for a bot the checker, the
 * definition's schedule and its fifteen-minute floor, its label and its posture.
 *
 * @returns What the transaction needs, or a refusal naming the failed check.
 */
function preflight(input: InstallInput, seams: InstallerSeams): Result<Preflight> {
  const env = input.env ?? process.env;
  const checkoutRoot = resolve(input.checkoutRoot);
  const service = serviceJob(input.botId);
  const agent: Preflight['agent'] = input.botId === DRAIN_ID ? 'drain' : input.botId === GATEWAY_ID ? 'gateway' : input.botId === BRIDGE_ID ? 'bridge' : input.botId === FACTORY_ID ? 'factory' : listenChannel(input.botId) !== null ? 'listen' : intakeProvider(input.botId) !== null ? 'intake' : service !== null ? service.kind : 'bot';

  const config = readRepoConfig(checkoutRoot);
  if (!config.ok) return config;
  const shellIdentity = shellIdentityGuard({ checkoutRoot, config: config.value, env });
  if (!shellIdentity.ok) return shellIdentity;
  const identity = identityGuard(checkoutRoot, env);
  if (!identity.ok) return identity;

  const tree = detectSkilledTree(checkoutRoot);
  if (!tree.ok) return tree;
  const runtime = resolve(dirname(tree.value.repoRunnerRealPath), RUNTIME_FROM_BIN);
  if (!existsSync(join(runtime, 'node_modules', 'tsx', 'package.json'))) {
    return { ok: false, reason: 'runner-unresolved', detail: `${runtime} has no installed dependencies; run npm ci there` };
  }
  const interpreter = input.interpreter ?? process.execPath;
  if (!isAbsolute(interpreter) || !isExecutableFile(interpreter)) {
    return { ok: false, reason: 'interpreter-unresolved', detail: interpreter };
  }

  const stateRoot = userStateRoot(config.value, env);
  // A job installed under an identity the checkout no longer resolves keeps its own label, record and
  // switches; installing beside it would leave two jobs for one bot, one of them out of every verb's reach.
  const jobs = checkoutJobs(seams, checkoutRoot);
  const renamed = jobs.filter((job) => jobDrift(job, identity.value.identity, stateRoot) === 'identity-changed');
  if (renamed.length > 0) {
    const ids = [...new Set(renamed.map((job) => job.botId))].join(', ');
    return {
      ok: false,
      reason: IDENTITY_CHANGED,
      detail: `${renamed.map((job) => job.label).join(', ')} runs this checkout under an identity other than ${identity.value.identity}; run bots schedule uninstall for ${ids} first, then install again. Nothing changed`,
    };
  }
  // A reinstall from a shell with another state home would read no previous
  // record, skip the kill-switch guard and strand every switch, hold and lease
  // under the old root, so it is refused before anything is written. Adopting
  // the job's root silently is not done either: on a fresh install the shell
  // chooses it.
  // Like is compared with like: a shell resolving the checkout as it is now meets the job without its
  // pins, so a config edit since the install shows; a recheck under the job's pins keeps them.
  const pinned = pinsOf(env);
  const jobSide = jobEnv({ checkoutRoot, botId: input.botId, env, seams });
  // A root the shell pins alone reaches the job as well, so it counts on both sides; a job that already
  // stands on another root is caught by its own drift below.
  const rootPin = rootPinOf(env);
  const installedEnv = Object.keys(pinned).length > 0 ? jobSide : { ...withoutPins(jobSide), ...rootPin };
  const installedRoot = userStateRoot(config.value, installedEnv);
  if (installedRoot !== stateRoot) {
    const wanted = installedEnv.XDG_STATE_HOME?.trim() ? `XDG_STATE_HOME=${installedEnv.XDG_STATE_HOME}` : 'XDG_STATE_HOME unset';
    return {
      ok: false,
      reason: STATE_HOME_CHANGED,
      detail: `the installed jobs of this repository use the state root ${installedRoot}, and this shell resolves ${stateRoot}; run from a shell with ${wanted}, or run bots schedule uninstall for each installed job first. Nothing changed`,
    };
  }
  // A job written for another state root (a config stateRoot added after it, say) logs and watches
  // the old one, and its record, switches and queue stay there.
  const moved = jobs.find((job) => jobDrift(job, identity.value.identity, stateRoot) === 'state-root-changed');
  if (moved !== undefined) {
    return {
      ok: false,
      reason: STATE_HOME_CHANGED,
      detail: `${moved.label} was installed for another state root than ${stateRoot} (it logs to ${String(moved.job.StandardOutPath)}); run bots schedule uninstall ${moved.botId} first, then install again. Nothing changed`,
    };
  }
  // With no job installed yet, a switch set earlier under a default root this shell no longer
  // resolves would never reach the job: a pause stranded there is refused, not left behind.
  if (jobs.length === 0) {
    const stranded = strandedSwitches(seams, env, identity.value.identity, stateRoot);
    if (stranded !== null) {
      return {
        ok: false,
        reason: STATE_HOME_CHANGED,
        detail: `${stranded.root} holds switches for ${identity.value.identity} (${stranded.files.join(', ')}), and this shell resolves ${stateRoot}; clear them from a shell that resolves that root (bots resume or bots enable), or install from it. Nothing changed`,
      };
    }
  }
  // Outputs, not inputs, are compared: whatever the shell sets that the job will not see (a CI repository
  // name, another HOME, a git variable) shows up here as a different identity or state root.
  const environmentVariables = jobEnvironmentVariables(config.value, stateRoot);
  const builtEnv = launchdJobEnv({ accountHome: seams.accountHome, environmentVariables: { ...environmentVariables, ...rootPin, ...pinned } });
  const jobIdentity = identityGuard(checkoutRoot, builtEnv);
  const jobRoot = userStateRoot(config.value, builtEnv);
  if (!jobIdentity.ok || identityKey(jobIdentity.value.identity) !== identityKey(identity.value.identity) || jobRoot !== stateRoot) {
    const jobSide = jobIdentity.ok ? jobIdentity.value.identity : jobIdentity.reason;
    return {
      ok: false,
      reason: JOB_ENV_DIVERGES,
      detail: `this shell resolves (${identity.value.identity}, ${stateRoot}) and the scheduled job, under the scheduler's environment, would resolve (${jobSide}, ${jobRoot}); declare "identity" and/or "stateRoot" in bots/config.json so both resolve the same. Nothing changed`,
    };
  }
  // The factory finds its own state folder from the state home with the pinned root taken out, so its job
  // carries the state home even where the config names a state root.
  const stateHome = agent === 'factory' ? dirname(userStateRoot({ stateRoot: null }, { ...env, [PINNED_STATE_ROOT_ENV]: undefined })) : environmentVariables.XDG_STATE_HOME ?? null;
  const runFolder = checkRunFolder({ skilledTree: input.skilledTree, identity: identity.value.identity, runId: PREFLIGHT_RUN_ID });
  if (!runFolder.ok) {
    return { ok: false, reason: 'skilled-tree-refused', detail: `${runFolder.reason}: ${input.skilledTree}; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json` };
  }
  let skilledTree: string;
  try {
    skilledTree = realpathSync(input.skilledTree);
  } catch {
    return { ok: false, reason: 'skilled-tree-refused', detail: `skilled-tree-missing: ${input.skilledTree}; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json` };
  }

  try {
    const paths = ensureIdentityState(stateRoot, identity.value.identity);
    accessSync(paths.switches, constants.R_OK | constants.W_OK);
    if (agent === 'bot') {
      readSwitch(stateRoot, identity.value.identity, input.botId, 'disabled');
      readSwitch(stateRoot, identity.value.identity, input.botId, 'paused');
      readSwitch(stateRoot, identity.value.identity, input.botId, 'completed');
    }
  } catch (error: unknown) {
    return { ok: false, reason: 'switches-unreadable', detail: (error as NodeJS.ErrnoException | null)?.code ?? String(error) };
  }
  // The transaction registers this checkout only after the job file is in place and the scheduler
  // was told, so a registered-roots file that does not read is refused here, with nothing installed.
  try {
    readRegisteredRoots(stateRoot);
  } catch (error: unknown) {
    const detail = (error as NodeJS.ErrnoException | null)?.code ?? (error instanceof Error ? error.message : String(error));
    return { ok: false, reason: 'registered-roots-unreadable', detail: `${sharedStatePaths(stateRoot).registeredRoots}: ${detail}; repair or remove it. Nothing changed` };
  }

  const base = { agent, identity: identity.value.identity, stateRoot, stateHome, config: config.value, checkoutRoot, skilledTree, interpreter, tree: tree.value } as const;
  if (agent === 'drain') {
    const label = buildDrainLabel(identity.value.identity);
    if (!label.ok) return label;
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }
  if (agent === 'listen') {
    const label = buildListenLabel(identity.value.identity, listenChannel(input.botId) ?? '');
    if (!label.ok) return label;
    // Messages exists only on a Mac, so an iMessage listener is a launchd job and never a systemd unit.
    if (listenChannel(input.botId) === 'imessage' && (seams.domain === SYSTEMD_DOMAIN || seams.domain === SERVE_DOMAIN)) {
      return { ok: false, reason: 'listen-platform-refused', detail: 'listen:imessage runs only under launchd on a Mac signed in to Messages, never on a Linux host. Nothing changed' };
    }
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }
  if (agent === 'gateway') {
    const label = buildGatewayLabel(identity.value.identity);
    if (!label.ok) return label;
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }
  if (agent === 'bridge' || agent === 'factory') {
    const label = buildSingleLabel(identity.value.identity, agent);
    if (!label.ok) return label;
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }
  if (agent === 'intake') {
    const label = buildIntakeLabel(identity.value.identity, intakeProvider(input.botId) ?? '');
    if (!label.ok) return label;
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }
  // A service job has no definition either, so the label is all that is left to vet here.
  if (agent === 'daemon' || agent === 'tunnel') {
    const channel = service?.channel ?? '';
    const label = agent === 'daemon' ? buildDaemonLabel(identity.value.identity, channel) : buildTunnelLabel(identity.value.identity, channel);
    if (!label.ok) return label;
    return { ok: true, value: { ...base, definition: null, definitionDigest: null, skillDigests: null, translation: null, label: label.value } };
  }

  const checked = seams.checker(checkoutRoot, env);
  if (checked.exitCode !== 0) {
    const failures = checked.lines.filter((line) => line.startsWith('FAIL:'));
    // This bot's own floor line decides the refusal, so another bot's floor line in the same
    // checkout does not fold it into checker-failed.
    const floorName = 'FAIL: routine-floor-15-minutes: ';
    const ownFloor = `${floorName}bots/${input.botId}/BOT.md: `;
    const floorLine = failures.find((line) => line.startsWith(ownFloor));
    if (floorLine !== undefined) {
      return { ok: false, reason: 'routine-floor-15-minutes', detail: floorLine.slice(floorName.length) };
    }
    // One invariant on this bot's own definition, named either way the checker names the bot, is
    // the refusal, and every line it printed is the detail. Two or more invariants keep the joined list.
    const botId = escapeRegExp(input.botId);
    const ownPattern = new RegExp(`^FAIL: ([A-Za-z0-9][A-Za-z0-9_.-]*): (?:bots/${botId}/BOT\\.md|${botId}): `);
    const own = failures.filter((line) => ownPattern.test(line));
    const ids = [...new Set(own.map((line) => (ownPattern.exec(line) as RegExpExecArray)[1] as string))];
    if (ids.length === 1) {
      const reason = ids[0] as string;
      return { ok: false, reason, detail: own.map((line) => line.slice(`FAIL: ${reason}: `.length)).join('; ') };
    }
    return { ok: false, reason: 'checker-failed', detail: failures.join('; ') || `exit ${checked.exitCode}` };
  }
  let bytes: Buffer;
  try {
    bytes = readFileSync(definitionPath(checkoutRoot, input.botId));
  } catch {
    return { ok: false, reason: 'definition-malformed', detail: 'definition-unreadable' };
  }
  // The approval an install or enable writes names exactly the bytes vetted here.
  const definitionDigest = digestOf(bytes);
  const definition = parseDefinition(bytes.toString('utf8'));
  if (!definition.ok) return { ok: false, reason: 'definition-malformed', detail: definition.reason };
  if (definition.value.id !== input.botId) return { ok: false, reason: 'definition-malformed', detail: 'id-mismatch' };
  const trigger = definition.value.trigger;
  if (trigger.kind !== 'cron' && input.fullAccess !== true) {
    return { ok: false, reason: 'trigger-not-cron', detail: `${input.botId} has a ${trigger.kind} trigger; nothing to schedule` };
  }
  // A bot with no cron trigger has no job file to write, so the grant is the only thing an install
  // can record. Its label and posture are still vetted, because the grant is what a run reads.
  let translation: Translation | null = null;
  if (trigger.kind === 'cron') {
    // Every cron start of a routine fires this one job, so its schedule is the merged slots of all of them.
    const expressions = cronExpressions(definition.value.routine, trigger);
    const translated = expressions.length > 1 ? translateCronStarts(expressions) : translateCron(trigger.expression);
    if (!translated.ok) return { ok: false, reason: 'schedule-untranslatable', detail: translated.reason };
    translation = translated.value;
    // Refused here, before any job file is written, whether or not the bot carries a routine block.
    const floor = checkStartsFloor(expressions, schedulePeriodSeconds(translation, new Date()));
    if (!floor.ok) return { ok: false, reason: floor.reason, detail: `${botsFolder(input.checkoutRoot)}/${input.botId}/BOT.md: ${floor.detail ?? ''}` };
  }
  const label = buildBotLabel(identity.value.identity, input.botId, 0);
  if (!label.ok) return label;
  const posture = validatePosture(definition.value, config.value);
  if (!posture.ok) return { ok: false, reason: 'posture-refused', detail: `${posture.reason}${posture.detail !== undefined ? `: ${posture.detail}` : ''}` };

  // The digests come from the same tree a scheduled run reads, so the pin and the loaded bytes name one file.
  const skills = loadSkills({ skilledTree, names: definition.value.skills, pins: null });
  if (!skills.ok) return { ok: false, reason: skills.reason, detail: skills.detail };
  // A reference is pinned by the approval this install writes, so one that names no file is refused before it.
  const references = loadSkillReferences({ skilledTree, references: definition.value.skillReferences });
  if (!references.ok) return { ok: false, reason: references.reason, detail: references.detail };

  return { ok: true, value: { ...base, definition: definition.value, definitionDigest, skillDigests: Object.fromEntries(skills.value.map(({ name, digest }) => [name, digest])), translation, label: label.value } };
}

/** What the factory job's file needs beyond the shared preflight. */
interface FactoryJob {
  /** The real path of `factory.cjs` in the Skilled tree. */
  program: string;
  path: string;
  executors: ExecutorPin[];
}

/** `command -v` under a plain `/bin/sh`, so a shell alias or function never stands in for a file. Empty when nothing answers. */
function commandPath(name: string, env: NodeJS.ProcessEnv): string {
  const run = spawnSync('/bin/sh', ['-c', 'command -v "$1"', 'sh', name], { env, encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS });
  return run.status === 0 ? run.stdout.trim() : '';
}

// Text the shell takes literally: an escaped character or a quoted string.
const SHELL_LITERAL = String.raw`\\[^]|'[^']*'|"(?:\\[^]|[^"\\])*"`;
// An `&` or a `|` beside an angle bracket belongs to a redirect, as in `2>&1`, and ends no command.
const SHELL_SEPARATOR = new RegExp(String.raw`(${SHELL_LITERAL})|(?<![<>])[&|](?!>)|[;\n]`, 'g');
const SHELL_WORD = new RegExp(String.raw`(?:${SHELL_LITERAL}|[^\s\\'"])+`, 'g');
// An assignment, a reserved word or a bare parenthesis, which the shell reads before the program's own name.
const BEFORE_PROGRAM = /^(?:|[A-Za-z_][A-Za-z0-9_]*=[^]*|!|\{|if|elif|then|else|while|until|do)$/;

/** The programs a profile command starts, one for each part between `&&`, `||`, `;`, `|` and `&`, past any leading assignments, reserved words, quotes and subshell parentheses. */
function programsOf(command: string): string[] {
  const parts = command.replace(SHELL_SEPARATOR, (_mark, literal?: string) => literal ?? '\0').split('\0');
  return parts.flatMap((part) => {
    // A subshell can also open behind a reserved word, as in `! (`.
    const words = (part.match(SHELL_WORD) ?? []).map((text) => text.replace(/^\(+/, ''));
    const word = words.find((text) => !BEFORE_PROGRAM.test(text)) ?? '';
    const name = word.replace(/\)+$/, '').replace(/\\([^])|["']/g, '$1');
    return name === '' ? [] : [name];
  });
}

function realOrResolved(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/**
 * Resolve what the factory job runs and finds its tools through. The profile is
 * asked of the factory program itself, which owns its rules. Nothing the job
 * runs or looks through may lie in the clone or the factory's state folder,
 * because a bot can write there.
 *
 * @returns The job's program, PATH and executor pins, a refusal of the profile,
 *   `factory-program-missing`, `factory-check-failed`, `clone-job-installed`,
 *   `runtime-tree-writable` or `factory-tool-unresolved` naming the program.
 */
function resolveFactoryJob(pre: Preflight, env: NodeJS.ProcessEnv): Result<FactoryJob> {
  const script = join(pre.skilledTree, FACTORY_RELATIVE);
  if (!existsSync(script)) return { ok: false, reason: 'factory-program-missing', detail: `${script}; pass --skilled-tree <a tree that holds the factory>. Nothing changed` };
  const program = realpathSync(script);
  const checked = spawnSync(pre.interpreter, [program, 'check', '--repo', pre.checkoutRoot, '--json'], { env, cwd: pre.skilledTree, encoding: 'utf8', timeout: CHECKER_TIMEOUT_MS });
  let answer: { ok?: unknown; reason?: unknown; detail?: unknown; stateFolder?: unknown; profile?: { clone?: unknown; commands?: Record<string, unknown> } };
  try {
    answer = JSON.parse(checked.stdout) as typeof answer;
  } catch {
    answer = {};
  }
  if (answer.ok === false && typeof answer.reason === 'string') {
    return { ok: false, reason: answer.reason, ...(typeof answer.detail === 'string' ? { detail: answer.detail } : {}) };
  }
  const { stateFolder, profile } = answer;
  if (answer.ok !== true || typeof stateFolder !== 'string' || typeof profile?.clone !== 'string') {
    return { ok: false, reason: 'factory-check-failed', detail: `${program} check gave no profile (exit ${String(checked.status)}). Nothing changed` };
  }
  const writable = [realOrResolved(profile.clone), realOrResolved(stateFolder)];
  const isWritable = (path: string): boolean => writable.some((root) => isWithin(root, realOrResolved(path)));
  if (isWritable(pre.checkoutRoot)) {
    return { ok: false, reason: 'clone-job-installed', detail: `${pre.checkoutRoot} is the factory's own clone or lies in its state folder; install from your checkout. Nothing changed` };
  }
  if (isWritable(program)) {
    return { ok: false, reason: 'runtime-tree-writable', detail: `${program} lies where a bot can write; pass --skilled-tree <a tree no bot writes>. Nothing changed` };
  }

  const missing = (name: string): Result<never> => ({ ok: false, reason: 'factory-tool-unresolved', detail: `${name} is not found on this shell's PATH; install it or run this from a shell that finds it. Nothing changed` });
  const programs: string[] = [];
  const executors: ExecutorPin[] = [];
  for (const kind of FACTORY_EXECUTORS) {
    const pin = pinExecutor(kind, env);
    if (pin === null || pin.path === null) return missing(EXECUTOR_ADAPTER_CAPABILITIES[kind].binary as string);
    executors.push(pin);
    programs.push(pin.path);
  }
  programs.push(pre.interpreter);
  const commands = Object.values(profile.commands ?? {}).filter((command) => typeof command === 'string');
  for (const name of commands.flatMap(programsOf)) {
    // A script named by a relative path comes with the clone, so no PATH entry finds it.
    if (name.includes('/') && !isAbsolute(name)) continue;
    const found = isAbsolute(name) ? (isExecutableFile(name) ? name : '') : commandPath(name, env);
    if (found === '' || (found.includes('/') && !isAbsolute(found))) return missing(name);
    // A shell builtin answers with its bare name and needs no folder.
    if (isAbsolute(found)) programs.push(found);
  }
  // The program is checked beside its folder, because a link in a safe folder can lead to a file in the clone.
  const planted = programs.find((path) => dirname(path).includes(':') || isWritable(dirname(path)) || isWritable(path));
  if (planted !== undefined) {
    return { ok: false, reason: 'runtime-tree-writable', detail: `${planted} cannot be found through the job's PATH, since a bot can write it or its folder, or the folder's name holds a colon. Nothing changed` };
  }
  const folders = programs.map((path) => dirname(path));
  return { ok: true, value: { program, path: [...new Set([...folders, ...LAUNCHD_PATH.split(':')])].join(':'), executors } };
}

// ───────────────────────────────────────────────────────────────────
// 5. SCHEDULER READS
// ───────────────────────────────────────────────────────────────────

/**
 * The labels the scheduler's disabled list holds, from `print-disabled`.
 * Its output is not an API, so both spellings seen across releases are read
 * and any other line is ignored.
 */
export function parseDisabledList(stdout: string): Map<string, boolean> {
  const states = new Map<string, boolean>();
  for (const match of stdout.matchAll(/^\s*"([^"]+)"\s*=>\s*(true|false|disabled|enabled)\s*$/gm)) {
    states.set(match[1] as string, match[2] === 'true' || match[2] === 'disabled');
  }
  return states;
}

function disabledLabels(seams: InstallerSeams): Result<Map<string, boolean>> {
  const listed = seams.launchctl(['print-disabled', seams.domain]);
  if (listed.status !== 0) return { ok: false, reason: INSTALL_STEP_FAILED, detail: `print-disabled exited ${String(listed.status)}: nothing changed` };
  return { ok: true, value: parseDisabledList(listed.stdout) };
}

function isLoaded(seams: InstallerSeams, label: string): boolean {
  return seams.launchctl(['print', `${seams.domain}/${label}`]).status === 0;
}

/** A job file's JSON form, through plutil; null when it does not read. */
function readJobFile(seams: InstallerSeams, path: string): Record<string, unknown> | null {
  const converted = seams.plutil(['-convert', 'json', '-o', '-', path]);
  if (converted.status !== 0) return null;
  try {
    return JSON.parse(converted.stdout) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function plistPathFor(seams: InstallerSeams, label: string): string {
  return join(seams.agentsDir, `${label}.plist`);
}

/** Whether every job file an install record names is still there. A file deleted by hand leaves its record behind. */
export function hasJobFiles(record: Pick<InstallRecord, 'labels'>, input: { seams?: Partial<InstallerSeams> }): boolean {
  const seams = seamsFor(input);
  return record.labels.every((label) => existsSync(plistPathFor(seams, label)));
}

/** Whether the scheduler holds every job an install record names. A load it refused leaves the record and the file behind. */
export function areJobsLoaded(record: Pick<InstallRecord, 'labels'>, input: { seams?: Partial<InstallerSeams> }): boolean {
  const seams = seamsFor(input);
  return record.labels.every((label) => isLoaded(seams, label));
}

/**
 * The port an installed intake job of this identity binds, as its record holds
 * it, or null when none installed with one.
 *
 * A host answers every provider on one port, so the tunnel that forwards to the
 * intake needs the port any of them took. The tunnel's own record is not read
 * here: it holds a copy of this answer.
 */
function installedIntakePort(stateRoot: string, identity: string): number | null {
  for (const provider of INTAKE_PROVIDERS) {
    const port = readInstallRecord(stateRoot, identity, `${INTAKE_ID_PREFIX}${provider}`)?.port;
    if (typeof port === 'number') return port;
  }
  return null;
}

/**
 * The port an intake job binds and the intake tunnel forwards to: the typed
 * one, else the record the job's own id holds, else for the tunnel the port an
 * installed intake took, else the default.
 *
 * A record holds data, so a port read from one is checked like a typed one. A
 * service job's port is refused for both jobs, because an intake on one would
 * restart beside that service and a tunnel pointed at one would publish it.
 *
 * @param input - The install's state root, identity and id, and the typed port.
 * @returns The port, `intake-port-invalid` outside 1024 to 65535, or
 *   `intake-port-taken` for a port one of the hub's service jobs binds.
 */
export function resolveIntakePort(input: { stateRoot: string; identity: string; botId: string; port?: number }): Result<number> {
  const recorded = readInstallRecord(input.stateRoot, input.identity, input.botId)?.port;
  const own = typeof recorded === 'number' ? recorded : null;
  const forwarded = input.botId === INTAKE_TUNNEL_ID ? installedIntakePort(input.stateRoot, input.identity) : null;
  const port = input.port ?? own ?? forwarded ?? DEFAULT_INTAKE_PORT;
  if (!Number.isInteger(port) || port < INTAKE_PORT_MIN || port > INTAKE_PORT_MAX) {
    return { ok: false, reason: 'intake-port-invalid', detail: `expected a whole number from ${INTAKE_PORT_MIN} to ${INTAKE_PORT_MAX}, got ${port}; nothing changed` };
  }
  const reserved = RESERVED_INTAKE_PORTS.get(port);
  if (reserved !== undefined) {
    return { ok: false, reason: 'intake-port-taken', detail: `port ${port} is held by ${reserved}; pick another with --port; nothing changed` };
  }
  return { ok: true, value: port };
}

/** Read one install record; null when there is none or it does not read. */
export function readInstallRecord(stateRoot: string, identity: string, botId: string): InstallRecord | null {
  try {
    const parsed = JSON.parse(readFileSync(installFile(stateRoot, identity, recordKey(botId)), 'utf8')) as InstallRecord;
    if (parsed.schemaVersion !== 1) return null;
    // The record is plain JSON on disk, and its labels name the job files that enable bootstraps and
    // uninstall deletes, so a label that is not a hub label would reach outside the agents folder.
    return Array.isArray(parsed.labels) && parsed.labels.every((label) => typeof label === 'string' && parseHubLabel(label).ok) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * The id of another installed intake job in this state root that binds the
 * port, as `<identity> <id>`, or null when no other job holds it.
 *
 * Every identity is read, because two repositories under one state root share
 * the machine's ports. A record that does not read is skipped.
 */
function intakePortHolder(stateRoot: string, identity: string, botId: string, port: number): string | null {
  let identities: string[];
  try {
    identities = readdirSync(stateRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return null;
  }
  for (const name of identities) {
    const installs = join(stateRoot, name, 'installs');
    let files: string[];
    try {
      files = readdirSync(installs);
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.startsWith('intake.') || !file.endsWith('.json')) continue;
      let record: InstallRecord | null;
      try {
        record = JSON.parse(readFileSync(join(installs, file), 'utf8')) as InstallRecord | null;
      } catch {
        continue;
      }
      if (record === null || typeof record !== 'object' || record.agent !== 'intake' || typeof record.botId !== 'string' || typeof record.identity !== 'string') continue;
      if (identityKey(record.identity) === identityKey(identity) && record.botId === botId) continue;
      const held = typeof record.port === 'number' ? record.port : DEFAULT_INTAKE_PORT;
      if (held === port) return `${record.identity} ${record.botId}`;
    }
  }
  return null;
}

/** The checkout a job file runs against: its `--repo` argument. */
function jobRepo(job: Record<string, unknown> | null): string | null {
  const args = Array.isArray(job?.ProgramArguments) ? (job.ProgramArguments as unknown[]) : [];
  const at = args.indexOf('--repo');
  return at >= 0 && typeof args[at + 1] === 'string' ? (args[at + 1] as string) : null;
}

/**
 * The checkout one installed hub job runs against, read from its job file's
 * `--repo`. A reader that shows installed jobs takes the path from here
 * rather than from the label, which is built from an identity that can drift.
 *
 * @returns The `--repo` path, or null when the job file is absent or does not read.
 */
export function jobCheckout(label: string, seams?: Partial<InstallerSeams>): string | null {
  const resolved = seamsFor({ seams });
  return jobRepo(readJobFile(resolved, plistPathFor(resolved, label)));
}

/** One hub job file in the agents folder that runs against a given checkout. */
interface CheckoutJob {
  label: string;
  plistPath: string;
  job: Record<string, unknown>;
  parsed: HubLabel;
  /** The bot id, `drain` for the queue-drain job, `listen:<channel>` for a listener job or a service job's own id. */
  botId: string;
}

/**
 * Every hub job file whose `--repo` is this checkout, under any identity.
 *
 * A label is built from the identity, which can change under an installed job
 * (an origin renamed, an identity declared later), so looking a job up by the
 * label built now would miss the one already installed. The checkout a job
 * runs against is written into its file and does not drift, so jobs are found
 * by that, compared by real path.
 */
function checkoutJobs(seams: InstallerSeams, checkoutRoot: string): CheckoutJob[] {
  let checkoutReal: string;
  try {
    checkoutReal = realpathSync(checkoutRoot);
  } catch {
    return [];
  }
  const jobs: CheckoutJob[] = [];
  for (const label of hubJobLabels(seams.agentsDir)) {
    const parsed = parseHubLabel(label);
    if (!parsed.ok) continue;
    const plistPath = plistPathFor(seams, label);
    const job = readJobFile(seams, plistPath);
    const repo = jobRepo(job);
    if (job === null || repo === null) continue;
    try {
      if (realpathSync(repo) !== checkoutReal) continue;
    } catch {
      continue;
    }
    const botId = idOfLabel(parsed.value);
    jobs.push({ label, plistPath, job, parsed: parsed.value, botId });
  }
  return jobs;
}

/**
 * The environment a job file gives its fires that bears on resolution: the
 * state home and the pinned state root, identity, operator and full-access
 * grant it carries, under launchd's own. A schedule's fire marker is left
 * out, so a verb resolving under this environment is never taken for a
 * scheduled fire.
 */
function jobFileEnv(seams: InstallerSeams, job: Record<string, unknown>): NodeJS.ProcessEnv {
  const stateHome = stateHomeFromPlist(job);
  const pinned = pinnedFromPlist(job);
  return launchdJobEnv({
    accountHome: seams.accountHome,
    environmentVariables: {
      ...(stateHome === null ? {} : { XDG_STATE_HOME: stateHome }),
      ...(pinned === null ? {} : { [PINNED_STATE_ROOT_ENV]: pinned.stateRoot, [PINNED_IDENTITY_ENV]: pinned.identity }),
      ...(pinned === null || typeof pinned.operator !== 'string' ? {} : { [PINNED_OPERATOR_ENV]: pinned.operator }),
      ...(pinned === null || pinned.fullAccess !== true ? {} : { [FULL_ACCESS_ENV]: '1' }),
    },
  });
}

/**
 * The pinned values an environment carries, as job environment entries: the
 * state root and identity, plus the operator and the full-access grant when
 * it carries them. Empty unless it carries both the state root and the
 * identity, since a job pins those two together.
 */
function pinsOf(env: NodeJS.ProcessEnv): Record<string, string> {
  const stateRoot = env[PINNED_STATE_ROOT_ENV];
  const identity = env[PINNED_IDENTITY_ENV];
  if (stateRoot === undefined || identity === undefined) return {};
  const operator = env[PINNED_OPERATOR_ENV];
  const fullAccess = env[FULL_ACCESS_ENV];
  return {
    [PINNED_STATE_ROOT_ENV]: stateRoot,
    [PINNED_IDENTITY_ENV]: identity,
    ...(operator === undefined ? {} : { [PINNED_OPERATOR_ENV]: operator }),
    ...(fullAccess === undefined ? {} : { [FULL_ACCESS_ENV]: fullAccess }),
  };
}

/** The state root a shell pins by absolute path, with or without an identity beside it, as a job environment entry. */
function rootPinOf(env: NodeJS.ProcessEnv): Record<string, string> {
  const root = env[PINNED_STATE_ROOT_ENV]?.trim();
  return root !== undefined && root !== '' && isAbsolute(root) ? { [PINNED_STATE_ROOT_ENV]: root } : {};
}

/**
 * An environment with its pinned values taken out: what the checkout itself
 * resolves now. A check that looks for a job grown stale against the
 * checkout compares under this, since under the pins the job always agrees.
 */
function withoutPins(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const { [PINNED_STATE_ROOT_ENV]: _root, [PINNED_IDENTITY_ENV]: _identity, [PINNED_OPERATOR_ENV]: _operator, [FULL_ACCESS_ENV]: _fullAccess, ...rest } = env;
  return rest;
}

/** The state root a job file resolves when it fires, under launchd's environment. */
function jobStateRoot(seams: InstallerSeams, config: RepoConfig, job: Record<string, unknown>): string {
  return userStateRoot(config, jobFileEnv(seams, job));
}

/**
 * The environment every verb resolves identity and the state root under: the
 * one launchd gives this repository's job, built by `launchdJobEnv` and never
 * the shell's with a key patched. A switch, a record lookup, a request or a
 * stop resolved under the shell could land where the job never looks.
 *
 * The installed jobs are the ones whose `--repo` is this checkout, found
 * under any identity. The named job's own file is read first, then any other
 * job of the checkout: the installer refuses a second state home for one
 * checkout, so they agree. A job file that pins the state root and identity
 * gives both, whatever the checkout's config now says, so a verb lands where
 * the fired job looks even after a run edited that config. With no readable
 * job file, the state home pinned
 * is the one an install from this shell would write, so a verb before any
 * install and the job installed after it agree. A config state root needs no
 * value at all.
 */
export function jobEnv(input: { checkoutRoot: string; botId?: string; env?: NodeJS.ProcessEnv; seams?: Partial<InstallerSeams> }): NodeJS.ProcessEnv {
  const env = input.env ?? process.env;
  const seams = seamsFor(input);
  const jobs = checkoutJobs(seams, input.checkoutRoot);
  const found = jobs.find((job) => job.botId === input.botId) ?? jobs[0];
  // A job that pins its state root and identity answers for both before the checkout's config can.
  if (found !== undefined && pinnedFromPlist(found.job) !== null) return jobFileEnv(seams, found.job);
  const bare = launchdJobEnv({ accountHome: seams.accountHome });
  const config = readRepoConfig(input.checkoutRoot);
  if (!config.ok || config.value.stateRoot !== null) return bare;
  if (found !== undefined) return jobFileEnv(seams, found.job);
  // A shell that pins the state root by absolute path has that pin written into the job an install from it
  // writes, and the state home beside it names another root, so the fallback carries the pin too.
  return launchdJobEnv({ accountHome: seams.accountHome, environmentVariables: { ...jobEnvironmentVariables(config.value, userStateRoot(config.value, env)), ...rootPinOf(env) } });
}

/**
 * Why a job of this checkout no longer matches the identity and state root
 * resolved now: its label names another identity, or its log or watched
 * folder sits under another state root. A listener job still kept alive after
 * any exit predates the restart rule that leaves a rejected credential's exit
 * 0 stopped, so it is told to reinstall too. Null when it matches.
 */
function jobDrift(job: CheckoutJob, identity: string, stateRoot: string): 'identity-changed' | 'state-root-changed' | 'restart-rule-changed' | null {
  if (identityKey(job.parsed.identity) !== identityKey(identity)) return 'identity-changed';
  if (job.job.StandardOutPath !== agentLogFile(stateRoot, identity, job.label)) return 'state-root-changed';
  if (job.parsed.kind === 'drain') {
    const watched = Array.isArray(job.job.QueueDirectories) ? (job.job.QueueDirectories as unknown[]) : [];
    if (watched.length !== 1 || watched[0] !== identityStatePaths(stateRoot, identity).requests.inbox) return 'state-root-changed';
  }
  if (job.parsed.kind === 'listen' && job.job.KeepAlive === true) return 'restart-rule-changed';
  return null;
}

/**
 * Switch files of an identity under a default state root other than the one
 * resolved now: the account home's and the shell home's, the roots a verb run
 * before any install with no state home set would have used. A root named only
 * by an earlier shell's state home cannot be found and is not searched.
 */
function strandedSwitches(seams: InstallerSeams, env: NodeJS.ProcessEnv, identity: string, stateRoot: string): { root: string; files: string[] } | null {
  const defaults = new Set([userStateRoot({ stateRoot: null }, { HOME: seams.accountHome }), userStateRoot({ stateRoot: null }, { HOME: env.HOME })]);
  for (const root of defaults) {
    if (root === stateRoot) continue;
    const folder = identityStatePaths(root, identity).switches;
    let files: string[];
    try {
      files = readdirSync(folder).filter((name) => name.endsWith('.json')).sort();
    } catch {
      continue;
    }
    if (files.length > 0) return { root, files };
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────
// 6. INSTALL TRANSACTION
// ───────────────────────────────────────────────────────────────────

function stepFailed(steps: StepRecord[], step: string, result: CommandResult, state: string): Result<never> {
  steps.push({ step, status: result.status, detail: result.stderr.trim() || null });
  return { ok: false, reason: INSTALL_STEP_FAILED, detail: `${step} exited ${String(result.status)}: ${state}` };
}

/** The checkout another clone of this identity installed the job from, when that clone still exists and is registered. */
function holdingClone(seams: InstallerSeams, plistPath: string, checkoutRoot: string, stateRoot: string, identity: string): string | null {
  if (!existsSync(plistPath)) return null;
  const other = jobRepo(readJobFile(seams, plistPath));
  if (other === null || !existsSync(other)) return null;
  const otherReal = realpathSync(other);
  if (otherReal === realpathSync(checkoutRoot)) return null;
  const registered = readRegisteredRoots(stateRoot)[identityKey(identity)] ?? [];
  return registered.includes(otherReal) ? otherReal : null;
}

/**
 * The metered provider keys a job would start with: the ones its rendered file
 * sets and the ones the scheduler hands every job. Only names are compared.
 *
 * @param rendered - The job document as the renderer wrote it.
 * @param scheduler - The scheduler's own environment, empty when it offers none.
 * @returns The metered key names, sorted, empty when the job would carry none.
 */
export function meteredKeysInJob(rendered: string, scheduler: Record<string, string>): string[] {
  const names = new Set<string>(Object.keys(scheduler));
  const parsed = parsePlistXml(rendered);
  const environment = parsed.ok ? parsed.value.EnvironmentVariables : null;
  if (environment !== null && typeof environment === 'object' && !Array.isArray(environment)) {
    for (const name of Object.keys(environment)) names.add(name);
  }
  return METERED_KEYS.filter((key) => names.has(key)).sort();
}

/**
 * Install or reinstall one bot's schedule, the repository's drain job, one channel listener's kept-alive job or one service job.
 *
 * A refusal before the move leaves the agents folder exactly as it was. A
 * first install is held disabled and nothing fires until `bots enable`. A
 * reinstall keeps the previous hold, and stops on a kill switch.
 *
 * A service job with no tool path takes the one on PATH, and a tunnel with no
 * spec keeps the kind its last install recorded.
 *
 * A job that runs bots and would start with a metered provider key is
 * refused `metered-key-in-unit` unless the install says `metered`, and a
 * scheduler whose environment cannot be read is refused
 * `scheduler-env-unreadable` the same way.
 *
 * @returns The report, a preflight refusal, `intake-poll-team-invalid`,
 *   `metered-key-in-unit`, `scheduler-env-unreadable`, `label-kill-switch`, `label-held-by-clone`, or
 *   `install-step-failed` naming the step and the state it left.
 */
export function installSchedule(input: InstallInput): Result<InstallReport> {
  const seams = seamsFor(input);
  const now = input.now ?? new Date();
  const checked = preflight(input, seams);
  if (!checked.ok) return checked;
  const pre = checked.value;
  const previousRecord = readInstallRecord(pre.stateRoot, pre.identity, input.botId);
  // Only the operator's flag grants metered billing; redeploy carries a recorded consent forward by passing it.
  const meteredConsent = input.metered === true;
  // Both service jobs run a host tool the job file pins by absolute path: launchd starts a job with
  // a bare PATH, so a bare name would resolve another version, or nothing at all. A verb that names
  // no path pins the tool the installing shell finds, and a tunnel that names no spec keeps the kind
  // its last install recorded, so a plain reinstall changes neither.
  const service = serviceJob(input.botId);
  let toolPath = input.toolPath;
  let tunnel = input.tunnel;
  if (pre.agent === 'daemon' || pre.agent === 'tunnel') {
    const tool = HOST_TOOLS[pre.agent === 'daemon' ? 'signal-cli' : 'cloudflared'].name;
    toolPath = input.toolPath ?? findOnPath(tool, input.env ?? process.env) ?? undefined;
    if (typeof toolPath !== 'string' || !isAbsolute(toolPath) || !isExecutableFile(toolPath)) {
      const channel = service?.channel ?? '';
      // The intake has no channel setup, so its refusal names the tool itself.
      const fix = input.botId === INTAKE_TUNNEL_ID ? 'install cloudflared' : `run bots setup channel ${channel}`;
      return {
        ok: false,
        reason: 'tool-path-invalid',
        detail: `${input.botId} needs its host tool on PATH or an absolute path to it: ${fix}; nothing changed`,
      };
    }
  }
  const intakeTunnel = input.botId === INTAKE_TUNNEL_ID;
  if (pre.agent === 'tunnel') {
    // The spec can arrive from a caller that read a record, so it is checked as data rather than trusted.
    const recorded = readInstallRecord(pre.stateRoot, pre.identity, input.botId)?.tunnel;
    tunnel = input.tunnel ?? recorded ?? (intakeTunnel ? { kind: 'named', name: INTAKE_TUNNEL_NAME } : undefined);
    const spec = tunnel as { kind: string; name?: unknown } | undefined;
    const namedName = spec !== undefined && spec.kind === 'named' && typeof spec.name === 'string' ? spec.name : null;
    const named = namedName !== null && TUNNEL_NAME_PATTERN.test(namedName);
    // A quick tunnel answers on a new hostname at every start, and a provider's webhook URL cannot follow it.
    if (intakeTunnel && !named) return { ok: false, reason: 'tunnel-kind-invalid', detail: 'tunnel:intake runs a named tunnel, because a quick tunnel gets a new hostname on every start and breaks the webhook URL; nothing changed' };
    // Two connectors of one named tunnel each take part of its traffic and send it to their own listener, so the intake never shares the WhatsApp tunnel.
    if (intakeTunnel && namedName === TUNNEL_NAME) return { ok: false, reason: 'tunnel-kind-invalid', detail: `${TUNNEL_NAME} is the WhatsApp tunnel, and two jobs on one named tunnel would each take part of its traffic; run this again with --tunnel named, which runs ${INTAKE_TUNNEL_NAME}; nothing changed` };
    const valid = named || spec?.kind === 'quick';
    if (!valid) return { ok: false, reason: 'tunnel-kind-invalid', detail: 'expected a quick tunnel or a named tunnel with a valid name: run bots setup channel whatsapp first; nothing changed' };
  }
  if (input.port !== undefined && pre.agent !== 'intake' && !intakeTunnel) return { ok: false, reason: 'intake-port-invalid', detail: 'only an intake:<provider> id or tunnel:intake takes a port; nothing changed' };
  // The intake job and the tunnel that forwards to it take their port from one resolution, so the
  // tunnel cannot name a port the intake never binds.
  let port: number | undefined;
  if (pre.agent === 'intake' || intakeTunnel) {
    const resolved = resolveIntakePort({ stateRoot: pre.stateRoot, identity: pre.identity, botId: input.botId, port: input.port });
    if (!resolved.ok) return resolved;
    port = resolved.value;
    // Two intake jobs on one port would leave the second restarting every minute, so the clash is refused before anything is written.
    const holder = intakeTunnel ? null : intakePortHolder(pre.stateRoot, pre.identity, input.botId, port);
    if (holder !== null) return { ok: false, reason: 'intake-port-taken', detail: `port ${port} is held by ${holder}; pick another with --port; nothing changed` };
  }
  if (input.team !== undefined && input.botId !== `${INTAKE_ID_PREFIX}clickup`) {
    return { ok: false, reason: 'intake-poll-team-invalid', detail: 'only intake:clickup takes a team; nothing changed' };
  }
  // A plain reinstall keeps the team the last install recorded, as it keeps the port.
  let team: string | undefined;
  if (input.botId === `${INTAKE_ID_PREFIX}clickup`) {
    team = input.team ?? readInstallRecord(pre.stateRoot, pre.identity, input.botId)?.team;
    // A recorded team is data, so it is checked like a typed one: only digits may reach the job's argument vector.
    if (team !== undefined && (typeof team !== 'string' || !CLICKUP_TEAM_ID_PATTERN.test(team))) {
      return { ok: false, reason: 'intake-poll-team-invalid', detail: 'expected a ClickUp team id of 1 to 20 digits; nothing changed' };
    }
    if (team === undefined && pollStartExpressions(pre.checkoutRoot, 'clickup').length > 0) {
      return { ok: false, reason: 'intake-poll-team-invalid', detail: 'a bot holds a cron start beside its clickup event start, so the intake needs --team <id> to poll; nothing changed' };
    }
  }
  // A bot whose trigger is not cron has no job file to write, so an install with the full-access
  // grant records the grant and stops: nothing is rendered, linted, moved or handed to the scheduler.
  if (pre.agent === 'bot' && pre.translation === null) {
    const installer = resolveActor({ env: input.env ?? process.env, scheduled: false });
    const operator = installer.ok ? installer.value : null;
    registerRoot(pre.stateRoot, pre.identity, pre.checkoutRoot);
    const record: InstallRecord = {
      schemaVersion: 1,
      agent: 'bot',
      botId: input.botId,
      identity: pre.identity,
      labels: [],
      plistPaths: [],
      checkoutRoot: realpathSync(pre.checkoutRoot),
      interpreter: pre.interpreter,
      plistRunnerPath: pre.tree.repoRunnerRealPath,
      repoRunnerPath: pre.tree.repoRunnerPath,
      repoRunnerRealPath: pre.tree.repoRunnerRealPath,
      treeRoot: pre.tree.treeRoot,
      skilledTree: pre.skilledTree,
      skilledKind: pre.tree.kind,
      pinCommit: pre.tree.kind === 'vendored' ? pre.tree.pinCommit : null,
      executor: pre.definition !== null ? pinExecutor(pre.definition.runtime.kind, input.env ?? process.env) : null,
      schedule: null,
      hold: null,
      installedAt: now.toISOString(),
      enabledAt: null,
      operator,
      fullAccess: true,
      metered: meteredConsent,
      skillDigests: pre.skillDigests ?? {},
    };
    writeStateAtomic(installFile(pre.stateRoot, pre.identity, recordKey(input.botId)), record);
    if (pre.definitionDigest !== null) {
      approveDefinition({ stateRoot: pre.stateRoot, identity: pre.identity, checkoutRoot: pre.checkoutRoot, skilledTree: pre.skilledTree, botId: input.botId, definitionDigest: pre.definitionDigest, by: 'install', actor: operator, now, skillReferences: pre.definition?.skillReferences ?? [] });
    }
    return {
      ok: true,
      value: {
        botId: input.botId,
        labels: [],
        plistPaths: [],
        hold: null,
        loaded: false,
        steps: [],
        nextFire: NEXT_FIRE_UNKNOWN,
        record,
        check: { botId: input.botId, labels: [], status: 'ok', reasons: [] },
        recordedOnly: { triggerKind: pre.definition?.trigger.kind ?? 'unknown' },
        warnings: [],
      },
    };
  }
  let factory: FactoryJob | null = null;
  if (pre.agent === 'factory') {
    const resolved = resolveFactoryJob(pre, input.env ?? process.env);
    if (!resolved.ok) return resolved;
    factory = resolved.value;
  }
  const steps: StepRecord[] = [];

  const logPath = agentLogFile(pre.stateRoot, pre.identity, pre.label);
  const runnerPath = pre.tree.repoRunnerRealPath;
  const installer = resolveActor({ env: input.env ?? process.env, scheduled: false });
  const operator = installer.ok ? installer.value : null;
  const fullAccess = pre.agent === 'bot' && input.fullAccess === true;
  const pinned: PinnedJobValues = { stateRoot: pre.stateRoot, identity: pre.identity, operator, fullAccess };
  // A service job runs one host tool, so its record pins that tool and a removed binary then reads executor-missing in the check.
  const serviceKind = pre.agent === 'daemon' ? 'signal-cli' : pre.agent === 'tunnel' ? 'cloudflared' : null;
  const serviceExecutor: ExecutorPin | null = serviceKind === null ? null : { kind: serviceKind, path: toolPath as string };
  let rendered: Result<string>;
  if (pre.agent === 'drain') {
    const queue = identityStatePaths(pre.stateRoot, pre.identity).requests;
    const nested = REQUEST_FOLDERS.filter((folder) => folder !== 'inbox').find((folder) => isWithin(queue.inbox, queue[folder]));
    if (nested !== undefined) return { ok: false, reason: 'queue-layout-invalid', detail: `${nested} sits inside the watched folder` };
    rendered = renderDrainPlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      inboxPath: queue.inbox,
      logPath,
      throttleSeconds: DRAIN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'listen') {
    rendered = renderListenPlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      channel: listenChannel(input.botId) ?? '',
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      logPath,
      throttleSeconds: LISTEN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'gateway') {
    // The gateway is the same kept-alive job as a listener, and it names no key: it reads its keys from the vault by name.
    rendered = renderGatewayPlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      logPath,
      throttleSeconds: LISTEN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'bridge') {
    // The bridge is a kept-alive outbound worker; it reads its machine token from the vault, never from its job file.
    rendered = renderBridgePlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      logPath,
      throttleSeconds: LISTEN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'factory') {
    const job = factory as FactoryJob;
    rendered = renderFactoryPlist({
      label: pre.label,
      interpreter: pre.interpreter,
      factoryPath: job.program,
      checkoutRoot: pre.checkoutRoot,
      path: job.path,
      logPath,
      throttleSeconds: LISTEN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'intake') {
    // The intake reuses the listener's throttle, since it is the same kept-alive job.
    rendered = renderIntakePlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      provider: intakeProvider(input.botId) ?? '',
      port: port as number,
      team: team ?? null,
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      logPath,
      throttleSeconds: LISTEN_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    });
  } else if (pre.agent === 'daemon' || pre.agent === 'tunnel') {
    // No interpreter and no runner reach a service job's argument vector: it runs its host tool and nothing else.
    const shared = {
      label: pre.label,
      toolPath: toolPath as string,
      checkoutRoot: pre.checkoutRoot,
      logPath,
      throttleSeconds: SERVICE_THROTTLE_SECONDS,
      stateHome: pre.stateHome,
      pinned,
    };
    rendered = pre.agent === 'daemon' ? renderDaemonPlist(shared) : renderTunnelPlist({ ...shared, tunnel: tunnel as TunnelSpec, originPort: intakeTunnel ? port : null });
  } else {
    rendered = renderBotPlist({
      label: pre.label,
      interpreter: pre.interpreter,
      runnerPath,
      botId: input.botId,
      scheduleIndex: 0,
      checkoutRoot: pre.checkoutRoot,
      skilledTree: pre.skilledTree,
      translation: pre.translation as Translation,
      logPath,
      stateHome: pre.stateHome,
      pinned,
    });
  }
  if (!rendered.ok) return rendered;
  // A job that runs bots must never move them to metered billing unless the operator said so, and
  // the refusal lands before any file is written. A host tool's job and the gateway's run no executor, so they are not read.
  if (pre.agent !== 'daemon' && pre.agent !== 'tunnel' && pre.agent !== 'gateway' && !meteredConsent) {
    const scheduler = seams.schedulerEnvironment === undefined ? {} : seams.schedulerEnvironment();
    if (scheduler === null) {
      return {
        ok: false,
        reason: SCHEDULER_ENV_UNREADABLE,
        detail: "the scheduler's environment could not be read, so a metered provider key in it cannot be ruled out; fix the read, or pass --metered to install anyway. Nothing changed",
      };
    }
    const metered = meteredKeysInJob(rendered.value, scheduler);
    if (metered.length > 0) {
      return {
        ok: false,
        reason: METERED_KEY_IN_UNIT,
        detail: `the job's environment names ${metered.join(', ')}, which bills an API budget; remove it from the scheduler's environment, or pass --metered to choose metered billing. Nothing changed`,
      };
    }
  }
  steps.push({ step: 'render', status: 0, detail: null });

  // Lint a private copy, so a file that fails never reaches the agents folder.
  const stage = mkdtempSync(join(tmpdir(), 'bots-install-'));
  try {
    const stagedPath = join(stage, `${pre.label}.plist`);
    writeFileSync(stagedPath, rendered.value, { mode: 0o600 });
    const lint = seams.plutil(['-lint', stagedPath]);
    if (lint.status !== 0) return stepFailed(steps, 'lint', lint, 'nothing changed');
    steps.push({ step: 'lint', status: 0, detail: null });
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }

  const disabled = disabledLabels(seams);
  if (!disabled.ok) return disabled;
  const previous = previousRecord;
  // A record with no labels is a grant recorded for a bot with no job file, so it answers like no record at all.
  const previousJob = previous !== null && previous.labels.length > 0 ? previous : null;
  const labelDisabled = disabled.value.get(pre.label) === true;
  // A hold the installer set itself is not a kill switch. With no record there
  // is no reinstall to stop: the label stays disabled under a first-install hold.
  if (labelDisabled && previousJob !== null && previousJob.hold !== 'first-install' && previousJob.hold !== 'definition') {
    return {
      ok: false,
      reason: 'label-kill-switch',
      detail: `${pre.label} is disabled as a kill switch; run bots enable ${input.botId} to lift it, then install again. Nothing changed`,
    };
  }

  const plistPath = plistPathFor(seams, pre.label);
  const clone = holdingClone(seams, plistPath, pre.checkoutRoot, pre.stateRoot, pre.identity);
  if (clone !== null) {
    return { ok: false, reason: 'label-held-by-clone', detail: `${pre.label} is installed from ${clone}; uninstall it there first. Nothing changed` };
  }

  let hold: Hold | null = previousJob === null ? 'first-install' : previousJob.hold;
  if (hold === null && pre.definition?.enabled === false) hold = 'definition';

  // The hold is set before the job file lands, so a login in between still skips it.
  if (hold !== null) {
    const disable = seams.launchctl(['disable', `${seams.domain}/${pre.label}`]);
    if (disable.status !== 0) return stepFailed(steps, 'disable', disable, 'nothing changed');
    steps.push({ step: 'disable', status: 0, detail: hold });
  }

  if (isLoaded(seams, pre.label)) {
    const bootout = seams.launchctl(['bootout', `${seams.domain}/${pre.label}`]);
    if (bootout.status !== 0) return stepFailed(steps, 'bootout', bootout, 'the old job is still loaded and its file is unchanged');
    steps.push({ step: 'bootout', status: 0, detail: null });
  } else {
    steps.push({ step: 'bootout', status: null, detail: 'not loaded; nothing to boot out' });
  }

  try {
    mkdirSync(seams.agentsDir, { recursive: true });
    writeTextAtomic(plistPath, rendered.value);
  } catch (error: unknown) {
    steps.push({ step: 'move', status: null, detail: String(error) });
    return { ok: false, reason: INSTALL_STEP_FAILED, detail: `move failed: the old job is booted out and its file is unchanged (${String(error)})` };
  }
  steps.push({ step: 'move', status: 0, detail: plistPath });

  const bootstrap = seams.launchctl(['bootstrap', seams.domain, plistPath]);
  let loaded: boolean;
  if (hold !== null) {
    // A held label is expected to stay unloaded; the exit is kept as evidence of what this host does.
    steps.push({ step: 'bootstrap', status: bootstrap.status, detail: `held (${hold}): ${bootstrap.stderr.trim() || 'no output'}` });
    loaded = isLoaded(seams, pre.label);
    if (loaded) {
      // The host loaded a disabled label after all, so the job is booted out to keep the hold real.
      const bootout = seams.launchctl(['bootout', `${seams.domain}/${pre.label}`]);
      if (bootout.status !== 0) return stepFailed(steps, 'bootout', bootout, 'a held job is loaded; run bots disable at once');
      steps.push({ step: 'print', status: 0, detail: 'a held label loaded; booted out again' });
      loaded = false;
    } else {
      steps.push({ step: 'print', status: 1, detail: 'not loaded: held disabled' });
    }
  } else {
    if (bootstrap.status !== 0) return stepFailed(steps, 'bootstrap', bootstrap, 'the job file is in place and the job is not loaded');
    steps.push({ step: 'bootstrap', status: 0, detail: null });
    const printed = seams.launchctl(['print', `${seams.domain}/${pre.label}`]);
    if (printed.status !== 0) return stepFailed(steps, 'print', printed, 'the job file is in place and the job did not report as loaded');
    steps.push({ step: 'print', status: 0, detail: null });
    loaded = true;
  }

  // A read-back failure leaves the job file in place and no install record written, so the check reports record-missing.
  const leftState = `the job file is in place, the job is ${loaded ? 'loaded' : `held disabled and not loaded (${String(hold)})`}, and no install record was written`;
  const readBackFailed = (why: string): Result<never> => {
    steps.push({ step: 'read-back', status: 1, detail: why });
    return { ok: false, reason: INSTALL_STEP_FAILED, detail: `read-back: ${why}: ${leftState}` };
  };
  const readBack = readJobFile(seams, plistPath);
  if (readBack === null) return readBackFailed('the installed job file does not convert');
  if (pre.translation !== null) {
    const installed = scheduleFromPlist(readBack);
    if (installed === null || !sameSchedule(installed, pre.translation)) return readBackFailed('the installed schedule differs from the translator output');
  }
  if (stateHomeFromPlist(readBack) !== pre.stateHome) return readBackFailed('the installed job does not carry the state home the install resolved');
  const readPins = pinnedFromPlist(readBack);
  if (readPins === null || readPins.stateRoot !== pinned.stateRoot || readPins.identity !== pinned.identity) {
    return readBackFailed('the installed job does not pin the state root and identity the install resolved');
  }
  steps.push({ step: 'read-back', status: 0, detail: null });

  if (previous === null && pre.agent === 'bot') {
    // A schedule installed afresh owes nothing to a last fire from before it.
    rmSync(slotSnapshotFile(pre.stateRoot, pre.identity, input.botId, 0), { force: true });
  }
  registerRoot(pre.stateRoot, pre.identity, pre.checkoutRoot);
  const record: InstallRecord = {
    schemaVersion: 1,
    agent: pre.agent,
    botId: input.botId,
    identity: pre.identity,
    labels: [pre.label],
    plistPaths: [plistPath],
    checkoutRoot: realpathSync(pre.checkoutRoot),
    interpreter: pre.interpreter,
    // The factory job starts its own program, so that is the file whose absence means a reinstall.
    plistRunnerPath: factory?.program ?? runnerPath,
    repoRunnerPath: pre.tree.repoRunnerPath,
    repoRunnerRealPath: pre.tree.repoRunnerRealPath,
    treeRoot: pre.tree.treeRoot,
    skilledTree: pre.skilledTree,
    skilledKind: pre.tree.kind,
    pinCommit: pre.tree.kind === 'vendored' ? pre.tree.pinCommit : null,
    executor: serviceExecutor ?? (pre.definition !== null ? pinExecutor(pre.definition.runtime.kind, input.env ?? process.env) : null),
    ...(pre.agent === 'drain' ? { executors: pinAllExecutors(input.env ?? process.env) } : {}),
    ...(factory === null ? {} : { executors: factory.executors }),
    ...(pre.agent === 'tunnel' ? { tunnel: tunnel as TunnelSpec } : {}),
    ...(pre.agent === 'intake' || intakeTunnel ? { port } : {}),
    ...(pre.agent === 'intake' && team !== undefined ? { team } : {}),
    schedule: pre.definition !== null && pre.definition.trigger.kind === 'cron' ? { expression: pre.definition.trigger.expression, expressions: cronExpressions(pre.definition.routine, pre.definition.trigger), scheduleIndex: 0 } : null,
    hold,
    installedAt: now.toISOString(),
    enabledAt: previous?.enabledAt ?? null,
    operator,
    fullAccess,
    metered: meteredConsent,
    ...(pre.agent === 'bot' ? { skillDigests: pre.skillDigests ?? {} } : {}),
  };
  writeStateAtomic(installFile(pre.stateRoot, pre.identity, recordKey(input.botId)), record);
  if (pre.definitionDigest !== null) {
    approveDefinition({ stateRoot: pre.stateRoot, identity: pre.identity, checkoutRoot: pre.checkoutRoot, skilledTree: pre.skilledTree, botId: input.botId, definitionDigest: pre.definitionDigest, by: 'install', actor: operator, now, skillReferences: pre.definition?.skillReferences ?? [] });
  }
  mkdirSync(dirname(logPath), { recursive: true, mode: STATE_DIR_MODE });

  const check = checkInstalls({ stateRoot: pre.stateRoot, identity: pre.identity, agentsDir: seams.agentsDir }).find((row) => row.botId === input.botId) ?? {
    botId: input.botId,
    labels: record.labels,
    status: 'ok',
    reasons: [],
  };
  return {
    ok: true,
    value: {
      botId: input.botId,
      labels: record.labels,
      plistPaths: record.plistPaths,
      hold,
      loaded,
      steps,
      nextFire: NEXT_FIRE_UNKNOWN,
      record,
      check,
      // A kept-alive quick tunnel installs, and the caller is told it cannot keep the callback URL.
      warnings: pre.agent === 'tunnel' && record.tunnel?.kind === 'quick' ? [QUICK_TUNNEL_WARNING] : [],
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 7. ENABLE & DISABLE
// ───────────────────────────────────────────────────────────────────

/** What an enable or disable reports: whether a job was installed, the labels and the steps. */
export interface SwitchReport {
  /**
   * False when no scheduler job was found: no install record, and for a
   * disable no job file and no label the scheduler knows. Only the run-layer
   * switch applies then.
   */
  installed: boolean;
  labels: string[];
  steps: StepRecord[];
}

/**
 * Lift a hold or a kill switch: rerun the preflight, enable each label and
 * bootstrap a job file that is not loaded. A definition that says
 * `enabled: false` is refused, so the two stop layers never disagree.
 * Enabling is an operator's approval: the definition and config as they are
 * now become the ones the bot's unattended runs may use, schedule or not.
 *
 * @returns The report, a preflight refusal, `definition-disabled` or `install-step-failed`.
 */
export function enableSchedule(input: InstallInput): Result<SwitchReport> {
  const seams = seamsFor(input);
  const env = jobEnv(input);
  const context = installContext(input.checkoutRoot, env);
  if (!context.ok) return context;
  const resolvedOperator = resolveActor({ env: input.env ?? process.env, scheduled: false });
  const operator = resolvedOperator.ok ? resolvedOperator.value : null;
  const record = readInstallRecord(context.value.stateRoot, context.value.identity, input.botId);
  const approvalTarget = { stateRoot: context.value.stateRoot, identity: context.value.identity, checkoutRoot: input.checkoutRoot, botId: input.botId };
  // A record with no labels is a grant recorded for a bot with no job file, so it answers like no record at all.
  if (record === null || record.labels.length === 0) {
    // Enabling a bot with no schedule still approves its definition, so its queued requests may run.
    if (isBotId(input.botId)) {
      let bytes: Buffer | null = null;
      try {
        bytes = readFileSync(definitionPath(input.checkoutRoot, input.botId));
      } catch {
        bytes = null;
      }
      if (bytes !== null) {
        // The references come from the same bytes the digest names, so the approval never pins a list it did
        // not read. A definition that does not parse is refused rather than approved with no references, since
        // the approval could not say which files it pins.
        const parsed = parseDefinition(bytes.toString('utf8'));
        if (!parsed.ok) {
          return { ok: false, reason: 'definition-malformed', detail: `${botsFolder(input.checkoutRoot)}/${input.botId}/BOT.md: ${parsed.reason}${parsed.detail !== undefined ? `: ${parsed.detail}` : ''}` };
        }
        // A bot with no schedule runs from the queue, so its references are pinned in the tree the drain job reads.
        const drainTree = readInstallRecord(context.value.stateRoot, context.value.identity, DRAIN_ID)?.skilledTree ?? input.skilledTree;
        let skilledTree: string;
        try {
          skilledTree = realpathSync(drainTree);
        } catch {
          return { ok: false, reason: 'skilled-tree-refused', detail: `skilled-tree-missing: ${drainTree}; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json` };
        }
        approveDefinition({ ...approvalTarget, skilledTree, definitionDigest: digestOf(bytes), by: 'enable', actor: operator, skillReferences: parsed.value.skillReferences, ...(input.now !== undefined ? { now: input.now } : {}) });
      }
    }
    return { ok: true, value: { installed: false, labels: [], steps: [] } };
  }

  // The recheck is of the job as installed: its Skilled tree and interpreter, not the invoking shell's.
  const checked = preflight({ ...input, env, skilledTree: record.skilledTree, interpreter: record.interpreter }, seams);
  if (!checked.ok) return checked;
  if (checked.value.definition?.enabled === false) {
    return { ok: false, reason: 'definition-disabled', detail: `${input.botId}'s BOT.md says enabled: false` };
  }
  if (checked.value.definitionDigest !== null) {
    approveDefinition({ ...approvalTarget, skilledTree: checked.value.skilledTree, definitionDigest: checked.value.definitionDigest, by: 'enable', actor: operator, skillReferences: checked.value.definition?.skillReferences ?? [], ...(input.now !== undefined ? { now: input.now } : {}) });
  }

  const steps: StepRecord[] = [];
  for (const label of record.labels) {
    const enabled = seams.launchctl(['enable', `${seams.domain}/${label}`]);
    if (enabled.status !== 0) return stepFailed(steps, 'enable', enabled, `${label} is still disabled`);
    steps.push({ step: 'enable', status: 0, detail: label });
    const plistPath = plistPathFor(seams, label);
    if (existsSync(plistPath) && !isLoaded(seams, label)) {
      const bootstrap = seams.launchctl(['bootstrap', seams.domain, plistPath]);
      if (bootstrap.status !== 0) return stepFailed(steps, 'bootstrap', bootstrap, `${label} is enabled and not loaded`);
      steps.push({ step: 'bootstrap', status: 0, detail: label });
    }
    const printed = seams.launchctl(['print', `${seams.domain}/${label}`]);
    steps.push({ step: 'print', status: printed.status, detail: label });
  }
  writeStateAtomic(installFile(context.value.stateRoot, context.value.identity, recordKey(input.botId)), {
    ...record,
    hold: null,
    enabledAt: (input.now ?? new Date()).toISOString(),
  } satisfies InstallRecord);
  return { ok: true, value: { installed: true, labels: record.labels, steps } };
}

/**
 * The kill switch at the scheduler: disable each label and boot out a loaded
 * job. It runs no preflight, because stopping must work while anything is broken.
 *
 * @returns The report, `identity-unknown` or a config refusal, or `install-step-failed`.
 */
export function disableSchedule(input: Omit<InstallInput, 'skilledTree'>): Result<SwitchReport> {
  const seams = seamsFor(input);
  const context = installContext(input.checkoutRoot, jobEnv(input));
  if (!context.ok) return context;
  // A job of this checkout installed under an identity it no longer resolves is stopped too.
  const found = checkoutJobs(seams, input.checkoutRoot).filter((job) => job.botId === input.botId);
  const record = readInstallRecord(context.value.stateRoot, context.value.identity, input.botId);
  // A record with no labels is a grant recorded for a bot with no job file, so it answers like no record at all.
  if (record === null || record.labels.length === 0) return disableUnrecorded(seams, context.value.identity, input.botId, found.map((job) => job.label));

  const labels = [...new Set([...record.labels, ...found.map((job) => job.label)])];
  const steps: StepRecord[] = [];
  for (const label of labels) {
    const stopped = stopLabel(seams, label, steps, label);
    if (!stopped.ok) return stopped;
  }
  writeStateAtomic(installFile(context.value.stateRoot, context.value.identity, recordKey(input.botId)), { ...record, hold: 'operator' } satisfies InstallRecord);
  return { ok: true, value: { installed: true, labels, steps } };
}

/** Disable one label and boot it out when it is loaded. */
function stopLabel(seams: InstallerSeams, label: string, steps: StepRecord[], detail: string): Result<null> {
  const disabled = seams.launchctl(['disable', `${seams.domain}/${label}`]);
  if (disabled.status !== 0) return stepFailed(steps, 'disable', disabled, `${label} is not disabled`);
  steps.push({ step: 'disable', status: 0, detail });
  if (isLoaded(seams, label)) {
    const bootout = seams.launchctl(['bootout', `${seams.domain}/${label}`]);
    if (bootout.status !== 0) return stepFailed(steps, 'bootout', bootout, `${label} is disabled and still loaded`);
    steps.push({ step: 'bootout', status: 0, detail: label });
  }
  return { ok: true, value: null };
}

/**
 * The kill switch with no install record to read the labels from. The label
 * built from identity and bot id is stopped when its job file is in the agents
 * folder, or the scheduler has it loaded or listed, so a job whose record sits
 * under another state root is still stopped. So is every job file of this
 * checkout for the bot, found by its `--repo`, whatever identity its label names.
 */
function disableUnrecorded(seams: InstallerSeams, identity: string, botId: string, foundLabels: string[]): Result<SwitchReport> {
  const built = labelFor(identity, botId);
  const candidates = [...new Set([...(built.ok ? [built.value] : []), ...foundLabels])];
  let listed: Result<Map<string, boolean>> | null = null;
  let installed = false;
  const labels: string[] = [];
  for (const label of candidates) {
    const present = existsSync(plistPathFor(seams, label)) || isLoaded(seams, label);
    if (!present) {
      listed ??= disabledLabels(seams);
      if (!(listed.ok && listed.value.has(label))) continue;
    }
    installed ||= present;
    labels.push(label);
  }
  if (labels.length === 0) return { ok: true, value: { installed: false, labels: [], steps: [] } };
  const steps: StepRecord[] = [];
  for (const label of labels) {
    const stopped = stopLabel(seams, label, steps, `${label} (no install record found)`);
    if (!stopped.ok) return stopped;
  }
  return { ok: true, value: { installed, labels, steps } };
}

// ───────────────────────────────────────────────────────────────────
// 8. UNINSTALL
// ───────────────────────────────────────────────────────────────────

/** What an uninstall reports: the labels removed, the labels swept and the labels left disabled. */
export interface UninstallReport {
  removed: string[];
  /** Hub bot labels of this identity whose bot has no definition any more. */
  swept: string[];
  /** Labels the scheduler's disabled list still names; harmless with no job file. */
  leftDisabled: string[];
  steps: StepRecord[];
}

function installContext(checkoutRoot: string, env: NodeJS.ProcessEnv | undefined): Result<{ identity: string; stateRoot: string }> {
  const resolvedEnv = env ?? process.env;
  const config = readRepoConfig(checkoutRoot);
  if (!config.ok) return config;
  const identity = identityGuard(checkoutRoot, resolvedEnv);
  if (!identity.ok) return identity;
  return { ok: true, value: { identity: identity.value.identity, stateRoot: userStateRoot(config.value, resolvedEnv) } };
}

function removeLabel(seams: InstallerSeams, label: string, steps: StepRecord[]): Result<null> {
  if (isLoaded(seams, label)) {
    const bootout = seams.launchctl(['bootout', `${seams.domain}/${label}`]);
    if (bootout.status !== 0) return stepFailed(steps, 'bootout', bootout, `${label} is still loaded and its file is in place`);
    steps.push({ step: 'bootout', status: 0, detail: label });
  }
  rmSync(plistPathFor(seams, label), { force: true });
  steps.push({ step: 'delete', status: 0, detail: label });
  return { ok: true, value: null };
}

/** Hub labels with a job file in the agents folder. */
function hubJobLabels(agentsDir: string): string[] {
  if (!existsSync(agentsDir)) return [];
  return readdirSync(agentsDir)
    .filter((name) => name.startsWith(LABEL_PREFIX) && name.endsWith('.plist'))
    .map((name) => name.slice(0, -'.plist'.length));
}

/**
 * Remove one bot's schedule, the drain job, a listener job or a service job, and sweep this
 * identity's bot labels whose definition is gone. No drain label, listener label or service
 * label is ever swept, because none has a definition by design.
 * Run folders and run records are never touched.
 *
 * @returns The report, `identity-unknown` or a config refusal, or `install-step-failed`.
 */
export function uninstallSchedule(input: Omit<InstallInput, 'skilledTree'>): Result<UninstallReport> {
  const seams = seamsFor(input);
  const context = installContext(input.checkoutRoot, jobEnv(input));
  if (!context.ok) return context;
  const { identity, stateRoot } = context.value;
  const config = readRepoConfig(input.checkoutRoot);
  if (!config.ok) return config;
  const steps: StepRecord[] = [];
  // Every job of this checkout, found by its `--repo` before any file is removed, whatever identity its label names.
  const jobs = checkoutJobs(seams, input.checkoutRoot);

  const record = readInstallRecord(stateRoot, identity, input.botId);
  const built = labelFor(identity, input.botId);
  if (!built.ok) return built;
  const own = jobs.filter((job) => job.botId === input.botId);
  const labels = [...new Set([...(record?.labels ?? [built.value]), ...own.map((job) => job.label)])];
  for (const label of labels) {
    const removed = removeLabel(seams, label, steps);
    if (!removed.ok) return removed;
  }
  rmSync(installFile(stateRoot, identity, recordKey(input.botId)), { force: true });
  if (isBotId(input.botId)) rmSync(slotSnapshotFile(stateRoot, identity, input.botId, 0), { force: true });
  // A job found under another identity or root keeps its record where it fired from.
  for (const job of own) {
    const root = jobStateRoot(seams, config.value, job.job);
    rmSync(installFile(root, job.parsed.identity, recordKey(input.botId)), { force: true });
    if (isBotId(input.botId)) rmSync(slotSnapshotFile(root, job.parsed.identity, input.botId, 0), { force: true });
  }

  // Sweep candidates: this identity's bot labels, and this checkout's bot jobs under any identity.
  const sweepable = new Map<string, { botId: string; identity: string; root: string | null }>();
  for (const label of hubJobLabels(seams.agentsDir)) {
    const parsed = parseHubLabel(label);
    if (!parsed.ok || parsed.value.kind !== 'bot') continue;
    // Another repository's bots have no definition here, so only this identity's labels are swept.
    if (identityKey(parsed.value.identity) !== identityKey(identity)) continue;
    sweepable.set(label, { botId: parsed.value.botId, identity, root: null });
  }
  for (const job of jobs) {
    if (job.parsed.kind !== 'bot') continue;
    sweepable.set(job.label, { botId: job.botId, identity: job.parsed.identity, root: jobStateRoot(seams, config.value, job.job) });
  }
  const swept: string[] = [];
  for (const [label, candidate] of sweepable) {
    if (labels.includes(label)) continue;
    if (existsSync(definitionPath(resolve(input.checkoutRoot), candidate.botId))) continue;
    // The swept bot's record sits under the root its own job reads, found before its job file is gone.
    let sweptRoot = candidate.root;
    if (sweptRoot === null) {
      const sweptContext = installContext(input.checkoutRoot, jobEnv({ ...input, botId: candidate.botId }));
      sweptRoot = sweptContext.ok ? sweptContext.value.stateRoot : stateRoot;
    }
    const removed = removeLabel(seams, label, steps);
    if (!removed.ok) return removed;
    rmSync(installFile(sweptRoot, candidate.identity, recordKey(candidate.botId)), { force: true });
    swept.push(label);
  }

  const disabled = disabledLabels(seams);
  const leftDisabled = disabled.ok ? [...labels, ...swept].filter((label) => disabled.value.get(label) === true) : [];
  return { ok: true, value: { removed: labels, swept, leftDisabled, steps } };
}

/**
 * Resolve an executor kind's binary the way the command builders look it up.
 *
 * @returns The kind and the absolute path, a null path when nothing resolves,
 *   or null for a kind that spawns no binary.
 */
export function pinExecutor(kind: string, env: NodeJS.ProcessEnv): ExecutorPin | null {
  const capability = (EXECUTOR_ADAPTER_CAPABILITIES as Record<string, { binary: string | null }>)[kind];
  if (capability === undefined || capability.binary === null) return null;
  const found = commandPath(capability.binary, env);
  return { kind, path: isAbsolute(found) && existsSync(found) ? found : null };
}

/**
 * The environment a scheduled fire runs under. launchd hands the job a bare
 * PATH, so the pinned executor's folder and the interpreter's folder go first;
 * the interpreter's folder is there for an executor that starts through
 * `#!/usr/bin/env node`. Nothing changes when the bot has no pin, or when its
 * definition now names another kind than the one pinned.
 *
 * @returns The environment for the run, never written back to the job file.
 */
export function scheduledRunEnv(input: { checkoutRoot: string; botId: string; env: NodeJS.ProcessEnv; seams?: Partial<InstallerSeams> }): NodeJS.ProcessEnv {
  const context = installContext(input.checkoutRoot, jobEnv(input));
  if (!context.ok) return input.env;
  const record = readInstallRecord(context.value.stateRoot, context.value.identity, input.botId);
  const pin = record?.executor;
  if (record === null || pin === undefined || pin === null || pin.path === null) return input.env;
  let kind: string | null = null;
  try {
    const parsed = parseDefinition(readFileSync(definitionPath(input.checkoutRoot, input.botId), 'utf8'));
    kind = parsed.ok ? parsed.value.runtime.kind : null;
  } catch {
    kind = null;
  }
  if (kind !== pin.kind) return input.env;
  return withPathFirst(input.env, [dirname(pin.path), dirname(record.interpreter)]);
}

/** Every executor kind whose binary resolves, for the drain job's record. */
function pinAllExecutors(env: NodeJS.ProcessEnv): ExecutorPin[] {
  const pins: ExecutorPin[] = [];
  for (const kind of Object.keys(EXECUTOR_ADAPTER_CAPABILITIES)) {
    const pin = pinExecutor(kind, env);
    if (pin !== null && pin.path !== null) pins.push(pin);
  }
  return pins;
}

/** The environment with the given folders first on PATH, each once. */
function withPathFirst(env: NodeJS.ProcessEnv, folders: string[]): NodeJS.ProcessEnv {
  const first = [...new Set(folders)];
  const rest = String(env.PATH ?? '').split(delimiter).filter((entry) => entry !== '' && !first.includes(entry));
  return { ...env, PATH: [...first, ...rest].join(delimiter) };
}

// ───────────────────────────────────────────────────────────────────
// 9. NEEDS-REINSTALL CHECK
// ───────────────────────────────────────────────────────────────────

function recordReasons(record: InstallRecord): ReinstallReason[] {
  const reasons: ReinstallReason[] = [];
  if (!existsSync(record.plistRunnerPath)) reasons.push('runner-missing');
  const pinned = [record.executor, ...(record.executors ?? [])];
  if (pinned.some((pin) => typeof pin?.path === 'string' && !existsSync(pin.path))) reasons.push('executor-missing');
  const now = detectSkilledTree(record.checkoutRoot);
  if (!now.ok || now.value.repoRunnerRealPath !== record.repoRunnerRealPath || now.value.treeRoot !== record.treeRoot) {
    reasons.push('runner-retargeted');
  }
  if (now.ok && now.value.kind !== record.skilledKind) reasons.push('kind-changed');
  if (record.skilledKind === 'vendored' && now.ok && now.value.kind === 'vendored' && now.value.pinCommit !== record.pinCommit) {
    reasons.push('pin-changed');
  }
  return reasons;
}

/**
 * Compare every install record of one identity with the tree as it is now,
 * and name each hub label in the agents folder that has no record. It writes
 * nothing and calls no scheduler verb.
 *
 * @returns One row per recorded bot and per unrecorded label.
 */
export function checkInstalls(input: { stateRoot: string; identity: string; agentsDir: string }): InstallCheck[] {
  const rows: InstallCheck[] = [];
  const folder = identityStatePaths(input.stateRoot, input.identity).installs;
  const recorded = new Set<string>();
  const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).sort() : [];
  for (const name of names) {
    const botId = name.slice(0, -'.json'.length);
    const record = readInstallRecord(input.stateRoot, input.identity, botId);
    if (record === null) continue;
    for (const label of record.labels) recorded.add(label);
    const reasons = recordReasons(record);
    rows.push({ botId: record.botId, labels: record.labels, status: reasons.length === 0 ? 'ok' : 'needs-reinstall', reasons });
  }
  for (const label of hubJobLabels(input.agentsDir)) {
    if (recorded.has(label)) continue;
    const parsed = parseHubLabel(label);
    if (!parsed.ok || identityKey(parsed.value.identity) !== identityKey(input.identity)) continue;
    const botId = idOfLabel(parsed.value);
    rows.push({ botId, labels: [label], status: 'needs-reinstall', reasons: ['record-missing'] });
  }
  return rows;
}

/**
 * The check for one checkout, resolving its identity and state root first.
 * It adds what only the checkout can show: a job of this checkout, found by
 * its `--repo`, whose label names another identity (`identity-changed`),
 * whose log or watched folder sits under another state root (`state-root-changed`),
 * or a listener job on the old always-restart rule (`restart-rule-changed`).
 */
export function checkInstallsFor(input: { checkoutRoot: string; env?: NodeJS.ProcessEnv; seams?: Partial<InstallerSeams> }): Result<InstallCheck[]> {
  const seams = seamsFor(input);
  // The check reports a job grown stale against the checkout as it is now, so it resolves without the job's pins.
  const context = installContext(input.checkoutRoot, withoutPins(jobEnv(input)));
  if (!context.ok) return context;
  const rows = checkInstalls({ ...context.value, agentsDir: seams.agentsDir });
  for (const job of checkoutJobs(seams, input.checkoutRoot)) {
    const drift = jobDrift(job, context.value.identity, context.value.stateRoot);
    if (drift === null) continue;
    const row = rows.find((candidate) => candidate.labels.includes(job.label));
    if (row === undefined) {
      rows.push({ botId: job.botId, labels: [job.label], status: 'needs-reinstall', reasons: [drift] });
    } else {
      row.status = 'needs-reinstall';
      if (!row.reasons.includes(drift)) row.reasons.push(drift);
    }
  }
  return { ok: true, value: rows };
}

// ───────────────────────────────────────────────────────────────────
// 10. DRAIN BACK-OFF
// ───────────────────────────────────────────────────────────────────
//
// The drain job wakes whenever its watched folder holds a file, and a pass
// that stops on a setup fault puts the request back, so the folder stays
// non-empty and the scheduler starts the job again after every throttle
// interval for as long as the fault lasts. The throttle bounds how often it
// starts; this back-off makes each start inside the window return at once,
// without claiming, running or touching the folder, and the window doubles
// with each fault.

/** What the back-off file holds. */
export interface DrainBackoff {
  failures: number;
  until: string;
  reason: string;
}

/** Reads the back-off file of one identity, or null when there is none or it does not read. */
export function readDrainBackoff(stateRoot: string, identity: string): DrainBackoff | null {
  try {
    const parsed = JSON.parse(readFileSync(drainBackoffFile(stateRoot, identity), 'utf8')) as Partial<DrainBackoff>;
    if (typeof parsed.failures !== 'number' || typeof parsed.until !== 'string') return null;
    return { failures: parsed.failures, until: parsed.until, reason: typeof parsed.reason === 'string' ? parsed.reason : 'unknown' };
  } catch {
    return null;
  }
}

/** The window after the n-th fault in a row, in seconds. */
export function drainBackoffSeconds(failures: number): number {
  return Math.min(DRAIN_BACKOFF_MAX_SECONDS, DRAIN_BACKOFF_BASE_SECONDS * 2 ** Math.max(0, failures - 1));
}

/** The outcome of one start of the scheduled drain job: a back-off, a drain or a refusal. */
export type ScheduledDrainResult =
  | { kind: 'backing-off'; until: string; reason: string }
  | { kind: 'drained'; report: DrainReport }
  | { kind: 'refused'; reason: string; detail: string | null; backoffUntil: string | null };

/**
 * One start of the scheduled drain job: wait out a back-off, else drain once
 * and record the outcome. A refused pass opens or widens the window; a clean
 * pass closes it.
 */
export async function scheduledDrain(input: DrainInput & { now?: Date; drain?: (input: DrainInput) => Promise<Result<DrainReport>> }): Promise<ScheduledDrainResult> {
  const now = input.now ?? new Date();
  // Started by hand from a shell, the pass must still drain the inbox the drain job watches, so it
  // resolves under the job's environment; the runs it dispatches keep the caller's.
  const resolveEnv = jobEnv({ checkoutRoot: input.checkoutRoot, botId: DRAIN_ID, env: input.env });
  const context = installContext(input.checkoutRoot, resolveEnv);
  if (context.ok) {
    // The release rides on the context this pass resolved anyway, before any early return.
    const { releaseHeldNotices } = await import('./delivery.js');
    releaseHeldNotices({ stateRoot: context.value.stateRoot, identity: context.value.identity, checkoutRoot: input.checkoutRoot, env: resolveEnv });
    const host = readHostResult(context.value.stateRoot);
    if (!host.ok) {
      return { kind: 'refused', reason: host.reason, detail: host.detail ?? null, backoffUntil: null };
    }
    if (host.value.role === 'standby') {
      return {
        kind: 'refused',
        reason: 'host-not-active',
        detail: "this host's role is standby; set it active with bots host role active to drain queued requests",
        backoffUntil: null,
      };
    }
  }
  if (context.ok) {
    const current = readDrainBackoff(context.value.stateRoot, context.value.identity);
    if (current !== null && Date.parse(current.until) > now.getTime()) {
      return { kind: 'backing-off', until: current.until, reason: current.reason };
    }
  }

  // An empty pass would load the drain and the job environment only to report nothing.
  if (input.drain === undefined && context.ok) {
    const resolved = resolveBotContext({ checkoutRoot: input.checkoutRoot, skilledTree: input.skilledTree, env: resolveEnv });
    if (resolved.ok) {
      const folders = queueFolders(resolved.value.stateRoot, resolved.value.identity);
      if (listClaimed(folders).length === 0 && listInbox(folders).length === 0) {
        rmSync(drainBackoffFile(context.value.stateRoot, context.value.identity), { force: true });
        return { kind: 'drained', report: { lines: [], claimedAtStart: [], remaining: 0 } };
      }
    }
  }

  // launchd starts the drain job with a bare PATH, so the runs it dispatches get the executors pinned at install.
  const record = context.ok ? readInstallRecord(context.value.stateRoot, context.value.identity, DRAIN_ID) : null;
  const pinnedFolders = (record?.executors ?? []).flatMap((pin) => (pin.path !== null ? [dirname(pin.path)] : []));
  const env = record !== null && pinnedFolders.length > 0 ? withPathFirst(input.env ?? process.env, [...pinnedFolders, dirname(record.interpreter)]) : input.env;
  const result = await (input.drain ?? (await import('./request-drain.js')).drainQueue)({ ...input, ...(env !== undefined ? { env } : {}), resolveEnv });
  if (!context.ok) {
    // No identity, no state folder to remember a fault in; the throttle alone bounds the starts.
    return result.ok ? { kind: 'drained', report: result.value } : { kind: 'refused', reason: result.reason, detail: result.detail ?? null, backoffUntil: null };
  }
  const path = drainBackoffFile(context.value.stateRoot, context.value.identity);
  if (result.ok) {
    rmSync(path, { force: true });
    return { kind: 'drained', report: result.value };
  }
  // A pass a signal stopped found no fault: the process was told to end, by a reinstall, a bootout
  // or a service stop. The next start drains at once, and any window a real fault opened stands as it was.
  if (processStopping() !== null) return { kind: 'refused', reason: result.reason, detail: result.detail ?? null, backoffUntil: null };
  // A host stood down in the middle of a pass has no fault either, and a window would hold the queue back after its role returned.
  if (result.reason === 'host-not-active' || result.detail?.startsWith('host-not-active') === true) return { kind: 'refused', reason: result.reason, detail: result.detail ?? null, backoffUntil: null };
  const failures = (readDrainBackoff(context.value.stateRoot, context.value.identity)?.failures ?? 0) + 1;
  const until = new Date(now.getTime() + drainBackoffSeconds(failures) * 1000).toISOString();
  const reason = `${result.reason}${result.detail !== undefined ? `: ${result.detail}` : ''}`;
  mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  writeStateAtomic(path, { failures, until, reason } satisfies DrainBackoff);
  return { kind: 'refused', reason: result.reason, detail: result.detail ?? null, backoffUntil: until };
}

// ───────────────────────────────────────────────────────────────────
// 11. WORKFLOW APPROVAL
// ───────────────────────────────────────────────────────────────────

/** What one workflow approval file holds. */
export interface WorkflowApproval {
  schemaVersion: 1;
  workflowId: string;
  /** `sha256:` and the hex hash of the workflow file's bytes when it was approved. */
  digest: string;
  approvedAt: string;
}

/** What approving one workflow needs. */
export interface WorkflowApprovalInput {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  workflowId: string;
  now?: Date;
}

/**
 * Approve one workflow file by its sha256 under the state root, where no bot
 * run writes. The drain follows the workflow's chain only while the file still
 * hashes to this digest, so an edit after approval stops the chain until the
 * operator approves again. The file is read once, so the digest is of the very
 * bytes that parsed, and a link is refused.
 *
 * @returns The approval written, or `workflow-id-invalid`, or the workflow
 *   reader's refusal as `workflow.<reason>`. Nothing is written on a refusal.
 */
export function approveWorkflow(input: WorkflowApprovalInput): Result<WorkflowApproval> {
  if (!BOT_ID_PATTERN.test(input.workflowId)) return { ok: false, reason: 'workflow-id-invalid', detail: input.workflowId };
  const read = readWorkflowWithDigest(workflowFilePath(input.checkoutRoot, input.workflowId));
  if (!read.ok) return { ok: false, reason: `workflow.${read.reason}`, ...(read.detail !== undefined ? { detail: read.detail } : {}) };
  const approval: WorkflowApproval = {
    schemaVersion: 1,
    workflowId: input.workflowId,
    digest: read.value.digest,
    approvedAt: (input.now ?? new Date()).toISOString(),
  };
  writeStateFile(workflowApprovalFile(input.stateRoot, input.identity, input.workflowId), approval);
  return { ok: true, value: approval };
}
