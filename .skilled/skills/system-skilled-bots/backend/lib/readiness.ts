// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Readiness
// ───────────────────────────────────────────────────────────────────
//
// A scheduled bot has several independent ways to be unable to run
// unattended, and each one has its own check elsewhere in the runtime. This
// module only joins those checks per bot into one read-only report: it adds
// no readiness rule of its own, names the command that closes each gap, and
// reads no secret value and writes nothing. A note says something about this
// session rather than about the bot, so it never counts as a gap.
//
// A definition that does not parse stops the per-bot checks, because every
// later check reads the parsed definition. A host row that is unsettled stops
// every bot at once, because a host problem breaks every scheduled run on it.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { validateExecutorDispatchAllowed } from '../engine/executor-audit.js';
import { checkApproval, digestOf } from './approval.js';
import { readChannelConfig } from './channel.js';
import { ANSWER_KEY_SUFFIX, REPLY_PATH_CHANNELS, REPLY_TOPIC_SUFFIX } from './channel-approval.js';
import { linksFile, readLinks } from './channel-link.js';
import { splitChatThread } from './channel-queue.js';
import { CHAT_CHANNELS, desktopUnavailableEvidence, linkedChatTarget, parseTarget, targetLinkedWhereRequired } from './delivery.js';
import { BOT_ID_PATTERN, definitionPath, readDefinition } from './definition.js';
import { INTAKE_PROVIDERS } from './event-adapters.js';
import { DEFAULT_INTAKE_PORT } from './event-intake.js';
import { browserReadForCheckout, firstRunSettled, listBotIds, scheduledToolVersions } from './first-run-setup.js';
import { checkInstallsFor, defaultSeams, INTAKE_ID_PREFIX, METERED_KEYS, readInstallRecord, SERVICE_PORTS } from './installer.js';
import { hostKeychainProgram, listSecrets } from './secrets.js';
import { serveHostProbeFields } from './serve.js';
import { EXECUTOR_LOGIN_STEP, FIRST_RUN_SCOPE, hostCheckSteps, isSettled, provenKindsAtVersions, readSetupRecord } from './setup-steps.js';

import type { ExecutorConfig, ExecutorKind } from '../engine/executor-config.js';
import type { ChannelConfig, ChannelName, ConfiguredChannel } from './channel.js';
import type { BotDefinition } from './definition.js';
import type { ChatChannel } from './delivery.js';
import type { InstallCheck, InstallerSeams } from './installer.js';
import type { Result } from './repo-config.js';
import type { SecretListing, SecretStoreOptions } from './secrets.js';
import type { CheckRow, HostProbes, LoginProber, LoginProofVersions, SetupRecord } from './setup-steps.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The kind of readiness gap, one per adapter and one for an unparseable definition. */
export type GapKind = 'secret' | 'approval' | 'executor-login' | 'channel' | 'schedule' | 'host' | 'definition';

/** One typed readiness gap: what is missing, why, and the fix line that closes it. */
export interface Gap {
  kind: GapKind;
  reason: string;
  detail: string;
  fix: string;
}

/** One bot's readiness: ready only when it has no gap and the host has none. */
export interface BotReadiness {
  botId: string;
  ready: boolean;
  gaps: Gap[];
  /** What a reader should know that does not change readiness; absent when there is nothing to say. */
  notes?: string[];
}

/** The readiness document `bots status --ready --json` prints. */
export interface ReadinessReport {
  version: 1;
  host: Gap[];
  bots: BotReadiness[];
}

/** What the host-check fakes hand in, so a test never reaches the real host. */
export interface ReadinessHostOptions {
  platform?: NodeJS.Platform;
  probes?: Partial<HostProbes>;
  /** Precomputed host rows, used when a caller fakes the whole host check. */
  rows?: CheckRow[];
}

/** Everything one readiness read needs, with the seams tests fake. */
export interface ReadinessInput {
  checkoutRoot: string;
  stateRoot: string;
  identity: string;
  skilledTree?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  botId?: string;
  seams?: Partial<InstallerSeams>;
  secretOptions?: SecretStoreOptions;
  host?: ReadinessHostOptions;
  /** Replaces the process-ancestry and lockfile reads of the recursion guard. */
  guard?: { ancestryCmdlines?: string[]; statePaths?: string[] };
  /** Never called; accepted so a test can prove the report runs no login probe. */
  loginProbe?: LoginProber;
  /** The version of each kind's tool, defaulting to what the tool prints, so a test starts no real tool. */
  toolVersions?: (kinds: string[]) => LoginProofVersions;
}

