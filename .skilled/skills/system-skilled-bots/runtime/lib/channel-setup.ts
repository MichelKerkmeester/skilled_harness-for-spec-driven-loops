// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Setup (one step table per channel)
// ───────────────────────────────────────────────────────────────────
//
// One command per channel takes an operator from nothing to a linked chat,
// and every step is re-checked live so a rerun resumes where the last one
// stopped instead of trusting its own record. Every host change waits for a
// typed yes from the caller's confirm, so setup never installs a tool, a brew
// formula or a job on its own. The channel's own sheet supplies the lines
// only the operator can follow. No stored value is ever printed, logged or
// passed on a command line, except the one verify token line that Meta's
// panel needs.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { channelLockFile, readChannelConfig, readListenerHealth, withStateLock, writeChannelConfig } from './channel.js';
import { clearDiscordHealth, createDiscordTransport } from './channel-discord.js';
import { createIMessageTransport, realIMessageDatabasePath } from './channel-imessage.js';
import { channelSecretMax, readLinks, readRoster, rosterAdd, startLink, unlinkChannel } from './channel-link.js';
import { createEmailTransport, EMAIL_ADDRESS_SUFFIX, EMAIL_AUTHSERV_SUFFIX, EMAIL_IMAP_SUFFIX, EMAIL_REFERENCE_KEY_SUFFIX, EMAIL_SMTP_SUFFIX } from './channel-email.js';
import { createMatrixTransport, MATRIX_HOMESERVER_SUFFIX, MATRIX_OPERATOR_SUFFIX, readMatrixWindowCrowd } from './channel-matrix.js';
import { createNtfyTransport, NTFY_LINK_SUFFIX, NTFY_SERVER_SUFFIX } from './channel-ntfy.js';
import { createSignalTransport, SIGNAL_DAEMON_URL } from './channel-signal.js';
import { createSlackTransport } from './channel-slack.js';
import { createSmsTransport, SMS_ACCOUNT_SID_SUFFIX, SMS_FROM_SUFFIX, SMS_LISTEN_HOST, SMS_LISTEN_PORT, SMS_WEBHOOK_URL_SUFFIX } from './channel-sms.js';
import { createTeamsTransport, TEAMS_APP_ID_SUFFIX, TEAMS_LISTEN_HOST, TEAMS_LISTEN_PORT, TEAMS_TENANT_ID_SUFFIX, TEAMS_WEBHOOK_PATH } from './channel-teams.js';
import { createTelegramTransport } from './channel-telegram.js';
import { createWebPushTransport, readWebPushOrigin, WEBPUSH_ORIGIN_SUFFIX, WEBPUSH_VAPID_SUFFIX, webpushLinkUrl } from './channel-webpush.js';
import {
  createWhatsAppTransport,
  WHATSAPP_APP_SECRET_SUFFIX,
  WHATSAPP_PHONE_NUMBER_ID_SUFFIX,
  WHATSAPP_VERIFY_TOKEN_SUFFIX,
} from './channel-whatsapp.js';
import { findOnPath, HOST_TOOLS, installPlan, uninstallPlan } from './host-tools.js';
import { enableSchedule, installSchedule, readInstallRecord, serviceJob, uninstallSchedule } from './installer.js';
import { WHATSAPP_LOCAL_URL } from './plist-render.js';
import { forgetSecret, readSecretsIndex, resolveSecret, setSecret } from './secrets.js';
import {
  checkDocument,
  checkExit,
  checkSteps,
  deleteSetupScope,
  readSetupRecord,
  removalPlan,
  runSteps,
  updateSetupScope,
} from './setup-steps.js';
import { identityStatePaths } from './state-root.js';
import { generateVapidPrivateKey } from './webpush-crypto.js';

import type { ChannelConfig, ConfiguredChannel } from './channel.js';
import type { IMessageProbeResult } from './channel-imessage.js';
import type { LinksFile } from './channel-link.js';
import type { MatrixProbeResult } from './channel-matrix.js';
import type { NtfyProbeResult } from './channel-ntfy.js';
import type { ProbeResult as SignalProbeResult } from './channel-signal.js';
import type { SmsProbeResult } from './channel-sms.js';
import type { ProbeResult as TelegramProbeResult } from './channel-telegram.js';
import type { WebPushProbeResult } from './channel-webpush.js';
import type { HostTool } from './host-tools.js';
import type { InstallerSeams, TunnelSpec } from './installer.js';
import type { Result } from './repo-config.js';
import type { SecretBackend, SecretStoreOptions } from './secrets.js';
import type { CheckDocument, CheckRow, RunOutcome, SetupStep, StepApply, StepUndo } from './setup-steps.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Which tunnel setup asks cloudflared to run for a channel that needs a public address. */
export type TunnelKind = 'quick' | 'named' | 'own';

/** The name a named tunnel carries, so the callback URL a provider was given survives a restart. */
export const TUNNEL_NAME = 'skilled-bots';

/**
 * The shape `--hostname` accepts: a host name with an optional port.
 *
 * A value that fails it is refused before any step runs, because a host with a
 * space or a scheme reaches a fetch as an unparseable URL, and that error
 * quotes the whole address the verify token travels in.
 */
export const HOSTNAME_PATTERN = /^[A-Za-z0-9.-]+(:[0-9]{1,5})?$/;

/** How long the link step waits between polls, so a code is checked twice a minute without a busy loop. */
export const LINK_POLL_MS = 2_000;

/** The suffix the Slack transport adds to the base name to find its bot token. */
export const SLACK_BOT_SUFFIX = '-bot';

/** The rule the iMessage platform step refuses with. */
const IMESSAGE_ON_MAC_ONLY = 'imessage runs only on a Mac signed in to Messages, never on a Linux host';

/** What the iMessage terms step prints before it asks, so the yes is given knowing all three. */
const IMESSAGE_TERMS_LINES: readonly string[] = Object.freeze([
  "bots: whether Apple's terms allow automating Messages is unknown; read the Apple Media Services and macOS terms and decide for yourself",
  'bots: every post goes out as your own Apple ID, and a handle can be spoofed or recycled, so iMessage may only answer a prompt and never starts a run',
  'bots: the listener reads ~/Library/Messages/chat.db, so the node binary needs Full Disk Access in System Settings, Privacy & Security',
  'bots: macOS asks once whether the listener may control Messages; after linking, send one test from a terminal with bots channel send imessage <handle> <text> so that prompt appears while you are there',
]);

/** Everything a step asks of the terminal, so a test drives setup with no tty and no prompt. */
export interface SetupIo {
  /** Prints one line of a plan or of the channel's manual steps. */
  out(line: string): void;
  /** Prints the commands, asks `Type yes to run them:` and resolves true only for the answer `yes`. */
  confirm(commands: string[]): Promise<boolean>;
  /** Reads one value with echo off; null when nothing was entered. */
  promptSecret(name: string): Promise<string | null>;
  /** Runs a host command attached to the terminal (signal-cli link prints its QR code there). */
  runInteractive(argv: string[]): number | null;
}

/** Everything a step reads from the host, so a test runs setup with no clock, no network and no package manager. */
export interface SetupHost {
  /** PATH for tool lookups. */
  env: NodeJS.ProcessEnv;
  /** Runs brew install and brew uninstall, the only two host commands setup starts on its own. */
  run(argv: string[]): { status: number | null; stdout: string; stderr: string };
  /** The clock the link wait reads, so a test advances time instead of sleeping. */
  now(): Date;
  /** The wait between link polls, so a test never sleeps for real. */
  sleep(ms: number): Promise<void>;
  /** Random bytes as hex, for the verify token and the handshake challenge. */
  randomHex(bytes: number): string;
  /** Every probe and handshake uses this, never the global fetch. */
  fetch: typeof globalThis.fetch;
}

/** The launchd jobs a channel needs, so a test installs nothing and the CLI hands the installer in. */
export interface SetupJobs {
  /**
   * Whether the job is installed, still carries labels and is not held. A
   * first install lands held disabled, so a job that was never enabled does
   * not count as installed and the step that owns it runs again.
   */
  installed(id: string): boolean;
  /**
   * Whether the installer holds a record with labels for the job, held disabled or not. A seam
   * that leaves it out reads every job as absent here, so only `installed` decides.
   */
  present?(id: string): boolean;
  /** Writes the job and its record, or refuses with the installer's own reason. */
  install(id: string, extra: { toolPath?: string; tunnel?: TunnelSpec }): Result<unknown>;
  /** Loads an installed job, so a boot and a login start it. */
  enable(id: string): Result<unknown>;
  /** Removes an installed job and its record. */
  uninstall(id: string): Result<unknown>;
}

