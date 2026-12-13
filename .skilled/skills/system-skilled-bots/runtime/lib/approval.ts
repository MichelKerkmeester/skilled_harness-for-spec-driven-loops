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
// its only pin. It records the file the reference resolved to as well as the
// bytes, so a proposal a run wrote into the bots-owned folder can never stand
// in for the Skilled skill the operator approved, even with the same bytes.

import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { writeStateAtomic } from '../../../system-deep-loop/runtime/lib/deep-loop/atomic-state.js';
import { parseSkillEntries, skillReferenceFiles } from './skills.js';
import { approvalFile, STATE_DIR_MODE } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The operator act an approval came from. */
export type ApprovalSource = 'install' | 'enable' | 'manual-run';

/** One approved skill reference: the file it resolved to, relative to the Skilled tree, and the digest of its bytes. */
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

const CONFIG_RELATIVE = join('bots', 'config.json');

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
  const path = join(checkoutRoot, 'bots', botId, 'AGENTS.md');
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

/**
 * The pin of one skill reference as the Skilled tree holds it now: the first
 * candidate file that exists and the digest of its bytes. A reference that
 * names no file pins `absent` at its first candidate, so a file that appears
 * later reads as a change; one that does not read pins the fixed marker the
 * AGENTS.md digest uses, and the run then names the refusal.
 *
 * @param skilledTree - The folder that holds `.skilled`.
 * @param ref - A reference that already passed the parse.
 */
export function referencePin(skilledTree: string, ref: string): ReferencePin {
  const candidates = skillReferenceFiles(skilledTree, ref);
  for (const path of candidates) {
    try {
      return { path: relative(skilledTree, path), digest: digestOf(readFileSync(path)) };
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code === 'ENOENT' || code === 'ENOTDIR') continue;
      return { path: relative(skilledTree, path), digest: UNREADABLE_AGENTS_DIGEST };
    }
  }
  return { path: relative(skilledTree, candidates[0] ?? skilledTree), digest: ABSENT_DIGEST };
}

/** The digest of a checkout's `bots/config.json`. */
export function configDigest(checkoutRoot: string): string {
  return fileDigest(join(checkoutRoot, CONFIG_RELATIVE));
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
}

/**
 * Record the definition and config as they are now as approved for a bot's
 * unattended runs. `definitionDigest` names the bytes the caller vetted, so
 * an edit made after the caller read them is never approved by accident.
 *
 * @param input.skillReferences - The references the vetted definition lists; they need `skilledTree`.
 * @returns The approval written.
 */
export function approveDefinition(
  input: ApprovalInput & { definitionDigest: string; by: ApprovalSource; now?: Date; skillReferences?: readonly string[] },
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
    if (parsed.skillReferenceDigests !== undefined && !isReferencePins(parsed.skillReferenceDigests)) return null;
    return parsed as DefinitionApproval;
  } catch {
    return null;
  }
}

/**
 * The referenced skill files that differ from their pins, each named by the
 * file the reference resolves to now. A moved resolution counts as a change,
 * and so does every pin when no Skilled tree was given to read it in.
 */
function changedReferences(approval: DefinitionApproval, skilledTree: string | undefined): string[] {
  return Object.entries(approval.skillReferenceDigests ?? {}).flatMap(([ref, pinned]) => {
    if (skilledTree === undefined) return [pinned.path];
    const now = referencePin(skilledTree, ref);
    return now.path === pinned.path && now.digest === pinned.digest ? [] : [now.path];
  });
}

/** The checkout-relative files whose bytes differ from an approval, in a fixed order, then the referenced skill files relative to the Skilled tree. */
function changedSince(approval: DefinitionApproval, input: ApprovalInput & { definitionDigest: string }): string[] {
  return [
    ...(approval.definitionDigest !== input.definitionDigest ? [`bots/${input.botId}/BOT.md`] : []),
    ...(approval.configDigest !== configDigest(input.checkoutRoot) ? [CONFIG_RELATIVE] : []),
    ...((approval.agentsDigest ?? ABSENT_DIGEST) !== agentsDigest(input.checkoutRoot, input.botId) ? [`bots/${input.botId}/AGENTS.md`] : []),
    ...changedReferences(approval, input.skilledTree),
  ];
}

/**
 * The files that changed since a bot's recorded approval, so a manual run that approves them anew
 * can say which. A bot with no readable approval has nothing to drift from, so it reads as none.
 */
export function driftedFiles(input: ApprovalInput & { definitionDigest: string }): string[] {
  const approval = readApproval(input.stateRoot, input.identity, input.botId);
  return approval === null ? [] : changedSince(approval, input);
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
  if (changed.length === 0) return null;
  return {
    cause: 'definition-drifted',
    detail: `${changed.join(' and ')} changed since the ${approval.approvedBy} approval at ${approval.approvedAt}; review the change, then run bots enable ${input.botId} or run it by hand to approve it`,
  };
}