interface ReportContext {
  input: ReadinessInput;
  secrets: Result<SecretListing[]>;
  setup: Result<SetupRecord>;
  channelConfig: Result<ChannelConfig>;
  installCheck: Result<InstallCheck[]> | null;
  /** One guard verdict per kind, because the ancestry read walks the process tree. */
  sessionNotes: Map<string, string[]>;
  /** One version read per kind, because each read starts that tool. */
  toolVersions: Map<string, string | null>;
}

const HOST_FIX_MARKER = '; fix: ';

// ───────────────────────────────────────────────────────────────────
// 2. HOST CHECK
// ───────────────────────────────────────────────────────────────────

function textOrNull(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

function nearestRealPath(path: string): string {
  let at = resolve(path);
  while (!existsSync(at)) {
    const parent = dirname(at);
    if (parent === at) return at;
    at = parent;
  }
  return realpathSync(at);
}

function botsPorts(input: ReadinessInput): Array<readonly [number, string]> {
  const ports = new Map<number, string>(SERVICE_PORTS);
  const intakePorts = INTAKE_PROVIDERS
    .map((provider) => readInstallRecord(input.stateRoot, input.identity, `${INTAKE_ID_PREFIX}${provider}`)?.port)
    .filter((port): port is number => typeof port === 'number');
  for (const port of intakePorts.length === 0 ? [DEFAULT_INTAKE_PORT] : intakePorts) {
    if (!ports.has(port)) ports.set(port, 'the event intake');
  }
  return [...ports.entries()];
}

function defaultHostProbes(input: ReadinessInput): HostProbes {
  const env = input.env ?? process.env;
  let user: string;
  try {
    user = userInfo().username;
  } catch {
    user = env.USER ?? '';
  }
  const seams = { ...defaultSeams('linux'), ...(input.seams ?? {}) };
  return {
    user,
    stateRoot: input.stateRoot,
    ...serveHostProbeFields(env),
    loginctl: (args) => {
      const run = spawnSync('loginctl', args, { encoding: 'utf8', timeout: 10_000, env });
      return {
        status: run.error !== undefined ? null : run.status,
        stdout: run.stdout ?? '',
        stderr: run.error?.message ?? run.stderr ?? '',
      };
    },
    mounts: () => textOrNull('/proc/self/mounts'),
    realPath: nearestRealPath,
    // Docker marks its containers with /.dockerenv and Podman marks its own with /run/.containerenv, so either mark reads as a container.
    isContainer: () => existsSync('/.dockerenv') || existsSync('/run/.containerenv'),
    sockets: () => {
      const tables = ['/proc/net/tcp', '/proc/net/tcp6']
        .map(textOrNull)
        .filter((table): table is string => table !== null);
      return tables.length === 0 ? null : tables.join('\n');
    },
    ports: botsPorts(input),
    unitEnvironment: () => (seams.schedulerEnvironment === undefined ? null : seams.schedulerEnvironment()),
    meteredKeys: METERED_KEYS,
    meteredChosen: () => listBotIds(input.checkoutRoot).some((id) => {
      const definition = readDefinition(definitionPath(input.checkoutRoot, id));
      return definition.ok && definition.value.metered;
    }),
    browser: () => browserReadForCheckout(
      input.checkoutRoot,
      env,
      input.host?.platform ?? input.platform ?? process.platform,
    ),
  };
}

async function hostRows(input: ReadinessInput): Promise<CheckRow[]> {
  if (input.host?.rows !== undefined) return input.host.rows;
  const platform = input.host?.platform ?? input.platform ?? process.platform;
  if (platform !== 'linux') return [];
  const probes: HostProbes = { ...defaultHostProbes(input), ...(input.host?.probes ?? {}) };
  const rows: CheckRow[] = [];
  for (const step of hostCheckSteps(probes)) {
    const check = await step.check();
    rows.push({
      id: step.id,
      state: check.state,
      by: null,
      detail: check.detail,
      commands: isSettled(check.state) ? [] : step.commands(),
    });
  }
  return rows;
}

function hostGap(row: CheckRow): Gap {
  const detail = row.detail ?? row.state;
  const at = detail.lastIndexOf(HOST_FIX_MARKER);
  const detailFix = at === -1 ? null : detail.slice(at + HOST_FIX_MARKER.length);
  const fix = row.commands[0] ?? detailFix ?? detail;
  return { kind: 'host', reason: row.id, detail, fix };
}

// ───────────────────────────────────────────────────────────────────
// 3. PER-BOT ADAPTERS
// ───────────────────────────────────────────────────────────────────

function definitionGap(refusal: { reason: string; detail?: string }): Gap {
  const cause = refusal.detail === undefined ? refusal.reason : `${refusal.reason}: ${refusal.detail}`;
  return {
    kind: 'definition',
    reason: 'definition-unreadable',
    detail: `${cause}; run /doctor:bots (scripts/bot-check.cjs)`,
    fix: '/doctor:bots',
  };
}

function secretGaps(context: ReportContext, definition: BotDefinition): Gap[] {
  const name = definition.posture.secrets;
  if (name === null) return [];
  const fix = `bots secret set ${name}`;
  if (!context.secrets.ok) {
    return [{
      kind: 'secret',
      reason: context.secrets.reason === 'secret-store-unreadable' ? context.secrets.reason : 'secret-store-unreadable',
      detail: context.secrets.detail === undefined ? context.secrets.reason : `${context.secrets.reason}: ${context.secrets.detail}`,
      fix,
    }];
  }
  const row = context.secrets.value.find((listing) => listing.name === name);
  if (row === undefined) {
    return [{ kind: 'secret', reason: 'secret-missing', detail: `${name} is not in the vault index`, fix }];
  }
  if (row.backend === 'keychain') {
    const options: SecretStoreOptions = {
      ...(context.input.secretOptions ?? {}),
      ...(context.input.secretOptions?.env === undefined && context.input.env !== undefined ? { env: context.input.env } : {}),
      ...(context.input.secretOptions?.platform === undefined && context.input.platform !== undefined
        ? { platform: context.input.platform }
        : {}),
    };
    if (hostKeychainProgram(options) === null) {
      return [{
        kind: 'secret',
        reason: 'secret-unreadable',
        detail: `${name} is stored in the keychain and this host has no keychain program`,
        fix,
      }];
    }
  }
  return [];
}

function approvalGaps(context: ReportContext, botId: string, definition: BotDefinition, bytes: Buffer): Gap[] {
  let refusal: ReturnType<typeof checkApproval>;
  try {
    refusal = checkApproval({
      stateRoot: context.input.stateRoot,
      identity: context.input.identity,
      checkoutRoot: context.input.checkoutRoot,
      botId,
      ...(context.input.skilledTree === undefined ? {} : { skilledTree: context.input.skilledTree }),
      definitionDigest: digestOf(bytes),
      listedReferences: definition.skillReferences,
    });
  } catch (error: unknown) {
    return [{
      kind: 'approval',
      reason: 'approval-check-unreadable',
      detail: `the approval check could not read bots/config.json (${errorCode(error)})`,
      fix: `make bots/config.json readable, then run bots enable ${botId}`,
    }];
  }
  if (refusal === null) return [];
  return [{ kind: 'approval', reason: refusal.cause, detail: refusal.detail, fix: `bots enable ${botId}` }];
}

/** The version one kind's tool prints now, read once per report. */
function toolVersion(context: ReportContext, kind: string): string | null {
  const known = context.toolVersions.get(kind);
  if (known !== undefined) return known;
  const { env = process.env, seams, toolVersions } = context.input;
  const read = toolVersions?.([kind]) ?? scheduledToolVersions({ env, schedulerEnv: seams?.schedulerEnvironment }, [kind]);
  const version = read[kind] ?? null;
  context.toolVersions.set(kind, version);
  return version;
}

function executorLoginGaps(context: ReportContext, definition: BotDefinition): Gap[] {
  const kind = definition.runtime.kind;
  if (kind === 'native') return [];
  const entry = context.setup.ok ? context.setup.value.scopes[FIRST_RUN_SCOPE]?.steps[EXECUTOR_LOGIN_STEP] : undefined;
  // The tool is asked for its version only when a proof names its kind, so an unproven kind starts nothing.
  const named = entry?.state === 'done' && provenKindsAtVersions(entry.detail).includes(kind);
  if (named && provenKindsAtVersions(entry.detail, { [kind]: toolVersion(context, kind) }).includes(kind)) return [];
  return [{
    kind: 'executor-login',
    reason: 'login-unproven',
    detail: `executor login for ${kind} is not proven`,
    fix: 'bots setup',
  }];
}

function linksInvalidGap(context: ReportContext, channel: string, links: { reason: string; detail?: string }): Gap {
  return {
    kind: 'channel',
    reason: 'channel-links-invalid',
    detail: `the links file did not read for ${channel}: ${links.reason}${links.detail === undefined ? '' : `: ${links.detail}`}`,
    fix: `edit ${linksFile(context.input.stateRoot, context.input.identity)}`,
  };
}

function replyPathGaps(context: ReportContext, channel: ChannelName, secretName: string): Gap[] {
  const links = readLinks(context.input.stateRoot, context.input.identity);
  if (!links.ok) return [linksInvalidGap(context, channel, links)];
  const linked = Object.values(links.value.links).some((record) => record.channel === channel);
  if (!linked) return [];
  const notReady = (reason: string, detail: string): Gap[] => [{
    kind: 'channel',
    reason,
    detail: `reply path ${channel} is not ready: ${detail}`,
    fix: `bots channel link ${channel}`,
  }];
  if (!context.secrets.ok) {
    const cause = context.secrets.detail === undefined ? context.secrets.reason : `${context.secrets.reason}: ${context.secrets.detail}`;
    return notReady(`${channel}-reply-unset`, `the vault index did not read (${cause})`);
  }
  const names = new Set(context.secrets.value.map((listing) => listing.name));
  const topicName = `${secretName}${REPLY_TOPIC_SUFFIX}`;
  if (!names.has(topicName)) return notReady(`${channel}-reply-unset`, `${topicName} is not in the vault index`);
  const keyName = `${secretName}${ANSWER_KEY_SUFFIX}`;
  if (!names.has(keyName)) return notReady(`${channel}-answer-key-unset`, `${keyName} is not in the vault index`);
  return [];
}

function channelGapsForTarget(context: ReportContext, botId: string, target: string): Gap[] {
  const parsed = parseTarget(target);
  if (!parsed.known) {
    return [{
      kind: 'channel',
      reason: 'channel-unsupported',
      detail: `target ${target} names an unsupported channel`,
      fix: `edit bots/${botId}/BOT.md`,
    }];
  }
  let resolvedTarget = target;
  if (parsed.channel === 'desktop') {
    const platform = context.input.platform ?? process.platform;
    if (platform === 'darwin') return [];
    const chat = linkedChatTarget(context.input.stateRoot, context.input.identity);
    if (!chat.ok) {
      return [{
        kind: 'channel',
        reason: chat.reason === 'channel-links-invalid' ? 'channel-links-invalid' : 'channel-not-linked',
        detail: `${desktopUnavailableEvidence(platform)}: ${chat.reason}${chat.detail === undefined ? '' : `: ${chat.detail}`}`,
        fix: 'bots channel link <channel>',
      }];
    }
    if (chat.value === null) {
      return [{
        kind: 'channel',
        reason: 'channel-not-linked',
        detail: desktopUnavailableEvidence(platform),
        fix: 'bots channel link <channel>',
      }];
    }
    resolvedTarget = chat.value;
  }

  const { channel } = parseTarget(resolvedTarget);
  if (!(CHAT_CHANNELS as readonly string[]).includes(channel)) return [];
  const colon = resolvedTarget.indexOf(':');
  const address = colon === -1 ? '' : resolvedTarget.slice(colon + 1).trim();
  const { chatId: conversation } = splitChatThread(channel, address);
  if (conversation === '') {
    return [{
      kind: 'channel',
      reason: 'channel-conversation-missing',
      detail: `target ${resolvedTarget} names ${channel} with no conversation`,
      fix: `edit bots/${botId}/BOT.md`,
    }];
  }

  if (!context.channelConfig.ok) {
    return [{
      kind: 'channel',
      reason: context.channelConfig.reason,
      detail: context.channelConfig.detail === undefined
        ? context.channelConfig.reason
        : `${context.channelConfig.reason}: ${context.channelConfig.detail}`,
      fix: `bots setup channel ${channel}`,
    }];
  }
  const entry = context.channelConfig.value.channels[channel as ConfiguredChannel];
  if (entry === undefined) {
    return [{
      kind: 'channel',
      reason: `${channel}-not-set-up`,
      detail: `target ${resolvedTarget} names ${channel}, which has no channel config entry`,
      fix: `bots setup channel ${channel}`,
    }];
  }
  if (channel === 'sms') {
    const links = readLinks(context.input.stateRoot, context.input.identity);
    if (!links.ok) return [linksInvalidGap(context, channel, links)];
    if (!targetLinkedWhereRequired(context.input.stateRoot, context.input.identity, channel as ChatChannel, conversation)) {
      return [{
        kind: 'channel',
        reason: 'channel-not-linked',
        detail: `target ${resolvedTarget} is not linked to this host`,
        fix: `bots channel link ${channel}`,
      }];
    }
  }
  if (REPLY_PATH_CHANNELS.includes(channel as ChannelName)) {
    const gaps = replyPathGaps(context, channel as ChannelName, entry.secret);
    if (gaps.length > 0) return gaps;
  }
  return [];
}

function channelGaps(context: ReportContext, botId: string, definition: BotDefinition): Gap[] {
  const delivery = definition.delivery;
  if (delivery.mode === 'local-only') return [];
  const targets: string[] = [];
  const add = (target: string): void => {
    const trimmed = target.trim();
    if (trimmed !== '' && !targets.includes(trimmed)) targets.push(trimmed);
  };
  for (const target of delivery.targets) add(target);
  if (delivery.onFailure !== null) for (const target of delivery.onFailure) add(target);
  return targets.flatMap((target) => channelGapsForTarget(context, botId, target));
}

function installCheckFor(context: ReportContext): Result<InstallCheck[]> {
  if (context.installCheck !== null) return context.installCheck;
  try {
    context.installCheck = checkInstallsFor({
      checkoutRoot: context.input.checkoutRoot,
      env: context.input.env ?? process.env,
      ...(context.input.seams === undefined ? {} : { seams: context.input.seams }),
    });
  } catch (error: unknown) {
    context.installCheck = {
      ok: false,
      reason: 'schedule-check-unreadable',
      detail: errorCode(error),
    };
  }
  return context.installCheck;
}

function scheduleGaps(context: ReportContext, botId: string, definition: BotDefinition): Gap[] {
  if (!definition.enabled || definition.trigger.kind !== 'cron') return [];
  const record = readInstallRecord(context.input.stateRoot, context.input.identity, botId);
  const installCheck = installCheckFor(context);
  if (!installCheck.ok) {
    const gaps: Gap[] = [{
      kind: 'schedule',
      reason: 'schedule-check-unreadable',
      detail: `the install check did not read: ${installCheck.reason}${installCheck.detail === undefined ? '' : `: ${installCheck.detail}`}`,
      fix: `bots schedule install ${botId}`,
    }];
    if (record?.hold != null) {
      gaps.push({
        kind: 'schedule',
        reason: 'schedule-held',
        detail: `install record holds the job until enabled (${record.hold})`,
        fix: `bots enable ${botId}`,
      });
    }
    return gaps;
  }
  if (record === null) {
    return [{
      kind: 'schedule',
      reason: 'schedule-not-installed',
      detail: `no install record for ${botId}`,
      fix: `bots schedule install ${botId}`,
    }];
  }
  const gaps: Gap[] = [];
  const row = installCheck.value.find((candidate) => candidate.botId === botId);
  if (row?.status === 'needs-reinstall') {
    gaps.push({
      kind: 'schedule',
      reason: 'schedule-needs-reinstall',
      detail: `install needs-reinstall: ${row.reasons.join(', ')}`,
      fix: `bots schedule install ${botId}`,
    });
  }
  if (record.hold !== null) {
    gaps.push({
      kind: 'schedule',
      reason: 'schedule-held',
      detail: `install record holds the job until enabled (${record.hold})`,
      fix: `bots enable ${botId}`,
    });
  }
  return gaps;
}

/**
 * Whether a run started from this session would be refused because the session
 * is hosted by the bot's own executor. A schedule runs outside the session, so
 * the answer is a note and never a gap.
 */
function sessionNotes(context: ReportContext, definition: BotDefinition): string[] {
  const kind = definition.runtime.kind;
  if (kind === 'native') return [];
  const known = context.sessionNotes.get(kind);
  if (known !== undefined) return known;
  let notes: string[] = [];
  try {
    const verdict = validateExecutorDispatchAllowed(
      { kind: kind as ExecutorKind } as ExecutorConfig,
      { env: context.input.env ?? process.env, ...(context.input.guard ?? {}) },
    );
    if (!verdict.allowed) {
      notes = [`a run from this session would be refused by the recursion guard (${verdict.layer} layer); run it from a plain terminal or on its schedule`];
    }
  } catch (error: unknown) {
    notes = [`the recursion guard did not read, so a run from this session may be refused (${errorCode(error)})`];
  }
  context.sessionNotes.set(kind, notes);
  return notes;
}

/**
 * The note an opted-in bot gets when its stored secret is older than its
 * limit. It is built from the vault index row the report already read, so it
 * names the secret and its age and never reads the value, and like every
 * note it never changes readiness.
 */
function secretAgeNotes(context: ReportContext, definition: BotDefinition): string[] {
  const limit = definition.secretMaxAgeDays;
  const name = definition.posture.secrets;
  if (limit === null || name === null || !context.secrets.ok) return [];
  const row = context.secrets.value.find((listing) => listing.name === name);
  if (row === undefined) return [];
  // A date in the future reads as a negative age, which no limit reaches, so it earns no note.
  const ageDays = Math.floor((Date.now() - Date.parse(row.updatedAt)) / 86_400_000);
  if (ageDays <= limit) return [];
  return [`secret-old: ${name} is ${ageDays} days old, over the limit of ${limit} days, run bots secret set ${name}`];
}

// ───────────────────────────────────────────────────────────────────
// 4. REPORT AND LINES
// ───────────────────────────────────────────────────────────────────

/** A filesystem error's code, or its message when it carries no code. */
function errorCode(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (typeof code === 'string' && code !== '') return code;
  return error instanceof Error ? error.message : String(error);
}

interface BotFolderScan {
  ids: string[];
  unreadable: Array<{ botId: string; detail: string }>;
  rootError: string | null;
}

/**
 * The bot folders of one checkout with unreadable folders kept as typed
 * entries. A missing bots/ folder is an empty checkout; any other read
 * failure is a gap, because a permission error must never hide defined bots.
 */
function scanBotFolders(checkoutRoot: string): BotFolderScan {
  const botsDir = join(checkoutRoot, botsFolder(checkoutRoot));
  let names: string[];
  try {
    names = readdirSync(botsDir);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return { ids: [], unreadable: [], rootError: null };
    return { ids: [], unreadable: [], rootError: errorCode(error) };
  }
  const ids: string[] = [];
  const unreadable: Array<{ botId: string; detail: string }> = [];
  for (const name of names.sort()) {
    try {
      if (statSync(join(botsDir, name, 'BOT.md')).isFile()) ids.push(name);
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code === 'ENOENT' || code === 'ENOTDIR') continue;
      ids.push(name);
      unreadable.push({ botId: name, detail: `${botsFolder(checkoutRoot)}/${name} could not be read (${errorCode(error)})` });
    }
  }
  return { ids: ids.sort(), unreadable, rootError: null };
}

