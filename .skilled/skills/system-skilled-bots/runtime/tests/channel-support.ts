// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Test Support
// ───────────────────────────────────────────────────────────────────
//
// Channel test worlds: a temporary state root with the bots CLI pointed at it,
// a scripted fake transport that opens no socket, the capability-matrix driver
// the conformance suite walks, and a fake platform that stands where each
// provider's API stands.
//
// Every channel test that writes state runs in a temp state root with the
// bots CLI pointed at it, and every channel test that sends runs against a
// scripted fake transport. No test reaches the real state root and no test
// opens a socket, so a roster one test leaves behind cannot refuse the
// operator's own answers and no provider is ever called.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';

import { approveDefinition, digestOf } from '../lib/approval.js';
import { approvalText } from '../lib/approval-text.js';
import { approvalQuestionOf } from '../lib/channel-approval.js';
import { checkDeclared, CAPABILITY_MATRIX, CHANNEL_DESCRIPTORS, CHANNEL_NAMES, writeChannelConfig } from '../lib/channel.js';
import { createDiscordTransport } from '../lib/channel-discord.js';
import { attachmentsFolder } from '../lib/channel-format.js';
import { createIMessageTransport } from '../lib/channel-imessage.js';
import { createEmailTransport } from '../lib/channel-email.js';
import { createMatrixTransport } from '../lib/channel-matrix.js';
import { createNtfyTransport } from '../lib/channel-ntfy.js';
import { createSignalTransport } from '../lib/channel-signal.js';
import { createSmsTransport } from '../lib/channel-sms.js';
import { createSlackTransport } from '../lib/channel-slack.js';
import { createTeamsTransport, recordTeamsConversation } from '../lib/channel-teams.js';
import { createTelegramTransport } from '../lib/channel-telegram.js';
import { createTerminalTransport, terminalConversationId } from '../lib/channel-terminal.js';
import { createWebPushTransport, deviceIdFor, subscriptionsFile } from '../lib/channel-webpush.js';
import { createWhatsAppTransport } from '../lib/channel-whatsapp.js';
import { linkKey, linksFile } from '../lib/channel-link.js';
import { enqueueChannel, noticeKey } from '../lib/channel-queue.js';
import { needsYouExpiry, prepareApprovalItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { writeRunRecord } from '../lib/run-record.js';
import { newRunId } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { userStateRoot, writeStateFile } from '../lib/state-root.js';
import { decryptPushPayload, fromBase64Url } from '../lib/webpush-crypto.js';
import { tempDir, TEST_MARKER_ENV, writeConfig } from './support.js';

import type {
  ChannelAdapter,
  ChannelCapabilities,
  ChannelDescriptor,
  ChannelInbound,
  ChannelIntentKind,
  ChannelName,
  ChannelOutboundIntent,
  ChannelSendResult,
  ChannelSink,
  ChannelStatus,
} from '../lib/channel.js';
import type { IMessageSender } from '../lib/channel-imessage.js';
import type { EmailMailClient, EmailOutbound } from '../lib/channel-email.js';
import type { TelegramTransport } from '../lib/channel-telegram.js';
import type { NeedsYouItem } from '../lib/needs-you.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The identity every channel world pins, so no test reads this repository's origin. */
export const CHANNEL_IDENTITY = 'acme/widgets';

/** The bots CLI under test. */
export const CHANNEL_BOTS_CLI = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'bots.cjs');

// ───────────────────────────────────────────────────────────────────
// 2. TEMPORARY STATE ROOT
// ───────────────────────────────────────────────────────────────────

/** One temp world a channel test runs in. */
export interface TemporaryStateRoot {
  /** The temp folder everything below lives in. */
  root: string;
  /** An empty folder that is not a git checkout and holds only bots/config.json naming the identity, so this repository's config and origin stay out of the run. */
  checkoutRoot: string;
  /** XDG_STATE_HOME for the run. */
  stateHome: string;
  /** The resolved state root the runtime writes under. */
  stateRoot: string;
  /** Always CHANNEL_IDENTITY. */
  identity: string;
  /** The environment the CLI runs under: no tty, no token, no network. */
  env: NodeJS.ProcessEnv;
}

/**
 * A temp state root, a temp checkout and an environment that points the
 * runtime at both.
 *
 * Every channel test that writes state runs here, never on the real state
 * root, because a roster left on the real root would refuse the operator's own
 * answers. cleanupTemp from support.ts removes it.
 */
export function temporaryStateRoot(): TemporaryStateRoot {
  const root = tempDir('bots-channel-');
  const checkoutRoot = join(root, 'checkout');
  const stateHome = join(root, 'state');
  const home = join(root, 'home');
  const tmp = join(root, 'tmp');
  for (const folder of [checkoutRoot, stateHome, home, tmp]) mkdirSync(folder, { recursive: true });
  writeConfig(checkoutRoot, { identity: CHANNEL_IDENTITY });
  const env: NodeJS.ProcessEnv = {
    PATH: [dirname(process.execPath), '/usr/bin', '/bin'].join(':'),
    HOME: home,
    TMPDIR: tmp,
    XDG_STATE_HOME: stateHome,
    SKILLED_BOTS_IDENTITY: CHANNEL_IDENTITY,
    GIT_CONFIG_NOSYSTEM: '1',
    ...TEST_MARKER_ENV,
  };
  const stateRoot = userStateRoot({ stateRoot: null }, env);
  return { root, checkoutRoot, stateHome, stateRoot, identity: CHANNEL_IDENTITY, env };
}

/**
 * Write a minimal definition for one bot into a channel world's checkout and
 * approve it, so items written for that bot do not read as withdrawn.
 */