/** Everything one setup verb reads, so the same table serves setup, --check and --plan. */
export interface ChannelSetupOptions {
  /** The resolved user-level state root. */
  stateRoot: string;
  /** An `owner/name` identity. */
  identity: string;
  /** The checkout the jobs run against. */
  checkoutRoot: string;
  /** The channel whose steps this run walks. */
  channel: ConfiguredChannel;
  /** The operator the first roster owner and every stored value are attributed to, or null when none resolved. */
  actor: string | null;
  /** --secret: the base vault name, else the config entry's, else the channel name. */
  secret?: string | null;
  /** The tunnel a public-facing channel uses. WhatsApp only, and named by default. */
  tunnel?: TunnelKind;
  /** --hostname: the public host a named or own tunnel answers on. */
  hostname?: string | null;
  /** Passed to setSecret, so tests store into the file backend and the CLI lets the host decide. */
  secretStore?: SecretBackend;
  /** Where the store reads its environment and its platform from. */
  secretOptions?: SecretStoreOptions;
  /** The terminal a step prints to and asks through. */
  io: SetupIo;
  /** The host a step probes and runs commands on. */
  host: SetupHost;
  /** The install verb a job step calls. */
  jobs: SetupJobs;
  /** The platform the iMessage gate reads. Defaults to process.platform; a test passes another. */
  platform?: NodeJS.Platform;
  /** The Messages database the iMessage probe opens. Defaults to the account's own; a test passes a fixture. */
  imessageDatabase?: string;
}

/** The name a probe read, kept beside the steps so the link step can print the address it found. */
interface ProbedName {
  name: string | null;
}

/**
 * What one channel's probe answered. Every transport shares a passing answer
 * and a missing secret, then differs in how it names a failure, so the failure
 * line reads this union instead of one transport's own set.
 */
type ProbeAnswer = SignalProbeResult | TelegramProbeResult | NtfyProbeResult | WebPushProbeResult | IMessageProbeResult | SmsProbeResult | MatrixProbeResult;

/** The probe answers a failure prints a line for, because a passing probe already returned. */
type ProbeFailure = Extract<ProbeAnswer, { ok: false }>;

/** An undo a removal runs itself, so a tool setup installed keeps its own yes. */
type DirectUndo = Exclude<Exclude<StepUndo, null>, { kind: 'brew' }>;

// ───────────────────────────────────────────────────────────────────
// 2. NAMES
// ───────────────────────────────────────────────────────────────────

/**
 * The base name every secret of a channel derives from.
 *
 * The flag wins because an operator who named a base meant it. Otherwise the
 * channel config's own entry wins, so a rerun keeps the name the first run
 * stored under instead of asking again under a second name. A channel with
 * neither is still setup-ready under its own name.
 */
function baseName(options: ChannelSetupOptions): string {
  if (typeof options.secret === 'string' && options.secret !== '') return options.secret;
  const config = readChannelConfig(options.stateRoot, options.identity);
  if (config.ok) {
    const entry = config.value.channels[options.channel];
    if (entry !== undefined) return entry.secret;
  }
  return options.channel;
}

// ───────────────────────────────────────────────────────────────────
// 3. STEPS
// ───────────────────────────────────────────────────────────────────

/**
 * One host tool a channel needs.
 *
 * The lookup reads PATH and never spawns, so a check names the same plan the
 * apply would run. A machine without brew gets one line to run by hand,
 * because setup has no other package manager and a piped installer would run
 * outside the yes the operator gave.
 */
function toolStep(options: ChannelSetupOptions, tool: HostTool): SetupStep {
  return {
    id: `tool:${tool.name}`,
    commands: () => {
      const plan = installPlan(tool, options.host.env);
      return plan.kind === 'install' ? [plan.command] : [];
    },
    check: async () =>
      findOnPath(tool.name, options.host.env) === null
        ? { state: 'missing', detail: null }
        : { state: 'done', detail: null },
    apply: async () => {
      const plan = installPlan(tool, options.host.env);
      if (plan.kind === 'manual') {
        options.io.out(plan.line);
        return { state: 'manual', detail: plan.line };
      }
      if (!(await options.io.confirm([plan.command]))) return { state: 'waiting', detail: 'setup-waiting' };
      const run = options.host.run(plan.argv);
      if (run.status === 0) return { state: 'done', detail: null, undo: { kind: 'brew', tool: tool.name } };
      return { state: 'failed', detail: `brew install ${tool.formula} exited ${run.status}` };
    },
  };
}

/**
 * Store one value under one name, attributed to the operator, and never return
 * the value.
 *
 * Every step that stores reaches this one call, so a value's backend, its
 * attribution and the text of its refusal read the same whichever step asked.
 */
function storeSecret(options: ChannelSetupOptions, name: string, value: string): Result<unknown> {
  return setSecret({
    stateRoot: options.stateRoot,
    identity: options.identity,
    name,
    value,
    store: options.secretStore,
    setBy: options.actor,
    ...(options.secretOptions ?? {}),
  });
}

/**
 * One value the channel stores, asked with echo off.
 *
 * A name already in the index is never asked again, so a rerun resumes past
 * it even when the listener or the job later needs repair. The value reaches
 * the store and never a line of output, a log or a command line.
 */
function secretStep(options: ChannelSetupOptions, name: string): SetupStep {
  return {
    id: `secret:${name}`,
    commands: () => [`bots secret set ${name}`],
    check: async () => {
      const index = readSecretsIndex(identityStatePaths(options.stateRoot, options.identity).secrets);
      if (!index.ok) return { state: 'unavailable', detail: index.reason };
      return index.value.entries[name] === undefined
        ? { state: 'missing', detail: null }
        : { state: 'done', detail: null };
    },
    apply: async () => {
      const value = await options.io.promptSecret(name);
      if (value === null || value === '') return { state: 'waiting', detail: `no value entered for ${name}` };
      const stored = storeSecret(options, name, value);
      if (!stored.ok) return { state: 'failed', detail: stored.reason };
      return { state: 'done', detail: null, undo: { kind: 'secret', name } };
    },
  };
}

/**
 * The verify token Meta's own panel asks for, generated here so the operator
 * never invents a value and never types one twice.
 *
 * The panel needs the value before the operator leaves the page and the store
 * will not show it again, so the line that hands it over is printed once and
 * is the only output in this module that ever holds a stored value. It never
 * reaches a detail, a log or a command line.
 */
function verifyTokenStep(options: ChannelSetupOptions, name: string): SetupStep {
  const asked = secretStep(options, name);
  return {
    id: `secret:${name}`,
    commands: () => [],
    check: asked.check,
    apply: async () => {
      const value = options.host.randomHex(32);
      const stored = storeSecret(options, name, value);
      if (!stored.ok) return { state: 'failed', detail: stored.reason };
      options.io.out(`bots: whatsapp verify token, enter it in the Meta panel now, it is not shown again: ${value}`);
      return { state: 'done', detail: null, undo: { kind: 'secret', name } };
    },
  };
}

/**
 * A key the host makes for itself, stored without ever being shown.
 *
 * Nobody types it and nobody reads it: the web push token key and VAPID key
 * are made here and read only by the transport, so no line, log or command
 * line ever holds them.
 */
function generatedSecretStep(options: ChannelSetupOptions, name: string, make: () => string): SetupStep {
  const asked = secretStep(options, name);
  return {
    id: `secret:${name}`,
    commands: () => [],
    check: asked.check,
    apply: async () => {
      const stored = storeSecret(options, name, make());
      if (!stored.ok) return { state: 'failed', detail: stored.reason };
      return { state: 'done', detail: null, undo: { kind: 'secret', name } };
    },
  };
}

/**
 * The Signal account number, whose step links this machine as a device first.
 *
 * signal-cli prints the QR code it links with on the terminal, so the operator
 * scans it while setup waits instead of running the command by hand. A number
 * stored before the device is linked would leave every send failing, so a link
 * that did not finish fails the step before the prompt. The number itself
 * reaches the store and never a line, exactly as any other stored value.
 */
function signalNumberStep(options: ChannelSetupOptions, name: string): SetupStep {
  const number = secretStep(options, name);
  return {
    id: `secret:${name}`,
    commands: () => ['signal-cli link -n skilled-bots', `bots secret set ${name}`],
    check: number.check,
    apply: async () => {
      const tool = findOnPath('signal-cli', options.host.env);
      if (tool === null) return { state: 'failed', detail: 'signal-cli is not on PATH' };
      options.io.out('bots: scan the QR code signal-cli prints with Signal on your phone, under Settings, Linked devices');
      const status = options.io.runInteractive([tool, 'link', '-n', 'skilled-bots']);
      if (status !== 0) return { state: 'failed', detail: `signal-cli link exited ${String(status)}` };
      return number.apply();
    },
  };
}

