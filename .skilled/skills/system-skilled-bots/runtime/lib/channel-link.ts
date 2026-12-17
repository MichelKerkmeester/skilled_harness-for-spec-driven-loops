// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Link and Roster
// ───────────────────────────────────────────────────────────────────
//
// This module owns the facts that decide who a chat is and who may answer
// from one. The operators.json roster names one owner and any members, and
// only an actor it names may answer from a chat. Schema 2 adds per-bot owners
// and approver lists per action kind; a kind with no list falls back to the
// bot's owner, while schema 1 keeps every member an approver for every kind.
// A missing, unreadable or empty roster refuses every chat answer, while the
// terminal is the host's own authority and needs no roster. The roster is
// written only by the roster verbs through this module.

import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { normalizeActor, sameActor } from './actor.js';
import { channelLockFile, channelVerbCheck, CONFIGURED_CHANNELS, readChannelConfig, withStateLock, writeChannelConfig } from './channel.js';
import { channelFolder, ensureChannelState, operatorsFile, writeStateFile } from './state-root.js';

import type { ChannelDescriptor, ChannelResult, ChannelVerb, ConfiguredChannel } from './channel.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. ROSTER
// ───────────────────────────────────────────────────────────────────

/** The flat roster schema the roster verbs write by default. */
export const OPERATORS_SCHEMA_VERSION = 1;

/** Schema 2 adds per-bot owners and approver lists per action kind. */
export const OPERATORS_ROLES_SCHEMA_VERSION = 2;

/** The roles a schema 2 roster may give one bot: an owner and approver lists by action kind. */
export interface RosterBot {
  /** The bot's owner; absent falls back to the roster's top-level owner. */
  owner?: string;
  /** Actor names allowed to answer each action kind; a missing or empty list falls back to the bot owner. */
  approvers: Record<string, string[]>;
}

/** Who may answer from a chat: one owner, any members, and optional per-bot roles. */
export interface Roster {
  schemaVersion: 1 | 2;
  owner: string;
  members: string[];
  /** Present on schema 2: per-bot owners and per-kind approver lists keyed by bot id. */
  bots?: Record<string, RosterBot>;
}

/** The role an actor takes on the roster. */
export type RosterRole = 'owner' | 'member';

/** What the roster says about one actor. */
export type ApproverCheck = 'approver' | 'not-approver' | 'not-approver-for-kind' | 'roster-missing' | 'roster-unreadable';

/** The bot and action kind a per-kind approver check asks about. */
export interface ApproverScope {
  botId?: string;
  kind?: string;
}

/** The result of reading one roster, keeping a missing file apart from a torn one. */
export type RosterRead =
  | { ok: true; value: Roster }
  | { ok: false; reason: 'roster-missing' | 'roster-unreadable'; detail: string };

/** Alternate spellings an operator may use for an action kind in a schema 2 approver list. */
const APPROVER_KIND_ALIASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  send: ['external-send'],
  'external-send': ['send'],
});

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unreadableRoster(detail: string): RosterRead {
  return { ok: false, reason: 'roster-unreadable', detail };
}

/**
 * Read the operators.json roster of one identity, naming a missing file apart
 * from a torn one so an answer can refuse a damaged roster rather than grant.
 *
 * Nothing here throws, because every answer surface reaches this read and a
 * damaged file must refuse an answer rather than crash the surface that asked.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns The roster, or the named reason it cannot be read.
 */
export function readRosterResult(stateRoot: string, identity: string): RosterRead {
  let text: string;
  try {
    text = readFileSync(operatorsFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { ok: false, reason: 'roster-missing', detail: 'no operators.json' };
    }
    return unreadableRoster('operators.json unreadable');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return unreadableRoster('not json');
  }
  if (!isPlainObject(parsed)) return unreadableRoster('not an object');

  const file = parsed as { schemaVersion?: unknown; owner?: unknown; members?: unknown; bots?: unknown };
  const version = file.schemaVersion === undefined ? OPERATORS_SCHEMA_VERSION : file.schemaVersion;
  if (version !== OPERATORS_SCHEMA_VERSION && version !== OPERATORS_ROLES_SCHEMA_VERSION) {
    return unreadableRoster(`schemaVersion ${String(file.schemaVersion)}`);
  }
  if (typeof file.owner !== 'string' || file.owner.trim() === '') return unreadableRoster('owner');
  if (file.members !== undefined && !Array.isArray(file.members)) return unreadableRoster('members');

  const members: string[] = [];
  for (const entry of (file.members ?? []) as unknown[]) {
    if (typeof entry !== 'string') continue;
    const name = entry.trim();
    if (name !== '') members.push(name);
  }
  const owner = file.owner.trim();
  if (version === OPERATORS_SCHEMA_VERSION) {
    return { ok: true, value: { schemaVersion: OPERATORS_SCHEMA_VERSION, owner, members } };
  }

  const bots: Record<string, RosterBot> = {};
  if (file.bots !== undefined) {
    if (!isPlainObject(file.bots)) return unreadableRoster('bots');
    for (const [botId, rawEntry] of Object.entries(file.bots)) {
      if (!isPlainObject(rawEntry)) return unreadableRoster(`bot ${botId}`);
      const fields = rawEntry as { owner?: unknown; approvers?: unknown };
      let botOwner: string | undefined;
      if (fields.owner !== undefined) {
        if (typeof fields.owner !== 'string' || fields.owner.trim() === '') return unreadableRoster(`bot ${botId} owner`);
        botOwner = fields.owner.trim();
      }
      const approvers: Record<string, string[]> = {};
      if (fields.approvers !== undefined) {
        if (!isPlainObject(fields.approvers)) return unreadableRoster(`bot ${botId} approvers`);
        for (const [kind, rawList] of Object.entries(fields.approvers)) {
          if (!Array.isArray(rawList)) return unreadableRoster(`bot ${botId} approvers ${kind}`);
          const list: string[] = [];
          for (const actor of rawList) {
            if (typeof actor !== 'string') return unreadableRoster(`bot ${botId} approvers ${kind}`);
            const name = actor.trim();
            if (name !== '') list.push(name);
          }
          approvers[kind] = list;
        }
      }
      bots[botId] = { ...(botOwner !== undefined ? { owner: botOwner } : {}), approvers };
    }
  }
  return { ok: true, value: { schemaVersion: OPERATORS_ROLES_SCHEMA_VERSION, owner, members, bots } };
}

