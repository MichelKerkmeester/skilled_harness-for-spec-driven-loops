// ───────────────────────────────────────────────────────────────────
// MODULE: Definition Approval
// ───────────────────────────────────────────────────────────────────
//
// A run with write access to the checkout can edit its own BOT.md, its
// AGENTS.md or the repository's bots/config.json, and the next unattended
// fire would obey the edit: a precheck it rewrote runs as plain shell, an
// isolation it dropped goes unenforced, a personality it rewrote reaches
// every prompt. So an unattended run (a scheduled fire, a queued request, a
// resume) runs only the exact bytes an operator approved. Approval is a hash
// of the three files, plus every skill file the definition references by
// path, kept under the user-level state root where no run can
// write, and it is written only at the points an operator acts: installing a
// schedule, enabling a bot, and running a bot by hand. A manual run is never
// refused for drift, because the operator typing it is the approval.
//
// A referenced skill is read by the child, never inlined, so this approval is
// its only pin: the bytes of the one SKILL.md under .skilled/skills that the
// reference names. A reference never resolves into the bots-owned proposal
// folder, so a file a run wrote there can never stand in for it.

import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { botsFolder } from './bots-folder.cjs';
import { writeStateAtomic } from '../engine/atomic-state.js';
import { normalizeActor, osActor } from './actor.js';
import { parseSkillEntries, readSkillReference, skillReferenceFile } from './skills.js';
import { approvalFile, STATE_DIR_MODE } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The operator act an approval came from. */
export type ApprovalSource = 'install' | 'enable' | 'manual-run';

/** One approved skill reference: the real path of the file it resolved to and the digest of its bytes. */
export interface ReferencePin {
  path: string;
  digest: string;
}

/** What an approval file holds. */
export interface DefinitionApproval {
  schemaVersion: 1;
  botId: string;
  definitionDigest: string;
  configDigest: string;
  /** The digest of the bot's AGENTS.md, or `absent`. An approval written before the field existed reads as `absent`. */
  agentsDigest?: string;
  /** One pin per `{ref: ...}` entry of the skills list, keyed by the reference. Absent when the definition references none. */
  skillReferenceDigests?: Record<string, ReferencePin>;
  approvedAt: string;
  approvedBy: ApprovalSource;
  /** The person who took the act: the OS user or the --as name. Older approval files omit it and still read. */
  approvedByActor?: string;
}

/** Why an unattended run may not use the definition it found. */
export interface ApprovalRefusal {
  cause: 'definition-unapproved' | 'definition-drifted';
  detail: string;
}

/** The digest of a file that is not there, so a config added later reads as a change. */
export const ABSENT_DIGEST = 'absent';

/** The digest an AGENTS.md path that is not a readable regular file is approved as. */
const UNREADABLE_AGENTS_DIGEST = 'unreadable';

// ───────────────────────────────────────────────────────────────────
// 2. DIGESTS
// ───────────────────────────────────────────────────────────────────

