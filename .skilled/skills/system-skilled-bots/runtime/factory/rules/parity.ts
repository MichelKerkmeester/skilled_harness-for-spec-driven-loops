// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Rule
// ───────────────────────────────────────────────────────────────────
//
// What each round of a design repair is worth and how a check ends. A bot only
// edits: its files become one commit on the start commit, the guard reads that
// commit before anything runs it, and the same measurement as before decides
// whether the round is kept. The best round is published. What was measured
// and decided lies beside the pictures of the check, so a step that is
// repeated after a kill finds its answer there and does nothing twice.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { releaseBotWorktree } from '../../lib/isolation.js';
import { readRunRecord } from '../../lib/run-record.js';
import { STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from '../../lib/state-root.js';
import { buildTree, checkCloneState, commitTree, gitEnv, readCommit, roundRef } from '../commit-build.js';
import { DESIGN_MAP_FILE, parseDesignMap } from '../design-map.js';
import { checkDiff, isTestPath } from '../diff-guard.js';
import { readFactoryJson } from '../factory-state.js';
import { buildCommitMessage, buildTicketComment } from '../outgoing-text.js';
import { compareMeasurements } from '../parity-compare.js';
import { buildParityPage, buildPictureSheets, buildPullRequestPart, findingId } from '../parity-report.js';
import { parityGuardOf } from '../publisher.js';
import { parseResultLine } from '../records.js';
import { CLIP_LIMITS, clipText } from '../tracker.js';
import { ticketRule } from './ticket.js';

import type { KnownSecrets } from '../../lib/dispatch.js';
import type { Result } from '../../lib/repo-config.js';
import type { WorkPlace } from '../commit-build.js';
import type { ComponentFinding } from '../component-use.js';
import type { BranchFile } from '../design-map.js';
import type { FactoryPaths } from '../factory-state.js';
import type { Check, ComparedCheck, Comparison, ReportOnlyResult } from '../parity-compare.js';
import type { Claim, ParityReportInput, Picture, ReportComponents, ReportEntry } from '../parity-report.js';
import type { ItemState, ParityBlock, PublishJob, WorkItem } from '../records.js';
import type { TrackerAdapter } from '../tracker.js';
import type { Ending, Proposal, RuleContext, RuleResult } from './ticket.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One entry state as one commit shows it. A picture has the zero point of its boxes in its top left corner. */
export interface MeasuredEntry {
  entry: string;
  state: string | null;
  result: Result<Comparison>;
  /** The path of the PNG, or null when there is no usable one. */
  picture: string | null;
  /** Null for an entry that could not be measured. */
  reportOnly: ReportOnlyResult | null;
}

/** What one commit measured: the entries of the task and the others that are watched for damage. */
export interface Measurement {
  commit: string;
  entries: MeasuredEntry[];
  /** Left out when the check judged no components. */
  components?: ReportComponents['use'];
}

/** What is settled before the first round and holds for the whole check. */
export interface CheckFacts {
  title: string;
  designVersion: string;
  /** How many entries the map has. */
  entriesTotal: number;
  /** What the design holds and nobody measured, such as a variant without a line in the map. */
  notChecked: string[];
  mapChanges: string[];
  accepted: ParityReportInput['accepted'];
  /** The files the checked branch changes against its merge base. */
  branchFiles: BranchFile[];
  /** One design picture per entry state of the task. `origin` is the corner of its frame in the design. */
  designs: Array<{ entry: string; state: string | null; picture: string; origin: { x: number; y: number } }>;
  components?: Omit<ReportComponents, 'use' | 'startFindings'>;
}

/** A Figma link that no entry of the map stands for. */
export interface UnmappedDesign {
  name: string;
  link: string;
  /** The names of the variants of a component set, or null for a page or a screen. */
  variants: string[] | null;
  /** The path of the design picture. */
  picture: string | null;
}

/** How one round ended. It is written once, so a repeated step decides the same. */
export interface RoundRecord {
  round: number;
  runId: string | null;
  /** The commit of the round, also of one that was not kept. Null when none could be made. */
  commit: string | null;
  isKept: boolean;
  /** The failed checks that are left, or null when nothing was measured. */
  failing: number | null;
  /** The word for an end without any kept round. */
  word: string;
  reason: string;
  claims: Claim[];
}

/** The part of a round record that is decided from the work of the bot. */
type Decision = Omit<RoundRecord, 'round' | 'runId' | 'claims'>;

/** The files of one check that programs read again, by their name without `.json`. Round 0 is the start commit. */
export interface EvidenceFiles {
  facts: CheckFacts;
  unmapped: UnmappedDesign;
  [measured: `measured-${number}`]: Measurement;
  [round: `round-${number}`]: RoundRecord;
  /** How often this machine failed to measure the round. */
  [tries: `tries-${number}`]: number;
}

/** What this rule reads beside the shared context. */
export interface ParityContext extends RuleContext {
  /** The clone, without a work folder, because each round has its own. */
  place: Omit<WorkPlace, 'workFolder'>;
  known: KnownSecrets;
  /** The changed files with their line counts: `git diff --numstat -z --no-renames <from> <to>`. */
  numstat(from: string, to: string): Result<string>;
  /** Capture and compare one round commit: the same entry states as at the start commit, in the same order. */
  measure(commit: string, round: number): Promise<Result<Measurement>>;
}

/** An ending of a check. The feeder stores the block with the item, in the same write as the state. */
export interface ParityEnding extends Ending {
  parity: ParityBlock;
}

/**
 * A run for a check. Without a `workCommit` the check has not found its code
 * yet: it is claimed and prepared, and no bot starts from this proposal.
 */
export interface ParityStart extends Omit<Extract<Proposal, { kind: 'start' }>, 'inputs'> {
  /** Files for the job's input folder. The pictures are bytes. */
  inputs: Record<string, string | Uint8Array>;
}

export type ParityProposal = Exclude<Proposal, { kind: 'start' }> | ParityStart;

/** What the handover needs of a tracker. */
export interface HandoverTracker extends Pick<TrackerAdapter, 'postComment'> {
  /** Attach a file to a ticket. Uploads nothing when the ticket has a file of this name. */
  attachFile(id: string, file: { name: string; bytes: Uint8Array }): Promise<Result<null>>;
}

const PARITY_ITEM = 'parity-';
/** The default of the profile. */
const ROUNDS_MAX = 3;
/** Beside the work that is kept from a clone. The publisher accepts no commit from here. */
const REFUSED_REFS = 'refs/factory/kept/';
const NUMSTAT_ENTRY = /^(?:\d+|-)\t(?:\d+|-)\t([^]+)$/;
const SKILLS_FOLDER = '.skilled/skills/';
const RULES_FOLDER = `${SKILLS_FOLDER}sk-code/`;
const DEFAULT_ROWS_FILE = `${RULES_FOLDER}sk-code-quality/assets/quality-defaults.json`;
const DEFAULT_ROW_PREFIX = 'hub:';
/** Git's two ways to say that a commit does not hold a path. Any other message is a failed read. */
const PATH_NOT_IN_COMMIT = /does not exist in|exists on disk, but not in/;
const JSON_BLOCK = /^```json[^\S\n]*\n(.*?)\n[^\S\n]*```[^\S\n]*$/gms;

/** Reasons that say nothing about the round, so the same step is tried again. */
const RETRYABLE: readonly string[] = ['baseline-missing', 'tree-build-timeout'];

/** Refusals of a measurement that come from the page. Every other one can be a fault of the machine, also before the capture. */
const PAGE_FAULTS: readonly string[] = ['preview-failed'];
/** A machine that never recovers must not hold the check for ever. */
const MEASURE_TRIES_MAX = 3;

/** The next step for a check that waits for a person. */
const WAITING_STEPS: Readonly<Record<string, string>> = {
  'branch-missing': 'No open pull request names this task. Put the task id in the branch name or the title of its pull request.',
  'branch-unclear': 'More than one open pull request names this task. Take the task id out of all but one.',
  'no-design-link': 'The task holds no Figma link. Add the link to the frame or the component.',
  unmapped: `The Figma link has no line in ${DESIGN_MAP_FILE}. Add the line below on the branch and put in the right address.`,
  'selector-not-unique': `A selector in ${DESIGN_MAP_FILE} does not match exactly one element. Correct it on the branch.`,
  'design-missing': 'The linked design could not be read. Check the link and that its file is named in the profile.',
  'dependencies-changed': 'The branch changes its packages, and new packages are not installed here. Bring that change to the base branch first.',
  'previous-fix-open': 'The fix of an earlier check is still open. Merge or close it first.',
};

/** What a person needs to know about a check that could not run. */
const FAILED_STEPS: Readonly<Record<string, string>> = {
  'fork-head': 'The pull request comes from a fork, and its code is not run here. Push the branch to this repository.',
  'branch-instructions': 'The branch changes a file that a coding tool loads by itself. Take that change out of the branch.',
  'preview-failed': 'The preview of the branch did not build or start.',
  'capture-invalid': 'A page could not be pictured as a person would see it.',
  'capture-not-confined': 'The preview could not be closed off from the computer, so it was not used. The person who runs the factory has to look at the host.',
};

/** Endings that tell the task nothing. */
const SILENT_WORDS: readonly string[] = ['round', 'design-unavailable', 'merged', 'pull-request-closed'];

const PAGE_LINES: Readonly<Record<string, string>> = {
  aligned: 'Everything on the page matches the design. Nothing was changed.',
  incomplete: 'Nothing that was measured differs from the design, but not everything could be judged. The gaps come first below.',
  published: 'Every difference is fixed. The fix waits in a pull request for a person to merge it.',
  partial: 'A part is fixed. The fix waits in a pull request for a person to merge it, and the page shows what is left.',
};

// Unwinds the nested steps to the exported functions, which turn it into a refusal.
class ParityStop extends Error {
  constructor(readonly reason: string, readonly detail?: string) {
    super(`${reason}: ${detail ?? ''}`);
    this.name = 'ParityStop';
  }
}

function take<T>(result: Result<T>): T {
  if (!result.ok) throw new ParityStop(result.reason, result.detail);
  return result.value;
}

async function refusable<T>(work: () => T | Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error: unknown) {
    if (!(error instanceof ParityStop)) throw error;
    return { ok: false, reason: error.reason, ...(error.detail === undefined ? {} : { detail: error.detail }) };
  }
}

