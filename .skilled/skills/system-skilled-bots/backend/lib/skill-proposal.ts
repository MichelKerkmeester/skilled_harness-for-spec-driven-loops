// ───────────────────────────────────────────────────────────────────
// MODULE: Skill Proposals
// ───────────────────────────────────────────────────────────────────
//
// A finished run can be turned into a draft skill with no model call. The
// draft and its record live in the identity's proposals folder under the
// state root until the operator approves it, and only an approved draft whose
// placeholder description was rewritten is installed, into the bots-owned
// `.skilled/bot-skills/` folder of the Skilled tree. The bots loader reads that
// folder and the advisor never scans it, because a draft from one run carries
// none of the routing metadata a Skilled skill needs. One needs-you item
// reviews the draft, and its answer is pinned to the revision of the target
// the proposal read, so a target that changed since refuses.

import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { classifyAction, clipAction } from './action-kind.js';
import { decideApproval } from './approval-ladder.js';
import { collectAllKnownSecrets, findSecretLiteral, MIN_SECRET_LENGTH } from './dispatch.js';
import { SKILL_PROPOSALS_BOT_ID } from './label.js';
import { findHiddenCharacter } from './memory.js';
import { itemKind, needsYouExpiry, normalizeAnswer, readNeedsYouItem, writeNeedsYouItem } from './needs-you.js';
import { readRunRecord } from './run-record.js';
import { createSecretRedactor, encodedSecretForms } from './secret-matcher.js';
import { VAULT_KEY_PREFIX } from './secrets.js';
import { BOT_SKILLS_FOLDER, botSkillFile, checkSkillSize, loadSkills, SKILL_NAME_PATTERN, skillFile } from './skills.js';
import { identityStatePaths, isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE, writeGenerationStamp, writeStateFile } from './state-root.js';

import type { KnownSecrets } from './dispatch.js';
import type { NeedsYouItem } from './needs-you.js';
import type { Result } from './repo-config.js';

export { findHiddenCharacter };

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & PATHS
// ───────────────────────────────────────────────────────────────────

/** The three files one proposal folder holds, each named once so a reader and a writer agree. */
export const PROPOSAL_FILES = Object.freeze({ draft: 'SKILL.md', proposal: 'proposal.json', answer: 'answer.json' } as const);

/**
 * The tree this runtime ships in, five folders above this file, the same root
 * the CLI uses when no --skilled-tree is given.
 */
export const DEFAULT_SKILLED_TREE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');

/** What a proposal was built from: the target it read, the revision it read there and the run it came from. */
export interface ProposalRecord {
  schemaVersion: 1;
  targetPath: string;
  revisionRead: string | null;
  runId: string;
  botId: string;
  createdAt: string;
}

/** Everything one propose call needs. A missing name falls back to the proposing bot's id. */
export interface WriteProposalInput {
  stateRoot: string;
  identity: string;
  checkoutRoot: string;
  skilledTree: string;
  runId: string;
  name?: string | null;
  expiryDays: number;
  env?: NodeJS.ProcessEnv;
  now?: Date;
}

/** Where one proposal landed and what it read, so a caller can print the folder and the pin. */
export interface WriteProposalResult {
  itemId: string;
  name: string;
  targetPath: string;
  revisionRead: string | null;
  folder: string;
  draftPath: string;
  proposalPath: string;
}

/**
 * The target path a name proposes into, relative to the checkout root. A
 * proposal written before the bots-owned folder existed recorded the skills
 * tree, so that form still reads, and its confirm installs in the bots-owned
 * folder like any other.
 */
const TARGET_PATH_PATTERN = /^\.skilled\/(?:bot-)?skills\/[a-z0-9][a-z0-9-]*\/SKILL\.md$/;

/**
 * The sentence the draft's description carries until the operator rewrites it.
 * A confirm refuses while the description still holds it, so no skill installs
 * with a description that says nothing about what it does.
 */
export const PROPOSAL_PLACEHOLDER = 'Rewrite this line before the skill goes live.';

/** The form of a pinned revision: the lower-case SHA-256 hex of the bytes read. */
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

/**
 * The folder one proposal lives in, inside the identity's proposals folder.
 * Nothing creates it here, so a read never makes a folder.
 */
export function proposalFolder(stateRoot: string, identity: string, runId: string): string {
  return join(identityStatePaths(stateRoot, identity).proposals, runId);
}