/**
 * The channel config entry the listener reads.
 *
 * The write holds the config lock and keeps every other channel, because one
 * channel's setup must never switch off another. A config that does not read
 * is refused rather than replaced, so setup never drops an entry it could not
 * see.
 */
function configStep(options: ChannelSetupOptions, base: string): SetupStep {
  return {
    id: 'config',
    commands: () => [],
    check: async () => {
      const config = readChannelConfig(options.stateRoot, options.identity);
      if (!config.ok) return { state: 'unavailable', detail: config.reason };
      const entry = config.value.channels[options.channel];
      return entry !== undefined && entry.secret === base && entry.enabled
        ? { state: 'done', detail: null }
        : { state: 'missing', detail: null };
    },
    apply: async () =>
      withStateLock<StepApply>(channelLockFile(options.stateRoot, options.identity, 'config'), () => {
        const config = readChannelConfig(options.stateRoot, options.identity);
        if (!config.ok) return { state: 'failed', detail: refusalText(config) };
        const channels: ChannelConfig['channels'] = { ...config.value.channels };
        channels[options.channel] = { ...config.value.channels[options.channel], secret: base, enabled: true };
        writeChannelConfig(options.stateRoot, options.identity, { schemaVersion: 1, channels });
        return { state: 'done', detail: null, undo: null };
      }),
  };
}

/**
 * The platform iMessage needs. Messages exists only on a Mac, so on any other
 * host the walk stops here, before anything is written.
 */
function imessagePlatformStep(options: ChannelSetupOptions): SetupStep {
  const platform = options.platform ?? process.platform;
  const refusal = `bots: ${IMESSAGE_ON_MAC_ONLY}; this host is ${platform}. Nothing changed`;
  return {
    id: 'platform',
    commands: () => [],
    check: async () => (platform === 'darwin' ? { state: 'done', detail: null } : { state: 'unavailable', detail: refusal }),
    apply: async () => {
      if (platform === 'darwin') return { state: 'done', detail: null };
      options.io.out(refusal);
      return { state: 'failed', detail: refusal };
    },
  };
}

/**
 * The operator's own review of Apple's terms, recorded as `termsReviewed:
 * true` on the channel's config entry only after a typed yes.
 *
 * Whether Apple's terms allow the automation is unknown, the bot posts as the
 * operator's Apple ID and reading the database needs Full Disk Access, so the
 * step prints all three before it asks. The rest of the entry is kept, and an
 * entry the walk creates here stays switched off until the config step.
 */
function imessageTermsStep(options: ChannelSetupOptions, base: string): SetupStep {
  const record = 'record termsReviewed: true on the imessage channel config entry';
  return {
    id: 'terms',
    commands: () => [record],
    check: async () => {
      const config = readChannelConfig(options.stateRoot, options.identity);
      if (!config.ok) return { state: 'unavailable', detail: config.reason };
      return config.value.channels.imessage?.termsReviewed === true ? { state: 'done', detail: null } : { state: 'missing', detail: null };
    },
    apply: async () => {
      for (const line of IMESSAGE_TERMS_LINES) options.io.out(line);
      if (!(await options.io.confirm([record]))) return { state: 'waiting', detail: 'setup-waiting' };
      return withStateLock<StepApply>(channelLockFile(options.stateRoot, options.identity, 'config'), () => {
        const config = readChannelConfig(options.stateRoot, options.identity);
        if (!config.ok) return { state: 'failed', detail: refusalText(config) };
        const channels: ChannelConfig['channels'] = { ...config.value.channels };
        const entry = channels.imessage;
        channels.imessage = { ...entry, secret: entry?.secret ?? base, enabled: entry?.enabled ?? false, termsReviewed: true };
        writeChannelConfig(options.stateRoot, options.identity, { schemaVersion: 1, channels });
        return { state: 'done', detail: null, undo: null };
      });
    },
  };
}

/**
 * Whether the channel's transport can reach its provider with the stored
 * value.
 *
 * A listener that is already up passed its own probe, so its health answers
 * the check with no call. The apply calls the transport's probe once. A
 * failure prints the one line that names the secret or the address to fix.
 */
function probeStep(options: ChannelSetupOptions, base: string, probed: ProbedName): SetupStep {
  return {
    id: 'probe',
    commands: () => [],
    check: async () =>
      readListenerHealth(options.stateRoot, options.identity, options.channel).state === 'up'
        ? { state: 'done', detail: null }
        : { state: 'missing', detail: null },
    apply: async () => {
      const probe = createProbe(options, base);
      const result = await probe();
      // Only a public handle is worth naming, so an account number never reaches a line or the link step.
      const publicName = options.channel === 'telegram' || options.channel === 'slack' || options.channel === 'discord';
      if (result.ok) {
        if (publicName) probed.name = result.name;
        return { state: 'done', detail: publicName ? `ready as ${result.name}` : 'probe passed' };
      }
      const line = probeFailureLine(options.channel, base, result);
      options.io.out(line);
      return { state: 'failed', detail: line };
    },
  };
}

/**
 * The operator roster the link verb admits.
 *
 * The first owner is the one consent the roster itself needs, because every
 * later link is checked against it. A run with no resolved operator name
 * fails rather than writing an owner nobody answers to.
 */
function rosterStep(options: ChannelSetupOptions): SetupStep {
  const command = (): string => `bots channel roster add ${options.actor ?? '<name>'} --role owner`;
  return {
    id: 'roster',
    commands: () => [command()],
    check: async () =>
      readRoster(options.stateRoot, options.identity) === null
        ? { state: 'missing', detail: null }
        : { state: 'done', detail: null },
    apply: async () => {
      if (options.actor === null) {
        return {
          state: 'failed',
          detail: `no operator name resolved; rerun bots channel setup ${options.channel} --as <name>`,
        };
      }
      if (!(await options.io.confirm([command()]))) return { state: 'waiting', detail: 'setup-waiting' };
      const added = rosterAdd(options.stateRoot, options.identity, options.actor, 'owner');
      if (!added.ok) return { state: 'failed', detail: added.reason };
      return { state: 'done', detail: null, undo: null };
    },
  };
}

/**
 * One launchd job the channel needs, installed and loaded only after one
 * typed yes that names both commands.
 *
 * The tool a service job runs is pinned by absolute path at install time,
 * because launchd starts a job with a bare PATH and a bare name would resolve
 * another version or nothing at all. A service job whose tool this machine
 * does not hold fails before the yes, so a run never asks for a job it could
 * not install. A step that carries a warning prints it ahead of the yes, so an
 * operator who keeps a tunnel of their own learns what setup installs instead
 * of discovering it afterwards.
 */
function jobStep(options: ChannelSetupOptions, id: string, warning: string | null = null): SetupStep {
  const planned = (): string[] => [`bots schedule install ${id}`, `bots enable ${id}`];
  return {
    id: `job:${id}`,
    commands: planned,
    check: async () =>
      options.jobs.installed(id) ? { state: 'done', detail: null } : { state: 'missing', detail: null },
    apply: async () => {
      const tool = serviceTool(id);
      const toolPath = tool === null ? null : findOnPath(tool.name, options.host.env);
      if (tool !== null && toolPath === null) return { state: 'failed', detail: `${tool.name} is not on PATH` };
      if (warning !== null) options.io.out(warning);
      if (!(await options.io.confirm(planned()))) return { state: 'waiting', detail: 'setup-waiting' };
      const installed = options.jobs.install(id, toolPath === null ? {} : { toolPath });
      if (!installed.ok) return { state: 'failed', detail: refusalText(installed) };
      const enabled = options.jobs.enable(id);
      if (!enabled.ok) {
        // A job left in place under a refused enable would read as installed and stay unloaded,
        // so the install is undone and the next run installs and enables the job again.
        options.jobs.uninstall(id);
        return { state: 'failed', detail: refusalText(enabled) };
      }
      return { state: 'done', detail: null, undo: { kind: 'job', id } };
    },
  };
}

/** The tunnel a run builds, named by default because a quick tunnel answers on an address that does not survive a restart. */
function tunnelKind(options: ChannelSetupOptions): TunnelKind {
  return options.tunnel ?? 'named';
}

/** The detail a tunnel step records, so a later run reads the kind and the host back out of it. */
const TUNNEL_DETAIL = /^(quick|named|own) tunnel(?: at (\S+))?$/;

