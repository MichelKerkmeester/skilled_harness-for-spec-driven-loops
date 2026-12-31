// ───────────────────────────────────────────────────────────────────
// MODULE: Repository Config (bots/config.json)
// ───────────────────────────────────────────────────────────────────
//
// One reader for the per-repository bot policy, so the checker, runner,
// queue, installer and status index never parse the file themselves or
// disagree on a default. A missing file is a valid state that yields the
// defaults. An unreadable or malformed file is a refusal with a named
// reason, never a silent fall back to defaults, because a typo in a policy
// file must not quietly widen what an unattended run may do.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isIP } from 'node:net';
import { isAbsolute, join } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { isValidEgressEntry } from './egress.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** A value or a refusal that names why. Every contract library returns this shape. */
export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail?: string };

/** How a run is isolated from the checkout it belongs to. */
export type Isolation = 'worktree' | 'shared';

/** The isolation values a repository config may declare. */
export const ISOLATION_VALUES: readonly Isolation[] = ['worktree', 'shared'];

/**
 * How a repository asks for the macOS seatbelt wrapper around a run that may
 * write: absent or `off` leaves every run as it was, and `required` confines a
 * gate-only kind's write run or refuses it where no seatbelt exists.
 */
export type SeatbeltMode = 'off' | 'required';

/** The values the `seatbelt` key may hold. */
export const SEATBELT_MODES: readonly SeatbeltMode[] = ['off', 'required'];

/** Bounds that keep user-level state from growing without limit. */
export interface RetentionConfig {
  indexRowsPerIdentity: number;
  runFoldersPerBot: number;
  skippedSlotsPerSummary: number;
  closedNeedsYouPerIdentity: number;
  /** Finished request files one identity keeps in the queue's done folder. */
  doneRequestsPerIdentity: number;
  /** Days a seen marker of a source that signs a timestamp is kept before a prune removes it. Null keeps every marker. */
  seenMarkerDays?: number | null;
}

/** How long chat transcripts are kept. */
export interface ChannelsConfig {
  /** Days a conversation is kept after its newest message before the status retention pass removes it. 0 keeps every one. */
  conversationDays: number;
}

/** The needs-you expiry, in days. */
export interface NeedsYouConfig {
  expiryDays: number;
}

/** The repository's vendor delegation switch. */
export interface DelegateConfig {
  /** Whether a bot in this repository may hand its task to a vendor cloud sandbox. Absent reads as false. */
  enabled: boolean;
}

/** The repository's executor egress policy: whether children route through the proxy, and the hosts they may reach. */
export interface EgressConfig {
  /** Whether every executor child gets the loopback proxy variables. Absent reads as false. */
  enforce: boolean;
  /** Host names (or host:port entries, or `*.example.com` wildcards) the proxy lets through. */
  allow: string[];
}

/** The sandbox providers a repository may select for one-run sandboxes. */
export const SANDBOX_PROVIDERS = ['off', 'fake', 'e2b', 'daytona'] as const;

/** One sandbox provider value. Absent means off. */
export type SandboxProviderName = (typeof SANDBOX_PROVIDERS)[number];

/** The per-run sandbox provider block. Absent leaves every run local. */
export interface SandboxConfig {
  /** Which provider runs a bot run; `off` keeps every run local. */
  provider: SandboxProviderName;
  /** The vendor REST API root; only tests or a private deployment point it at a loopback fake. */
  apiBase?: string;
  /** The vault secret that holds the provider API key; each adapter has its own default name. */
  keySecret?: string;
  /** The vendor template or snapshot name a fresh sandbox starts from. */
  template?: string;
}

/** The GitHub App a run pushes as: which App, which installation, and where its key and API live. */
export interface GithubConfig {
  /** The App id, or its client id, that signs as the JWT issuer. */
  appId: number | string;
  installationId: number;
  /** The vault secret that holds the App's private key. */
  keySecret: string;
  /** The REST API root, the public API unless a test points it at a loopback fake. */
  apiBase: string;
}