/** One file of one proposal folder. */
export function proposalFile(
  stateRoot: string,
  identity: string,
  runId: string,
  file: keyof typeof PROPOSAL_FILES,
): string {
  return join(proposalFolder(stateRoot, identity, runId), PROPOSAL_FILES[file]);
}

/** The checkout-relative path a proposal targets, so the operator knows where the draft belongs. */
export function targetPathFor(name: string): string {
  return `.skilled/${BOT_SKILLS_FOLDER}/${name}/SKILL.md`;
}

// ───────────────────────────────────────────────────────────────────
// 2. THE DRAFT
// ───────────────────────────────────────────────────────────────────

/**
 * The draft text, filled from one run record and the steps its stream
 * recorded. The four frontmatter keys and the five section headings are the
 * skill validator's requirement, so the template is fixed text and every slot
 * is filled from the record. An absent steps list reads as a run that recorded
 * none, never as a missing section. The run is named by its id and the command
 * that lists it, never by its folder, because the folder is an absolute path
 * under one person's home and the draft may be committed. The command is for
 * the operator who rewrites the draft, since a bot run may not read run history.
 */
export function buildDraft(input: {
  name: string;
  runId: string;
  botId: string;
  exitReason: string;
  steps?: readonly string[];
}): string {
  const steps = input.steps ?? [];
  const show = `\`bots show ${input.botId}\``;
  const runLine = `The operator can find run ${input.runId} in ${show}.`;
  const howItWorks =
    steps.length === 0
      ? [`${runLine} The run recorded no steps.`]
      : [
          `${runLine} The run recorded these steps, in order:`,
          '',
          ...steps.map((step, index) => `${index + 1}. ${step}`),
        ];
  const lines = [
    '---',
    `name: ${input.name}`,
    `description: "Proposed from run ${input.runId} of bot ${input.botId}. ${PROPOSAL_PLACEHOLDER}"`,
    'allowed-tools: ["Read"]',
    'version: 1.0.0.0',
    '---',
    '',
    `# ${input.name}`,
    '',
    '## WHEN TO USE',
    '',
    `Use this skill when a run has to repeat what run ${input.runId} did.`,
    '',
    '## SMART ROUTING',
    '',
    '| Request | Route |',
    '|---------|-------|',
    `| A run of ${input.botId} that repeats this work | This file |`,
    '',
    '## HOW IT WORKS',
    '',
    ...howItWorks,
    '',
    '## RULES',
    '',
    `- The run this skill came from exited ${input.exitReason}.`,
    '',
    '## REFERENCES',
    '',
    `- Run: ${input.runId}, listed by ${show}`,
  ];
  return `${lines.join('\n')}\n`;
}

// ───────────────────────────────────────────────────────────────────
// 3. READ
// ───────────────────────────────────────────────────────────────────

/** True for a value that is an object and not an array, so a parsed file is read field by field. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The revision a stored value pins, or undefined when it is neither null nor a digest. */
function pinnedRevision(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === 'string' && DIGEST_PATTERN.test(value)) return value;
  return undefined;
}

/**
 * Read one proposal back and check every field, so a damaged file reads as a
 * refusal rather than as a proposal a later step trusts.
 *
 * @returns The record, or `proposal-missing`, `proposal-unreadable` or `proposal-invalid`.
 */
export function readProposal(stateRoot: string, identity: string, runId: string): Result<ProposalRecord> {
  const path = proposalFile(stateRoot, identity, runId, 'proposal');
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'proposal-missing' };
    return { ok: false, reason: 'proposal-unreadable', detail: code ?? 'unknown error' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'proposal-invalid', detail: 'not valid JSON' };
  }
  if (!isPlainObject(parsed)) return { ok: false, reason: 'proposal-invalid', detail: 'schemaVersion' };
  if (parsed.schemaVersion !== 1) return { ok: false, reason: 'proposal-invalid', detail: 'schemaVersion' };

  const targetPath = parsed.targetPath;
  if (typeof targetPath !== 'string' || !TARGET_PATH_PATTERN.test(targetPath)) {
    return { ok: false, reason: 'proposal-invalid', detail: 'targetPath' };
  }
  const revisionRead = pinnedRevision(parsed.revisionRead);
  if (revisionRead === undefined) return { ok: false, reason: 'proposal-invalid', detail: 'revisionRead' };
  if (parsed.runId !== runId) return { ok: false, reason: 'proposal-invalid', detail: 'runId' };
  const botId = parsed.botId;
  if (typeof botId !== 'string' || botId === '') return { ok: false, reason: 'proposal-invalid', detail: 'botId' };
  const createdAt = parsed.createdAt;
  if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) {
    return { ok: false, reason: 'proposal-invalid', detail: 'createdAt' };
  }
  return { ok: true, value: { schemaVersion: 1, targetPath, revisionRead, runId, botId, createdAt } };
}