/** The detail a tunnel step records, so a later run reads the kind and the host back out of this text. */
function tunnelDetail(kind: TunnelKind, hostname: string | null): string {
  return hostname === null ? `${kind} tunnel` : `${kind} tunnel at ${hostname}`;
}

/**
 * The tunnel kind and the public host a run reads back from the record when
 * its flags name neither.
 *
 * A tunnel is installed once and the record keeps what was installed, so a
 * rerun and a check that name no flag walk the same tunnel instead of falling
 * back to the default kind and to loopback. A flag the operator gave always
 * wins, because a run that names a tunnel means it. A record that does not
 * read fills nothing, so a damaged record costs the fill and never the run.
 *
 * @param options - The run whose tunnel flags this reads.
 * @returns The same options with the missing fields filled, or the options unchanged.
 */
function recordedTunnel(options: ChannelSetupOptions): ChannelSetupOptions {
  if (options.channel !== 'whatsapp') return options;
  const wantsKind = options.tunnel === undefined;
  const wantsHost = options.hostname === undefined || options.hostname === null;
  if (!wantsKind && !wantsHost) return options;

  const record = readSetupRecord(options.stateRoot, options.identity);
  const detail = record.ok
    ? (record.value.scopes[channelScope(options.channel)]?.steps['job:tunnel:whatsapp']?.detail ?? null)
    : null;
  const parsed = detail === null ? null : TUNNEL_DETAIL.exec(detail);
  const kind = parsed === null ? null : (parsed[1] as TunnelKind);
  const hostname = parsed === null ? null : (parsed[2] ?? null);
  // A record written before the detail named the kind still names the job it installed, so the install record answers.
  const installed =
    kind === null && wantsKind
      ? (readInstallRecord(options.stateRoot, options.identity, 'tunnel:whatsapp')?.tunnel?.kind ?? null)
      : null;

  const filled: ChannelSetupOptions = { ...options };
  const resolved = kind ?? installed;
  if (wantsKind && resolved !== null) filled.tunnel = resolved;
  // A host read from the record passes the same check a --hostname flag does, so an edited record cannot send the handshake to a host with a path in it.
  if (wantsHost && hostname !== null && HOSTNAME_PATTERN.test(hostname)) filled.hostname = hostname;
  return filled;
}

/**
 * The commands a plan shows for the tunnel job.
 *
 * The job is installed by this step's own yes, so a plan that named the
 * schedule verb would print a command that refuses with no install record, and
 * an own tunnel installs no job at all. A run that already holds the record
 * names the two schedule verbs, which then work on their own.
 */
function tunnelPlan(options: ChannelSetupOptions, id: string, kind: TunnelKind, hostname: string | null): string[] {
  if (kind === 'own') return [];
  if (readInstallRecord(options.stateRoot, options.identity, id) !== null) return tunnelConfirm(id);
  if (kind === 'quick') return ['bots channel setup whatsapp --tunnel quick'];
  return [`bots channel setup whatsapp --tunnel named --hostname ${hostname ?? '<host>'}`];
}

/**
 * The two commands the tunnel step's yes runs.
 *
 * The yes is what the installer turns into the job and its load, so the
 * confirm names the two verbs that describe it, and once it has run the record
 * exists and those same lines work on their own.
 */
function tunnelConfirm(id: string): string[] {
  return [`bots schedule install ${id}`, `bots enable ${id}`];
}

/**
 * The tunnel job the WhatsApp listener answers through.
 *
 * A quick tunnel is one install and a new hostname on every start, so a
 * callback URL given to a provider breaks on the next restart, and a named
 * tunnel is the only kind that keeps it. Creating that name is the operator's
 * work, so a run with no --hostname prints what to do and stops instead of
 * guessing a host. An own tunnel belongs to the operator, so setup installs no
 * job, and its public host is the operator's own too, so a run without one
 * stops and asks for it instead of checking a handshake it cannot name.
 */
function tunnelStep(options: ChannelSetupOptions): SetupStep {
  const id = 'tunnel:whatsapp';
  const kind = tunnelKind(options);
  // The public host a tunnel answers on, as null when the run named none, so a
  // tunnel kind that cannot infer it stops at the same line whatever the reason.
  const hostname = typeof options.hostname === 'string' && options.hostname !== '' ? options.hostname : null;
  return {
    id: `job:${id}`,
    commands: () => tunnelPlan(options, id, kind, hostname),
    check: async () => {
      if (kind === 'own') {
        return hostname === null
          ? { state: 'missing', detail: null }
          : { state: 'skipped', detail: tunnelDetail(kind, hostname) };
      }
      if (!options.jobs.installed(id)) return { state: 'missing', detail: null };
      // The installed job's own record names its kind, because a flag that differs never reinstalls the job.
      const installedKind = readInstallRecord(options.stateRoot, options.identity, id)?.tunnel?.kind ?? kind;
      return { state: 'done', detail: tunnelDetail(installedKind, installedKind === 'quick' ? null : hostname) };
    },
    apply: async () => {
      if (kind === 'own' && hostname === null) {
        options.io.out(
          'bots: an own tunnel needs --hostname <host>, the public host that forwards to http://127.0.0.1:8787; run this again with --hostname <host>',
        );
        return { state: 'manual', detail: 'own tunnel needs --hostname' };
      }
      if (kind === 'named' && hostname === null) {
        options.io.out(
          `bots: a named tunnel needs --hostname <host>: run cloudflared tunnel login, cloudflared tunnel create ${TUNNEL_NAME} and cloudflared tunnel route dns ${TUNNEL_NAME} <host>, add an ingress rule that sends <host> to http://127.0.0.1:8787 in ~/.cloudflared/config.yml, then run this again with --hostname <host>`,
        );
        return { state: 'manual', detail: 'named tunnel needs --hostname' };
      }
      const toolPath = findOnPath('cloudflared', options.host.env);
      if (toolPath === null) return { state: 'failed', detail: 'cloudflared is not on PATH' };
      if (kind === 'quick') {
        options.io.out(
          'bots: warning: a quick tunnel gets a new hostname on every start, so the Meta callback URL breaks after a restart; a named tunnel keeps it',
        );
      }
      if (!(await options.io.confirm(tunnelConfirm(id)))) return { state: 'waiting', detail: 'setup-waiting' };
      const tunnel: TunnelSpec = kind === 'quick' ? { kind: 'quick' } : { kind: 'named', name: TUNNEL_NAME };
      const installed = options.jobs.install(id, { toolPath, tunnel });
      if (!installed.ok) return { state: 'failed', detail: refusalText(installed) };
      const enabled = options.jobs.enable(id);
      if (!enabled.ok) {
        // A job left in place under a refused enable would read as installed and stay unloaded,
        // so the install is undone and the next run installs and enables the job again.
        options.jobs.uninstall(id);
        return { state: 'failed', detail: refusalText(enabled) };
      }
      // The detail is what a later run reads the kind and the host back from, so it names both.
      return {
        state: 'done',
        detail: tunnelDetail(kind, hostname),
        undo: { kind: 'job', id },
      };
    },
  };
}

/**
 * One handshake GET, as null when it passed or the line naming where it
 * missed.
 *
 * The line carries the address without its query, because the query is where
 * the verify token travels and the operator reads the address to fix instead
 * of a value that is already stored. A fetch that throws quotes the whole URL
 * it was given, so the message keeps its reason and loses every copy of the
 * address and of the token the address carried.
 */
async function answerHandshake(
  options: ChannelSetupOptions,
  url: string,
  challenge: string,
  token: string,
): Promise<string | null> {
  const shown = url.split('?')[0];
  try {
    const response = await options.host.fetch(url, { method: 'GET' });
    if (response.status !== 200) return `bots: whatsapp handshake failed at ${shown}: HTTP ${response.status}`;
    const body = await response.text();
    return body === challenge
      ? null
      : `bots: whatsapp handshake failed at ${shown}: the listener answered 200 but did not echo the challenge`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const reason = message
      .split(url)
      .join(shown)
      .split(token)
      .join('<verify token>')
      .split(encodeURIComponent(token))
      .join('<verify token>');
    return `bots: whatsapp handshake failed at ${shown}: ${reason}`;
  }
}

/**
 * The line that hands the operator the address the provider's webhook calls.
 *
 * A named tunnel keeps one host across restarts, so the line names it. A quick
 * tunnel answers on an address only its own log holds, so that case names the
 * log instead of a host the next start would break.
 */
function callbackLine(options: ChannelSetupOptions): string {
  const hostname = options.hostname ?? null;
  const publicHost = hostname === null || tunnelKind(options) === 'quick' ? null : hostname;
  return publicHost === null
    ? "bots: whatsapp callback URL: the trycloudflare address in the tunnel job's log"
    : `bots: whatsapp callback URL: https://${publicHost}/`;
}