/**
 * Read the operators.json roster of one identity.
 *
 * A missing, unreadable or empty roster reads as null, and the caller decides
 * what null refuses. Use readRosterResult where a torn roster must be refused
 * by its own name.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns The roster, or null when it is missing, unreadable or unusable.
 */
export function readRoster(stateRoot: string, identity: string): Roster | null {
  const read = readRosterResult(stateRoot, identity);
  return read.ok ? read.value : null;
}

/** The approver list a schema 2 bot entry holds for one action kind, following the alias table. */
function approverListForKind(approvers: Record<string, string[]> | undefined, kind: string): string[] | undefined {
  if (approvers === undefined) return undefined;
  for (const key of [kind, ...(APPROVER_KIND_ALIASES[kind] ?? [])]) {
    if (Object.hasOwn(approvers, key)) return approvers[key];
  }
  return undefined;
}

/**
 * The one roster check every answer surface reaches.
 *
 * The answer path calls it with the actor it holds, and the actor comes from a
 * link record or the host, never from a chat message. Case is significant, so
 * `Ada` and `ada` are two different actors. With a scope's action kind on a
 * schema 2 roster, the bot entry's approver list decides; a missing or empty
 * list falls back to the bot's owner. A schema 1 roster ignores the scope and
 * keeps every member an approver for every kind.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The actor the caller holds, or null when it holds none.
 * @param scope - The bot and action kind whose approver list applies, when known.
 * @returns Whether the roster names the actor as an approver, or why not.
 */
export function isApprover(stateRoot: string, identity: string, actor: string | null, scope?: ApproverScope): ApproverCheck {
  const read = readRosterResult(stateRoot, identity);
  if (!read.ok) return read.reason;
  const roster = read.value;
  if (actor === null) return 'not-approver';
  const name = actor.trim();
  const onRoster = name === roster.owner || roster.members.includes(name);
  if (!onRoster) return 'not-approver';
  if (scope === undefined || scope.kind === undefined || roster.schemaVersion !== OPERATORS_ROLES_SCHEMA_VERSION) return 'approver';
  const entry = scope.botId !== undefined ? roster.bots?.[scope.botId] : undefined;
  const botOwner = entry?.owner ?? roster.owner;
  const list = approverListForKind(entry?.approvers, scope.kind);
  if (list === undefined || list.length === 0) return name === botOwner ? 'approver' : 'not-approver-for-kind';
  return new Set(list).has(name) ? 'approver' : 'not-approver-for-kind';
}

/** Every owner a roster names: the top-level owner and each per-bot owner, in first-seen order. */
export function rosterOwners(roster: Roster): string[] {
  const owners = [roster.owner];
  for (const entry of Object.values(roster.bots ?? {})) {
    const owner = entry.owner ?? roster.owner;
    if (!owners.includes(owner)) owners.push(owner);
  }
  return owners;
}

/** The owner of one bot on a schema 2 roster, falling back to the roster's top-level owner. */
export function ownerForBot(roster: Roster, botId: string): string {
  return roster.bots?.[botId]?.owner ?? roster.owner;
}

/**
 * The owner whose vault namespace a bot's executor credentials come from, or
 * null when the host has one owner and the shared vault still applies. Only a
 * schema 2 roster with more than one distinct owner namespaces credentials.
 * A torn roster refuses `roster-unreadable` instead of reading like a missing
 * or single-owner roster, so a damaged file never falls back to shared keys.
 */