/** The per-repository bot policy read from bots/config.json. */
export interface RepoConfig {
  /** Executor kinds a bot in this repository may use; null means no restriction declared. */
  allowedExecutorKinds: string[] | null;
  /** Absolute user-level state root that replaces the XDG default; never moves the run root. */
  stateRoot: string | null;
  defaultIsolation: Isolation | null;
  /** Declared `owner/name` identity; wins over the environment and the origin remote. */
  identity: string | null;
  /** Opt-in for git-hook triggers; off unless the repository says so. */
  gitHookTrigger: boolean;
  needsYou: NeedsYouConfig;
  retention: RetentionConfig;
  channels: ChannelsConfig;
  /** How many failed runs in a row switch a routine bot off. */
  fatigueThreshold: number;
  /**
   * Checkout-relative paths a bot worktree links from the main checkout,
   * replacing the launcher's default list. Absent when the file does not set it.
   */
  worktreeSharedPaths?: string[];
  /**
   * Checkout-relative globs naming folders a bot worktree leaves out, so the
   * copy holds none of their files. Absent or empty is a whole copy.
   */
  worktreeLeaveOut?: string[];
  /** The primary Skilled checkout used when no --skilled-tree flag is passed. */
  skilledTree?: string;
  /** How many bots one drain pass runs side by side, 1 to 8. Absent means one, the serial pass. */
  drainLanes?: number;
  /** The GitHub App a run may mint a push token from. Absent means no run gets one. */
  github?: GithubConfig;
  /** The seatbelt wrapper's mode. Absent means `off`, so every run behaves as it did before the key. */
  seatbelt?: SeatbeltMode;
  /** The delegate switch. Absent is off, so no delegated bot runs until the operator turns it on. */
  delegate?: DelegateConfig;
  /** The executor egress policy. Absent is off, so no child is routed through the proxy. */
  egress?: EgressConfig;
  /** The per-run sandbox provider. Absent is off, so every run stays local. */
  sandbox?: SandboxConfig;
  /** Whether runs record their steps for the live view. Absent reads as on; false keeps every bot's plain command line. */
  liveSteps?: boolean;
  /** Free disk space in GB below which a run that wants a copy is refused. */
  minFreeDiskGb: number;
}

/** The shape of sk-code's repository-identity.cjs, imported and never copied. */
export interface RepositoryIdentityModule {
  REPOSITORY_PATTERN: RegExp;
  currentRepository(options?: { root?: string; env?: NodeJS.ProcessEnv }): {
    identity: string | null;
    source: 'env' | 'origin' | null;
  };
}

const requireCjs = createRequire(import.meta.url);

/** The sk-code repository-identity module, loaded through createRequire. */
export const repositoryIdentity = requireCjs(
  '../../../sk-code/shared/scripts/lib/repository-identity.cjs',
) as RepositoryIdentityModule;

/** The `owner/name` pattern the identity resolver itself applies, so the two never drift. */
export const IDENTITY_PATTERN: RegExp = repositoryIdentity.REPOSITORY_PATTERN;

/** The checkout-relative path of the bot policy file. */
export function configRelativePath(checkoutRoot: string): string {
  return join(botsFolder(checkoutRoot), 'config.json');
}

/** The retention bounds used when a repository declares none. */
export const DEFAULT_RETENTION: Readonly<RetentionConfig> = Object.freeze({
  indexRowsPerIdentity: 1000,
  runFoldersPerBot: 200,
  skippedSlotsPerSummary: 100,
  closedNeedsYouPerIdentity: 200,
  doneRequestsPerIdentity: 200,
  seenMarkerDays: null,
});

/**
 * The transcript retention used when a repository declares none. A month keeps a chat's recent
 * context for the bots that read it, and nothing a person said waits forever for someone to prune it.
 */
export const DEFAULT_CHANNELS: Readonly<ChannelsConfig> = Object.freeze({ conversationDays: 30 });

/** The needs-you expiry used when a repository declares none. */
export const DEFAULT_NEEDS_YOU: Readonly<NeedsYouConfig> = Object.freeze({ expiryDays: 7 });

/** How many failed runs in a row switch a routine bot off when a repository declares no threshold. */
export const DEFAULT_FATIGUE_THRESHOLD = 10;

/** The free disk space kept for a new copy when a repository declares no floor. */
export const DEFAULT_MIN_FREE_DISK_GB = 5;

const TOP_LEVEL_KEYS = new Set([
  'allowedExecutorKinds',
  'stateRoot',
  'defaultIsolation',
  'identity',
  'gitHookTrigger',
  'needsYou',
  'retention',
  'channels',
  'fatigueThreshold',
  'worktreeSharedPaths',
  'worktreeLeaveOut',
  'skilledTree',
  'drainLanes',
  'github',
  'seatbelt',
  'delegate',
  'egress',
  'sandbox',
  'live_steps',
  'minFreeDiskGb',
]);

/** The most bots one drain pass may run side by side. */
export const DRAIN_LANES_MAX = 8;

/** The public GitHub REST API, used when the github block names no other. */
export const DEFAULT_GITHUB_API_BASE = 'https://api.github.com';