/**
 * The handshake the provider sends before it delivers a webhook.
 *
 * The listener answers it with the stored verify token, so the request proves
 * that token and the listener agree without either value being printed. A
 * listener that is up does not prove the handshake ran, because launchd starts
 * it before the first run reaches this step, so the check also needs a
 * handshake the setup record calls setup's own. A run that knows the public
 * host sends the same request through the tunnel, so a passing check says the
 * address the provider will call reaches the listener.
 */
function handshakeStep(options: ChannelSetupOptions, base: string): SetupStep {
  return {
    id: 'handshake',
    commands: () => [],
    check: async () => {
      if (readListenerHealth(options.stateRoot, options.identity, options.channel).state !== 'up') {
        return { state: 'missing', detail: null };
      }
      const record = readSetupRecord(options.stateRoot, options.identity);
      if (!record.ok) return { state: 'missing', detail: null };
      const entry = record.value.scopes[channelScope(options.channel)]?.steps.handshake;
      return entry !== undefined && entry.by === 'setup'
        ? { state: 'done', detail: null }
        : { state: 'missing', detail: null };
    },
    apply: async () => {
      const token = resolveSecret(
        options.stateRoot,
        options.identity,
        `${base}${WHATSAPP_VERIFY_TOKEN_SUFFIX}`,
        options.secretOptions,
      );
      if (!token.ok) return { state: 'failed', detail: refusalText(token) };

      const hostname = options.hostname ?? null;
      const publicHost = hostname === null || tunnelKind(options) === 'quick' ? null : hostname;
      const challenge = options.host.randomHex(16);
      const query = `/?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(token.value)}&hub.challenge=${challenge}`;
      const local = `${WHATSAPP_LOCAL_URL}${query}`;
      for (const url of publicHost === null ? [local] : [local, `https://${publicHost}${query}`]) {
        const miss = await answerHandshake(options, url, challenge, token.value);
        if (miss !== null) {
          options.io.out(miss);
          return { state: 'failed', detail: miss };
        }
      }

      return { state: 'done', detail: 'handshake passed' };
    },
  };
}

/**
 * The pairing code and the wait for the chat that sends it.
 *
 * The loop reads the injected clock and the injected sleep, so a test ends
 * the wait without sleeping and the five minutes are the code's own, not a
 * timer this module owns. An expired code leaves the step waiting, so the
 * next run starts here with a new code instead of redoing the earlier steps.
 * WhatsApp prints the callback URL just before the code, because the operator
 * needs it to set the provider's webhook while the code is still live.
 */
function linkStep(options: ChannelSetupOptions, base: string, probed: ProbedName): SetupStep {
  return {
    id: 'link',
    commands: () => [`bots channel link ${options.channel}`],
    check: async () => {
      const links = readLinks(options.stateRoot, options.identity);
      if (!links.ok) return { state: 'unavailable', detail: links.reason };
      return hasLink(links.value, options.channel)
        ? { state: 'done', detail: null }
        : { state: 'missing', detail: null };
    },
    apply: async () => {
      // A web push code is useless without the origin its link names, so the origin is read before a code is
      // minted, and a refused run leaves any link printed earlier still pending.
      const origin = options.channel === 'webpush' ? readWebPushOrigin(options.stateRoot, options.identity, base, options.secretOptions) : null;
      if (origin !== null && !origin.ok) return { state: 'failed', detail: origin.reason };
      const started = startLink({
        stateRoot: options.stateRoot,
        identity: options.identity,
        channel: options.channel,
        actor: options.actor,
        secret: base,
        now: options.host.now(),
      });
      if (!started.ok) return { state: 'failed', detail: started.reason };

      if (options.channel === 'whatsapp') options.io.out(callbackLine(options));
      // The code comes back as a text, so the ingress must already forward Twilio's webhook to the listener.
      if (options.channel === 'sms') {
        options.io.out(`bots: sms webhook: point the VM's ingress at http://${SMS_LISTEN_HOST}:${SMS_LISTEN_PORT} and the Twilio number's incoming message webhook at the address in secret ${base}${SMS_WEBHOOK_URL_SUFFIX}`);
      }
      // A mail is linked by the code it carries from the address that will answer, so the line names the mailbox to send it to.
      const mailbox = options.channel === 'email' ? resolveSecret(options.stateRoot, options.identity, `${base}${EMAIL_ADDRESS_SUFFIX}`, options.secretOptions) : null;
      if (mailbox !== null && mailbox.ok) {
        options.io.out(`bots: within five minutes, email this code alone on the first line to ${mailbox.value.trim().toLowerCase()} from the address you will answer from: ${started.value.code}`);
      } else if (origin !== null && origin.ok) {
        // The page takes its code only from this link, so the code is never typed and a six-digit one never exists.
        options.io.out('bots: open this link on the phone within five minutes and turn on notices; on an iPhone, add the page to the home screen first and paste the link there');
        options.io.out(`bots: ${webpushLinkUrl(origin.value, started.value.code)}`);
      } else {
        options.io.out(`bots: send this code to the bot within five minutes: ${started.value.code}`);
      }
      const handle = probed.name === null ? null : probed.name.replace(/^@/, '');
      if (options.channel === 'telegram' && handle !== null && handle !== '') {
        options.io.out(`bots: open https://t.me/${handle}`);
      }
      if (options.channel === 'matrix' && probed.name !== null) {
        options.io.out(`bots: send it from a direct chat with ${probed.name} that has encryption off`);
      }

      const expiresAt = Date.parse(started.value.expiresAt);
      let crowdTold = '';
      while (options.host.now().getTime() < expiresAt) {
        await options.host.sleep(LINK_POLL_MS);
        const links = readLinks(options.stateRoot, options.identity);
        if (!links.ok) return { state: 'failed', detail: links.reason };
        if (hasLink(links.value, options.channel)) {
          return { state: 'done', detail: null, undo: { kind: 'link', channel: options.channel } };
        }
        // A crowded Matrix window joins no direct chat at all, so the operator learns who opened them and how to get past it while the code still lives.
        const crowd = options.channel === 'matrix' ? readMatrixWindowCrowd(options.stateRoot, options.identity, started.value.expiresAt) : null;
        if (crowd !== null && crowd.join(',') !== crowdTold) {
          crowdTold = crowd.join(',');
          options.io.out(`bots: matrix joined no direct chat for this code, because ${crowd.length} direct chats qualify, from ${crowd.join(', ')}`);
          options.io.out(`bots: reject the invites that are not yours from the bot account, then run this again, or store your own Matrix user id with bots secret set ${base}${MATRIX_OPERATOR_SUFFIX} so only your direct chat is joined`);
        }
      }

      options.io.out('bots: the code expired, run this again for a new one');
      return { state: 'waiting', detail: 'setup-waiting' };
    },
  };
}

/**
 * The probe of one channel's transport, built from the host's own environment
 * so setup probes what the listener will read and never a second store.
 *
 * Only the channels whose tables exist are wired. A call for a channel with
 * no transport yet throws, because a probe that pretended to pass would let a
 * run install a job for a channel that cannot answer.
 *
 * @param options - The channel, the identity and the host the transport reads.
 * @param base - The vault name the channel stores its base secret under.
 * @returns The transport's probe, and never its socket, because a setup probe
 * opens no connection and leaves that to the listener the job starts.
 */
function createProbe(options: ChannelSetupOptions, base: string): () => Promise<ProbeAnswer> {
  if (options.channel === 'telegram') {
    return createTelegramTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'signal') {
    return createSignalTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'slack') {
    return createSlackTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'whatsapp') {
    return createWhatsAppTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'discord') {
    // The probe reads the bot's own user over REST and never opens the Gateway, so a setup run spends no identify.
    const transport = createDiscordTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    });
    return async () => {
      const result = await transport.probe();
      // A setup run whose probe passes is the operator's word that the bot is fixed, so a listener's Gateway flag no longer holds it back.
      if (result.ok) clearDiscordHealth(options.stateRoot, options.identity);
      return result;
    };
  }
  if (options.channel === 'sms') {
    return createSmsTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'teams') {
    return createTeamsTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'ntfy') {
    return createNtfyTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      secretName: base,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'email') {
    // No mail library is bound yet, so this probe checks the six stored values and then names the missing client.
    // Its log reaches the operator, so the warning a stored `none` authserv-id earns prints here, however it was stored.
    return createEmailTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      log: (line) => options.io.out(line),
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'webpush') {
    return createWebPushTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  if (options.channel === 'imessage') {
    return createIMessageTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      ...(options.platform === undefined ? {} : { platform: options.platform }),
      // The probe only opens the database, and the real one is named here, at the CLI's own setup, and refused under a test runner.
      databasePath: options.imessageDatabase ?? realIMessageDatabasePath(),
      // A probe posts nothing, so its sender refuses every call.
      sender: async () => ({ kind: 'spawn-failed', code: 'probe-posts-nothing' }),
    }).probe;
  }
  if (options.channel === 'matrix') {
    return createMatrixTransport({
      stateRoot: options.stateRoot,
      identity: options.identity,
      checkoutRoot: options.checkoutRoot,
      secretName: base,
      env: options.host.env,
      resolveEnv: options.host.env,
      fetch: options.host.fetch,
      ...(options.secretOptions ? { secretOptions: options.secretOptions } : {}),
    }).probe;
  }
  throw new Error(`probe not wired yet for ${options.channel}`);
}