export function credentialOwnerFor(stateRoot: string, identity: string, botId: string): Result<string | null> {
  const read = readRosterResult(stateRoot, identity);
  if (!read.ok) {
    if (read.reason === 'roster-missing') return { ok: true, value: null };
    return { ok: false, reason: read.reason, detail: read.detail };
  }
  const roster = read.value;
  if (roster.schemaVersion !== OPERATORS_ROLES_SCHEMA_VERSION) return { ok: true, value: null };
  if (rosterOwners(roster).length <= 1) return { ok: true, value: null };
  return { ok: true, value: ownerForBot(roster, botId) };
}

/** Warnings for schema 2 roster entries that name a bot this checkout does not hold. */
export function rosterWarnings(roster: Roster, knownBotIds: readonly string[]): string[] {
  if (roster.schemaVersion !== OPERATORS_ROLES_SCHEMA_VERSION) return [];
  const known = new Set(knownBotIds);
  return Object.keys(roster.bots ?? {})
    .filter((botId) => !known.has(botId))
    .sort()
    .map((botId) => `roster names unknown bot ${botId}; entry ignored`);
}

/** What a chat may do with one verb: the roster's verdict, or the channel's refusal before the roster is asked. */
export type ChatVerbCheck = ApproverCheck | 'verb-refused' | 'link-required';

/**
 * Whether a chat may use a verb, asked of its channel's tier and then of the
 * roster for the actor its link names.
 *
 * The channel's tier decides first, because a weakly proven sender must not
 * reach the roster at all for a verb its channel lacks: a forged mail must not
 * start a run just because it names a roster actor. The roster check then runs
 * as it always did and is never skipped, so only an `approver` may act.
 * `not-approver` and `roster-missing` do nothing, and the kind is returned so
 * the transport can send the reply that names why. A missing or damaged roster
 * allows nothing, because a chat has no other authority to fall back on.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The actor the chat's link record names, or null when the chat holds no link.
 * @param channel - The channel's descriptor, which carries its tier.
 * @param verb - The verb the chat is about to use.
 * @returns The channel's refusal, or the roster's verdict on the actor.
 */
export function mayStartFromChat(
  stateRoot: string,
  identity: string,
  actor: string | null,
  channel: Pick<ChannelDescriptor, 'tier'>,
  verb: ChannelVerb,
): ChatVerbCheck {
  const allowed = channelVerbCheck(channel, verb, actor !== null);
  if (allowed !== 'allowed') return allowed;
  return isApprover(stateRoot, identity, actor);
}

/** The next roster of one owner and member list, keeping a schema 2 roster's per-bot roles. */
function nextRoster(current: Roster | null, owner: string, members: string[]): Roster {
  if (current !== null && current.schemaVersion === OPERATORS_ROLES_SCHEMA_VERSION) {
    return { schemaVersion: OPERATORS_ROLES_SCHEMA_VERSION, owner, members, bots: current.bots ?? {} };
  }
  return { schemaVersion: OPERATORS_SCHEMA_VERSION, owner, members };
}

/**
 * Add an owner or a member to the roster.
 *
 * An owner add replaces a damaged roster, because that verb is how the operator
 * repairs one. Handing the host over keeps the members exactly as they were, so
 * it never promotes or drops anyone. A schema 2 roster keeps its per-bot roles.
 * The roster is read and written under the links lock, so two roster writes at
 * once both land.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The name to add.
 * @param role - Whether the name becomes the owner or a member.
 * @returns Whether the roster was written, or a named refusal.
 */
export function rosterAdd(
  stateRoot: string,
  identity: string,
  actor: string,
  role: RosterRole,
): ChannelResult<{ written: boolean }> {
  const name = normalizeActor(actor);
  if (name === null) return { ok: false, reason: 'actor-invalid', detail: 'the roster takes a name' };

  return withStateLock<ChannelResult<{ written: boolean }>>(
    channelLockFile(stateRoot, identity, 'links'),
    () => {
      const roster = readRoster(stateRoot, identity);

      if (role === 'owner') {
        if (roster !== null && roster.owner === name) return { ok: true, value: { written: false } };
        writeStateFile(operatorsFile(stateRoot, identity), nextRoster(roster, name, roster === null ? [] : roster.members));
        return { ok: true, value: { written: true } };
      }

      if (roster === null) return { ok: false, reason: 'channel-roster-missing', detail: 'add an owner first: run bots channel roster add <name> --role owner' };
      if (roster.owner === name || roster.members.includes(name)) return { ok: true, value: { written: false } };

      writeStateFile(operatorsFile(stateRoot, identity), nextRoster(roster, roster.owner, [...roster.members, name]));
      return { ok: true, value: { written: true } };
    },
  );
}

/**
 * Remove a member from the roster.
 *
 * The owner is refused rather than removed, because a roster with no owner
 * would leave the host with no one to hand it to. Every other member keeps its
 * place in the order. The removed member's links and pending codes on every
 * channel go with it. The roster is read and written under the links lock, so
 * two roster writes at once both land.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param actor - The name to remove.
 * @returns Whether a member was removed, or a named refusal.
 */