/**
 * The steps one run recorded, in the order its stream holds them. A blank
 * line, a row that does not parse and an event that is not a name are each
 * skipped, so a damaged stream loses one step rather than the whole list. A
 * stream that cannot be read is a run that recorded nothing, never a refusal.
 *
 * @param streamPath - The run's observability stream, or null when the record names none.
 * @returns One line per step, in file order, or an empty list for nothing to read.
 */
export function readRunSteps(streamPath: string | null): string[] {
  if (streamPath === null) return [];
  let text: string;
  try {
    text = readFileSync(streamPath, 'utf8');
  } catch {
    return [];
  }
  const steps: string[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    if (!isPlainObject(parsed)) continue;
    const event = parsed.event;
    if (typeof event !== 'string') continue;
    const name = event.replace(/\s+/g, ' ').trim();
    if (name === '') continue;
    const status = parsed.status;
    const outcome = typeof status === 'string' ? status.replace(/\s+/g, ' ').trim() : '';
    steps.push(outcome === '' ? name : `${name} (${outcome})`);
  }
  return steps;
}

/** What a reader is shown of one proposed skill, the facts its review card draws. */
export interface ProposalDraftView {
  /** The bot whose run the draft came from, since the review item holds a reserved name in its place. */
  bot: string;
  name: string;
  /** The checkout-relative path the draft would be installed for. */
  path: string;
  /** The draft file as text with stored secrets taken out. Null when it cannot be shown whole. */
  body: string | null;
  /** True while the description still holds the placeholder, so a confirm would refuse. */
  placeholder: boolean;
  draftPath: string;
  /** SHA-256 of the file's bytes, what `shown` is checked against. Null when there is no text to show. */
  draftDigest: string | null;
}

/**
 * The text with every stored secret replaced, or null when one would still
 * show, such as a key known only by its prefix.
 */
function shownText(text: string, known: KnownSecrets): string | null {
  const forms: Array<{ name: string; value: string }> = [];
  for (const [name, value] of known) {
    if (value.length < MIN_SECRET_LENGTH) continue;
    forms.push({ name, value });
    if (name.startsWith(VAULT_KEY_PREFIX)) for (const form of encodedSecretForms(value)) forms.push({ name, value: form });
  }
  const redacted = forms.length === 0 ? text : createSecretRedactor(forms)(text).text;
  return findSecretLiteral(redacted, known) === null ? redacted : null;
}

/**
 * Read the draft of one proposal for a reader. It writes nothing. A draft that
 * is missing, over the size bound, not UTF-8 or still showing a secret has no
 * body, so nothing is shown that differs from what a confirm would install.
 *
 * @returns The view, or the refusal of the proposal record.
 */
export function readProposalDraft(input: {
  stateRoot: string;
  identity: string;
  runId: string;
  known: KnownSecrets;
}): Result<ProposalDraftView> {
  const read = readProposal(input.stateRoot, input.identity, input.runId);
  if (!read.ok) return read;
  const proposal = read.value;
  const name = proposal.targetPath.split('/')[2];
  const draftPath = proposalFile(input.stateRoot, input.identity, input.runId, 'draft');
  const view: ProposalDraftView = {
    bot: proposal.botId,
    name,
    path: proposal.targetPath,
    body: null,
    placeholder: false,
    draftPath,
    draftDigest: null,
  };
  let bytes: Buffer;
  let text: string;
  try {
    // The size is read first, so a file grown far past the bound is never loaded.
    if (!checkSkillSize(name, statSync(draftPath).size).ok) return { ok: true, value: view };
    bytes = readFileSync(draftPath);
    // A byte order mark is kept, so the reader is told it is there.
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return { ok: true, value: view };
  }
  const body = shownText(text, input.known);
  if (body === null) return { ok: true, value: view };
  const draftDigest = createHash('sha256').update(bytes).digest('hex');
  return { ok: true, value: { ...view, body, placeholder: holdsPlaceholder(text), draftDigest } };
}

// ───────────────────────────────────────────────────────────────────
// 4. THE REVIEW ITEM
// ───────────────────────────────────────────────────────────────────

/**
 * The one item that reviews a proposal. The item carries the reserved bot id,
 * so it names a review queue and never holds a real bot, and its kind keeps
 * the hold off as well.
 *
 * @returns The item, or the refusal `classifyAction` gives for the question.
 */