/** The digest a run record already carries for a definition: `sha256:` and the hex hash of its bytes. */
export function digestOf(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/**
 * The digest of one file, or `absent` when it does not exist. Any other read
 * failure throws, so an unreadable file is never taken for a missing one.
 */
function fileDigest(path: string): string {
  try {
    return digestOf(readFileSync(path));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return ABSENT_DIGEST;
    throw error;
  }
}

/**
 * The digest of a bot's `AGENTS.md`. A run with write access could edit it
 * as it could edit BOT.md, and every later prompt would carry the edit, so it
 * is approved with the definition.
 */
export function agentsDigest(checkoutRoot: string, botId: string): string {
  const path = join(checkoutRoot, botsFolder(checkoutRoot), botId, 'AGENTS.md');
  // The run refuses anything but a readable regular file as agents-md-unreadable, so the approval
  // records such a path as a fixed marker instead of throwing: drift still fires when it appears,
  // and the run then names the refusal.
  try {
    if (!lstatSync(path).isFile()) return UNREADABLE_AGENTS_DIGEST;
    return digestOf(readFileSync(path));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return ABSENT_DIGEST;
    return UNREADABLE_AGENTS_DIGEST;
  }
}

/** The pin marker of a reference that reaches its file through a symbolic link. */
const LINKED_REFERENCE_DIGEST = 'link';

/**
 * The pin of one skill reference as the Skilled tree holds it now: the real
 * path of its SKILL.md and the digest of the bytes read through the same
 * link-refusing reader the run uses. A file that is not there pins `absent`,
 * so one that appears later reads as a change. A file reached through a link
 * pins `link` and one that does not read pins `unreadable`, so either fails
 * the approval check, and the run then names the refusal.
 *
 * @param skilledTree - The folder that holds `.skilled`.
 * @param ref - A reference that already passed the parse.
 */
export function referencePin(skilledTree: string, ref: string): ReferencePin {
  const read = readSkillReference(skilledTree, ref);
  if (read.ok) return { path: read.value.path, digest: digestOf(read.value.bytes) };
  const marker = read.reason === 'skill-unknown' ? ABSENT_DIGEST : read.reason === 'skill-ref-escapes' ? LINKED_REFERENCE_DIGEST : UNREADABLE_AGENTS_DIGEST;
  return { path: skillReferenceFile(skilledTree, ref), digest: marker };
}

/** The digest of a checkout's bots `config.json`. */
export function configDigest(checkoutRoot: string): string {
  return fileDigest(join(checkoutRoot, botsFolder(checkoutRoot), 'config.json'));
}

/**
 * One key over everything an approval pins, ignoring who approved it and when,
 * so a manual run that approves unchanged files keeps the key while any change
 * to a pinned digest or reference pin starts a new one.
 */
export function approvalKeyOf(approval: DefinitionApproval): string {
  const pins = Object.entries(approval.skillReferenceDigests ?? {})
    .map(([ref, pin]) => ({ ref, path: pin.path, digest: pin.digest }))
    .sort((left, right) => (left.ref < right.ref ? -1 : left.ref > right.ref ? 1 : 0));
  const body = JSON.stringify({
    definitionDigest: approval.definitionDigest,
    configDigest: approval.configDigest,
    agentsDigest: approval.agentsDigest ?? ABSENT_DIGEST,
    skillReferenceDigests: pins,
  });
  return `sha256:${createHash('sha256').update(body).digest('hex')}`;
}

// ───────────────────────────────────────────────────────────────────
// 3. APPROVE & CHECK
// ───────────────────────────────────────────────────────────────────

/** The state root, identity, checkout root and bot id an approval write or check needs. */
export interface ApprovalInput {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  botId: string;
  /** The folder that holds `.skilled`, where skill references resolve. A check without it reads every pinned reference as changed. */
  skilledTree?: string;
  /**
   * The references the definition being checked lists, parsed from the same bytes as its digest. Given, a
   * listed reference with no pin, or a pin for one no longer listed, reads as a change, so an approval written
   * before references were pinned never lets a reference run unpinned. Null when the definition does not parse.
   */
  listedReferences?: readonly string[] | null;
}

/**
 * The actor an approval records: an explicit name, else the OS user, else the
 * fixed unknown name so every approval carries a person field.
 */
function approvalActor(given: string | null | undefined): string {
  if (given !== undefined && given !== null) {
    const name = normalizeActor(given);
    if (name === null) throw new Error('approvedByActor takes an actor name');
    return name;
  }
  return osActor() ?? 'unknown';
}

/**
 * Record the definition and config as they are now as approved for a bot's
 * unattended runs. `definitionDigest` names the bytes the caller vetted, so
 * an edit made after the caller read them is never approved by accident.
 *
 * @param input.skillReferences - The references the vetted definition lists; they need `skilledTree`.
 * @param input.actor - The person taking the act, the --as name or the OS user when absent.
 * @returns The approval written.
 */
export function approveDefinition(
  input: ApprovalInput & { definitionDigest: string; by: ApprovalSource; actor?: string | null; now?: Date; skillReferences?: readonly string[] },
): DefinitionApproval {
  const references = input.skillReferences ?? [];
  const skilledTree = input.skilledTree;
  if (references.length > 0 && skilledTree === undefined) throw new Error('skill references are approved against a Skilled tree, and none was given');
  const approval: DefinitionApproval = {
    schemaVersion: 1,
    botId: input.botId,
    definitionDigest: input.definitionDigest,
    configDigest: configDigest(input.checkoutRoot),
    agentsDigest: agentsDigest(input.checkoutRoot, input.botId),
    ...(references.length > 0 && skilledTree !== undefined
      ? { skillReferenceDigests: Object.fromEntries(references.map((ref) => [ref, referencePin(skilledTree, ref)])) }
      : {}),
    approvedAt: (input.now ?? new Date()).toISOString(),
    approvedBy: input.by,
    approvedByActor: approvalActor(input.actor),
  };
  const path = approvalFile(input.stateRoot, input.identity, input.botId);
  mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  writeStateAtomic(path, approval);
  return approval;
}

/** True for a map of reference pins whose every key is a reference the parse accepts, so a damaged map fails closed. */
function isReferencePins(value: unknown): value is Record<string, ReferencePin> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(([ref, pin]) =>
    parseSkillEntries([{ ref }]).ok
    && typeof pin === 'object' && pin !== null
    && typeof (pin as Partial<ReferencePin>).path === 'string'
    && typeof (pin as Partial<ReferencePin>).digest === 'string');
}

/** Read one bot's approval; null when there is none, a damaged file included. */
export function readApproval(stateRoot: string, identity: string, botId: string): DefinitionApproval | null {
  try {
    const parsed = JSON.parse(readFileSync(approvalFile(stateRoot, identity, botId), 'utf8')) as Partial<DefinitionApproval>;
    if (parsed.schemaVersion !== 1 || typeof parsed.definitionDigest !== 'string' || typeof parsed.configDigest !== 'string') return null;
    if (parsed.approvedByActor !== undefined && (typeof parsed.approvedByActor !== 'string' || parsed.approvedByActor.trim() === '')) return null;
    if (parsed.skillReferenceDigests !== undefined && !isReferencePins(parsed.skillReferenceDigests)) return null;
    return parsed as DefinitionApproval;
  } catch {
    return null;
  }
}