export function approveChannelBot(world: TemporaryStateRoot, botId: string): void {
  const folder = join(world.checkoutRoot, 'bots', botId);
  mkdirSync(folder, { recursive: true });
  const path = join(folder, 'BOT.md');
  if (!existsSync(path)) {
    writeFileSync(path, `---\nid: ${botId}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nReport on the notes folder.\n`);
  }
  approveDefinition({ stateRoot: world.stateRoot, identity: world.identity, checkoutRoot: world.checkoutRoot, botId, definitionDigest: digestOf(readFileSync(path)), by: 'enable' });
}

/**
 * Park one approval the way a run stores it now: the item says what it asks
 * for and holds the action it shows, and the run that asked could only read,
 * so nothing else has to be shown beside it.
 */
export function parkApproval(world: TemporaryStateRoot, botId: string): NeedsYouItem {
  approveChannelBot(world, botId);
  const now = new Date();
  const id = newRunId(now);
  const prepared = prepareApprovalItem(
    {
      id,
      runId: id,
      botId,
      identity: world.identity,
      question: 'Delete the old drafts?',
      options: [],
      createdAt: now.toISOString(),
      expiresAt: needsYouExpiry(now, 7),
      evidence: [],
      prompt: 'The parked prompt.',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
    },
    { command: 'rm -r drafts' },
  );
  if (!prepared.ok) throw new Error(prepared.reason);
  const runFolder = tempDir('bots-run-');
  const record = writeRunRecord(world.stateRoot, {
    schemaVersion: 1,
    identity: { repository: world.identity, repositoryPath: world.checkoutRoot, botId, runId: id, definitionDigest: digestOf(readFileSync(join(world.checkoutRoot, 'bots', botId, 'BOT.md'))) },
    request: { requestId: 'req-1', leaseNonce: 'nonce-1', resultEventId: 'evt-1', firedSlot: null },
    dispatch: { source: 'manual', scheduledAt: null, dispatchedAt: now.toISOString(), latenessSeconds: null, latenessClass: null, skippedSlots: { count: 0, slots: [] } },
    budget: { declared: { maxIterations: 6, maxDurationMinutes: 120, timeoutSeconds: 900 }, measured: { iterations: 1, elapsedMinutes: 1, costUsd: null, costSource: null } },
    posture: { isolation: 'shared', sandbox: 'read-only', executorKind: 'cli-codex', model: null, apps: [] },
    exit: { reason: 'awaiting-decision', class: 'operator', needsYouItemId: id },
    evidence: { runFolder, ledgerDir: `${runFolder}/ledger`, receiptDir: `${runFolder}/receipts`, observabilityStream: `${runFolder}/events.jsonl`, worktreePath: null, branch: null },
    delivery: [],
  });
  if (!record.ok) throw new Error(`${record.reason} ${record.detail ?? ''}`);
  const written = writeNeedsYouItem(world.stateRoot, prepared.value);
  if (!written.ok) throw new Error(written.reason);
  return prepared.value;
}

/** Queue the message of an approval to one chat under the key and with the text delivery gives it. */
export function queueApproval(world: TemporaryStateRoot, item: NeedsYouItem, channel: ChannelName, conversationId: string): string {
  const key = noticeKey(item.runId, channel);
  const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key, channel, conversationId, text: approvalText(approvalQuestionOf(item, null), channel).text, itemId: item.id, runId: item.runId });
  if (!queued.ok) throw new Error(queued.reason);
  return key;
}

// ───────────────────────────────────────────────────────────────────
// 3. CLI RUNNER
// ───────────────────────────────────────────────────────────────────