export function rosterRemove(
  stateRoot: string,
  identity: string,
  actor: string,
): ChannelResult<{ removed: boolean }> {
  const name = normalizeActor(actor);
  if (name === null) return { ok: false, reason: 'actor-invalid', detail: 'the roster takes a name' };

  return withStateLock<ChannelResult<{ removed: boolean }>>(
    channelLockFile(stateRoot, identity, 'links'),
    () => {
      const roster = readRoster(stateRoot, identity);
      if (roster === null) return { ok: true, value: { removed: false } };
      if (roster.owner === name) {
        return { ok: false, reason: 'channel-roster-owner', detail: `${name} is the owner` };
      }
      if (!roster.members.includes(name)) return { ok: true, value: { removed: false } };

      // The links are read before the roster is written, so a links file that does not read refuses with nothing changed.
      const links = readLinks(stateRoot, identity);
      if (!links.ok) return links;

      writeStateFile(
        operatorsFile(stateRoot, identity),
        nextRoster(roster, roster.owner, roster.members.filter((member) => member !== name)),
      );
      dropActorLinks(stateRoot, identity, links.value, name);
      return { ok: true, value: { removed: true } };
    },
  );
}

// ───────────────────────────────────────────────────────────────────
// 2. LINK RECORDS AND THE PAIRING CODE
// ───────────────────────────────────────────────────────────────────

/** How long a pairing code links a chat, five minutes from the link verb. */
export const LINK_CODE_TTL_MS = 5 * 60 * 1000;

/** The longest secret name the vault grammar holds. */
export const SECRET_NAME_MAX = 64;

/** The longest whatsapp secret name, because its longest derived suffix, -phone-number-id, adds 16 characters. */
export const WHATSAPP_SECRET_MAX = 48;

/** The longest sms secret name, because its longest derived suffixes, -account-sid and -webhook-url, add 12 characters. */
export const SMS_SECRET_MAX = 52;

/** The longest base secret name a channel takes, so every name derived from it stays inside the vault's grammar. */
export function channelSecretMax(channel: ConfiguredChannel): number {
  if (channel === 'whatsapp') return WHATSAPP_SECRET_MAX;
  if (channel === 'sms') return SMS_SECRET_MAX;
  return SECRET_NAME_MAX;
}

/** One chat bound to the person who ran the link verb and to the sender who sent the code. */
export interface LinkRecord { channel: ConfiguredChannel; chatId: string; senderId: string; actor: string; linkedAt: string; }

/** A code waiting for a chat to send it. failures counts the wrong codes sent against it from every chat of the channel. */
export interface PendingCode { code: string; actor: string; expiresAt: string; failures: number; }

/** Wrong codes from one chat that has no link. lockedUntil is null until the chat is locked. */
export interface Lockout { failures: number; lockedUntil: string | null; }

/** The links.json file: every link, every pending code and every lockout of one identity. */
export interface LinksFile {
  schemaVersion: 1;
  links: Record<string, LinkRecord>;
  codes: Partial<Record<ConfiguredChannel, PendingCode>>;
  lockouts: Record<string, Lockout>;
}

/**
 * The links.json file of one identity. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function linksFile(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'links.json');
}

/**
 * The key one chat's link is stored under, so a lookup never scans the file.
 *
 * @param channel - The transport the chat belongs to.
 * @param chatId - The provider's chat id.
 */
export function linkKey(channel: ConfiguredChannel, chatId: string): string {
  return `${channel}:${chatId}`;
}

/**
 * The links.json file of one identity, read by this module alone.
 *
 * A missing file reads as an empty file, so a host that linked nothing yet is
 * not an error. A file the runtime cannot trust is refused by name rather than
 * read as empty, because an empty read would silently unlink every chat. A
 * single damaged entry is dropped instead, so one bad record never costs the
 * operator the rest of the file.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns Every link, pending code and lockout, or a named refusal.
 */