/**
 * The one line a failed probe prints, naming the secret or the address to
 * fix rather than the value that failed.
 */
function probeFailureLine(channel: ConfiguredChannel, base: string, result: ProbeFailure): string {
  if (result.kind === 'secret') {
    const name = result.detail === undefined ? base : result.detail;
    return `bots: ${channel} probe: ${result.reason}: store it with bots secret set ${name}`;
  }
  if (result.kind === 'unreachable') {
    return `bots: signal daemon unreachable at ${SIGNAL_DAEMON_URL}: start it with bots enable daemon:signal`;
  }
  if (result.kind === 'open') return `bots: ntfy-server-open: ${result.detail}`;
  if (result.kind === 'refused') return `bots: ${result.reason}: ${result.detail}`;
  if (result.kind === 'rejected') {
    if (channel === 'telegram') {
      return `bots: telegram rejected the token in secret ${base}: set a new one with bots secret set ${base}`;
    }
    if (channel === 'slack') {
      return `bots: slack rejected a token: check secrets ${base} (xapp-) and ${base}${SLACK_BOT_SUFFIX} (xoxb-)`;
    }
    if (channel === 'discord') {
      return `bots: discord rejected the bot token in secret ${base}: set a new one with bots secret set ${base}`;
    }
    if (channel === 'ntfy') {
      return `bots: ntfy rejected the access token in secret ${base}: set a new one with bots secret set ${base}`;
    }
    if (channel === 'matrix') {
      return `bots: matrix rejected the access token in secret ${base}: set a new one with bots secret set ${base}`;
    }
  }
  return `bots: ${channel} probe failed: ${result.detail}`;
}

/** The host tool a service job runs, or null for a bot and a listener job, which run the runtime itself. */
function serviceTool(id: string): HostTool | null {
  const service = serviceJob(id);
  if (service === null) return null;
  return HOST_TOOLS[service.kind === 'daemon' ? 'signal-cli' : 'cloudflared'];
}

/** A refusal as one stored line, so a step's detail names the reason and what the refusal saw. */
function refusalText(refusal: { reason: string; detail?: string }): string {
  return refusal.detail === undefined ? refusal.reason : `${refusal.reason}: ${refusal.detail}`;
}

/** Whether the links file holds a link for one channel, so a completed handshake ends the wait. */
function hasLink(file: LinksFile, channel: ConfiguredChannel): boolean {
  return Object.values(file.links).some((link) => link.channel === channel);
}

// ───────────────────────────────────────────────────────────────────
// 4. TABLES
// ───────────────────────────────────────────────────────────────────

/** The setup record scope of one channel, so every channel's progress is read and removed on its own. */
export function channelScope(channel: ConfiguredChannel): string {
  return `channel:${channel}`;
}

/**
 * The ordered steps of one channel.
 *
 * The order follows the dependencies as an operator lives through them: a
 * stored value comes before the config that names it, the config before the
 * probe that reads it and the probe before the roster and the job. Signal
 * adds two steps to that order: signal-cli is installed before the device is
 * linked and the daemon job starts before the probe that calls it. Slack
 * stores two tokens before anything reads them, the app-level one first
 * because the bot token's name derives from the base it was stored under. The
 * link comes last, so the code is only printed once the listener can receive
 * it. WhatsApp adds the most: the tool, the four values and the listener come
 * before the tunnel, because a tunnel forwards to a listener that already
 * runs, and the handshake comes after both because it proves the two answer
 * together. A run that names no tunnel flag reads the kind and the host back
 * from the record, so a rerun and a check walk the tunnel the first run
 * installed. ntfy is send-only, so it stores its three values, probes the
 * server before it writes the config and installs the listener that drains
 * its queue, and has no roster step and no link step. Discord walks the
 * Telegram order with its own listener job, because it too stores one bot
 * token and links a chat by a code sent back. Teams stores the app password,
 * the app id and the tenant id, and its listener step names the loopback
 * address the host's own ingress must forward to, because setup builds no
 * tunnel for it.
 * Web push makes its token key and its VAPID key on the host, asks only for
 * the page's https origin, and links a device by the code its printed link
 * carries to the page.
 * iMessage stores no value: it checks the platform first and records the
 * operator's terms review before the config, so a host the gate refuses
 * never gets an entry or a job.
 * SMS stores its four values, the auth token first because the other names
 * derive from its base, then walks the chat order; the operator's ingress
 * forwards the webhook, so setup installs no tunnel. Email stores the app
 * password, the mailbox address, the server's authserv-id and the two
 * servers, makes a reference key of its own, and links the address a code
 * is mailed from.
 * Matrix walks the Telegram order with a second stored value, the homeserver
 * address.
 *
 * @param options - The channel, the identity and the state every step reads.
 * @returns The steps in table order, and an empty table for a channel whose
 * steps are not wired yet.
 */
