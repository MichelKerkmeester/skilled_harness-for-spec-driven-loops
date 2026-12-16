// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Readiness
// ───────────────────────────────────────────────────────────────────
//
// A scheduled bot has several independent ways to be unable to run
// unattended, and each one has its own check elsewhere in the runtime. This
// module only joins those checks per bot into one read-only report: it adds
// no readiness rule of its own, names the command that closes each gap, and
// reads no secret value and writes nothing.
//
// A definition that does not parse stops the per-bot checks, because every
// later check reads the parsed definition. A host row that is unsettled stops
// every bot at once, because a host problem breaks every scheduled run on it.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { checkApproval, digestOf } from './approval.js';
import { readChannelConfig } from './channel.js';
import { replyPathState, REPLY_PATH_CHANNELS } from './channel-approval.js';
import { splitChatThread } from './channel-queue.js';
import { CHAT_CHANNELS, desktopUnavailableEvidence, linkedChatTarget, parseTarget, targetLinkedWhereRequired } from './delivery.js';
import { BOT_ID_PATTERN, definitionPath, readDefinition } from './definition.js';
import { INTAKE_PROVIDERS } from './event-adapters.js';
import { DEFAULT_INTAKE_PORT } from './event-intake.js';
import { firstRunSettled, listBotIds } from './first-run-setup.js';
import { checkInstallsFor, defaultSeams, INTAKE_ID_PREFIX, METERED_KEYS, readInstallRecord, SERVICE_PORTS } from './installer.js';
import { hostKeychainProgram, listSecrets } from './secrets.js';
import { EXECUTOR_LOGIN_STEP, FIRST_RUN_SCOPE, hostCheckSteps, isSettled, provenKinds, readSetupRecord } from './setup-steps.js';

import type { ChannelConfig, ChannelName, ConfiguredChannel } from './channel.js';
import type { BotDefinition } from './definition.js';
import type { ChatChannel } from './delivery.js';
import type { InstallCheck, InstallerSeams } from './installer.js';
import type { Result } from './repo-config.js';
import type { SecretListing, SecretStoreOptions } from './secrets.js';
import type { CheckRow, HostProbes, LoginProber, SetupRecord } from './setup-steps.js';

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
  /** Never called; accepted so a test can prove the report runs no login probe. */
  loginProbe?: LoginProber;
}

interface ReportContext {
  input: ReadinessInput;
  secrets: Result<SecretListing[]>;
  setup: Result<SetupRecord>;
  channelConfig: Result<ChannelConfig>;
  installCheck: Result<InstallCheck[]>;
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
  if (definition.trigger.kind === 'manual') return [];
  const refusal = checkApproval({
    stateRoot: context.input.stateRoot,
    identity: context.input.identity,
    checkoutRoot: context.input.checkoutRoot,
    botId,
    ...(context.input.skilledTree === undefined ? {} : { skilledTree: context.input.skilledTree }),
    definitionDigest: digestOf(bytes),
    listedReferences: definition.skillReferences,
  });
  if (refusal === null) return [];
  return [{ kind: 'approval', reason: refusal.cause, detail: refusal.detail, fix: `bots enable ${botId}` }];
}