/**
 * The pinned reference files whose real path or bytes changed, each named by
 * its path now. Every pin counts as changed when no Skilled tree was given to
 * read it in.
 */
function changedReferences(approval: DefinitionApproval, input: ApprovalInput): string[] {
  return Object.entries(approval.skillReferenceDigests ?? {}).flatMap(([ref, pinned]) => {
    if (input.skilledTree === undefined) return [pinned.path];
    const now = referencePin(input.skilledTree, ref);
    return now.path === pinned.path && now.digest === pinned.digest ? [] : [now.path];
  });
}

/**
 * The listed references the approval holds no pin for, and the pins whose
 * reference the definition no longer lists. An approval written before
 * references were pinned, or one written over a definition that did not
 * parse, holds no pins, and without this check its references would run
 * unpinned.
 */
function referencePinGaps(approval: DefinitionApproval, listed: readonly string[] | null | undefined): string[] {
  if (listed === null || listed === undefined) return [];
  const pins = approval.skillReferenceDigests ?? {};
  return [
    ...listed.filter((ref) => !Object.hasOwn(pins, ref)),
    ...Object.keys(pins).filter((ref) => !listed.includes(ref)),
  ];
}

/** The checkout-relative files whose bytes differ from an approval, in a fixed order, then the references that differ. */
function changedSince(approval: DefinitionApproval, input: ApprovalInput & { definitionDigest: string }): string[] {
  const folder = botsFolder(input.checkoutRoot);
  return [
    ...(approval.definitionDigest !== input.definitionDigest ? [`${folder}/${input.botId}/BOT.md`] : []),
    ...(approval.configDigest !== configDigest(input.checkoutRoot) ? [`${folder}/config.json`] : []),
    ...((approval.agentsDigest ?? ABSENT_DIGEST) !== agentsDigest(input.checkoutRoot, input.botId) ? [`${folder}/${input.botId}/AGENTS.md`] : []),
    ...changedReferences(approval, input),
  ];
}

/**
 * The references whose bytes, read at dispatch, differ from the bot's approval
 * pins, by real path. The approval check runs when the run starts, and the
 * run reads the files again later to build its prompt, so a file that changed
 * in between is caught here. The child reads the file after this, by path,
 * because a reference is never inlined; that last window stays open.
 *
 * @param resolved - Each reference with the real path and the SHA-256 hex digest the run read.
 * @returns The paths that differ, empty when every one matches its pin.
 */
export function unpinnedReferenceReads(
  input: { stateRoot: string; identity: string; botId: string },
  resolved: ReadonlyArray<{ ref: string; path: string; digest: string }>,
): string[] {
  const pins = readApproval(input.stateRoot, input.identity, input.botId)?.skillReferenceDigests ?? {};
  return resolved
    .filter(({ ref, path, digest }) => {
      const pin = Object.hasOwn(pins, ref) ? pins[ref] : undefined;
      return pin === undefined || pin.path !== path || pin.digest !== `sha256:${digest}`;
    })
    .map(({ path }) => path);
}

/**
 * The files that changed since a bot's recorded approval, so a manual run that approves them anew
 * can say which. A bot with no readable approval has nothing to drift from, so it reads as none.
 */
export function driftedFiles(input: ApprovalInput & { definitionDigest: string }): string[] {
  const approval = readApproval(input.stateRoot, input.identity, input.botId);
  if (approval === null) return [];
  return [...changedSince(approval, input), ...referencePinGaps(approval, input.listedReferences).map((ref) => `the pin of the reference ${ref}`)];
}

/**
 * Decide whether an unattended run may use the definition it read. A bot with
 * no readable approval is refused as unapproved, so a damaged approval file
 * fails closed; a definition or config whose hash differs is refused as drifted.
 *
 * @returns Null when both hashes match the approval, else the refusal.
 */
export function checkApproval(input: ApprovalInput & { definitionDigest: string }): ApprovalRefusal | null {
  const approval = readApproval(input.stateRoot, input.identity, input.botId);
  if (approval === null) {
    return {
      cause: 'definition-unapproved',
      detail: `no approval is recorded for ${input.botId}; run bots enable ${input.botId}, reinstall its schedule, or run it by hand once`,
    };
  }
  const changed = changedSince(approval, input);
  if (changed.length === 0) {
    const gaps = referencePinGaps(approval, input.listedReferences);
    if (gaps.length === 0) return null;
    return {
      cause: 'definition-drifted',
      detail: `the ${approval.approvedBy} approval at ${approval.approvedAt} pins no digest for the skill reference ${gaps.join(' and ')}; run bots enable ${input.botId} or run it by hand to approve the references as they are`,
    };
  }
  return {
    cause: 'definition-drifted',
    detail: `${changed.join(' and ')} changed since the ${approval.approvedBy} approval at ${approval.approvedAt}; review the change, then run bots enable ${input.botId} or run it by hand to approve it`,
  };
}