export function channelSteps(options: ChannelSetupOptions): SetupStep[] {
  if (
    options.channel !== 'telegram' &&
    options.channel !== 'slack' &&
    options.channel !== 'signal' &&
    options.channel !== 'whatsapp' &&
    options.channel !== 'ntfy' &&
    options.channel !== 'discord' &&
    options.channel !== 'teams' &&
    options.channel !== 'webpush' &&
    options.channel !== 'imessage' &&
    options.channel !== 'sms' &&
    options.channel !== 'email' &&
    options.channel !== 'matrix'
  ) {
    return [];
  }
  const filled = recordedTunnel(options);
  const base = baseName(filled);
  const probed: ProbedName = { name: null };
  if (filled.channel === 'signal') {
    return [
      toolStep(filled, HOST_TOOLS['signal-cli']),
      signalNumberStep(filled, base),
      configStep(filled, base),
      jobStep(filled, 'daemon:signal'),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:signal'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'slack') {
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${SLACK_BOT_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:slack'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'ntfy') {
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${NTFY_SERVER_SUFFIX}`),
      secretStep(filled, `${base}${NTFY_LINK_SUFFIX}`),
      // The probe reads only the vault, so it runs before the config and a refused server is never saved as a channel.
      probeStep(filled, base, probed),
      configStep(filled, base),
      jobStep(filled, 'listen:ntfy'),
    ];
  }
  if (filled.channel === 'matrix') {
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${MATRIX_HOMESERVER_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:matrix'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'sms') {
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${SMS_ACCOUNT_SID_SUFFIX}`),
      secretStep(filled, `${base}${SMS_FROM_SUFFIX}`),
      secretStep(filled, `${base}${SMS_WEBHOOK_URL_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:sms'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'teams') {
    const ingress = `bots: note: Teams reaches this listener only through your HTTPS ingress; forward the bot's messaging endpoint https://<your host>${TEAMS_WEBHOOK_PATH} to http://${TEAMS_LISTEN_HOST}:${TEAMS_LISTEN_PORT}${TEAMS_WEBHOOK_PATH}`;
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${TEAMS_APP_ID_SUFFIX}`),
      secretStep(filled, `${base}${TEAMS_TENANT_ID_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:teams', ingress),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'email') {
    return [
      secretStep(filled, base),
      secretStep(filled, `${base}${EMAIL_ADDRESS_SUFFIX}`),
      secretStep(filled, `${base}${EMAIL_AUTHSERV_SUFFIX}`),
      secretStep(filled, `${base}${EMAIL_IMAP_SUFFIX}`),
      secretStep(filled, `${base}${EMAIL_SMTP_SUFFIX}`),
      generatedSecretStep(filled, `${base}${EMAIL_REFERENCE_KEY_SUFFIX}`, () => filled.host.randomHex(32)),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:email'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'webpush') {
    return [
      generatedSecretStep(filled, base, () => filled.host.randomHex(32)),
      generatedSecretStep(filled, `${base}${WEBPUSH_VAPID_SUFFIX}`, generateVapidPrivateKey),
      secretStep(filled, `${base}${WEBPUSH_ORIGIN_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:webpush'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'imessage') {
    return [
      imessagePlatformStep(filled),
      imessageTermsStep(filled, base),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:imessage'),
      linkStep(filled, base, probed),
    ];
  }
  if (filled.channel === 'whatsapp') {
    const ownWarning =
      tunnelKind(filled) === 'own'
        ? 'bots: warning: an own tunnel is yours to keep running; setup installs no tunnel job and checks only the handshake'
        : null;
    return [
      // An own tunnel runs no cloudflared command, so its walk starts with no tool step to find or install.
      ...(tunnelKind(filled) === 'own' ? [] : [toolStep(filled, HOST_TOOLS.cloudflared)]),
      secretStep(filled, base),
      secretStep(filled, `${base}${WHATSAPP_APP_SECRET_SUFFIX}`),
      verifyTokenStep(filled, `${base}${WHATSAPP_VERIFY_TOKEN_SUFFIX}`),
      secretStep(filled, `${base}${WHATSAPP_PHONE_NUMBER_ID_SUFFIX}`),
      configStep(filled, base),
      probeStep(filled, base, probed),
      rosterStep(filled),
      jobStep(filled, 'listen:whatsapp', ownWarning),
      tunnelStep(filled),
      handshakeStep(filled, base),
      linkStep(filled, base, probed),
    ];
  }
  return [
    secretStep(filled, base),
    configStep(filled, base),
    probeStep(filled, base, probed),
    rosterStep(filled),
    jobStep(filled, filled.channel === 'discord' ? 'listen:discord' : 'listen:telegram'),
    linkStep(filled, base, probed),
  ];
}

// ───────────────────────────────────────────────────────────────────
// 5. VERBS
// ───────────────────────────────────────────────────────────────────

/**
 * The sheet lines of one channel under its `## Manual steps` heading, as the
 * operator should read them in a terminal, or null when the sheet is absent.
 *
 * A sheet wraps an address or a command in backticks so the markdown render
 * check accepts it, and a terminal would print those marks literally, so each
 * inline code span is printed as its bare text.
 */
function manualLines(channel: ConfiguredChannel): string[] | null {
  let text: string;
  try {
    text = readFileSync(fileURLToPath(new URL(`../../assets/channels/${channel}.md`, import.meta.url)), 'utf8');
  } catch {
    // The sheet explains work only the operator can do, so a missing or unreadable one costs guidance and never the run.
    return null;
  }
  const lines = text.split(/\r?\n/);
  const heading = lines.findIndex((line) => line.startsWith('## Manual steps'));
  if (heading < 0) return null;
  const section: string[] = [];
  for (const line of lines.slice(heading + 1)) {
    if (line.startsWith('## ')) break;
    if (line.trim() !== '') section.push(line.replace(/`([^`]+)`/g, '$1'));
  }
  return section;
}

/**
 * The one line that hands the operator a prefilled Slack app create link, or
 * null when the manifest is absent.
 *
 * The whole manifest travels in the query, so the app arrives with its Socket
 * Mode setting, its scopes and its message.im subscription already in place
 * and the operator has only to paste tokens back. A missing manifest costs
 * that prefilling and never the run.
 */
function slackCreateLink(): string | null {
  let text: string;
  try {
    text = readFileSync(fileURLToPath(new URL('../../assets/channels/slack-app-manifest.yaml', import.meta.url)), 'utf8');
  } catch {
    return null;
  }
  return `bots: create the Slack app from this link: https://api.slack.com/apps?new_app=1&manifest_yaml=${encodeURIComponent(text)}`;
}

/**
 * The refusal a malformed `--hostname` earns, or null when the value is usable.
 *
 * A host with a space or a scheme reaches a fetch as an unparseable URL, and
 * that error quotes the whole address the verify token travels in. Setup and
 * the two read-only verbs read this first, so a typo costs one line instead of
 * a step that ran or a plan that claims one could.
 *
 * @param options - The run whose `--hostname` this reads.
 * @returns The refusal, or null when no host name was given or the one given is usable.
 */
function hostnameRefusal(
  options: ChannelSetupOptions,
): { ok: false; reason: 'hostname-invalid'; detail: string } | null {
  if (typeof options.hostname !== 'string' || HOSTNAME_PATTERN.test(options.hostname)) return null;
  return {
    ok: false,
    reason: 'hostname-invalid',
    detail: '--hostname takes a host name such as bots.example.com, nothing changed',
  };
}

/**
 * The refusal a run earns before any step, or null when it may start: a
 * `--hostname` it cannot fetch against, or a base secret name too long for
 * the names derived from it. A base whose derived names the vault cannot hold
 * would store the first value and then stop part way, so it is refused here,
 * before anything is written.
 */
function startRefusal(options: ChannelSetupOptions): { ok: false; reason: 'hostname-invalid' | 'secret-name-invalid'; detail: string } | null {
  const hostname = hostnameRefusal(options);
  if (hostname !== null) return hostname;
  const max = channelSecretMax(options.channel);
  if (baseName(options).length <= max) return null;
  return { ok: false, reason: 'secret-name-invalid', detail: `a ${options.channel} secret name is at most ${max} characters, nothing changed` };
}

/**
 * Take one channel from nothing to a linked chat.
 *
 * A `--hostname` this run cannot fetch against is refused first, so a typo
 * costs one line instead of the steps a partial run would have changed. The
 * manual half is printed once, before the first change, so the operator can do
 * the part only they can do while setup waits. Then the steps run in order and
 * stop at the first one that needs the operator. The next run checks every
 * step again and resumes there.
 *
 * @param options - The channel, the identity, the terminal and the host.
 * @returns Done once every step settled, else the step that stopped the run.
 */
export async function setupChannel(options: ChannelSetupOptions): Promise<RunOutcome> {
  const refused = startRefusal(options);
  if (refused !== null) {
    options.io.out(`bots: ${refused.reason}: ${refused.detail}`);
    return { kind: 'failed', step: refused.reason === 'hostname-invalid' ? 'hostname' : 'secret', detail: refused.reason };
  }

  const steps = channelSteps(options);
  const scope = channelScope(options.channel);
  const checked = await checkSteps({
    stateRoot: options.stateRoot,
    identity: options.identity,
    scope,
    steps,
  });
  if (checked.ok && checked.value.some((row) => row.state !== 'done' && row.state !== 'skipped')) {
    for (const line of manualLines(options.channel) ?? []) options.io.out(line);
    if (options.channel === 'slack') {
      const link = slackCreateLink();
      if (link !== null) options.io.out(link);
    }
  }
  return runSteps({
    stateRoot: options.stateRoot,
    identity: options.identity,
    scope,
    steps,
    now: () => options.host.now(),
  });
}

/**
 * Report every step of one channel without asking, probing or writing.
 *
 * A local read is the whole check, so the report answers the same way with no
 * network and no terminal. `next` names the verb that resumes the work, and
 * the exit is 0 only when nothing is left to do. A `--hostname` a setup run
 * would refuse is refused here too, so the report never describes a run setup
 * would not start.
 *
 * @param options - The channel, the identity and the state the steps read.
 * @returns The rows, the `--json` document and the exit, or the refusal that stopped the run.
 */
export async function checkChannel(
  options: ChannelSetupOptions,
): Promise<Result<{ rows: CheckRow[]; document: CheckDocument; exit: number }>> {
  const refused = startRefusal(options);
  if (refused !== null) return { ok: false, reason: refused.reason, detail: refused.detail };
  const steps = channelSteps(options);
  const scope = channelScope(options.channel);
  const checked = await checkSteps({
    stateRoot: options.stateRoot,
    identity: options.identity,
    scope,
    steps,
  });
  if (!checked.ok) return { ok: false, reason: checked.reason, detail: checked.detail };
  const rows = checked.value;
  return {
    ok: true,
    value: {
      rows,
      document: checkDocument(scope, rows, `bots channel setup ${options.channel}`),
      exit: checkExit(rows),
    },
  };
}

/**
 * Every command the pending steps would run, in step order and without a
 * repeat, so a caller can show one plan before it asks for a yes.
 *
 * A `--hostname` a setup run would refuse is refused here too, so the plan
 * never lists a command the yes behind it would not run.
 *
 * @param options - The channel, the identity and the state the steps read.
 * @returns The commands, or the refusal that stopped the run.
 */
export async function planChannel(options: ChannelSetupOptions): Promise<Result<string[]>> {
  const refused = startRefusal(options);
  if (refused !== null) return { ok: false, reason: refused.reason, detail: refused.detail };
  const steps = channelSteps(options);
  const scope = channelScope(options.channel);
  const checked = await checkSteps({
    stateRoot: options.stateRoot,
    identity: options.identity,
    scope,
    steps,
  });
  if (!checked.ok) return { ok: false, reason: checked.reason, detail: checked.detail };
  const commands: string[] = [];
  for (const row of checked.value) {
    for (const command of row.commands) {
      if (!commands.includes(command)) commands.push(command);
    }
  }
  return { ok: true, value: commands };
}
/** The command a plan shows for one undo, so the operator sees it before the yes that runs it. */
function undoCommand(channel: ConfiguredChannel, undo: DirectUndo): string {
  if (undo.kind === 'job') return `bots schedule uninstall ${undo.id}`;
  if (undo.kind === 'link') return `bots channel unlink ${channel}`;
  return `bots secret forget ${undo.name}`;
}

/**
 * One recorded step undone, as null when it succeeded or the refusal line that
 * stopped the run.
 *
 * The refusal keeps its own detail, because a failed uninstall names what the
 * record still holds and the operator needs that to finish the rest by hand.
 */
function undoRefusal(options: ChannelSetupOptions, undo: DirectUndo): string | null {
  if (undo.kind === 'job') {
    const uninstalled = options.jobs.uninstall(undo.id);
    return uninstalled.ok ? null : refusalText(uninstalled);
  }
  if (undo.kind === 'link') {
    const unlinked = unlinkChannel(options.stateRoot, options.identity, options.channel);
    return unlinked.ok ? null : refusalText(unlinked);
  }
  const forgotten = forgetSecret({
    stateRoot: options.stateRoot,
    identity: options.identity,
    name: undo.name,
    ...(options.secretOptions ?? {}),
  });
  return forgotten.ok ? null : refusalText(forgotten);
}

/** The provider work a removal leaves to the operator, because no command here can do it. */
function removalLines(channel: ConfiguredChannel): string[] {
  if (channel === 'signal') return ['bots: remove the linked device skilled-bots in Signal under Settings, Linked devices'];
  if (channel === 'telegram') return ['bots: delete the bot with /deletebot in BotFather if you no longer need it'];
  if (channel === 'slack') return ['bots: delete the app at https://api.slack.com/apps if you no longer need it'];
  if (channel === 'discord') return ['bots: delete the application at https://discord.com/developers/applications if you no longer need it'];
  if (channel === 'ntfy') return ['bots: remove the user, its access token and the topic on the ntfy server if you no longer need them'];
  if (channel === 'sms') return ['bots: release the Twilio number and clear its webhook in the Twilio console if you no longer need them, and remove the ingress route to the SMS listener'];
  if (channel === 'teams') return ['bots: delete the Azure Bot resource and its app registration in the Azure portal, and remove the app from Teams, if you no longer need them'];
  if (channel === 'webpush') return ['bots: remove the page from the phone home screen and its hostname from the HTTPS ingress if you no longer need them'];
  if (channel === 'imessage') return ['bots: remove Full Disk Access from the node binary in System Settings, Privacy & Security, if nothing else needs it'];
  if (channel === 'email') return ['bots: revoke the app password at your mail provider, and delete the mailbox if you no longer need it'];
  if (channel === 'matrix') return ['bots: log the bot account out on its homeserver, or deactivate it, if you no longer need it'];
  return ['bots: remove the app in the Meta developer dashboard if you no longer need it'];
}

/**
 * Reverse what setup itself did for one channel, one confirmed plan at a time.
 *
 * Only a step the record calls setup's own is in the plan, so a tool the
 * operator already had and a link they made by hand are left alone. The plan
 * runs in reverse table order, because the link goes before the listener that
 * served it and a stored value goes after the job that read it. One yes covers
 * every command that needs no package manager, and each tool setup installed
 * asks on its own, because an uninstall is the operator's call and never a
 * side effect of removing a channel. A failed undo stops the run after the
 * record already dropped what succeeded, so a rerun resumes with what is left.
 *
 * @param options - The channel, the identity, the terminal and the host.
 * @returns Done once the plan is empty or undone, else what stopped the run.
 */
export async function removeChannel(options: ChannelSetupOptions): Promise<RunOutcome> {
  const scope = channelScope(options.channel);
  const record = readSetupRecord(options.stateRoot, options.identity);
  if (!record.ok) return { kind: 'failed', step: 'remove', detail: refusalText(record) };
  const recorded = record.value.scopes[scope];
  if (recorded === undefined) {
    options.io.out(`bots: nothing to remove for ${options.channel}`);
    return { kind: 'done' };
  }

  const plan = removalPlan(recorded, channelSteps(options).map((step) => step.id));
  const commands: string[] = [];
  for (const entry of plan) {
    if (entry.undo.kind !== 'brew') commands.push(undoCommand(options.channel, entry.undo));
  }
  if (commands.length > 0 && !(await options.io.confirm(commands))) {
    options.io.out('bots: nothing changed');
    return { kind: 'waiting', step: 'remove', detail: 'setup-waiting' };
  }

  for (const entry of plan) {
    if (entry.undo.kind === 'brew') continue;
    const refusal = undoRefusal(options, entry.undo);
    if (refusal !== null) return { kind: 'failed', step: 'remove', detail: refusal };
    const written = updateSetupScope(options.stateRoot, options.identity, scope, (current) => {
      if (current === null) return null;
      const steps = { ...current.steps };
      delete steps[entry.id];
      return { ...current, updatedAt: options.host.now().toISOString(), steps };
    });
    if (!written.ok) return { kind: 'failed', step: 'remove', detail: refusalText(written) };
  }

  for (const entry of plan) {
    if (entry.undo.kind !== 'brew') continue;
    const tool = entry.undo.tool;
    if (tool !== 'signal-cli' && tool !== 'cloudflared') continue;
    const uninstall = uninstallPlan(HOST_TOOLS[tool], options.host.env);
    if (uninstall.kind === 'manual') {
      options.io.out(uninstall.line);
      continue;
    }
    if (!(await options.io.confirm([uninstall.command]))) {
      options.io.out(`bots: kept ${tool}`);
      continue;
    }
    const run = options.host.run(uninstall.argv);
    if (run.status !== 0) options.io.out(`bots: ${uninstall.command} exited ${String(run.status)}`);
  }

  const deleted = deleteSetupScope(options.stateRoot, options.identity, scope);
  if (!deleted.ok) return { kind: 'failed', step: 'remove', detail: refusalText(deleted) };
  for (const line of removalLines(options.channel)) options.io.out(line);
  return { kind: 'done' };
}

// ───────────────────────────────────────────────────────────────────
// 6. INSTALLER JOBS
// ───────────────────────────────────────────────────────────────────

/**
 * The real job verb a setup step calls.
 *
 * A record whose labels are empty is a grant recorded for a bot with no job
 * file, so it answers like no record at all and the step installs the job the
 * channel needs. A record that still holds the job disabled names an install
 * whose enable never finished, so it answers the same way and the step
 * installs and enables the job in one run. The seams stay with the caller so a
 * test installs no job and the CLI installs the host's own.
 *
 * @param input - The checkout, the Skilled tree, the identity and the optional installer seams.
 * @returns The job verb every channel step is built against.
 */
export function installerJobs(input: {
  checkoutRoot: string;
  skilledTree: string;
  stateRoot: string;
  identity: string;
  env: NodeJS.ProcessEnv;
  seams?: Partial<InstallerSeams>;
}): SetupJobs {
  const seams = input.seams === undefined ? {} : { seams: input.seams };
  return {
    installed: (id) => {
      const record = readInstallRecord(input.stateRoot, input.identity, id);
      return record !== null && record.labels.length > 0 && record.hold === null;
    },
    present: (id) => {
      const record = readInstallRecord(input.stateRoot, input.identity, id);
      return record !== null && record.labels.length > 0;
    },
    install: (id, extra) =>
      installSchedule({
        checkoutRoot: input.checkoutRoot,
        skilledTree: input.skilledTree,
        botId: id,
        env: input.env,
        ...seams,
        ...extra,
      }),
    enable: (id) =>
      enableSchedule({
        checkoutRoot: input.checkoutRoot,
        skilledTree: input.skilledTree,
        botId: id,
        env: input.env,
        ...seams,
      }),
    uninstall: (id) =>
      uninstallSchedule({
        checkoutRoot: input.checkoutRoot,
        botId: id,
        env: input.env,
        ...seams,
      }),
  };
}