function executorLoginGaps(context: ReportContext, definition: BotDefinition): Gap[] {
  const kind = definition.runtime.kind;
  if (kind === 'native') return [];
  const entry = context.setup.ok ? context.setup.value.scopes[FIRST_RUN_SCOPE]?.steps[EXECUTOR_LOGIN_STEP] : undefined;
  const proven = entry?.state === 'done' ? provenKinds(entry.detail) : [];
  if (proven.includes(kind)) return [];
  return [{
    kind: 'executor-login',
    reason: 'login-unproven',
    detail: `executor login for ${kind} is not proven`,
    fix: 'bots setup',
  }];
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
        reason: 'channel-not-linked',
        detail: `${desktopUnavailableEvidence(platform)}: ${chat.reason}`,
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
  if (!targetLinkedWhereRequired(context.input.stateRoot, context.input.identity, channel as ChatChannel, conversation)) {
    return [{
      kind: 'channel',
      reason: 'channel-not-linked',
      detail: `target ${resolvedTarget} is not linked to this host`,
      fix: `bots channel link ${channel}`,
    }];
  }
  if (REPLY_PATH_CHANNELS.includes(channel as ChannelName)) {
    const state = replyPathState(context.input.stateRoot, context.input.identity, channel as ChannelName);
    if (state.linked && !state.ready && state.reason !== null) {
      return [{
        kind: 'channel',
        reason: state.reason,
        detail: `reply path ${channel} is not ready: ${state.reason}`,
        fix: `bots channel link ${channel}`,
      }];
    }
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

function scheduleGaps(context: ReportContext, botId: string, definition: BotDefinition): Gap[] {
  if (!definition.enabled || definition.trigger.kind !== 'cron') return [];
  const record = readInstallRecord(context.input.stateRoot, context.input.identity, botId);
  if (record === null) {
    return [{
      kind: 'schedule',
      reason: 'schedule-not-installed',
      detail: `no install record for ${botId}`,
      fix: `bots schedule install ${botId}`,
    }];
  }
  const gaps: Gap[] = [];
  if (!context.installCheck.ok) {
    gaps.push({
      kind: 'schedule',
      reason: 'schedule-check-unreadable',
      detail: `the install check did not read: ${context.installCheck.reason}`,
      fix: `bots schedule install ${botId}`,
    });
  } else {
    const row = context.installCheck.value.find((candidate) => candidate.botId === botId);
    if (row?.status === 'needs-reinstall') {
      gaps.push({
        kind: 'schedule',
        reason: 'schedule-needs-reinstall',
        detail: `install needs-reinstall: ${row.reasons.join(', ')}`,
        fix: `bots schedule install ${botId}`,
      });
    }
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

// ───────────────────────────────────────────────────────────────────
// 4. REPORT AND LINES
// ───────────────────────────────────────────────────────────────────

/**
 * Read every bot of one checkout and join its readiness checks into one
 * report. It reads only and runs no probe, sender or fix.
 */
export async function botReadiness(input: ReadinessInput): Promise<ReadinessReport> {
  const env = input.env ?? process.env;
  const allIds = listBotIds(input.checkoutRoot);
  const botIds = input.botId === undefined ? allIds : allIds.filter((id) => id === input.botId);
  const host = (await hostRows(input)).filter((row) => !firstRunSettled(row.state)).map(hostGap);

  const context: ReportContext = {
    input,
    secrets: listSecrets(input.stateRoot, input.identity),
    setup: readSetupRecord(input.stateRoot, input.identity),
    channelConfig: readChannelConfig(input.stateRoot, input.identity),
    installCheck: checkInstallsFor({
      checkoutRoot: input.checkoutRoot,
      env,
      ...(input.seams === undefined ? {} : { seams: input.seams }),
    }),
  };

  const bots: BotReadiness[] = [];
  for (const botId of botIds) {
    if (!BOT_ID_PATTERN.test(botId)) {
      bots.push({ botId, ready: false, gaps: [definitionGap({ reason: 'bot-id-invalid', detail: botId })] });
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
    const gaps: Gap[] = [
      ...secretGaps(context, definition),
      ...approvalGaps(context, botId, definition, bytes),
      ...executorLoginGaps(context, definition),
      ...channelGaps(context, botId, definition),
      ...scheduleGaps(context, botId, definition),
    ];
    bots.push({ botId, ready: gaps.length === 0 && host.length === 0, gaps });
  }
  return { version: 1, host, bots };
}

function cleanLine(text: string): string {
  return text.replace(/[\t\r\n]+/g, ' ').trim();
}

/** The plain form: one line per ready bot or gap, and one line per host gap. */
export function formatReadiness(report: ReadinessReport): string[] {
  const lines: string[] = [];
  for (const gap of report.host) {
    lines.push(`host\t${gap.reason}\t${cleanLine(gap.detail)}\tfix ${cleanLine(gap.fix)}`);
  }
  for (const bot of report.bots) {
    if (bot.gaps.length === 0) {
      lines.push(`${bot.botId}\tready`);
      continue;
    }
    for (const gap of bot.gaps) {
      lines.push(`${bot.botId}\t${gap.kind}\t${gap.reason}\t${cleanLine(gap.detail)}\tfix ${cleanLine(gap.fix)}`);
    }
  }
  if (report.bots.length === 0 && report.host.length === 0) lines.push('bots: no bots defined');
  return lines;
}

/** Zero when every reported bot is ready and no host gap is open, else one. */
export function readinessExit(report: ReadinessReport): 0 | 1 {
  return report.host.length === 0 && report.bots.every((bot) => bot.ready) ? 0 : 1;
}