/**
 * Read every bot of one checkout and join its readiness checks into one
 * report. It reads only and runs no probe, sender or fix.
 */
export async function botReadiness(input: ReadinessInput): Promise<ReadinessReport> {
  const scan = scanBotFolders(input.checkoutRoot);
  const botIds = input.botId === undefined ? scan.ids : scan.ids.filter((id) => id === input.botId);
  const host = (await hostRows(input)).filter((row) => !firstRunSettled(row.state)).map(hostGap);

  const context: ReportContext = {
    input,
    secrets: listSecrets(input.stateRoot, input.identity),
    setup: readSetupRecord(input.stateRoot, input.identity),
    channelConfig: readChannelConfig(input.stateRoot, input.identity),
    installCheck: null,
    sessionNotes: new Map(),
    toolVersions: new Map(),
  };

  const bots: BotReadiness[] = [];
  if (scan.rootError !== null) {
    bots.push({
      botId: input.botId ?? 'bots',
      ready: false,
      gaps: [definitionGap({ reason: 'bots-unreadable', detail: `the ${botsFolder(input.checkoutRoot)}/ folder could not be read (${scan.rootError})` })],
    });
  }
  for (const botId of botIds) {
    if (!BOT_ID_PATTERN.test(botId)) {
      bots.push({ botId, ready: false, gaps: [definitionGap({ reason: 'bot-id-invalid', detail: botId })] });
      continue;
    }
    const unreadable = scan.unreadable.find((row) => row.botId === botId);
    if (unreadable !== undefined) {
      bots.push({ botId, ready: false, gaps: [definitionGap({ reason: 'definition-unreadable', detail: unreadable.detail })] });
      continue;
    }
    const path = definitionPath(input.checkoutRoot, botId);
    let bytes: Buffer | null = null;
    try {
      bytes = readFileSync(path);
    } catch {
      bytes = null;
    }
    const parsed = readDefinition(path);
    if (!parsed.ok || bytes === null) {
      const refusal = parsed.ok ? { reason: 'definition-unreadable', detail: path } : parsed;
      bots.push({ botId, ready: false, gaps: [definitionGap(refusal)] });
      continue;
    }
    const definition = parsed.value;
    if (definition.id !== botId) {
      bots.push({
        botId,
        ready: false,
        gaps: [definitionGap({ reason: 'id-mismatch', detail: `${botsFolder(input.checkoutRoot)}/${botId}/BOT.md` })],
      });
      continue;
    }
    const gaps: Gap[] = [
      ...secretGaps(context, definition),
      ...approvalGaps(context, botId, definition, bytes),
      ...executorLoginGaps(context, definition),
      ...channelGaps(context, botId, definition),
      ...scheduleGaps(context, botId, definition),
    ];
    const notes = [...sessionNotes(context, definition), ...secretAgeNotes(context, definition)];
    bots.push({ botId, ready: gaps.length === 0 && host.length === 0, gaps, ...(notes.length === 0 ? {} : { notes }) });
  }
  return { version: 1, host, bots };
}