export function readLinks(stateRoot: string, identity: string): ChannelResult<LinksFile> {
  let text: string;
  try {
    text = readFileSync(linksFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      return { ok: true, value: { schemaVersion: 1, links: {}, codes: {}, lockouts: {} } };
    }
    return { ok: false, reason: 'channel-links-invalid', detail: 'unreadable' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'channel-links-invalid', detail: 'not json' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'channel-links-invalid', detail: 'not an object' };
  }

  const file = parsed as { schemaVersion?: unknown; links?: unknown; codes?: unknown; lockouts?: unknown };
  if (file.schemaVersion !== undefined && file.schemaVersion !== 1) {
    return { ok: false, reason: 'channel-links-invalid', detail: 'schemaVersion not 1' };
  }
  if (file.links !== undefined && !isPlainObject(file.links)) {
    return { ok: false, reason: 'channel-links-invalid', detail: 'links not an object' };
  }
  if (file.codes !== undefined && !isPlainObject(file.codes)) {
    return { ok: false, reason: 'channel-links-invalid', detail: 'codes not an object' };
  }
  if (file.lockouts !== undefined && !isPlainObject(file.lockouts)) {
    return { ok: false, reason: 'channel-links-invalid', detail: 'lockouts not an object' };
  }

  const links: Record<string, LinkRecord> = {};
  for (const [key, entry] of Object.entries((file.links ?? {}) as Record<string, unknown>)) {
    if (!isPlainObject(entry)) continue;
    const fields = entry as { channel?: unknown; chatId?: unknown; senderId?: unknown; actor?: unknown; linkedAt?: unknown };
    if (typeof fields.channel !== 'string' || !(CONFIGURED_CHANNELS as readonly string[]).includes(fields.channel)) continue;
    if (typeof fields.chatId !== 'string' || typeof fields.senderId !== 'string') continue;
    if (typeof fields.actor !== 'string' || typeof fields.linkedAt !== 'string') continue;
    links[key] = {
      channel: fields.channel as ConfiguredChannel,
      chatId: fields.chatId,
      senderId: fields.senderId,
      actor: fields.actor,
      linkedAt: fields.linkedAt,
    };
  }

  const codes: Partial<Record<ConfiguredChannel, PendingCode>> = {};
  for (const [key, entry] of Object.entries((file.codes ?? {}) as Record<string, unknown>)) {
    if (!(CONFIGURED_CHANNELS as readonly string[]).includes(key)) continue;
    if (!isPlainObject(entry)) continue;
    const fields = entry as { code?: unknown; actor?: unknown; expiresAt?: unknown; failures?: unknown };
    // Each channel keeps only the code shape it mints, so a six-digit code never stands for web push.
    const shape = key === 'webpush' ? /^[A-Za-z0-9_-]{22}$/ : /^[0-9]{6}$/;
    if (typeof fields.code !== 'string' || !shape.test(fields.code)) continue;
    if (typeof fields.actor !== 'string' || typeof fields.expiresAt !== 'string') continue;
    const failures = typeof fields.failures === 'number' && Number.isInteger(fields.failures) && fields.failures >= 0
      ? fields.failures
      : 0;
    codes[key as ConfiguredChannel] = { code: fields.code, actor: fields.actor, expiresAt: fields.expiresAt, failures };
  }

  const lockouts: Record<string, Lockout> = {};
  for (const [key, entry] of Object.entries((file.lockouts ?? {}) as Record<string, unknown>)) {
    if (!isPlainObject(entry)) continue;
    const fields = entry as { failures?: unknown; lockedUntil?: unknown };
    if (typeof fields.failures !== 'number' || !Number.isInteger(fields.failures) || fields.failures < 0) continue;
    lockouts[key] = {
      failures: fields.failures,
      lockedUntil: typeof fields.lockedUntil === 'string' ? fields.lockedUntil : null,
    };
  }

  return { ok: true, value: { schemaVersion: 1, links, codes, lockouts } };
}

/**
 * Drop every link and pending code of one actor, on every channel, so no link
 * outlives the actor's place on the roster. A stale link answers nothing, but
 * each text from it would still earn a refusal reply, which costs a fee on a
 * paid channel. The caller holds the links lock.
 */
function dropActorLinks(stateRoot: string, identity: string, file: LinksFile, actor: string): void {
  const links = Object.fromEntries(Object.entries(file.links).filter(([, record]) => !sameActor(record.actor, actor)));
  const codes = Object.fromEntries(Object.entries(file.codes).filter(([, code]) => code === undefined || !sameActor(code.actor, actor))) as LinksFile['codes'];
  if (Object.keys(links).length === Object.keys(file.links).length && Object.keys(codes).length === Object.keys(file.codes).length) return;
  writeLinks(stateRoot, identity, { ...file, links, codes });
}

/** Write the links.json file of one identity, owner-only, through the one writer of the channel folder. */
function writeLinks(stateRoot: string, identity: string, file: LinksFile): void {
  ensureChannelState(stateRoot, identity);
  writeStateFile(linksFile(stateRoot, identity), file);
}

/** What a link verb hands over. */
export interface StartLinkInput {
  stateRoot: string;
  identity: string;
  channel: ConfiguredChannel;
  /** The actor who ran the link verb: --as when given, the OS user otherwise. */
  actor: string | null;
  /** The secret name the channel config entry names. Absent keeps the entry's name, or uses the channel name for a new entry. */
  secret?: string | null;
  now?: Date;
}

/**
 * Start a link by minting the one-time code a chat sends back.
 *
 * The code is printed only on the host, lasts five minutes, is consumed by its
 * first use and a second link replaces the first unused code. The link records
 * the actor who ran the verb, so a later answer from that chat is attributed to
 * a person rather than to a chat.
 *
 * Every refusal happens before the first write, so a refused link leaves the
 * channel config and the links file exactly as they were.
 *
 * @param input - The identity, the channel, the actor and the optional secret name.
 * @returns The code, when it expires and the actor it will be attributed to, or a named refusal.
 */