export function proposalReviewItem(input: {
  identity: string;
  runId: string;
  name: string;
  draftPath: string;
  proposalPath: string;
  runFolder: string;
  now: Date;
  expiryDays: number;
}): Result<NeedsYouItem> {
  const question = `Propose skill ${input.name}?`;
  const classified = classifyAction(question);
  if (!classified.ok) return classified;
  return {
    ok: true,
    value: {
      id: input.runId,
      runId: input.runId,
      botId: SKILL_PROPOSALS_BOT_ID,
      identity: input.identity,
      question,
      options: ['confirm', 'reject'],
      createdAt: input.now.toISOString(),
      expiresAt: needsYouExpiry(input.now, input.expiryDays),
      evidence: [input.draftPath, input.proposalPath, input.runFolder],
      prompt: question,
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'skill-proposal',
      proposalType: null,
      proposalFact: null,
      proposalBotId: null,
      grants: {
        kind: classified.value,
        action: clipAction(question),
        rung: decideApproval({ kind: classified.value }).rung,
        scope: null,
        grantedBy: null,
        grantedAt: null,
      },
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. WRITE
// ───────────────────────────────────────────────────────────────────

/** What one target read found: the digest of its bytes, no file at all, or the error code that stopped the read. */
type TargetRead = { kind: 'digest'; digest: string } | { kind: 'absent' } | { kind: 'error'; code: string };

/**
 * Read one target body and digest its bytes. A missing file is a state and not
 * a failure, because a proposal may create a skill that does not exist yet.
 */
function readTarget(path: string): TargetRead {
  let bytes: Buffer;
  try {
    bytes = readFileSync(path);
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return { kind: 'absent' };
    return { kind: 'error', code: code ?? 'unknown error' };
  }
  return { kind: 'digest', digest: createHash('sha256').update(bytes).digest('hex') };
}

/** The errno code of a caught error, or its message when it carries no code. */
function errorDetail(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (typeof code === 'string') return code;
  return error instanceof Error ? error.message : String(error);
}

/**
 * Turn one finished run into a draft skill and the review item that asks about
 * it. Every check runs before the first write, so a refusal leaves the state
 * root byte for byte unchanged. The write order is the repair rule: the draft,
 * then the record of what it was built from, then the item, so a re-run with
 * both files and no item overwrites both and repairs an interrupted proposal.
 *
 * @returns Where the proposal landed and what it read, or the first refusal.
 */
export function writeProposal(input: WriteProposalInput): Result<WriteProposalResult> {
  // The id check runs before any read, so no id can leave the proposals folder.
  if (!isSafeSegment(input.runId)) return { ok: false, reason: 'run-id-invalid', detail: input.runId };

  const read = readRunRecord(input.stateRoot, input.identity, input.runId);
  if (!read.ok) {
    if (read.reason === 'record-missing') return { ok: false, reason: 'run-record-missing', detail: input.runId };
    return read;
  }
  const record = read.value.record;

  const name = input.name ?? record.identity.botId;
  if (!SKILL_NAME_PATTERN.test(name)) return { ok: false, reason: 'skills-name-invalid', detail: name };

  const targetPath = targetPathFor(name);
  const target = readTarget(join(input.skilledTree, targetPath));
  if (target.kind === 'error') return { ok: false, reason: 'target-unreadable', detail: `${targetPath} (${target.code})` };
  const revisionRead = target.kind === 'digest' ? target.digest : null;

  const draft = buildDraft({
    name,
    runId: record.identity.runId,
    botId: record.identity.botId,
    exitReason: record.exit.reason,
    steps: readRunSteps(record.evidence.observabilityStream),
  });

  const allKnown = collectAllKnownSecrets(input.env ?? process.env, input.checkoutRoot, input.stateRoot, input.identity);
  if (!allKnown.ok) return allKnown;
  const match = findSecretLiteral(draft, allKnown.value);
  if (match !== null) return { ok: false, reason: 'proposal-secret', detail: match.name };

  const hidden = findHiddenCharacter(draft);
  if (hidden !== null) {
    return { ok: false, reason: 'proposal-hidden-character', detail: `${hidden.codePoint} at line ${hidden.line}` };
  }

  const existing = readNeedsYouItem(input.stateRoot, input.identity, input.runId);
  if (existing.ok) {
    const kind = itemKind(existing.value);
    if (kind === 'skill-proposal') return { ok: false, reason: 'review-already-exists', detail: input.runId };
    return { ok: false, reason: 'review-already-exists', detail: `${input.runId} (${kind})` };
  }
  // A damaged item file is never overwritten, so only a missing one goes on.
  if (existing.reason !== 'item-missing') return existing;

  const now = input.now ?? new Date();
  const folder = proposalFolder(input.stateRoot, input.identity, input.runId);
  const draftPath = proposalFile(input.stateRoot, input.identity, input.runId, 'draft');
  const proposalPath = proposalFile(input.stateRoot, input.identity, input.runId, 'proposal');
  const proposal: ProposalRecord = {
    schemaVersion: 1,
    targetPath,
    revisionRead,
    runId: record.identity.runId,
    botId: record.identity.botId,
    createdAt: now.toISOString(),
  };

  const temp = `${draftPath}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
    try {
      writeFileSync(temp, draft, { mode: STATE_FILE_MODE });
      chmodSync(temp, STATE_FILE_MODE);
      renameSync(temp, draftPath);
    } catch (error: unknown) {
      rmSync(temp, { force: true });
      throw error;
    }
    writeStateFile(proposalPath, proposal);
  } catch (error: unknown) {
    return { ok: false, reason: 'proposal-unwritten', detail: errorDetail(error) };
  }

  const item = proposalReviewItem({
    identity: input.identity,
    runId: input.runId,
    name,
    draftPath,
    proposalPath,
    runFolder: record.evidence.runFolder,
    now,
    expiryDays: input.expiryDays,
  });
  if (!item.ok) return item;
  const written = writeNeedsYouItem(input.stateRoot, item.value);
  if (!written.ok) return written;
  writeGenerationStamp(input.stateRoot, input.identity, now);

  return { ok: true, value: { itemId: input.runId, name, targetPath, revisionRead, folder, draftPath, proposalPath } };
}

// ───────────────────────────────────────────────────────────────────
// 6. THE ANSWER SEAM
// ───────────────────────────────────────────────────────────────────

/**
 * The half of an answer that runs before anything is written. The pin reads
 * the target under the skilled tree root, the same root the loader reads,
 * never under the process's working directory, so a body that changed, a
 * target that appeared where none was read and a target that vanished all
 * refuse here and leave the item open.
 *
 * @returns `claimed` to go on, `not-a-proposal` for any other item, or `proposal-stale`.
 */
export function claimProposalAnswer(input: {
  stateRoot: string;
  identity: string;
  skilledTree: string;
  item: NeedsYouItem;
}): Result<'claimed' | 'not-a-proposal'> {
  if (itemKind(input.item) !== 'skill-proposal') return { ok: true, value: 'not-a-proposal' };
  // A damaged proposal reads as no proposal rather than refusing every answer.
  const read = readProposal(input.stateRoot, input.identity, input.item.runId);
  if (!read.ok) return { ok: true, value: 'not-a-proposal' };
  const proposal = read.value;
  const name = proposal.targetPath.split('/')[2];
  const target = readTarget(join(input.skilledTree, proposal.targetPath));
  if (target.kind === 'error') return { ok: false, reason: 'proposal-stale', detail: `${name} (${target.code})` };
  const current = target.kind === 'digest' ? target.digest : null;
  if (current !== proposal.revisionRead) return { ok: false, reason: 'proposal-stale', detail: name };
  return { ok: true, value: 'claimed' };
}

/**
 * The half of an answer that runs after the answer is written. The review is
 * recorded beside the proposal, and a second settle that would write the same
 * bytes writes nothing, so answering twice changes nothing.
 *
 * @returns `recorded`, `not-a-proposal` for any other item, or a refusal.
 */
export function settleProposalAnswer(input: {
  stateRoot: string;
  identity: string;
  item: NeedsYouItem;
  decision: 'confirm' | 'reject';
}): Result<'recorded' | 'not-a-proposal'> {
  const read = readProposal(input.stateRoot, input.identity, input.item.runId);
  if (!read.ok) return { ok: true, value: 'not-a-proposal' };
  const proposal = read.value;
  if (input.item.answer === null) return { ok: false, reason: 'item-unanswered', detail: input.item.id };
  const answer = normalizeAnswer(input.item.answer);
  const record = {
    schemaVersion: 1,
    decision: input.decision,
    text: answer.text,
    by: answer.by ?? 'unknown',
    scope: answer.scope,
    answeredAt: answer.answeredAt,
    revisionRead: proposal.revisionRead,
  };
  const path = proposalFile(input.stateRoot, input.identity, input.item.runId, 'answer');
  const serialized = `${JSON.stringify(record, null, 2)}\n`;
  let current: string | null = null;
  try {
    current = readFileSync(path, 'utf8');
  } catch {
    current = null;
  }
  if (current === serialized) return { ok: true, value: 'recorded' };
  try {
    writeStateFile(path, record);
  } catch (error: unknown) {
    return { ok: false, reason: 'proposal-unwritten', detail: errorDetail(error) };
  }
  return { ok: true, value: 'recorded' };
}

/** Where one install writes: the bots-owned folder, the skill folder inside it and its SKILL.md. */
interface InstallPlace {
  root: string;
  folder: string;
  target: string;
}

/**
 * Whether one folder on the install path is a real folder or absent, so a link
 * or a file where a folder belongs refuses instead of being written through.
 *
 * @returns True for a real folder, false for none, or `skill-target-unsafe`.
 */
function realFolderOrAbsent(path: string, name: string): Result<boolean> {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink() || !stat.isDirectory()) return { ok: false, reason: 'skill-target-unsafe', detail: name };
    return { ok: true, value: true };
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code !== 'ENOENT') return { ok: false, reason: 'skill-target-unsafe', detail: `${name} (${code ?? 'unknown error'})` };
    return { ok: true, value: false };
  }
}

/**
 * The bots-owned skill folder one install would write into, checked so a link
 * can never send that write outside the tree. `.skilled` is resolved with
 * realpath so a symlinked `.skilled` keeps working, the way the loader reads
 * it, but the bots-owned folder, the skill folder and its SKILL.md must each be
 * a real folder or file, or not exist yet.
 *
 * @returns The place an install writes, or `skill-target-unsafe`.
 */
function skillFolderCheck(skilledTree: string, name: string): Result<InstallPlace> {
  let skilled: string;
  try {
    skilled = realpathSync(join(skilledTree, '.skilled'));
  } catch (error: unknown) {
    return { ok: false, reason: 'skill-target-unsafe', detail: `${name} (${errorDetail(error)})` };
  }

  const root = join(skilled, BOT_SKILLS_FOLDER);
  const folder = join(root, name);
  const target = join(folder, 'SKILL.md');

  const rootState = realFolderOrAbsent(root, name);
  if (!rootState.ok) return rootState;
  // A folder the install has yet to make holds nothing, so there is nothing below it to check.
  if (!rootState.value) return { ok: true, value: { root, folder, target } };
  const folderState = realFolderOrAbsent(folder, name);
  if (!folderState.ok) return folderState;
  if (!folderState.value) return { ok: true, value: { root, folder, target } };

  try {
    const targetStat = lstatSync(target);
    if (targetStat.isSymbolicLink() || !targetStat.isFile()) {
      return { ok: false, reason: 'skill-target-unsafe', detail: name };
    }
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code !== 'ENOENT') return { ok: false, reason: 'skill-target-unsafe', detail: `${name} (${code ?? 'unknown error'})` };
  }
  return { ok: true, value: { root, folder, target } };
}

/**
 * Whether a Skilled skill holds one name. The loader reads the skills tree
 * before the bots-owned folder and falls back only when no file is there, so
 * any entry at that path, even one that does not read, shadows an install.
 *
 * @returns True when the name is held, false when it is free, or `skill-target-unsafe` when the path cannot be checked.
 */
function skilledSkillHolds(skilledTree: string, name: string): Result<boolean> {
  try {
    statSync(skillFile(skilledTree, name));
    return { ok: true, value: true };
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return { ok: true, value: false };
    return { ok: false, reason: 'skill-target-unsafe', detail: `${name} (${code ?? 'unknown error'})` };
  }
}

/**
 * True while the draft's head still holds the placeholder sentence. The head is
 * the frontmatter when the text opens with `---`, after any byte order mark and
 * blank lines, and otherwise everything above the first heading, so an edit
 * that drops the opener or adds a blank line cannot hide the description. The
 * sentence quoted in the body does not count.
 */
function holdsPlaceholder(text: string): boolean {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let index = 0;
  while (index < lines.length && lines[index].trim() === '') index += 1;
  const fenced = lines[index]?.trim() === '---';
  if (fenced) index += 1;
  for (; index < lines.length; index += 1) {
    const line = lines[index];
    if (fenced ? line.trim() === '---' : /^#{1,6}\s/.test(line)) return false;
    if (line.includes(PROPOSAL_PLACEHOLDER)) return true;
  }
  return false;
}

/**
 * The absolute run folder a draft still names, read from the proposing run's
 * record. A draft written before drafts named the run by id carries that folder,
 * a path under one person's home, so a confirm refuses it until it is edited
 * out. A run whose record no longer reads has no folder to look for.
 */
function heldRunFolder(stateRoot: string, identity: string, runId: string, text: string): string | null {
  const read = readRunRecord(stateRoot, identity, runId);
  if (!read.ok) return null;
  const folder = read.value.record.evidence.runFolder;
  return typeof folder === 'string' && folder !== '' && text.includes(folder) ? folder : null;
}

/**
 * An earlier install of these exact bytes, in the skills tree, where installs
 * once landed, or in the bots-owned folder, so a repeated confirm reads as
 * unchanged rather than as a name another skill holds.
 *
 * @returns The path that holds the same bytes, or null.
 */
function identicalInstall(skilledTree: string, name: string, bytes: Buffer): string | null {
  for (const path of [skillFile(skilledTree, name), botSkillFile(skilledTree, name)]) {
    try {
      if (readFileSync(path).equals(bytes)) return path;
    } catch {
      // A missing or unreadable body is no earlier install, and the checks below judge it.
    }
  }
  return null;
}

/** One draft read for an install: already installed at a path, or new, with the place it would land. */
type DraftRead =
  | { proposal: ProposalRecord; name: string; bytes: Buffer; installedAt: string }
  | ({ proposal: ProposalRecord; name: string; bytes: Buffer; installedAt: null } & InstallPlace);

/**
 * Read one proposal and its draft bytes in one place, shared by the check that
 * runs before an answer is written and the install that runs after it, so both
 * refuse the same body the same way. It writes nothing.
 *
 * @returns The proposal with its name and its draft bytes, the skill folder it would write into, null for an item that is not a proposal, or the refusal.
 */
function readDraft(input: {
  stateRoot: string;
  identity: string;
  known: KnownSecrets;
  skilledTree: string;
  item: NeedsYouItem;
  shown?: string | null;
}): Result<DraftRead | null> {
  if (itemKind(input.item) !== 'skill-proposal') return { ok: true, value: null };
  // A damaged proposal reads as no proposal, the way the answer seam reads it.
  const read = readProposal(input.stateRoot, input.identity, input.item.runId);
  if (!read.ok) return { ok: true, value: null };
  const proposal = read.value;
  const name = proposal.targetPath.split('/')[2];
  let bytes: Buffer;
  try {
    bytes = readFileSync(proposalFile(input.stateRoot, input.identity, input.item.runId, 'draft'));
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: false, reason: 'proposal-draft-missing', detail: name };
    return { ok: false, reason: 'proposal-unreadable', detail: code ?? 'unknown error' };
  }
  // The answer is for the bytes the operator read, so this comes before every check of what the bytes now say.
  if (typeof input.shown === 'string' && createHash('sha256').update(bytes).digest('hex') !== input.shown) {
    return { ok: false, reason: 'proposal-changed', detail: name };
  }
  const fits = checkSkillSize(name, bytes.length);
  if (!fits.ok) return fits;
  // A proposal that read an existing body would replace that skill, and its question never says so, so it refuses.
  if (proposal.revisionRead !== null) return { ok: false, reason: 'skill-exists', detail: name };
  // The same bytes already installed, by this confirm before or by one from before installs moved, need no write and no check.
  const installedAt = identicalInstall(input.skilledTree, name, bytes);
  if (installedAt !== null) return { ok: true, value: { proposal, name, bytes, installedAt } };
  // A Skilled skill of the same name is what the loader would read, so the installed body would never be used.
  const held = skilledSkillHolds(input.skilledTree, name);
  if (!held.ok) return held;
  if (held.value) return { ok: false, reason: 'skill-exists', detail: name };
  // The draft file can change after the proposal was checked, so the bytes about to land are checked again.
  const text = bytes.toString('utf8');
  const hidden = findHiddenCharacter(text);
  if (hidden !== null) return { ok: false, reason: 'proposal-hidden-character', detail: `${hidden.codePoint} at line ${hidden.line}` };
  const secret = findSecretLiteral(text, input.known);
  if (secret !== null) return { ok: false, reason: 'proposal-secret', detail: secret.name };
  if (holdsPlaceholder(text)) return { ok: false, reason: 'proposal-placeholder', detail: name };
  if (heldRunFolder(input.stateRoot, input.identity, input.item.runId, text) !== null) {
    return { ok: false, reason: 'proposal-run-folder', detail: name };
  }
  const place = skillFolderCheck(input.skilledTree, name);
  if (!place.ok) return place;
  return { ok: true, value: { proposal, name, bytes, installedAt: null, ...place.value } };
}

/**
 * The half that runs before an approval is written. An over-budget draft
 * refuses here, a proposal whose target already existed or whose name a
 * Skilled skill holds refuses `skill-exists`, and a draft whose description
 * still holds the placeholder refuses `proposal-placeholder`, while the item
 * stays open and the Skilled tree stays untouched, so an approval never lands
 * bytes the loader would refuse or a description that says nothing. With
 * `shown`, the digest of the draft the operator read, a draft whose bytes
 * differ refuses `proposal-changed`.
 *
 * @returns `fits` for a draft the installer may write, `not-a-proposal` for any other item, or the refusal.
 */
export function checkProposalDraft(input: {
  stateRoot: string;
  identity: string;
  known: KnownSecrets;
  skilledTree: string;
  item: NeedsYouItem;
  shown?: string | null;
}): Result<'fits' | 'not-a-proposal'> {
  const read = readDraft(input);
  if (!read.ok) return read;
  if (read.value === null) return { ok: true, value: 'not-a-proposal' };
  return { ok: true, value: 'fits' };
}

// ───────────────────────────────────────────────────────────────────
// 7. INSTALL
// ───────────────────────────────────────────────────────────────────

/** What one install did: the bytes now at the target, under the name the loader reads them by. */
export interface InstalledSkill {
  status: 'installed' | 'unchanged';
  name: string;
  path: string;
  bytes: number;
}

/**
 * On approval the reviewed draft is written to its folder under the bots-owned
 * `.skilled/bot-skills/` and read back by the loader, a draft over budget or
 * still holding the placeholder is refused by name before anything is written,
 * a proposal whose target already existed or whose name a Skilled skill holds
 * refuses `skill-exists`, and installing twice writes once. A target that
 * changed since the install refuses `proposal-stale`, so a repeat answer leaves
 * the edited body alone.
 *
 * @returns What landed and whether it was written, null for an item that is not a proposal, or the first refusal.
 */
export function installProposalDraft(input: {
  stateRoot: string;
  identity: string;
  known: KnownSecrets;
  skilledTree: string;
  item: NeedsYouItem;
  shown?: string | null;
}): Result<InstalledSkill | null> {
  const read = readDraft(input);
  if (!read.ok) return read;
  if (read.value === null) return { ok: true, value: null };
  if (input.item.answer === null) return { ok: false, reason: 'item-unanswered', detail: input.item.id };
  const draft = read.value;
  if (draft.installedAt !== null) {
    const loaded = loadSkills({ skilledTree: input.skilledTree, names: [draft.name], pins: null });
    if (!loaded.ok) return loaded;
    return { ok: true, value: { status: 'unchanged', name: draft.name, path: draft.installedAt, bytes: draft.bytes.length } };
  }
  const { name, bytes, root, folder, target } = draft;

  let current: Buffer | null = null;
  try {
    current = readFileSync(target);
  } catch {
    current = null;
  }
  // A body that differs from the draft was edited or replaced after the install, so a repeat answer leaves it alone.
  if (current !== null && !current.equals(bytes)) return { ok: false, reason: 'proposal-stale', detail: name };
  let status: InstalledSkill['status'] = 'unchanged';
  if (current === null) {
    const temp = `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    try {
      // Two first installs can race to make the bots-owned folder, so an existing one is fine, and both folders are checked again before the write.
      mkdirSync(folder, { recursive: true, mode: 0o755 });
      for (const made of [root, folder]) {
        const real = realFolderOrAbsent(made, name);
        if (!real.ok || !real.value) return real.ok ? { ok: false, reason: 'skill-target-unsafe', detail: name } : real;
      }
      writeFileSync(temp, bytes, { flag: 'wx', mode: 0o644 });
      renameSync(temp, target);
    } catch (error: unknown) {
      try {
        rmSync(temp, { force: true });
      } catch {
        // The temp is never created when its folder could not be, so a failed cleanup changes nothing.
      }
      return { ok: false, reason: 'skill-unwritten', detail: errorDetail(error) };
    }
    status = 'installed';
  }

  const loaded = loadSkills({ skilledTree: input.skilledTree, names: [name], pins: null });
  if (!loaded.ok) return loaded;
  return { ok: true, value: { status, name, path: target, bytes: bytes.length } };
}