function cleanLine(text: string): string {
  return text.replace(/[\t\r\n]+/g, ' ').trim();
}

/** The plain form: one line per ready bot or gap, each bot's notes under it, and one line per host gap. */
export function formatReadiness(report: ReadinessReport): string[] {
  const lines: string[] = [];
  for (const gap of report.host) {
    lines.push(`host\t${gap.reason}\t${cleanLine(gap.detail)}\tfix ${cleanLine(gap.fix)}`);
  }
  for (const bot of report.bots) {
    if (bot.ready) {
      lines.push(`${bot.botId}\tready`);
    } else if (bot.gaps.length === 0) {
      const reasons = report.host.map((gap) => gap.reason).join(', ');
      lines.push(`${bot.botId}\thost-blocked\t${reasons === '' ? 'not ready' : `blocked by host gap ${reasons}`}`);
    } else {
      for (const gap of bot.gaps) {
        lines.push(`${bot.botId}\t${gap.kind}\t${gap.reason}\t${cleanLine(gap.detail)}\tfix ${cleanLine(gap.fix)}`);
      }
    }
    for (const note of bot.notes ?? []) lines.push(`${bot.botId}\tnote\t${cleanLine(note)}`);
  }
  if (report.bots.length === 0 && report.host.length === 0) lines.push('bots: no bots defined');
  return lines;
}

/** Zero when every reported bot is ready and no host gap is open, else one. */
export function readinessExit(report: ReadinessReport): 0 | 1 {
  return report.host.length === 0 && report.bots.every((bot) => bot.ready) ? 0 : 1;
}