/** What one bots CLI run exited with and printed. */
export interface BotsRun {
  status: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Run the bots CLI as its own process against a world's checkout and state
 * root.
 *
 * With a tty the CLI runs under `script`, so it sees a terminal and takes the
 * interactive path. A pty merges the CLI's stdout and stderr into script's
 * stdout, writes CRLF line ends and can start with the four characters caret,
 * D, backspace, backspace, so everything the CLI printed arrives in stdout.
 */
export function runBots(world: TemporaryStateRoot, args: string[], options: { tty?: boolean } = {}): BotsRun {
  const spawnOptions = {
    cwd: world.checkoutRoot,
    env: world.env,
    encoding: 'utf8' as const,
    timeout: 60_000,
    stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'],
  };
  if (options.tty !== true) {
    const run = spawnSync(process.execPath, [CHANNEL_BOTS_CLI, ...args, '--repo', world.checkoutRoot], spawnOptions);
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
  }
  if (process.platform !== 'darwin') throw new Error('runBots with a tty needs darwin');
  const run = spawnSync('script', ['-q', '/dev/null', process.execPath, CHANNEL_BOTS_CLI, ...args, '--repo', world.checkoutRoot], spawnOptions);
  return {
    status: run.status,
    stdout: run.stdout.replace(/^\^D\x08\x08/, '').replace(/\r\n/g, '\n'),
    stderr: '',
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. FAKE TRANSPORT
// ───────────────────────────────────────────────────────────────────

/** One call the fake transport received. */
export interface FakeCall {
  op: 'start' | 'stop' | 'send' | 'status';
  intent: ChannelOutboundIntent | null;
}

/** A transport that records every call and answers from a script. */
export interface FakeTransport extends ChannelAdapter {
  /** Every call the adapter received, in order. */
  readonly calls: FakeCall[];
  /** Every message pushed to the sink, in order. */
  readonly delivered: ChannelInbound[];
  /** Push one inbound message to the sink start received, as the provider would. Throws when start was not called. */
  deliver(message: Partial<ChannelInbound> & { text: string }): ChannelInbound;
}

/** What a fake transport plays and what it answers. */
export interface FakeTransportOptions {
  /** The channel the fake plays. Defaults to telegram. */
  name?: ChannelName;
  /** Overrides the declared capabilities. Defaults to that channel's row of the capability matrix. */
  capabilities?: Partial<ChannelCapabilities>;
  /** Scripted send results, used in order. When the script runs out, a send returns a receipt. */
  sends?: ChannelSendResult[];
}

/**
 * A transport that records each wire call and returns a scripted result, so a
 * channel test runs with no network.
 *
 * The capability check runs before the script, so a send the channel does not
 * declare is refused here exactly as a real adapter refuses it.
 */
export function fakeTransport(options: FakeTransportOptions = {}): FakeTransport {
  const name = options.name ?? 'telegram';
  const capabilities: ChannelCapabilities = Object.freeze({ ...CAPABILITY_MATRIX[name], ...options.capabilities });
  const scripted = [...(options.sends ?? [])];
  const calls: FakeCall[] = [];
  const delivered: ChannelInbound[] = [];
  let sink: ChannelSink | null = null;
  let running = false;
  let startedAt: string | null = null;
  let receipts = 0;
  let deliveries = 0;

  return {
    calls,
    delivered,
    descriptor: (): ChannelDescriptor => CHANNEL_DESCRIPTORS[name],
    declaredCapabilities: (): ChannelCapabilities => capabilities,
    start: async (next: ChannelSink): Promise<void> => {
      calls.push({ op: 'start', intent: null });
      sink = next;
      running = true;
      startedAt = new Date().toISOString();
    },
    stop: async (): Promise<void> => {
      calls.push({ op: 'stop', intent: null });
      running = false;
    },
    status: (): ChannelStatus => {
      calls.push({ op: 'status', intent: null });
      return { running, startedAt };
    },
    send: async (intent: ChannelOutboundIntent): Promise<ChannelSendResult> => {
      calls.push({ op: 'send', intent });
      const refused = checkDeclared(name, capabilities, intent);
      if (refused !== null) return refused;
      const next = scripted.shift();
      if (next !== undefined) return next;
      receipts += 1;
      const id = `fake-${receipts}`;
      return { ok: true, receipt: { platformMessageIds: [id], primaryPlatformMessageId: id } };
    },
    deliver: (message: Partial<ChannelInbound> & { text: string }): ChannelInbound => {
      if (sink === null) throw new Error('deliver before start');
      deliveries += 1;
      const built: ChannelInbound = {
        channel: name,
        messageId: `fake-in-${deliveries}`,
        replyToId: null,
        timestampUnixMs: Date.now(),
        conversation: { id: '81234567', isGroup: false },
        sender: { id: '81234567' },
        actionId: null,
        raw: null,
        ...message,
      };
      sink.push(built);
      delivered.push(built);
      return built;
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. CAPABILITY-MATRIX DRIVER
// ───────────────────────────────────────────────────────────────────

/** The five outbound operations a conformance case sends. receiveText, numberedReply and groupKnown are inbound facts with no send intent, so they have no case. */
export type ConformanceOperation = 'sendText' | 'buttons' | 'edit' | 'react' | 'file';

/** The operations in the order the suite walks them, so the case list is the same on every run. */
export const CONFORMANCE_OPERATIONS: readonly ConformanceOperation[] = ['sendText', 'buttons', 'edit', 'react', 'file'];

/** The send intent each operation builds, so a case sends the intent its operation names. */
export const OPERATION_INTENT: Readonly<Record<ConformanceOperation, ChannelIntentKind>> = Object.freeze({
  sendText: 'text',
  buttons: 'buttons',
  edit: 'edit',
  react: 'react',
  file: 'file',
});

/** The numbered conformance rules a case checks. */
export type ConformanceRule = 'R1' | 'R2' | 'R3' | 'R4' | 'R5';

/** One conformance case: a transport, an operation and the rules that case checks. */
export interface ConformanceCase {
  /** The it name: channel, operation and the rules the case checks. */
  name: string;
  channel: ChannelName;
  operation: ConformanceOperation;
  /** True when the design matrix says yes for this channel and operation. */
  declared: boolean;
  rules: readonly ConformanceRule[];
}

/** The design table copied by hand, never read from CAPABILITY_MATRIX, because the suite checks the code against the design and not against itself. */
export function capabilityMatrix(): Readonly<Record<ChannelName, Readonly<Record<ConformanceOperation, boolean>>>> {
  return Object.freeze({
    terminal: Object.freeze({ sendText: true, buttons: false, edit: false, react: false, file: false }),
    telegram: Object.freeze({ sendText: true, buttons: true, edit: true, react: false, file: true }),
    slack: Object.freeze({ sendText: true, buttons: true, edit: true, react: false, file: true }),
    signal: Object.freeze({ sendText: true, buttons: false, edit: false, react: false, file: false }),
    whatsapp: Object.freeze({ sendText: true, buttons: false, edit: false, react: false, file: false }),
    ntfy: Object.freeze({ sendText: true, buttons: true, edit: false, react: false, file: false }),
    discord: Object.freeze({ sendText: true, buttons: true, edit: true, react: false, file: false }),
    teams: Object.freeze({ sendText: true, buttons: true, edit: true, react: false, file: false }),
    webpush: Object.freeze({ sendText: true, buttons: true, edit: false, react: false, file: false }),
    imessage: Object.freeze({ sendText: true, buttons: false, edit: false, react: false, file: false }),
    sms: Object.freeze({ sendText: true, buttons: false, edit: false, react: false, file: false }),
    email: Object.freeze({ sendText: true, buttons: true, edit: false, react: false, file: false }),
    matrix: Object.freeze({ sendText: true, buttons: false, edit: true, react: false, file: false }),
  });
}

/** One case per transport and operation, so every cell of the matrix is walked and none is skipped. */
export function conformanceCases(): readonly ConformanceCase[] {
  const matrix = capabilityMatrix();
  const cases: ConformanceCase[] = [];
  for (const channel of CHANNEL_NAMES) {
    for (const operation of CONFORMANCE_OPERATIONS) {
      const declared = matrix[channel][operation];
      const rules: readonly ConformanceRule[] = declared ? ['R3', 'R4', 'R5'] : ['R1', 'R2'];
      cases.push(Object.freeze({ name: `${channel} ${operation} ${rules.join(' ')}`, channel, operation, declared, rules }));
    }
  }
  return Object.freeze(cases);
}

// ───────────────────────────────────────────────────────────────────
// 6. FAKE PLATFORM
// ───────────────────────────────────────────────────────────────────

/** The terminal actor every conformance world pins, so no case reads the host's user name. */
export const CONFORMANCE_OS_USER = 'ada';

/** Every conversation id reaches the wire unchanged, which is why the WhatsApp one carries no leading plus. */
export const CONFORMANCE_CONVERSATION: Readonly<Record<ChannelName, string>> = Object.freeze({
  terminal: terminalConversationId(CONFORMANCE_OS_USER),
  telegram: '81234567',
  slack: 'C07CONFORM1',
  signal: '+15550101',
  whatsapp: '15550102',
  ntfy: 'skilled-conformance',
  discord: '1090000000000000001',
  teams: 'a:1conformance-teams',
  webpush: 'skilled-conformance',
  imessage: '+15550103',
  sms: '+15550103',
  email: 'ops@example.com',
  matrix: '!conform:conformance.test',
});

/** The app token the fake Teams login endpoint hands out, a made-up value. */
const CONFORMANCE_TEAMS_BEARER = 'test-teams-app-bearer-conformance';

/** Every transport is pointed at a dead loopback port, so a call the fake does not catch fails on the host instead of leaving it. */
const UNREACHABLE_BASE = 'http://127.0.0.1:9';

/** Every secret name a transport reads, so a declared and an undeclared case run in the same world and R2 tests the declaration rather than a missing secret. */
export const CONFORMANCE_SECRETS: ReadonlyArray<readonly [string, string]> = Object.freeze([
  ['telegram', 'test-telegram-token-conformance-1'],
  ['slack', 'test-slack-app-token-conformance-1'],
  ['slack-bot', 'test-slack-bot-token-conformance-1'],
  ['signal', '+15550100'],
  ['whatsapp', 'test-whatsapp-token-conformance-1'],
  ['whatsapp-app-secret', 'test-whatsapp-app-secret-conformance-1'],
  ['whatsapp-verify-token', 'test-whatsapp-verify-conformance-1'],
  ['whatsapp-phone-number-id', '106540352242922'],
  ['ntfy', 'test-ntfy-token-conformance-1'],
  ['ntfy-server', UNREACHABLE_BASE],
  ['ntfy-link', 'https://bots.example.com/conformance'],
  ['ntfy-reply', 'skilled-reply-conformance'],
  ['ntfy-answer-key', 'test-ntfy-answer-key-conformance-0123456789'],
  ['discord', 'test-discord-token-conformance-1'],
  ['teams', 'test-teams-password-conformance-1'],
  ['teams-app-id', '00000000-0000-4000-8000-00000000c0f1'],
  ['teams-tenant-id', '00000000-0000-4000-8000-00000000c0f2'],
  ['webpush', 'test-webpush-token-key-conformance-0123456789'],
  // The application server key of the published web push example, a throwaway key that signs nothing real.
  ['webpush-vapid', 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'],
  ['webpush-origin', 'https://bots.example.com'],
  ['sms', 'test-twilio-auth-token-conformance-1'],
  ['sms-account-sid', 'ACconformance000000000000000000001'],
  ['sms-from', '+15550104'],
  ['sms-webhook-url', 'https://sms.example.test/conformance'],
  ['email', 'test-email-app-password-conformance-1'],
  ['email-address', 'bots@example.net'],
  ['email-authserv-id', 'mx.example.net'],
  ['email-imap', '127.0.0.1:9'],
  ['email-smtp', '127.0.0.1:9'],
  ['email-reference-key', 'c0'.repeat(32)],
  ['matrix', 'test-matrix-token-conformance-1'],
  ['matrix-homeserver', UNREACHABLE_BASE],
] as const);

/**
 * The device the web push conformance cases push to: the user agent keys of
 * the published web push example, so the fake push service can open each
 * notice it is sent and tell a prompt from a plain notice.
 */
export const CONFORMANCE_WEBPUSH_DEVICE = Object.freeze({
  endpoint: `${UNREACHABLE_BASE}/push/skilled-conformance`,
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  privateKey: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
});

/** Subscribe and link the conformance device, written straight to the two stores the transport reads. */
export function seedWebPushDevice(world: ConformanceWorld, actor = 'ada', endpoint: string = CONFORMANCE_WEBPUSH_DEVICE.endpoint): string {
  const device = { ...CONFORMANCE_WEBPUSH_DEVICE, endpoint };
  const deviceId = deviceIdFor(device.endpoint);
  const at = new Date().toISOString();
  writeStateFile(subscriptionsFile(world.stateRoot, world.identity), {
    schemaVersion: 1,
    devices: { [deviceId]: { conversation: CONFORMANCE_CONVERSATION.webpush, endpoint: device.endpoint, p256dh: device.p256dh, auth: device.auth, subscribedAt: at } },
  });
  let links: { schemaVersion: 1; links: Record<string, unknown>; codes: Record<string, unknown>; lockouts: Record<string, unknown> } = { schemaVersion: 1, links: {}, codes: {}, lockouts: {} };
  try {
    links = JSON.parse(readFileSync(linksFile(world.stateRoot, world.identity), 'utf8')) as typeof links;
  } catch {
    // No links file yet, so the device's link is the first.
  }
  links.links[linkKey('webpush', deviceId)] = { channel: 'webpush', chatId: deviceId, senderId: deviceId, actor, linkedAt: at };
  writeStateFile(linksFile(world.stateRoot, world.identity), links);
  return deviceId;
}

/** Link one address on the email channel, written straight to the links file the transport reads, because a mail goes only to a linked address. */
export function seedEmailLink(world: ConformanceWorld, address: string = CONFORMANCE_CONVERSATION.email, actor = 'ada'): void {
  let links: { schemaVersion: 1; links: Record<string, unknown>; codes: Record<string, unknown>; lockouts: Record<string, unknown> } = { schemaVersion: 1, links: {}, codes: {}, lockouts: {} };
  try {
    links = JSON.parse(readFileSync(linksFile(world.stateRoot, world.identity), 'utf8')) as typeof links;
  } catch {
    // No links file yet, so the address's link is the first.
  }
  links.links[linkKey('email', address)] = { channel: 'email', chatId: address, senderId: address, actor, linkedAt: new Date().toISOString() };
  writeStateFile(linksFile(world.stateRoot, world.identity), links);
}

/** Link the conformance ntfy reply topic to one actor, written straight to the links file, because a button's token is bound to that actor. */
export function seedNtfyReplyLink(world: ConformanceWorld, actor = 'ada'): void {
  const topic = 'skilled-reply-conformance';
  let links: { schemaVersion: 1; links: Record<string, unknown>; codes: Record<string, unknown>; lockouts: Record<string, unknown> } = { schemaVersion: 1, links: {}, codes: {}, lockouts: {} };
  try {
    links = JSON.parse(readFileSync(linksFile(world.stateRoot, world.identity), 'utf8')) as typeof links;
  } catch {
    // No links file yet, so the reply topic's link is the first.
  }
  links.links[linkKey('ntfy', topic)] = { channel: 'ntfy', chatId: topic, senderId: topic, actor, linkedAt: new Date().toISOString() };
  writeStateFile(linksFile(world.stateRoot, world.identity), links);
}

/** The four things a transport reads from its caller, so a case builds one world and every channel shares it. */
export interface ConformanceWorld {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  env: NodeJS.ProcessEnv;
}

/** Store every secret a transport reads, so a case that declares a channel and one that does not run in the same world. */
export function storeConformanceSecrets(world: ConformanceWorld): void {
  for (const [name, value] of CONFORMANCE_SECRETS) {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name, value, store: 'file', setBy: null, env: { PATH: '' } });
    if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
  }
}

/** One call that carried a message to a chat. */
export interface WireObservation {
  operation: ConformanceOperation;
  channel: ChannelName;
  conversation: string;
  idempotencyKey: string | null;
}

/** One call of any kind, a message or not. */
export interface WireRequest {
  channel: ChannelName;
  url: string;
  body: string;
}

/** A fake platform standing where each provider's API stands: it records every wire call and never reaches a network. */
export interface FakePlatform {
  readonly channel: ChannelName;
  readonly observations: WireObservation[];
  readonly requests: WireRequest[];
  readonly fetch: typeof globalThis.fetch;
  readonly output: { write(text: string): boolean };
  /** What each later getUpdates call answers, one array per call, then an empty list. */
  readonly telegramUpdates: unknown[][];
  /** The mail client the email transport submits through, standing where an SMTP server stands. */
  readonly mail: EmailMailClient;
  /** What each later Matrix sync answers, one body per call, then a body with no rooms. */
  readonly matrixSyncs: unknown[];
  /** No transport puts the key on the wire, so the fake tags every message call made while one send runs with that send's key. */
  withKey<T>(key: string, run: () => Promise<T>): Promise<T>;
  /** Stands where osascript stands for iMessage: it records the arguments and runs nothing. */
  readonly imessageSender: IMessageSender;
}

/** A fake platform for one channel, so a conformance case runs the real transport with no network. */
export function fakePlatform(channel: ChannelName): FakePlatform {
  const observations: WireObservation[] = [];
  const requests: WireRequest[] = [];
  const telegramUpdates: unknown[][] = [];
  const matrixSyncs: unknown[] = [];
  // A Matrix send repeated under one transaction id answers the first event, the way a homeserver does.
  const matrixEvents = new Map<string, string>();
  let activeKey: string | null = null;
  let sent = 0;

  const json = (status: number, value: unknown): Response =>
    new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });

  const observe = (operation: ConformanceOperation, conversation: string): void => {
    observations.push({ operation, channel, conversation, idempotencyKey: activeKey });
  };

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const body = typeof init?.body === 'string' ? init.body : '';
    requests.push({ channel, url, body });
    const path = new URL(url).pathname;
    // The ntfy check publishes plain text, so a body that is not JSON reads as an empty payload.
    let payload: Record<string, unknown> = {};
    try {
      if (body !== '') payload = JSON.parse(body) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    if (channel === 'telegram') {
      if (path.endsWith('/sendMessage')) {
        observe(payload.reply_markup !== undefined ? 'buttons' : 'sendText', String(payload.chat_id));
        sent += 1;
        return json(200, { ok: true, result: { message_id: 1000 + sent } });
      }
      if (path.endsWith('/editMessageText')) {
        observe('edit', String(payload.chat_id));
        return json(200, { ok: true, result: { message_id: Number(payload.message_id), text: payload.text } });
      }
      // A document goes up as a form, so its chat is read from the form rather than a JSON body.
      if (path.endsWith('/sendDocument') && init?.body instanceof FormData) {
        observe('file', String(init.body.get('chat_id')));
        sent += 1;
        return json(200, { ok: true, result: { message_id: 1000 + sent } });
      }
      if (path.endsWith('/getUpdates')) return json(200, { ok: true, result: telegramUpdates.shift() ?? [] });
      if (path.endsWith('/answerCallbackQuery')) return json(200, { ok: true, result: true });
      return json(404, { ok: false, error_code: 404, description: 'Not Found' });
    }
    if (channel === 'slack') {
      if (path.endsWith('/chat.postMessage')) {
        observe(payload.blocks !== undefined ? 'buttons' : 'sendText', String(payload.channel));
        sent += 1;
        return json(200, { ok: true, channel: payload.channel, ts: `1764104700.${String(sent).padStart(6, '0')}` });
      }
      if (path.endsWith('/chat.update')) {
        observe('edit', String(payload.channel));
        return json(200, { ok: true, channel: payload.channel, ts: payload.ts, text: payload.text });
      }
      // A file goes up in three calls, and only the share puts it in a chat, so only the share is an observation.
      if (path.endsWith('/files.getUploadURLExternal')) return json(200, { ok: true, upload_url: `${UNREACHABLE_BASE}/upload/F0CONFORM1`, file_id: 'F0CONFORM1' });
      if (path.startsWith('/upload/')) return new Response('OK - 4', { status: 200 });
      if (path.endsWith('/files.completeUploadExternal')) {
        observe('file', String(payload.channel_id));
        return json(200, { ok: true, files: [{ id: 'F0CONFORM1', title: 'conformance.txt' }] });
      }
      return json(200, { ok: false, error: 'unknown_method' });
    }
    if (channel === 'signal') {
      if (path.endsWith('/api/v1/rpc') && payload.method === 'send') {
        const params = payload.params as Record<string, unknown>;
        const conversation = typeof params.groupId === 'string' ? `group:${params.groupId}` : String((params.recipient as unknown[])[0]);
        observe('sendText', conversation);
        sent += 1;
        return json(200, { jsonrpc: '2.0', result: { timestamp: 1764104700000 + sent }, id: payload.id });
      }
      return json(404, {});
    }
    if (channel === 'whatsapp') {
      if (path.endsWith('/messages')) {
        observe('sendText', String(payload.to));
        sent += 1;
        return json(200, {
          messaging_product: 'whatsapp',
          contacts: [{ input: payload.to, wa_id: payload.to }],
          messages: [{ id: `wamid.conformance-${sent}` }],
        });
      }
      return json(404, {});
    }
    if (channel === 'ntfy') {
      // The transport checks the server before its first post: anonymous calls are refused, as on a deny-all server, and the token names a user.
      const authorised = new Headers(init?.headers).get('authorization') !== null;
      if (!authorised) return json(403, { code: 40301, http: 403, error: 'forbidden' });
      if (path === '/v1/account') return json(200, { username: 'conformance' });
      if (init?.method === 'POST' && path === '/') {
        // A prompt notice draws its buttons as actions on the one post.
        observe(Array.isArray(payload.actions) ? 'buttons' : 'sendText', String(payload.topic));
        sent += 1;
        return json(200, { id: `ntfyconformance${sent}`, event: 'message', topic: payload.topic });
      }
      return json(404, {});
    }
    if (channel === 'discord') {
      const posted = /^\/channels\/(\d+)\/messages$/.exec(path);
      if (init?.method === 'POST' && posted !== null) {
        observe(payload.components !== undefined ? 'buttons' : 'sendText', posted[1] as string);
        sent += 1;
        return json(200, { id: `10900000000000010${String(sent).padStart(2, '0')}`, channel_id: posted[1], content: payload.content });
      }
      const edited = /^\/channels\/(\d+)\/messages\/(\d+)$/.exec(path);
      if (init?.method === 'PATCH' && edited !== null) {
        observe('edit', edited[1] as string);
        return json(200, { id: edited[2], channel_id: edited[1], content: payload.content });
      }
      return json(404, { message: '404: Not Found', code: 0 });
    }
    if (channel === 'teams') {
      // A send first asks the tenant's login endpoint for an app token, which is no message and so no observation.
      if (path.endsWith('/oauth2/v2.0/token')) return json(200, { token_type: 'Bearer', expires_in: 3600, access_token: CONFORMANCE_TEAMS_BEARER });
      const activity = /\/v3\/conversations\/([^/]+)\/activities(?:\/([^/]+))?$/.exec(path);
      if (activity !== null) {
        const conversation = decodeURIComponent(activity[1]);
        if (init?.method === 'PUT' && activity[2] !== undefined) {
          observe('edit', conversation);
          return json(200, { id: decodeURIComponent(activity[2]) });
        }
        if (init?.method === 'POST' && activity[2] === undefined) {
          observe(Array.isArray(payload.attachments) ? 'buttons' : 'sendText', conversation);
          sent += 1;
          return json(201, { id: `1764104700${String(sent).padStart(3, '0')}` });
        }
      }
      return json(404, {});
    }
    if (channel === 'webpush') {
      // The fake push service opens the notice with the device's own key, so it can tell a prompt's link from a plain one.
      if (init?.method === 'POST' && path.startsWith('/push/') && init.body instanceof Uint8Array) {
        const notice = JSON.parse(decryptPushPayload({
          body: Buffer.from(init.body),
          userAgentPrivateKey: fromBase64Url(CONFORMANCE_WEBPUSH_DEVICE.privateKey),
          authSecret: fromBase64Url(CONFORMANCE_WEBPUSH_DEVICE.auth),
        }).toString('utf8')) as { url: string };
        observe(notice.url.includes('#') ? 'buttons' : 'sendText', path.slice('/push/'.length));
        sent += 1;
        return new Response(null, { status: 201, headers: { location: `${url}/msg-${sent}` } });
      }
      return json(404, {});
    }
    if (channel === 'sms') {
      // Twilio takes a form, not JSON, and answers a send with the message sid.
      if (init?.method === 'POST' && path.endsWith('/Messages.json')) {
        observe('sendText', new URLSearchParams(body).get('To') ?? '');
        sent += 1;
        return json(201, { sid: `SMconformance${String(sent).padStart(21, '0')}`, status: 'queued' });
      }
      return json(404, {});
    }
    if (channel === 'matrix') {
      if (path === '/_matrix/client/v3/account/whoami') return json(200, { user_id: '@skilled:conformance.test' });
      if (path === '/_matrix/client/v3/sync') return json(200, matrixSyncs.shift() ?? { next_batch: `s-conformance-${requests.length}` });
      if (path.endsWith('/state/m.room.encryption')) return json(404, { errcode: 'M_NOT_FOUND', error: 'Event not found.' });
      if (path.endsWith('/joined_members')) return json(200, { joined: { '@skilled:conformance.test': {}, '@ada:conformance.test': {} } });
      const posted = /^\/_matrix\/client\/v3\/rooms\/([^/]+)\/send\/m\.room\.message\/([^/]+)$/.exec(path);
      if (posted !== null && init?.method === 'PUT') {
        const room = decodeURIComponent(posted[1] ?? '');
        const txn = decodeURIComponent(posted[2] ?? '');
        const replaces = (payload['m.relates_to'] as { rel_type?: unknown } | undefined)?.rel_type === 'm.replace';
        observe(replaces ? 'edit' : 'sendText', room);
        const known = matrixEvents.get(txn);
        if (known !== undefined) return json(200, { event_id: known });
        sent += 1;
        const eventId = `$conformance${sent}`;
        matrixEvents.set(txn, eventId);
        return json(200, { event_id: eventId });
      }
      return json(404, { errcode: 'M_UNRECOGNIZED', error: 'Unrecognized request' });
    }
    throw new Error('the terminal has no HTTP API');
  }) as typeof globalThis.fetch;

  // A notice that carries a prompt reference in its subject is the email form of a buttons prompt.
  const mail: EmailMailClient = {
    connect: async () => {
      throw new Error('the conformance suite opens no mailbox');
    },
    fetchSince: async () => [],
    idle: async () => 'aborted',
    send: async (message: EmailOutbound) => {
      requests.push({ channel, url: 'smtp', body: message.text });
      observe(/\[bots-[0-9a-f]{32}\]/.test(message.subject) ? 'buttons' : 'sendText', message.to);
    },
    close: async () => {},
  };

  return {
    channel,
    observations,
    requests,
    mail,
    fetch: fetchImpl,
    output: {
      write: (text: string): boolean => {
        requests.push({ channel, url: 'stdout', body: text });
        if (channel === 'terminal') observe('sendText', CONFORMANCE_CONVERSATION.terminal);
        return true;
      },
    },
    telegramUpdates,
    imessageSender: async (args) => {
      requests.push({ channel, url: 'osascript', body: args.join('\n') });
      // The handle is the script's first argument, second from the end.
      observe('sendText', args[args.length - 2] ?? '');
      return { kind: 'exit', status: 0 };
    },
    matrixSyncs,
    withKey: async <T>(key: string, run: () => Promise<T>): Promise<T> => {
      activeKey = key;
      try {
        return await run();
      } finally {
        activeKey = null;
      }
    },
  };
}

/** The real Telegram transport over a fake platform, so a case drives the adapter the runtime ships. */
export function telegramConformanceTransport(world: ConformanceWorld, platform: FakePlatform): TelegramTransport {
  return createTelegramTransport({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    secretName: 'telegram',
    env: world.env,
    resolveEnv: world.env,
    fetch: platform.fetch,
    upload: platform.fetch,
    apiBase: UNREACHABLE_BASE,
    sleep: async () => {},
    log: () => {},
  });
}

/** The real transport for one channel over a fake platform, so every case drives the adapter the runtime ships and never a stand-in. */
export function conformanceTransport(world: ConformanceWorld, channel: ChannelName, platform: FakePlatform): ChannelAdapter {
  const shared = {
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkoutRoot,
    env: world.env,
    resolveEnv: world.env,
  };
  switch (channel) {
    case 'terminal':
      return createTerminalTransport({
        ...shared,
        osUser: CONFORMANCE_OS_USER,
        input: Readable.from([]),
        output: platform.output,
        listOpen: () => [],
        knownSecrets: () => ({ ok: true, value: new Map() }),
        drainRequest: async () => null,
      });
    case 'telegram':
      return telegramConformanceTransport(world, platform);
    case 'slack':
      return createSlackTransport({
        ...shared,
        secretName: 'slack',
        fetch: platform.fetch,
        upload: platform.fetch,
        socket: () => {
          throw new Error('the conformance suite opens no socket');
        },
        apiBase: UNREACHABLE_BASE,
        sleep: async () => {},
        log: () => {},
      });
    case 'signal':
      return createSignalTransport({
        ...shared,
        secretName: 'signal',
        fetch: platform.fetch,
        daemonUrl: UNREACHABLE_BASE,
        sleep: async () => {},
        log: () => {},
      });
    case 'whatsapp':
      return createWhatsAppTransport({
        ...shared,
        secretName: 'whatsapp',
        fetch: platform.fetch,
        graphBase: UNREACHABLE_BASE,
        listenPort: 0,
        log: () => {},
      });
    case 'ntfy':
      seedNtfyReplyLink(world);
      // The server address is a stored value here, so the dead port is in the conformance secrets.
      return createNtfyTransport({ ...shared, secretName: 'ntfy', fetch: platform.fetch });
    case 'discord':
      return createDiscordTransport({
        ...shared,
        secretName: 'discord',
        fetch: platform.fetch,
        socket: () => {
          throw new Error('the conformance suite opens no socket');
        },
        apiBase: UNREACHABLE_BASE,
        gatewayUrl: 'ws://127.0.0.1:9',
        sleep: async () => {},
        log: () => {},
      });
    case 'teams':
      // A reply goes to the service address the conversation last wrote through, so the world keeps one, pointed at the dead port, which only the test seam lets the transport take.
      recordTeamsConversation(world.stateRoot, world.identity, { conversationId: CONFORMANCE_CONVERSATION.teams, serviceUrl: UNREACHABLE_BASE, isGroup: false, tenantId: null }, new Date());
      return createTeamsTransport({ ...shared, secretName: 'teams', fetch: platform.fetch, loginBase: UNREACHABLE_BASE, listenPort: 0, sleep: async () => {}, log: () => {}, testLoopback: true });
    case 'webpush':
      // A push goes only to a linked device, so the conformance device is subscribed and linked first.
      seedWebPushDevice(world);
      return createWebPushTransport({ ...shared, secretName: 'webpush', fetch: platform.fetch as unknown as Parameters<typeof createWebPushTransport>[0]['fetch'], allowLoopbackEndpoints: true, listenPort: 0, log: () => {} });
    case 'imessage':
      // The gate needs a Mac and the operator's terms review, so the case declares both; a send never opens the database.
      writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { imessage: { secret: 'imessage', enabled: true, termsReviewed: true } } });
      return createIMessageTransport({
        ...shared,
        secretName: 'imessage',
        platform: 'darwin',
        databasePath: join(world.stateRoot, 'no-messages-database.db'),
        sender: platform.imessageSender,
        sleep: async () => {},
        log: () => {},
      });
    case 'sms':
      return createSmsTransport({ ...shared, secretName: 'sms', fetch: platform.fetch, apiBase: UNREACHABLE_BASE, listenPort: 0, sleep: async () => {}, log: () => {} });
    case 'email':
      seedEmailLink(world);
      return createEmailTransport({ ...shared, secretName: 'email', client: () => platform.mail, sleep: async () => {}, log: () => {} });
    case 'matrix':
      // The homeserver address is a stored value here too, so the dead port is in the conformance secrets.
      return createMatrixTransport({ ...shared, secretName: 'matrix', fetch: platform.fetch, sleep: async () => {}, log: () => {} });
  }
}