export function startLink(input: StartLinkInput): ChannelResult<{ code: string; expiresAt: string; actor: string }> {
  const check = isApprover(input.stateRoot, input.identity, input.actor);
  if (check === 'roster-missing') {
    return { ok: false, reason: 'channel-roster-missing', detail: 'add an owner first: run bots channel roster add <name> --role owner' };
  }
  if (check === 'roster-unreadable') {
    return { ok: false, reason: 'roster-unreadable', detail: 'the roster file cannot be read' };
  }
  if (check === 'not-approver' || check === 'not-approver-for-kind') {
    return { ok: false, reason: 'answer-not-approver', detail: input.actor ?? 'unknown' };
  }
  // Only a roster that names an actor answers approver, so a name is present here.
  if (input.actor === null) {
    return { ok: false, reason: 'answer-not-approver', detail: 'unknown' };
  }
  const actor = input.actor.trim();

  const secret = input.secret === undefined || input.secret === null ? null : input.secret.trim();
  if (secret !== null) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(secret)) {
      return { ok: false, reason: 'secret-name-invalid', detail: 'a secret name takes lowercase letters, digits and hyphens' };
    }
    const limit = channelSecretMax(input.channel);
    if (secret.length > limit) {
      return { ok: false, reason: 'secret-name-invalid', detail: `a ${input.channel} secret name is at most ${limit} characters` };
    }
  }

  const configured = withStateLock<ChannelResult<null>>(
    channelLockFile(input.stateRoot, input.identity, 'config'),
    () => {
      const read = readChannelConfig(input.stateRoot, input.identity);
      if (!read.ok) return read;
      const name = secret ?? read.value.channels[input.channel]?.secret ?? input.channel;
      const channels = { ...read.value.channels };
      // The rest of the entry, an operator's terms review among it, is kept, so a link never resets what setup recorded.
      channels[input.channel] = { ...read.value.channels[input.channel], secret: name, enabled: true };
      writeChannelConfig(input.stateRoot, input.identity, { schemaVersion: 1, channels });
      return { ok: true, value: null };
    },
  );
  if (!configured.ok) return configured;

  const now = input.now ?? new Date();
  const linked = withStateLock<ChannelResult<{ code: string; expiresAt: string }>>(
    channelLockFile(input.stateRoot, input.identity, 'links'),
    () => {
      const read = readLinks(input.stateRoot, input.identity);
      if (!read.ok) return read;
      // A chat code is typed back on a channel that already gates who may send, but
      // the web push page is open to anyone who reaches it, so its code is 128
      // random bits carried in the link the host prints, never typed.
      const code = input.channel === 'webpush' ? randomBytes(16).toString('base64url') : String(randomInt(0, 1_000_000)).padStart(6, '0');
      const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MS).toISOString();
      const codes = { ...read.value.codes };
      codes[input.channel] = { code, actor, expiresAt, failures: 0 };
      writeLinks(input.stateRoot, input.identity, { ...read.value, codes });
      return { ok: true, value: { code, expiresAt } };
    },
  );
  if (!linked.ok) return linked;

  return { ok: true, value: { code: linked.value.code, expiresAt: linked.value.expiresAt, actor } };
}

/**
 * Unlink switches the channel off and removes its chats' links, and keeps the
 * entry so a later link restores its secret name.
 *
 * The channel's pending code is dropped, so a code minted before the unlink can
 * no longer link a chat. A lockout is left alone, because a lockout that
 * outlived its link is what keeps a guessing chat out.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param channel - The transport to switch off.
 * @returns How many links were removed, or a named refusal.
 */
export function unlinkChannel(
  stateRoot: string,
  identity: string,
  channel: ConfiguredChannel,
): ChannelResult<{ removedLinks: number }> {
  const configured = withStateLock<ChannelResult<null>>(channelLockFile(stateRoot, identity, 'config'), () => {
    const read = readChannelConfig(stateRoot, identity);
    if (!read.ok) return read;
    const entry = read.value.channels[channel];
    if (entry !== undefined) {
      const channels = { ...read.value.channels };
      channels[channel] = { ...entry, enabled: false };
      writeChannelConfig(stateRoot, identity, { schemaVersion: 1, channels });
    }
    return { ok: true, value: null };
  });
  if (!configured.ok) return configured;

  const unlinked = withStateLock<ChannelResult<{ removedLinks: number }>>(
    channelLockFile(stateRoot, identity, 'links'),
    () => {
      const read = readLinks(stateRoot, identity);
      if (!read.ok) return read;
      const links: Record<string, LinkRecord> = {};
      let removedLinks = 0;
      for (const [key, record] of Object.entries(read.value.links)) {
        if (record.channel === channel) {
          removedLinks += 1;
          continue;
        }
        links[key] = record;
      }
      const codes = { ...read.value.codes };
      const droppedCode = codes[channel] !== undefined;
      delete codes[channel];
      if (removedLinks > 0 || droppedCode) {
        writeLinks(stateRoot, identity, { ...read.value, links, codes });
      }
      return { ok: true, value: { removedLinks } };
    },
  );
  if (!unlinked.ok) return unlinked;

  return { ok: true, value: { removedLinks: unlinked.value.removedLinks } };
}