const ended = (state: ItemState, word: string, reason = ''): Ending => ({ state, word, reason });

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

// ───────────────────────────────────────────────────────────────────
// 2. EVIDENCE
// ───────────────────────────────────────────────────────────────────

/** The folder that holds the pictures, the values and the page of one check. */
export function checkFolder(paths: FactoryPaths, itemId: string, check: number): string {
  return join(paths.evidence, itemId, String(check));
}

/** Store one part of the evidence of a check. */
export function writeEvidence<TName extends keyof EvidenceFiles>(folder: string, name: TName, value: EvidenceFiles[TName]): void {
  writeStateFile(join(folder, `${name}.json`), value);
}

/** Read one part of the evidence, or null when it was never written. */
function readEvidence<TName extends keyof EvidenceFiles>(folder: string, name: TName): EvidenceFiles[TName] | null {
  const read = readFactoryJson(join(folder, `${name}.json`));
  if (!read.ok && read.reason === 'missing') return null;
  return take(read) as EvidenceFiles[TName];
}

function needEvidence<TName extends keyof EvidenceFiles>(folder: string, name: TName): EvidenceFiles[TName] {
  const value = readEvidence(folder, name);
  if (value === null) throw new ParityStop('evidence-missing', join(folder, `${name}.json`));
  return value;
}

/** An item of a check that has found its code. */
interface CheckAt {
  item: WorkItem;
  block: ParityBlock & { branch: string; startCommit: string };
  folder: string;
}

function checkAt(paths: FactoryPaths, item: WorkItem): CheckAt {
  const { parity } = item;
  if (parity === undefined || parity.branch === null || parity.startCommit === null) throw new ParityStop('check-not-started', item.id);
  return {
    item, folder: checkFolder(paths, item.id, parity.check),
    block: { ...parity, branch: parity.branch, startCommit: parity.startCommit },
  };
}