/** A drain passes the queue entry's own key as the intent key, so wrapping the transport tags each wire call with the key the queue holds. */
export function keyedAdapter(transport: ChannelAdapter, platform: FakePlatform): ChannelAdapter {
  return {
    descriptor: () => transport.descriptor(),
    declaredCapabilities: () => transport.declaredCapabilities(),
    start: (sink) => transport.start(sink),
    stop: () => transport.stop(),
    status: () => transport.status(),
    send: (intent) => platform.withKey(intent.idempotencyKey, () => transport.send(intent)),
  };
}

/** The message an edit case rewrites, in the id form each channel's platform uses. */
export const CONFORMANCE_EDIT_TARGET: Readonly<Record<ChannelName, string>> = Object.freeze({
  terminal: 'terminal-1',
  telegram: '1001',
  slack: '1764104700.000001',
  signal: '1764104700001',
  whatsapp: 'wamid.conformance-1',
  ntfy: 'ntfyconformance1',
  discord: '1090000000000000101',
  teams: '1764104700001',
  webpush: 'webpush-conformance-1',
  imessage: 'imessage-conformance-1',
  sms: 'SMconformance000000000000000000001',
  email: '<conformance-1@example.net>',
  matrix: '$conformance1',
});

/** Write the file a file case uploads, inside the world's state root where a send may read it. */
export function conformanceFile(world: ConformanceWorld): string {
  const folder = attachmentsFolder(world.stateRoot, world.identity);
  mkdirSync(folder, { recursive: true });
  const path = join(folder, 'conformance.txt');
  writeFileSync(path, 'Conformance file.\n');
  return path;
}

/** The intent one case sends, so every case sends the intent its operation names to the conversation its channel owns. */
export function conformanceIntent(conformance: ConformanceCase): ChannelOutboundIntent {
  return {
    kind: OPERATION_INTENT[conformance.operation],
    idempotencyKey: `conformance-${conformance.channel}-${conformance.operation}`,
    conversationId: CONFORMANCE_CONVERSATION[conformance.channel],
    text: 'Conformance check.',
    itemId: conformance.operation === 'buttons' ? 'ny-conformance-1' : null,
    choices: conformance.operation === 'buttons' ? ['email', 'chat'] : null,
    editMessageId: conformance.operation === 'edit' ? CONFORMANCE_EDIT_TARGET[conformance.channel] : null,
  };
}