/** The vault secret that holds the App's private key when the github block names none. */
export const DEFAULT_GITHUB_KEY_SECRET_NAME = 'github-app-key';

const GITHUB_KEYS = new Set(['appId', 'installationId', 'keySecret', 'apiBase']);


// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** The config used when a repository has no bots/config.json. */
export function defaultRepoConfig(): RepoConfig {
  return {
    allowedExecutorKinds: null,
    stateRoot: null,
    defaultIsolation: null,
    identity: null,
    gitHookTrigger: false,
    needsYou: { ...DEFAULT_NEEDS_YOU },
    retention: { ...DEFAULT_RETENTION },
    channels: { ...DEFAULT_CHANNELS },
    fatigueThreshold: DEFAULT_FATIGUE_THRESHOLD,
    minFreeDiskGb: DEFAULT_MIN_FREE_DISK_GB,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function invalid(key: string, detail?: string): { ok: false; reason: string; detail?: string } {
  return detail === undefined ? { ok: false, reason: `${key}-invalid` } : { ok: false, reason: `${key}-invalid`, detail };
}

function readPositiveIntegerBlock<T extends object>(
  blockName: string,
  raw: unknown,
  defaults: Readonly<T>,
): Result<T> {
  if (!isPlainObject(raw)) return invalid(blockName, 'expected an object');
  const out = { ...defaults } as Record<string, number>;
  for (const [key, value] of Object.entries(raw)) {
    if (!(key in defaults)) return { ok: false, reason: 'unknown-key', detail: `${blockName}.${key}` };
    if (!isPositiveInteger(value)) return invalid(`${blockName}.${key}`, 'expected a positive integer');
    out[key] = value;
  }
  return { ok: true, value: out as T };
}

// The API base carries the App's signed JWT, so plain http is allowed only to a loopback IP
// literal, where a test fake listens. A name such as localhost goes through the resolver, whose
// answer this check cannot vouch for.
function isApiBase(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') return false;
  if (url.protocol === 'https:') return true;
  const host = url.hostname;
  return url.protocol === 'http:' && (host === '[::1]' || (isIP(host) === 4 && host.startsWith('127.')));
}

/** Whether the repository config lets a bot delegate its run to a vendor sandbox. */
export function delegateEnabled(config: Pick<RepoConfig, 'delegate'>): boolean {
  return config.delegate?.enabled === true;
}

function readDelegateBlock(raw: unknown): Result<DelegateConfig> {
  if (!isPlainObject(raw)) return invalid('delegate', 'expected an object');
  for (const key of Object.keys(raw)) {
    if (key !== 'enabled') return { ok: false, reason: 'unknown-key', detail: `delegate.${key}` };
  }
  if (typeof raw.enabled !== 'boolean') return invalid('delegate.enabled', 'expected true or false');
  return { ok: true, value: { enabled: raw.enabled } };
}

function readEgressBlock(raw: unknown): Result<EgressConfig> {
  if (!isPlainObject(raw)) return invalid('egress', 'expected an object');
  for (const key of Object.keys(raw)) {
    if (key !== 'enforce' && key !== 'allow') return { ok: false, reason: 'unknown-key', detail: `egress.${key}` };
  }
  let enforce = false;
  if ('enforce' in raw) {
    if (typeof raw.enforce !== 'boolean') return invalid('egress.enforce', 'expected true or false');
    enforce = raw.enforce;
  }
  let allow: string[] = [];
  if ('allow' in raw) {
    const list = raw.allow;
    if (!Array.isArray(list) || list.some((entry) => !isValidEgressEntry(entry))) {
      return invalid('egress.allow', 'expected a list of host names, optional :port and *. wildcard');
    }
    allow = [...(list as string[])];
  }
  return { ok: true, value: { enforce, allow } };
}

function readSandboxBlock(raw: unknown): Result<SandboxConfig> {
  if (!isPlainObject(raw)) return invalid('sandbox', 'expected an object');
  for (const key of Object.keys(raw)) {
    if (!['provider', 'apiBase', 'keySecret', 'template'].includes(key)) {
      return { ok: false, reason: 'unknown-key', detail: `sandbox.${key}` };
    }
  }
  const provider = raw.provider;
  if (!SANDBOX_PROVIDERS.includes(provider as SandboxProviderName)) {
    return invalid('sandbox.provider', `expected one of ${SANDBOX_PROVIDERS.join(', ')}`);
  }
  const out: SandboxConfig = { provider: provider as SandboxProviderName };
  if ('apiBase' in raw) {
    if (!isApiBase(raw.apiBase)) return invalid('sandbox.apiBase', 'expected an https URL, or http to a loopback host');
    out.apiBase = raw.apiBase.replace(/\/+$/, '');
  }
  if ('keySecret' in raw) {
    if (typeof raw.keySecret !== 'string' || raw.keySecret.trim() === '') {
      return invalid('sandbox.keySecret', 'expected a vault secret name');
    }
    out.keySecret = raw.keySecret;
  }
  if ('template' in raw) {
    if (typeof raw.template !== 'string' || raw.template.trim() === '') {
      return invalid('sandbox.template', 'expected a non-empty template name');
    }
    out.template = raw.template;
  }
  return { ok: true, value: out };
}

function readGithubBlock(raw: unknown): Result<GithubConfig> {
  if (!isPlainObject(raw)) return invalid('github', 'expected an object');
  for (const key of Object.keys(raw)) {
    if (!GITHUB_KEYS.has(key)) return { ok: false, reason: 'unknown-key', detail: `github.${key}` };
  }
  const { appId, installationId } = raw;
  const appIdOk = isPositiveInteger(appId) || (typeof appId === 'string' && appId.trim() !== '');
  if (!appIdOk) return invalid('github.appId', appId === undefined ? 'required' : 'expected a positive integer or a client id');
  if (!isPositiveInteger(installationId)) {
    return invalid('github.installationId', installationId === undefined ? 'required' : 'expected a positive integer');
  }
  const keySecret = raw.keySecret ?? DEFAULT_GITHUB_KEY_SECRET_NAME;
  if (typeof keySecret !== 'string' || keySecret.trim() === '') return invalid('github.keySecret', 'expected a secret name');
  const apiBase = raw.apiBase ?? DEFAULT_GITHUB_API_BASE;
  if (!isApiBase(apiBase)) return invalid('github.apiBase', 'expected an https URL, or http to a loopback host');
  return { ok: true, value: { appId: appId as number | string, installationId, keySecret, apiBase: apiBase.replace(/\/+$/, '') } };
}

// ───────────────────────────────────────────────────────────────────
// 3. PARSE & READ
// ───────────────────────────────────────────────────────────────────

/**
 * Validate a parsed config object and fill its defaults.
 *
 * @param raw - The parsed JSON value of bots/config.json.
 * @returns The typed config, or a refusal naming the first bad key.
 */
export function parseRepoConfig(raw: unknown): Result<RepoConfig> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'config-invalid', detail: 'expected a JSON object' };
  const config = defaultRepoConfig();

  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.has(key)) return { ok: false, reason: 'unknown-key', detail: key };
  }

  if ('allowedExecutorKinds' in raw) {
    const kinds = raw.allowedExecutorKinds;
    if (!Array.isArray(kinds) || kinds.some((kind) => typeof kind !== 'string' || kind.trim() === '')) {
      return invalid('allowedExecutorKinds', 'expected a list of non-empty strings');
    }
    config.allowedExecutorKinds = [...kinds] as string[];
  }

  if ('stateRoot' in raw) {
    const root = raw.stateRoot;
    if (typeof root !== 'string' || !isAbsolute(root)) return invalid('stateRoot', 'expected an absolute path');
    config.stateRoot = root;
  }

  if ('defaultIsolation' in raw) {
    const isolation = raw.defaultIsolation;
    if (!ISOLATION_VALUES.includes(isolation as Isolation)) {
      return invalid('defaultIsolation', `expected one of ${ISOLATION_VALUES.join(', ')}`);
    }
    config.defaultIsolation = isolation as Isolation;
  }

  if ('identity' in raw) {
    const identity = raw.identity;
    if (typeof identity !== 'string' || !IDENTITY_PATTERN.test(identity)) {
      return invalid('identity', 'expected owner/name');
    }
    config.identity = identity;
  }

  if ('gitHookTrigger' in raw) {
    if (typeof raw.gitHookTrigger !== 'boolean') return invalid('gitHookTrigger', 'expected true or false');
    config.gitHookTrigger = raw.gitHookTrigger;
  }

  if ('needsYou' in raw) {
    const block = readPositiveIntegerBlock('needsYou', raw.needsYou, DEFAULT_NEEDS_YOU);
    if (!block.ok) return block;
    config.needsYou = block.value;
  }

  if ('retention' in raw) {
    const block = readPositiveIntegerBlock('retention', raw.retention, DEFAULT_RETENTION);
    if (!block.ok) return block;
    config.retention = block.value;
  }

  if ('channels' in raw) {
    const block = raw.channels;
    if (!isPlainObject(block)) return invalid('channels', 'expected an object');
    for (const [key, value] of Object.entries(block)) {
      if (key !== 'conversationDays') return { ok: false, reason: 'unknown-key', detail: `channels.${key}` };
      // 0 is allowed here, unlike the count bounds, because it means keep every conversation.
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalid('channels.conversationDays', 'expected a whole number of days, 0 to keep all');
      config.channels.conversationDays = value;
    }
  }

  if ('fatigueThreshold' in raw) {
    if (!isPositiveInteger(raw.fatigueThreshold)) return invalid('fatigueThreshold', 'expected a positive integer');
    config.fatigueThreshold = raw.fatigueThreshold;
  }

  // Shape only here: whether each entry resolves is the isolation module's
  // rule, so the checker can name that rule's own invariant.
  if ('worktreeSharedPaths' in raw) {
    const paths = raw.worktreeSharedPaths;
    if (!Array.isArray(paths) || paths.some((path) => typeof path !== 'string' || path.trim() === '')) {
      return invalid('worktreeSharedPaths', 'expected a list of non-empty strings');
    }
    config.worktreeSharedPaths = [...paths] as string[];
  }

  // A glob that names a place outside the checkout can never match a tracked
  // file, so it is refused here rather than failing the copy that uses it.
  if ('worktreeLeaveOut' in raw) {
    const patterns = raw.worktreeLeaveOut;
    const isGlob = (pattern: unknown): pattern is string =>
      typeof pattern === 'string'
      && pattern.trim() !== ''
      && !pattern.startsWith('/')
      && !pattern.split('/').includes('..');
    if (!Array.isArray(patterns) || patterns.some((pattern) => !isGlob(pattern))) {
      return invalid('worktreeLeaveOut', 'expected a list of checkout-relative globs');
    }
    config.worktreeLeaveOut = [...patterns] as string[];
  }

  if ('drainLanes' in raw) {
    const lanes = raw.drainLanes;
    if (!isPositiveInteger(lanes) || lanes > DRAIN_LANES_MAX) return invalid('drainLanes', `expected an integer from 1 to ${DRAIN_LANES_MAX}`);
    config.drainLanes = lanes;
  }

  if ('github' in raw) {
    const block = readGithubBlock(raw.github);
    if (!block.ok) return block;
    config.github = block.value;
  }

  if ('seatbelt' in raw) {
    const mode = raw.seatbelt;
    if (!SEATBELT_MODES.includes(mode as SeatbeltMode)) {
      return invalid('seatbelt', `expected one of ${SEATBELT_MODES.join(', ')}`);
    }
    config.seatbelt = mode as SeatbeltMode;
  }

  if ('delegate' in raw) {
    const block = readDelegateBlock(raw.delegate);
    if (!block.ok) return block;
    config.delegate = block.value;
  }

  if ('egress' in raw) {
    const block = readEgressBlock(raw.egress);
    if (!block.ok) return block;
    config.egress = block.value;
  }

  if ('sandbox' in raw) {
    const block = readSandboxBlock(raw.sandbox);
    if (!block.ok) return block;
    config.sandbox = block.value;
  }

  if ('minFreeDiskGb' in raw) {
    if (!isPositiveInteger(raw.minFreeDiskGb)) return invalid('minFreeDiskGb', 'expected a positive integer');
    config.minFreeDiskGb = raw.minFreeDiskGb;
  }

  if ('live_steps' in raw) {
    if (typeof raw.live_steps !== 'boolean') return invalid('live_steps', 'expected true or false');
    config.liveSteps = raw.live_steps;
  }

  if ('skilledTree' in raw) {
    const tree = raw.skilledTree;
    if (typeof tree !== 'string' || tree.trim() === '') {
      return invalid('skilledTree', 'expected a non-empty string');
    }
    config.skilledTree = tree;
  }

  return { ok: true, value: config };
}

/**
 * Read bots/config.json from a checkout.
 *
 * A missing file yields the defaults. Any other read failure is reported as
 * `config-unreadable`, so an unreadable path is never mistaken for a missing one.
 *
 * @param checkoutRoot - The repository checkout that holds the bots/ folder.
 * @returns The typed config, or a refusal with a named reason.
 */
export function readRepoConfig(checkoutRoot: string): Result<RepoConfig> {
  const path = join(checkoutRoot, configRelativePath(checkoutRoot));
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: defaultRepoConfig() };
    return { ok: false, reason: 'config-unreadable', detail: code ?? 'unknown error' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'config-invalid', detail: 'not valid JSON' };
  }
  return parseRepoConfig(parsed);
}