/**
 * The only place a provider-asserted sender id is compared with a link record,
 * for every event kind, a press and a typed line alike.
 *
 * A transport calls it before it emits an event and refuses a sender mismatch
 * silently, with no reply, no counter and no answer call, because the sender is
 * not the person the chat linked. It writes nothing, so a refused event leaves
 * no trace an attacker could read.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param channel - The transport the event arrived on.
 * @param conversationId - The provider's chat id.
 * @param senderId - The provider-asserted sender id.
 * @returns The link record, or a named refusal.
 */
export function resolveLink(
  stateRoot: string,
  identity: string,
  channel: ConfiguredChannel,
  conversationId: string,
  senderId: string,
): ChannelResult<LinkRecord> {
  const read = readLinks(stateRoot, identity);
  if (!read.ok) return read;

  const record: LinkRecord | undefined = read.value.links[linkKey(channel, conversationId)];
  if (record === undefined) return { ok: false, reason: 'channel-unlinked', detail: 'no link' };
  if (record.senderId !== senderId) return { ok: false, reason: 'channel-unlinked', detail: 'sender mismatch' };
  return { ok: true, value: record };
}

// ───────────────────────────────────────────────────────────────────
// 3. PAIRING AND THE LOCKOUT
// ───────────────────────────────────────────────────────────────────

/** Wrong six-digit codes one chat may send before it is locked. */
export const MAX_PAIR_ATTEMPTS = 5;

/** How long a locked chat stays locked, in seconds. */
export const PAIR_LOCKOUT_SECS = 300;

/**
 * The one line a link completed from a group conversation carries. An
 * approval is never taken in a group, so a prompt sent there cannot be
 * answered there, and the line says so at the moment the link is made.
 */
export const GROUP_LINK_WARNING = 'This chat link was made from a group. A prompt sent to a group cannot be answered there, so answer it in a direct chat with the bot.';

/** What one message from a chat with no link did. */
export type PairOutcome =
  /** The chat sent the pending code and is now linked. The transport replies with the link confirmation, and warning is the group warning line when the code came from a group, else null. */
  | { kind: 'linked'; link: LinkRecord; warning: string | null }
  /** The chat already has a link, so nothing was paired and nothing was written. */
  | { kind: 'already-linked'; link: LinkRecord }
  /** Not six digits. Nothing was counted. The transport refuses it channel-unlinked with the not-linked reply. */
  | { kind: 'not-a-code' }
  /** Six digits that were not the pending code. codesLeft is how many more wrong codes lock the chat, 4 down to 1. */
  | { kind: 'wrong-code'; codesLeft: number }
  /** The chat is locked. The transport refuses it channel-locked with the whole seconds left. */
  | { kind: 'locked'; secondsLeft: number };

/** What one message from a chat with no link hands the pairing step. */
export interface PairInput {
  stateRoot: string;
  identity: string;
  channel: ConfiguredChannel;
  /** The provider's chat id. */
  chatId: string;
  /** The provider-asserted sender id, which the link records. */
  senderId: string;
  /** The message text as the chat sent it. */
  text: string;
  /** True when the code was sent from a group conversation. Absent reads as false. */
  isGroup?: boolean;
  now?: Date;
}

/** What one six-digit attempt against a channel's pending code did. */
export type PendingCodeAttempt = 'match' | 'wrong' | 'none';

/**
 * Check one six-digit attempt against the channel's pending code, and spend
 * one of the code's attempts when it is wrong.
 *
 * This is for a channel where anyone may write to the operator, so a wrong
 * code gets no reply and leaves no per-chat lockout record: the only count
 * kept is the pending code's own, and the code is dropped once that count
 * reaches MAX_PAIR_ATTEMPTS, so guessing stops until the operator starts a
 * new link. A match spends nothing; the caller then pairs through pairChat.
 *
 * @param stateRoot - The state root.
 * @param identity - The repository identity.
 * @param channel - The channel whose pending code is checked.
 * @param text - The message text as the chat sent it.
 * @param now - The clock. Defaults to now.
 * @returns `match`, `wrong`, or `none` when no code is pending or the text is not six digits, or a named refusal.
 */