/** The rounds that have ended, oldest first. */
function roundsOf({ folder }: CheckAt): RoundRecord[] {
  const rounds: RoundRecord[] = [];
  for (let round = 1; ; round += 1) {
    const record = readEvidence(folder, `round-${round}`);
    if (record === null) return rounds;
    rounds.push(record);
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. SCORE
// ───────────────────────────────────────────────────────────────────

const isSame = (a: Pick<MeasuredEntry, 'entry' | 'state'>, b: Pick<MeasuredEntry, 'entry' | 'state'>): boolean =>
  a.entry === b.entry && a.state === b.state;

const stateName = ({ entry, state }: Pick<MeasuredEntry, 'entry' | 'state'>): string => (state === null ? entry : `${entry} (${state})`);

/** A fault of a component is counted at one place and only shown at the others, so a move between the two breaks nothing. */
const isBroken = ({ outcome, before, after }: ComparedCheck): boolean =>
  (outcome === 'broken' && before?.status !== 'shown') || (before?.status === 'pass' && after?.status === 'shown');

/** The first check that was right in one measurement and is wrong in a later one, or null. */
function firstBroken(before: Measurement, after: Measurement): string | null {
  for (const old of before.entries) {
    const now = after.entries.find((one) => isSame(one, old));
    if (!old.result.ok || now === undefined || !now.result.ok) continue;
    const row = compareMeasurements(old.result.value, now.result.value).rows.find(isBroken);
    const check = row?.after ?? row?.before;
    if (check !== undefined && check !== null) return `${stateName(old)}: ${check.property} of "${check.where}" was right before`;
  }
  return null;
}

/** What a round is worth. */
export interface RoundVerdict {
  isKept: boolean;
  /** Null when an entry can no longer be measured. */
  failing: number | null;
  /** Why it is not kept, else empty. */
  reason: string;
}

/**
 * Judge one round. It is kept when fewer checks fail than in the best state so
 * far and nothing that was right is wrong, on every entry that was measured.
 *
 * @param start - The measurement of the start commit.
 * @param best - The last kept round, or null when there is none.
 * @param now - The measurement of this round.
 */
export function judgeRound(start: Measurement, best: { measurement: Measurement; failing: number } | null, now: Measurement): RoundVerdict {
  let [failing, limit] = [0, 0];
  for (const old of start.entries) {
    // What could not be measured before has nothing to be held against.
    if (!old.result.ok) continue;
    const entry = now.entries.find((one) => isSame(one, old));
    if (entry === undefined || !entry.result.ok) {
      const why = entry === undefined || entry.result.ok ? 'not measured' : [entry.result.reason, entry.result.detail].filter(Boolean).join(': ');
      return { isKept: false, failing: null, reason: `${stateName(old)}: ${why}` };
    }
    // Against the start commit, so a check that an earlier round lost stays counted.
    const { failedBefore, failedAfter } = compareMeasurements(old.result.value, entry.result.value);
    limit += failedBefore;
    failing += failedAfter;
  }
  const broken = firstBroken(start, now) ?? (best === null ? null : firstBroken(best.measurement, now));
  if (broken !== null) return { isKept: false, failing, reason: broken };
  const before = best?.failing ?? limit;
  return failing < before ? { isKept: true, failing, reason: '' } : { isKept: false, failing, reason: `${failing} checks fail, and ${before} failed before` };
}

/** One finding of the task that is still wrong. */
interface OpenDifference {
  /** The id a bot answers with. */
  id: string;
  entry: string;
  state: string | null;
  /** The last measurement that has it. Undefined when its entry was not measured. */
  check: Check | undefined;
  isLost: boolean;
  component: ComponentFinding | undefined;
  /** Why nobody may repair it here, or null when a bot may. */
  leftBecause: string | null;
}

/** The findings of the task that are still wrong in a measurement. */
function openDifferences(start: Measurement, now: Measurement, names: readonly string[]): OpenDifference[] {
  const isOwn = ({ entry }: { entry: string }): boolean => names.includes(entry);
  const findings = now.components?.findings ?? [];
  const differenceOf = ({ entry, state }: Pick<MeasuredEntry, 'entry' | 'state'>, checkId: string, check: Check | undefined, isLost: boolean): OpenDifference => {
    const component = findings.find((one) => isSame(one, { entry, state }) && one.checkId === checkId);
    return {
      id: findingId({ name: entry, state }, checkId), entry, state, check, isLost, component,
      // A patch on the page could hide a fault of the component.
      leftBecause: component?.cause === 'unknown' ? `the cause is unknown, because ${component.component} was not measured alone like this` : null,
    };
  };
  const own = start.entries.filter(isOwn).flatMap((old) => {
    const entry = now.entries.find((one) => isSame(one, old));
    if (!old.result.ok || entry === undefined || !entry.result.ok) return [];
    return compareMeasurements(old.result.value, entry.result.value).rows
      .filter(({ after, isLost, outcome }) => isLost || outcome === 'broken' || after?.status === 'fail')
      .map(({ id, before, after, isLost }) => differenceOf(old, id, after ?? before ?? undefined, isLost));
  });
  // A fault of a component can be counted on its own entry while a page of the task shows it.
  const elsewhere = findings.filter((one) => !isOwn(one) && one.shown.some(isOwn)).map((one) => {
    const result = now.entries.find((entry) => isSame(entry, one))?.result;
    return differenceOf(one, one.checkId, result?.ok ? result.value.checks.find(({ id }) => id === one.checkId) : undefined, false);
  });
  return [...own, ...elsewhere];
}

/** Whether the program judged everything the task asks about. */
function isFullyJudged(facts: CheckFacts, measured: Measurement, names: readonly string[]): boolean {
  if (names.length === 0 || facts.notChecked.length > 0) return false;
  return names.every((name) => {
    const states = measured.entries.filter(({ entry }) => entry === name);
    return states.length > 0 && states.every(({ result }) => result.ok && result.value.gaps.length === 0);
  });
}

// ───────────────────────────────────────────────────────────────────
// 4. ENDINGS WITHOUT A RUN
// ───────────────────────────────────────────────────────────────────

/** The ending of a check that stops before a bot runs, by the word of what was wrong. */
export function endingBeforeRun(word: string, reason: string): Ending {
  if (word === 'design-unavailable') return ended('queued', word, reason);
  return ended(Object.hasOwn(WAITING_STEPS, word) ? 'waiting' : 'failed', word, reason);
}

/**
 * The ending of a check whose start commit was measured, or null when
 * something differs and a bot has to run.
 *
 * @param names - The entries the task asks about.
 */
export function endingOfStart(facts: CheckFacts, start: Measurement, names: readonly string[]): Ending | null {
  for (const one of start.entries) {
    if (names.includes(one.entry) && !one.result.ok) return endingBeforeRun(one.result.reason, `${stateName(one)}: ${one.result.detail ?? ''}`);
  }
  const isDifferent = start.entries.some(({ entry, result }) => names.includes(entry) && result.ok && result.value.result === 'differs');
  if (isDifferent) return null;
  return isFullyJudged(facts, start, names) ? ended('done', 'aligned') : ended('done', 'incomplete');
}

// ───────────────────────────────────────────────────────────────────
// 5. ROUNDS
// ───────────────────────────────────────────────────────────────────

/** Read what a bot says about each finding. Anything else in its answer is passed over, because the measurement decides. */
export function parseClaims(answer: string): Claim[] {
  const block = [...answer.matchAll(JSON_BLOCK)].at(-1)?.[1];
  if (block === undefined) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(block);
  } catch {
    return [];
  }
  const lists = Array.isArray(raw) ? [raw] : typeof raw === 'object' && raw !== null ? Object.values(raw).filter(Array.isArray) : [];
  return lists.flat().flatMap((value: unknown) => {
    if (typeof value !== 'object' || value === null) return [];
    const fields = value as Record<string, unknown>;
    if (typeof fields.id !== 'string') return [];
    const claim: Claim = { id: fields.id };
    for (const key of ['cause', 'change', 'leftBecause'] as const) {
      const text = fields[key];
      if (typeof text === 'string' && text.trim() !== '') claim[key] = text;
    }
    return [claim];
  });
}

/** Every claim that still speaks about the state after round `shown`. */
function claimsUntil(rounds: readonly RoundRecord[], shown: number): Claim[] {
  const claims = new Map<string, Claim>();
  for (const { round, claims: own } of rounds) {
    for (const claim of own) {
      if (round <= shown) claims.set(claim.id, claim);
      // A later round that was not kept changed nothing, but its reason for leaving something holds.
      else if (claim.leftBecause !== undefined) claims.set(claim.id, { ...claims.get(claim.id), id: claim.id, leftBecause: claim.leftBecause });
    }
  }
  return [...claims.values()];
}

const refusedRef = (itemId: string, check: number, round: number): string => `${REFUSED_REFS}${itemId}-${check}-r${round}`;

const roundsMax = ({ profile }: ParityContext): number => profile.limits.parityRounds ?? ROUNDS_MAX;

const clonePlace = (context: ParityContext): WorkPlace => ({ ...context.place, workFolder: context.profile.clone });

/** The files the branch changed and still holds. A repair may edit these, plus files it creates itself. */
function branchFilePaths(facts: CheckFacts): string[] {
  return facts.branchFiles.filter(({ status }) => status !== 'D').map(({ path }) => path);
}

/**
 * The files in which a copy may give its measuring attribute to the component.
 * The running page does not tell which file holds a copy, and a bot may replace
 * one only in a file the branch changed, so those are the files.
 */
function oneOffFiles(facts: CheckFacts, start: Measurement): string[] {
  if (!(start.components?.findings ?? []).some(({ cause }) => cause === 'one-off')) return [];
  return branchFilePaths(facts).filter((path) => !isTestPath(path));
}

/**
 * The rule files a repair may not change while rules are developed in this
 * repository, or undefined when they are not. It is the list the publisher
 * holds the same commit against, so a round it would refuse is never built.
 */
function ruleFilesAt(context: ParityContext, commit: string): Result<string[] | undefined> {
  if (!Object.values(context.profile.bots).some(({ ruleChanges }) => ruleChanges === true)) return { ok: true, value: undefined };
  const text = context.readFile(commit, DEFAULT_ROWS_FILE);
  if (!text.ok) {
    if (PATH_NOT_IN_COMMIT.test(text.detail ?? '')) return { ok: true, value: [RULES_FOLDER] };
    throw new ParityStop(text.reason, text.detail);
  }
  try {
    const { checklists } = JSON.parse(text.value) as { checklists: Array<{ file: string }> };
    return {
      ok: true,
      value: [RULES_FOLDER, ...checklists.map(({ file }) => {
        if (!file.startsWith(DEFAULT_ROW_PREFIX)) throw new TypeError(file);
        return `${SKILLS_FOLDER}${file.slice(DEFAULT_ROW_PREFIX.length)}`;
      })],
    };
  } catch {
    return { ok: false, reason: 'tree-build-failed', detail: `${DEFAULT_ROWS_FILE} names no rule files` };
  }
}

type Answer = Extract<RuleResult, { kind: 'answer' }>;

/** The publish job of a check. One id per check, so a run that died later cannot take an earlier good round with it. */
function jobOf(context: ParityContext, at: CheckAt, runId: string | null, more: Partial<PublishJob>): PublishJob {
  const { item, block, folder } = at;
  const facts = needEvidence(folder, 'facts');
  return {
    version: 1,
    id: `${item.id}-${block.check}`,
    itemId: item.id,
    // A working item keeps its claim.
    botId: item.claim!.botId,
    runId,
    questionId: null,
    mode: 'open',
    // The commit is built already, so no file of a round is read again.
    workFolder: context.profile.clone,
    baseCommit: block.startCommit,
    expectedHead: null,
    pullRequest: null,
    text: '',
    step: null,
    result: null,
    baseBranch: block.branch,
    oneOffFiles: oneOffFiles(facts, needEvidence(folder, 'measured-0')),
    branchFiles: branchFilePaths(facts),
    ...more,
  };
}

/** The commit of a round, and why it may not run when the guard refused it. */
interface RoundCommit {
  commit: string | null;
  refusal: string | null;
}

/** Make the commit of a round from the files the bot left. It holds the whole repair so far and stands on the start commit. */
function commitRound(context: ParityContext, at: CheckAt, round: number, result: Answer): RoundCommit {
  const { item, block, folder } = at;
  const clone = clonePlace(context);
  const ref = roundRef(item.id, String(block.check), round);
  // Made by an earlier try, or by a bot that reached the refs of the clone, so it is judged like new work.
  const made = readCommit(clone, ref);

  const refuse = (commit: string | null, { reason, detail }: { reason: string; detail?: string }): RoundCommit => {
    if (RETRYABLE.includes(reason)) throw new ParityStop(reason, detail);
    return { commit, refusal: detail === undefined ? reason : `${reason}: ${detail}` };
  };
  const held = made ?? readCommit(clone, refusedRef(item.id, block.check, round));
  let tree = held;
  if (tree === null) {
    const { loaded } = context.place;
    const { record } = take(readRunRecord(loaded.paths.botsState, loaded.identity, result.runId));
    const place: WorkPlace = { ...context.place, workFolder: result.workFolder };
    // The tree of a later round was set to the last kept commit, and its changes still count from the start.
    const state = checkCloneState(place, block.best?.commit ?? block.startCommit);
    if (!state.ok) return refuse(null, state);
    const built = buildTree(place, block.startCommit, record.evidence.worktree ?? undefined);
    if (!built.ok) return refuse(null, built);
    if (built.value.isEmpty) return { commit: null, refusal: 'nothing-to-publish: the round changes no file' };
    ({ tree } = built.value);
  }

  const ruleFiles = ruleFilesAt(context, block.startCommit);
  if (!ruleFiles.ok) return refuse(held, ruleFiles);
  const job = jobOf(context, at, result.runId, {});
  const map = take(parseDesignMap(take(context.readFile(block.startCommit, DESIGN_MAP_FILE))));
  if (job.branchFiles === undefined) return refuse(null, { reason: 'not-changed-by-branch', detail: 'the files of the checked branch are not known' });
  const guarded = checkDiff({
    repository: context.profile.clone,
    env: gitEnv(context.place),
    parent: block.startCommit,
    tree,
    profile: context.profile,
    packetPath: item.packetPath,
    approvedQuestion: null,
    known: context.known,
    ruleFiles: ruleFiles.value,
    parity: parityGuardOf(map, job.oneOffFiles ?? [], job.branchFiles),
  });
  if (held !== null) return guarded.ok ? { commit: held, refusal: made === null ? 'refused before' : null } : refuse(held, guarded);
  if (!guarded.ok && RETRYABLE.includes(guarded.reason)) throw new ParityStop(guarded.reason, guarded.detail);
  const message = take(buildCommitMessage({ job, item, fileCount: guarded.ok ? guarded.value.fileCount : 0 }, context.known));
  const commit = take(commitTree(clone, {
    // A refused round is held where no job can name it, so its work is not lost and the page can show it.
    tree, parent: block.startCommit, message, ref: guarded.ok ? ref : refusedRef(item.id, block.check, round),
  }));
  return guarded.ok ? { commit, refusal: null } : refuse(commit, guarded);
}

/** The measurement of the last kept round, or null when there is none. */
function bestOf({ block, folder }: CheckAt): { measurement: Measurement; failing: number } | null {
  return block.best === null ? null : { measurement: needEvidence(folder, `measured-${block.best.round}`), failing: block.best.failing };
}

/** Decide one round whose bot said that it is done. */
async function judgeAnswer(context: ParityContext, at: CheckAt, round: number, result: Answer): Promise<Decision> {
  const lost = (commit: string | null, reason: string): Decision =>
    ({ commit, isKept: false, failing: null, word: 'gave-up', reason });
  const { commit, refusal } = commitRound(context, at, round, result);
  if (commit === null || refusal !== null) return lost(commit, refusal ?? '');

  let measured = readEvidence(at.folder, `measured-${round}`);
  if (measured === null || measured.commit !== commit) {
    const taken = await context.measure(commit, round);
    if (!taken.ok && !PAGE_FAULTS.includes(taken.reason)) {
      const tries = (readEvidence(at.folder, `tries-${round}`) ?? 0) + 1;
      writeEvidence(at.folder, `tries-${round}`, tries);
      // The work of the bot is done and paid, so only the measurement is made again.
      if (tries < MEASURE_TRIES_MAX) throw new ParityStop(taken.reason, taken.detail);
    }
    // A page that a repair broke says so here, and the earlier round still counts.
    if (!taken.ok) return lost(commit, [taken.reason, taken.detail].filter(Boolean).join(': '));
    measured = taken.value;
    writeEvidence(at.folder, `measured-${round}`, measured);
  }
  return { commit, word: 'gave-up', ...judgeRound(needEvidence(at.folder, 'measured-0'), bestOf(at), measured) };
}

/** End the loop: publish the best round, or fail with the word when no round was kept. */
function endLoop(context: ParityContext, at: CheckAt, word: string, reason: string): ParityEnding {
  const { block } = at;
  if (block.best === null) return { ...ended('failed', word, reason), parity: block };
  const { round, commit } = block.best;
  const runId = needEvidence(at.folder, `round-${round}`).runId;
  const text = buildPullRequestPart(reportOf(context, at, { status: 'published', pullRequest: null, ci: 'pending', noAfterReason: '' }));
  return { ...ended('working', 'done', reason), parity: block, job: jobOf(context, at, runId, { sourceCommit: commit, text }) };
}

/** What the end of a run means for the check. */
async function endRound(context: ParityContext, item: WorkItem, result: RuleResult): Promise<ParityEnding> {
  const { paths } = context.place.loaded;
  const known = checkAt(paths, item);
  // Every other event is about the last run of the item, whose tree has to be found again too.
  const runId = result.kind === 'answer' || result.kind === 'run-failed' ? result.runId : item.runId;
  // After a kill the item can already count this round.
  const rounds = roundsOf(known);
  const before = rounds.find((one) => one.runId !== null && one.runId === runId);
  const round = before?.round ?? known.block.rounds + 1;
  const last = rounds.filter((one) => one.round < round && one.isKept).at(-1);
  const at: CheckAt = {
    ...known,
    block: { ...known.block, rounds: round, best: last === undefined ? null : { round: last.round, commit: last.commit!, failing: last.failing! } },
  };

  const answer = result.kind === 'answer' ? result.answer ?? '' : '';
  let record = before;
  if (record === undefined) {
    const line = result.kind === 'answer' ? parseResultLine(answer) : null;
    const isDone = result.kind === 'answer' && line?.word === 'done';
    const without = (word: string, reason: string): Decision =>
      ({ commit: null, isKept: false, failing: null, word, reason });
    const decided = isDone ? await judgeAnswer(context, at, round, result)
      // The reason of a line that cannot be read names what was wrong with it.
      : line !== null ? without(line.word === 'failed' ? line.reason : line.word, line.word === 'failed' ? '' : line.reason)
        : result.kind === 'run-failed' ? without(result.reason, '')
          : without(result.kind, result.kind === 'question-withdrawn' ? result.cause : '');
    record = { round, runId, claims: parseClaims(answer), ...decided };
    writeEvidence(at.folder, `round-${round}`, record);
  }
  if (!record.isKept) return endLoop(context, at, record.word, record.reason);

  at.block.best = { round, commit: record.commit!, failing: record.failing! };
  const left = openDifferences(needEvidence(at.folder, 'measured-0'), needEvidence(at.folder, `measured-${round}`), at.block.entries);
  const reasons = new Set(claimsUntil([...rounds.filter((one) => one.round < round), record], round)
    .filter(({ leftBecause }) => leftBecause !== undefined).map(({ id }) => id));
  const isOver = left.every(({ id, leftBecause }) => leftBecause !== null || reasons.has(id)) || round >= roundsMax(context);
  return isOver ? endLoop(context, at, 'gave-up', '') : { ...ended('queued', 'round'), parity: at.block };
}

/** What the result of the publish job means. */
function endJob(context: ParityContext, item: WorkItem, jobResult: string): ParityEnding {
  const at = checkAt(context.place.loaded.paths, item);
  const { block, folder } = at;
  // Why the loop ended, when that was not the end of the differences.
  const last = roundsOf(at).at(-1);
  const reason = last === undefined || last.isKept ? '' : `round ${last.round} was not kept: ${[last.word, last.reason].filter((text) => text !== '').join(': ')}`;
  if (jobResult !== 'published') return { ...ended('failed', jobResult, reason), parity: block };
  const best = bestOf(at)?.measurement;
  if (best === undefined) throw new ParityStop('evidence-missing', 'the job has no round');
  const isClean = openDifferences(needEvidence(folder, 'measured-0'), best, block.entries).length === 0
    && isFullyJudged(needEvidence(folder, 'facts'), best, block.entries);
  return { ...ended('review', isClean ? 'published' : 'partial', reason), parity: block };
}

/**
 * Say what an event means for a design check. The caller stores the item with
 * the returned block and then frees the trees of the rounds.
 *
 * A repeated call for the same run gives the same ending: a round commit that
 * exists is taken as it is, and a decided round is not decided again.
 *
 * @returns The ending, or a refusal that says nothing about the round, after
 *   which the same call is made again in a later cycle.
 */
export function onParityResult(context: ParityContext, result: RuleResult): Promise<Result<ParityEnding>> {
  return refusable<ParityEnding>(() => {
    const { item } = result;
    if (result.kind === 'job') return endJob(context, item, result.jobResult);
    if (result.kind === 'pull-request-merged' || result.kind === 'pull-request-closed') {
      return { ...ticketRule.onResult(context, result), parity: checkAt(context.place.loaded.paths, item).block };
    }
    return endRound(context, item, result);
  });
}

/**
 * Remove the trees of the rounds that are decided. A tree that is gone already
 * is no fault, so this can be repeated.
 *
 * @returns One line for each tree that is still there.
 */
export function sweepRoundTrees(context: ParityContext, item: WorkItem): Promise<Result<string[]>> {
  return refusable(() => {
    const { loaded } = context.place;
    return roundsOf(checkAt(loaded.paths, item)).flatMap(({ runId }) => {
      if (runId === null) return [];
      const read = readRunRecord(loaded.paths.botsState, loaded.identity, runId);
      if (!read.ok) return [`${runId}: ${read.reason}`];
      const { worktreePath, branch, worktree } = read.value.record.evidence;
      // A run that ended before it had a tree leaves none.
      if (worktree === null || worktree === undefined || worktreePath === null || branch === null || worktree.baseCommit === null) return [];
      const { baseCommit, workCommit, links, createdDirs } = worktree;
      const freed = releaseBotWorktree(context.profile.clone, {
        path: worktreePath, branch, baseCommit, links, createdDirs, ...(workCommit === undefined ? {} : { workCommit }),
      }, gitEnv(context.place));
      return freed.disposition === 'removed' ? [] : [`${runId}: ${freed.keptReason ?? 'kept'}`];
    });
  });
}

// ───────────────────────────────────────────────────────────────────
// 6. START OF A ROUND
// ───────────────────────────────────────────────────────────────────

/** The design and the picture at the start commit of an entry state that was measured. */
function picturesOf(facts: CheckFacts, one: MeasuredEntry): { design: CheckFacts['designs'][number]; current: string } {
  const design = facts.designs.find((known) => isSame(known, one));
  if (design === undefined || one.picture === null) throw new ParityStop('evidence-missing', `a picture of ${stateName(one)}`);
  return { design, current: one.picture };
}

/** The files a bot works from: what is still wrong at the commit it starts from, and one pair of pictures per entry state. */
function roundInputs(at: CheckAt): ParityStart['inputs'] {
  const { block, folder } = at;
  const facts = needEvidence(folder, 'facts');
  const start = needEvidence(folder, 'measured-0');
  const now = bestOf(at)?.measurement ?? start;
  const open = openDifferences(start, now, block.entries);
  // The closing page needs both pictures of each entry, so without them the run would be for nothing.
  for (const one of start.entries) {
    if (block.entries.includes(one.entry) && one.result.ok) picturesOf(facts, one);
  }

  const files: ParityStart['inputs'] = {};
  const pictures = new Map<string, { design?: string; current?: string }>();
  for (const one of open) {
    if (pictures.has(stateName(one))) continue;
    // Numbered, because the name of an entry is no safe file name.
    const number = pictures.size + 1;
    const names: { design?: string; current?: string } = {};
    const sources = { design: facts.designs.find((known) => isSame(known, one))?.picture, current: now.entries.find((known) => isSame(known, one))?.picture };
    for (const kind of ['design', 'current'] as const) {
      const path = sources[kind];
      // The entry of a component that only a page of the task shows can lack one, and its values are enough.
      if (path === undefined || path === null) continue;
      names[kind] = `${kind}-${number}.png`;
      files[names[kind]] = readPicture(path);
    }
    pictures.set(stateName(one), names);
  }

  const differences = open.map(({ id, entry, state, check, isLost, component, leftBecause }) => {
    if (check === undefined) throw new ParityStop('evidence-missing', id);
    return {
      id, entry, state, place: check.where, property: check.property, design: check.design,
      current: isLost ? 'can no longer be measured' : check.actual,
      pictures: pictures.get(stateName({ entry, state })),
      ...(component === undefined ? {} : { component: { name: component.component, finding: component.cause, code: component.code, alsoOn: component.alsoOn } }),
      ...(leftBecause === null ? {} : { leftBecause }),
    };
  });
  const branchFiles = differences.some(({ component }) => component !== undefined)
    ? { branchFiles: facts.branchFiles.filter(({ status }) => status !== 'D').map(({ path }) => path) } : {};
  return { 'differences.json': `${JSON.stringify({ differences, ...branchFiles }, null, 2)}\n`, ...files };
}

function proposalFor(context: ParityContext, item: WorkItem, block: ParityBlock, botId: string): ParityProposal {
  const { paths } = context.place.loaded;
  const skip = (reason: string): ParityProposal => ({ kind: 'skip', itemId: item.id, reason });
  if (block.notBefore !== null && Date.parse(block.notBefore) > context.clock().getTime()) return skip('design-unavailable');
  // Asked before the claim, because a claim forgets the pull request of the attempt before.
  if (item.pullRequest !== null) {
    if (!context.openPullRequests.ok) return skip('pull-query-failed');
    if (context.openPullRequests.value.some(({ number }) => number === item.pullRequest)) {
      return { kind: 'end', itemId: item.id, ending: endingBeforeRun('previous-fix-open', '') };
    }
  }

  const round = block.rounds + 1;
  const start: ParityStart = {
    kind: 'start',
    itemId: item.id,
    botId,
    requestKey: `${item.id}:${item.attempt + 1}`,
    prompt: `Repair the differences from the design, round ${round} of ${Math.max(round, roundsMax(context))}: ${clipText(item.title, CLIP_LIMITS.title)}`,
    inputs: {},
    item: { kind: item.kind, source: item.source, title: item.title, url: item.url },
  };
  const measured = readEvidence(checkFolder(paths, item.id, block.check), 'measured-0');
  // Also after a kill inside the preparation, which is then made again.
  if (block.startCommit === null || block.branch === null || measured?.commit !== block.startCommit) {
    // The rounds that ended stand on that measurement, so a new one could not be held against them.
    if (block.rounds > 0) throw new ParityStop('evidence-missing', 'the measurement of the start commit');
    return start;
  }

  const at = checkAt(paths, item);
  if (block.rounds === 0) {
    const ending = endingOfStart(needEvidence(at.folder, 'facts'), measured, block.entries);
    if (ending !== null) return { kind: 'end', itemId: item.id, ending };
    // The word a bot would end with, without its run.
    if (openDifferences(measured, measured, block.entries).every(({ leftBecause }) => leftBecause !== null)) {
      return { kind: 'end', itemId: item.id, ending: ended('failed', 'no-change', 'the cause of every difference is unknown') };
    }
  }
  const workCommit = block.best?.commit ?? block.startCommit;
  return { ...start, requestKey: `${item.id}:${workCommit}:${item.attempt + 1}`, inputs: roundInputs(at), workCommit };
}

/**
 * Say what each queued check needs next. A new check gives a start without a
 * `workCommit`. The caller claims the item, prepares it and stores the block
 * with the commit as the claim's `workCommit`. Asked again with the item as it
 * was before the claim, the rule then gives the whole start, or the ending of
 * a check that needs no bot.
 *
 * Every later round starts at the best commit so far. Evidence that cannot be
 * read skips its check and leaves the others alone.
 */
export async function proposeParity(context: ParityContext): Promise<ParityProposal[]> {
  const botId = Object.entries(context.profile.bots).find(([, bot]) => bot.rule === 'parity')?.[0];
  if (botId === undefined || context.profile.design === undefined) return [];
  const proposals: ParityProposal[] = [];
  for (const item of context.items) {
    const { parity } = item;
    if (!item.id.startsWith(PARITY_ITEM) || item.state !== 'queued' || parity === undefined) continue;
    const proposal = await refusable(() => proposalFor(context, item, parity, botId));
    proposals.push(proposal.ok ? proposal.value : { kind: 'skip', itemId: item.id, reason: proposal.reason });
  }
  return proposals;
}

// ───────────────────────────────────────────────────────────────────
// 7. REPORT
// ───────────────────────────────────────────────────────────────────

const NO_REPORT_ONLY: ReportOnlyResult = { findings: [], notChecked: [] };

function readPicture(path: string): Buffer {
  try {
    return readFileSync(path);
  } catch (error: unknown) {
    throw new ParityStop('evidence-unreadable', messageOf(error));
  }
}

const shotOf = (path: string | null | undefined): Picture | null => (path === null || path === undefined ? null : { png: readPicture(path), origin: { x: 0, y: 0 } });

function changedFiles(context: ParityContext, from: string, to: string): string[] {
  return take(context.numstat(from, to)).split('\0').filter((entry) => entry !== '').map((entry) => {
    const path = NUMSTAT_ENTRY.exec(entry)?.[1];
    if (path === undefined) throw new ParityStop('diff-read-failed', entry);
    return path;
  });
}

/** Put the evidence of a check together: the best round, else the last one that has a commit, else no fix at all. */
function reportOf(context: ParityContext, at: CheckAt, end: {
  status: 'published' | 'not-published';
  pullRequest: number | null;
  ci: ParityReportInput['ci'];
  noAfterReason: string;
}): ParityReportInput {
  const { block, folder } = at;
  const facts = needEvidence(folder, 'facts');
  const start = needEvidence(folder, 'measured-0');
  const rounds = roundsOf(at);
  const shown = rounds.find(({ round }) => round === block.best?.round) ?? rounds.filter(({ commit }) => commit !== null).at(-1) ?? null;
  const measured = shown === null ? null : readEvidence(folder, `measured-${shown.round}`);
  const isOwn = ({ entry }: { entry: string }): boolean => block.entries.includes(entry);
  const laterOf = (one: MeasuredEntry): MeasuredEntry | null => measured?.entries.find((now) => isSame(now, one)) ?? null;

  const entries = start.entries.filter(isOwn).flatMap((one): ReportEntry[] => {
    if (!one.result.ok) return [];
    const { design, current } = picturesOf(facts, one);
    const before: Picture = { png: readPicture(current), origin: { x: 0, y: 0 } };
    const now = laterOf(one);
    const after = now?.result.ok ? now.result.value : null;
    return [{
      name: one.entry, state: one.state, before: one.result.value, after,
      pictures: { design: { png: readPicture(design.picture), origin: design.origin }, before, after: after === null ? null : shotOf(now?.picture) },
      reportOnly: { before: one.reportOnly ?? NO_REPORT_ONLY, after: after === null ? null : now?.reportOnly ?? NO_REPORT_ONLY },
    }];
  });
  const refused = start.entries.flatMap((one) => (one.result.ok ? [] : [`${stateName(one)}: ${one.result.reason}`]));
  const names = [...new Set(start.entries.map(({ entry }) => entry))];
  const checked = names.filter((name) => start.entries.every(({ entry, result }) => entry !== name || result.ok));
  const alsoChanged = start.entries.filter((one) => !isOwn(one)).filter((one) => {
    const [old, now] = [shotOf(one.picture), shotOf(laterOf(one)?.picture)];
    return old !== null && now !== null && Buffer.compare(old.png, now.png) !== 0;
  }).map(({ entry }) => entry);
  const use = measured?.components ?? start.components;
  const { identity } = context.place.loaded;
  const pull = context.openPullRequests.ok
    ? context.openPullRequests.value.find(({ headRef, headRepository }) => headRef === block.branch && headRepository?.toLowerCase() === identity) : undefined;

  return {
    title: facts.title,
    designVersion: facts.designVersion,
    startCommit: block.startCommit,
    branchHead: pull?.headSha ?? block.startCommit,
    fix: shown === null || shown.commit === null ? null : {
      status: end.status, commit: shown.commit, pullRequest: end.pullRequest, branch: block.branch,
      diff: end.status === 'published' ? '' : take(context.diff(block.startCommit, shown.commit)),
      changedFiles: changedFiles(context, block.startCommit, shown.commit),
    },
    noAfterReason: shown !== null && shown.reason !== '' ? shown.reason : end.noAfterReason,
    ci: end.ci,
    entriesChecked: checked.length,
    entriesTotal: facts.entriesTotal,
    entries,
    claims: claimsUntil(rounds, shown?.round ?? 0),
    notChecked: [...facts.notChecked, ...refused],
    mapChanges: facts.mapChanges,
    accepted: facts.accepted,
    alsoChanged: [...new Set(alsoChanged)],
    ...(facts.components === undefined || use === undefined ? {} : { components: { ...facts.components, use, startFindings: start.components?.findings ?? [] } }),
  };
}

// ───────────────────────────────────────────────────────────────────
// 8. HANDOVER
// ───────────────────────────────────────────────────────────────────

/** The last line of a comment is `Factory ref: <item id>/<this>`, by which a restart finds what it already posted. */
export function parityRef(check: number, what: 'arrival' | 'result' | 'ci'): string {
  return `${check}/${what}`;
}

/** A line for the map that only lacks the address, and for a component the selector and its source. */
export function mapLine({ name, link, variants }: UnmappedDesign): string {
  const entry = variants === null
    ? { design: link, at: 'app:/path-of-the-screen', theme: 'light' }
    : {
      design: link, root: '[data-part=name]', code: 'path/of/the/component.tsx',
      states: Object.fromEntries(variants.map((variant) => [variant, { at: 'stories:id-of-the-story' }])),
    };
  return `${JSON.stringify(name)}: ${JSON.stringify(entry, null, 2)}`;
}

const taskOf = (item: WorkItem): string => item.id.slice(PARITY_ITEM.length);

const pullLine = (context: ParityContext, item: WorkItem): string[] =>
  (item.pullRequest === null ? [] : [`Pull request: https://github.com/${context.place.loaded.identity}/pull/${item.pullRequest}`]);

interface Handover {
  lines: string[];
  botText: string;
  files: Array<{ name: string; bytes: Uint8Array }>;
}

function textHandover(context: ParityContext, item: WorkItem, folder: string, word: string, reason: string): Handover {
  const isWaiting = Object.hasOwn(WAITING_STEPS, word);
  const unmapped = word === 'unmapped' ? readEvidence(folder, 'unmapped') : null;
  const step = WAITING_STEPS[word] ?? FAILED_STEPS[word] ?? 'The check ended before anything was measured.';
  return {
    lines: [
      `Design parity: not checked (${word})`, '', step, ...pullLine(context, item),
      ...(isWaiting ? [`Then run \`factory.cjs parity ${taskOf(item)}\`, or move the task out of the status and back.`] : []),
    ],
    botText: [reason, ...(unmapped === null ? [] : [mapLine(unmapped)])].filter((text) => text !== '').join('\n\n'),
    files: unmapped?.picture == null ? [] : [{ name: 'design.png', bytes: readPicture(unmapped.picture) }],
  };
}

function pageHandover(context: ParityContext, at: CheckAt, word: string, reason: string, ci: ParityReportInput['ci']): Handover {
  const { item, folder } = at;
  const isPublished = word === 'published' || word === 'partial';
  const report = reportOf(context, at, {
    status: isPublished ? 'published' : 'not-published',
    pullRequest: isPublished ? item.pullRequest : null,
    ci: isPublished ? ci : null,
    noAfterReason: word === 'aligned' || word === 'incomplete' ? 'Nothing that was measured differs, so nothing was changed.' : [word, reason].filter((text) => text !== '').join(': '),
  });
  const lines = ['Design parity', '', PAGE_LINES[word] ?? `No fix was published (${word}). The page shows what was found.`, ...(isPublished ? pullLine(context, item) : [])];
  const page = buildParityPage(report, context.known);
  if (!page.ok) {
    if (page.reason !== 'secret') throw new ParityStop(page.reason, page.detail);
    // The same text can stand in a picture, so none of them goes out either.
    return { lines: [...lines, '', 'The page and the pictures were withheld, because they hold a secret.'], botText: '', files: [] };
  }

  const files: Handover['files'] = [{ name: 'page.html', bytes: Buffer.from(page.value) }];
  try {
    files.push(...buildPictureSheets(report).map(({ name, png }) => ({ name, bytes: png })));
  } catch (error: unknown) {
    // The page shows the same pictures, so an unusual PNG must not hold back the whole handover.
    lines.push(`The picture sheets could not be drawn: ${messageOf(error)}.`);
  }
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  for (const { name, bytes } of files) writeFileSync(join(folder, name), bytes, { mode: STATE_FILE_MODE });
  const part = buildPullRequestPart(report);
  const gaps = word === 'incomplete' ? part.split('\n').filter((line) => line.startsWith('Not checked: ')) : [];
  return { lines, botText: [...(isPublished || reason === '' ? [] : [reason]), ...gaps, part].join('\n\n'), files };
}

/** Post one comment of a check. Text that holds a secret is left out, and the comment says so. */
async function post(context: ParityContext, item: WorkItem, tracker: HandoverTracker, refId: string, lines: readonly string[], botText: string): Promise<void> {
  const at = { itemId: item.id, refId };
  const text = buildTicketComment({ ...at, lines, botText }, context.known);
  const safe = text.ok || text.reason !== 'secret' ? text
    : buildTicketComment({ ...at, lines: [...lines, '', 'The details were withheld, because they hold a secret.'], botText: '' }, context.known);
  take(await tracker.postComment(taskOf(item), take(safe)));
}

/**
 * Tell the task how its check ended: the files first and then the one closing
 * comment, which so stands only when every file is there. Never sets a state or
 * a tag. Safe to repeat, because the tracker looks for each file and comment.
 *
 * @param item - The item after its ending was stored.
 * @param ci - The state of CI on the pull request of the fix.
 * @returns Null when the task is told or has nothing to hear, else why it has to be tried again.
 */
export function tellParityEnding(
  context: ParityContext, item: WorkItem, tracker: HandoverTracker, ci: Exclude<ParityReportInput['ci'], null> = 'pending',
): Promise<Result<null>> {
  return refusable(async () => {
    const { lastEnding, parity } = item;
    if (parity === undefined) throw new ParityStop('check-not-started', item.id);
    if (lastEnding === null || SILENT_WORDS.includes(lastEnding.word)) return null;
    const { word, reason } = lastEnding;
    const { paths } = context.place.loaded;
    const folder = checkFolder(paths, item.id, parity.check);
    // A check can also end before its start commit was measured, by a word this module does not know.
    // One killed right after that measurement holds it without the start commit, and the page needs both.
    const isPrepared = parity.startCommit !== null && readEvidence(folder, 'measured-0') !== null;
    const isText = Object.hasOwn(WAITING_STEPS, word) || Object.hasOwn(FAILED_STEPS, word) || !isPrepared;
    const { lines, botText, files } = isText ? textHandover(context, item, folder, word, reason) : pageHandover(context, checkAt(paths, item), word, reason, ci);
    const named = files.map(({ name, bytes }) => ({ name: `${item.id}-${parity.check}-${name}`, bytes }));
    for (const file of named) take(await tracker.attachFile(taskOf(item), file));
    const list = named.length === 0 ? [] : ['', `Files: ${named.map(({ name }) => name).join(', ')}`];
    await post(context, item, tracker, parityRef(parity.check, 'result'), [...lines, ...list], botText);
    return null;
  });
}

/** Tell the task once that CI failed on the pull request of its fix, after the closing comment said something else. */
export function tellParityCi(context: ParityContext, item: WorkItem, tracker: HandoverTracker): Promise<Result<null>> {
  return refusable(async () => {
    if (item.parity === undefined) throw new ParityStop('check-not-started', item.id);
    await post(context, item, tracker, parityRef(item.parity.check, 'ci'), ['Design parity: CI failed on the pull request of the fix.', ...pullLine(context, item)], '');
    return null;
  });
}