export function spendPendingCode(
  stateRoot: string,
  identity: string,
  channel: ConfiguredChannel,
  text: string,
  now: Date = new Date(),
): ChannelResult<PendingCodeAttempt> {
  return withStateLock<ChannelResult<PendingCodeAttempt>>(channelLockFile(stateRoot, identity, 'links'), () => {
    const attempt = text.trim();
    if (!/^[0-9]{6}$/.test(attempt)) return { ok: true, value: 'none' };
    const read = readLinks(stateRoot, identity);
    if (!read.ok) return read;
    const pending = read.value.codes[channel];
    if (pending === undefined || Date.parse(pending.expiresAt) <= now.getTime()) return { ok: true, value: 'none' };
    if (timingSafeEqual(Buffer.from(pending.code), Buffer.from(attempt))) return { ok: true, value: 'match' };
    const codes = { ...read.value.codes };
    const spent = pending.failures + 1;
    if (spent >= MAX_PAIR_ATTEMPTS) delete codes[channel];
    else codes[channel] = { ...pending, failures: spent };
    writeLinks(stateRoot, identity, { schemaVersion: 1, links: read.value.links, codes, lockouts: read.value.lockouts });
    return { ok: true, value: 'wrong' };
  });
}

/**
 * Pair a chat that has no link by the code it sends back.
 *
 * An unlinked chat is denied by default. The lockout lives in links.json, so a
 * restart neither clears a lock nor revives an expired code. Wrong codes are
 * counted per chat because no actor exists before a link, and a linked actor's
 * later refusals are counted elsewhere per actor, so one person's failures
 * never lock a shared chat for the others.
 *
 * @param input - The identity, the channel, the chat, the sender and the message text.
 * @returns What the message did, or a named refusal.
 */
export function pairChat(input: PairInput): ChannelResult<PairOutcome> {
  return withStateLock<ChannelResult<PairOutcome>>(
    channelLockFile(input.stateRoot, input.identity, 'links'),
    () => {
      const now = input.now ?? new Date();
      const read = readLinks(input.stateRoot, input.identity);
      if (!read.ok) return read;

      const key = linkKey(input.channel, input.chatId);
      const links = { ...read.value.links };
      const codes = { ...read.value.codes };
      const lockouts = { ...read.value.lockouts };
      let dirty = false;
      // A lock that has run out counts for nothing, the same as no entry, so every such entry is dropped with the
      // next write rather than only the one whose chat comes back. Chats that never return then leave no entry behind.
      for (const [other, entry] of Object.entries(lockouts)) {
        if (other !== key && entry.lockedUntil !== null && Date.parse(entry.lockedUntil) <= now.getTime()) {
          delete lockouts[other];
          dirty = true;
        }
      }

      const existing = links[key];
      if (existing !== undefined) return { ok: true, value: { kind: 'already-linked', link: existing } };

      const lockout = lockouts[key];
      if (lockout !== undefined && lockout.lockedUntil !== null) {
        const until = Date.parse(lockout.lockedUntil);
        if (until > now.getTime()) {
          const secondsLeft = Math.max(1, Math.ceil((until - now.getTime()) / 1000));
          return { ok: true, value: { kind: 'locked', secondsLeft } };
        }
        delete lockouts[key];
        dirty = true;
      }

      const attempt = input.text.trim();
      if (!/^[0-9]{6}$/.test(attempt)) {
        if (dirty) writeLinks(input.stateRoot, input.identity, { schemaVersion: 1, links, codes, lockouts });
        return { ok: true, value: { kind: 'not-a-code' } };
      }

      let pending = codes[input.channel];
      if (pending !== undefined && Date.parse(pending.expiresAt) <= now.getTime()) {
        delete codes[input.channel];
        dirty = true;
        pending = undefined;
      }

      if (pending !== undefined && timingSafeEqual(Buffer.from(pending.code), Buffer.from(attempt))) {
        const link: LinkRecord = {
          channel: input.channel,
          chatId: input.chatId,
          senderId: input.senderId,
          actor: pending.actor,
          linkedAt: now.toISOString(),
        };
        links[key] = link;
        delete codes[input.channel];
        delete lockouts[key];
        writeLinks(input.stateRoot, input.identity, { schemaVersion: 1, links, codes, lockouts });
        return { ok: true, value: { kind: 'linked', link, warning: input.isGroup === true ? GROUP_LINK_WARNING : null } };
      }

      const failures = (lockouts[key]?.failures ?? 0) + 1;
      if (pending !== undefined) {
        const spent = pending.failures + 1;
        if (spent >= MAX_PAIR_ATTEMPTS) {
          delete codes[input.channel];
        } else {
          codes[input.channel] = { ...pending, failures: spent };
        }
      }

      if (failures >= MAX_PAIR_ATTEMPTS) {
        lockouts[key] = {
          failures: MAX_PAIR_ATTEMPTS,
          lockedUntil: new Date(now.getTime() + PAIR_LOCKOUT_SECS * 1000).toISOString(),
        };
        writeLinks(input.stateRoot, input.identity, { schemaVersion: 1, links, codes, lockouts });
        return { ok: true, value: { kind: 'locked', secondsLeft: PAIR_LOCKOUT_SECS } };
      }

      lockouts[key] = { failures, lockedUntil: null };
      writeLinks(input.stateRoot, input.identity, { schemaVersion: 1, links, codes, lockouts });
      return { ok: true, value: { kind: 'wrong-code', codesLeft: MAX_PAIR_ATTEMPTS - failures } };
    },
  );
}
