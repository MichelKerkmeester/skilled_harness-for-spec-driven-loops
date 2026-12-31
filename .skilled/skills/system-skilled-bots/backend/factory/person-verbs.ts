// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Person Verbs
// ───────────────────────────────────────────────────────────────────
//
// What a person does with a factory from a terminal: keep it running, approve
// a bot or the committed settings, answer a question, look at its state, open
// the terminal app on it and hold a branch against its design.
// The factory has a bots state root of its own, so every call here names that
// root and never the one the person's own bots use.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';

import { botsFolder } from '../lib/bots-folder.cjs';
import { resolveActor } from '../lib/actor.js';
import { answerItem } from '../lib/answer.js';
import { agentsDigest, approvalKeyOf, approveDefinition, configDigest, digestOf, driftedFiles, readApproval, referencePin } from '../lib/approval.js';
import { BRANCH_NAME_PATTERN, definitionPath, parseDefinition } from '../lib/definition.js';
import { collectAllKnownSecrets } from '../lib/dispatch.js';
import { sweepRunTokens } from '../lib/github-app.js';
import { defaultSeams, jobCheckout } from '../lib/installer.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { asksSeveral, isFatigueQuestion, itemKind, listNeedsYouItems, questionsOf, readNeedsYouItem } from '../lib/needs-you.js';
import { processStopping } from '../lib/process-stop.js';
import { configRelativePath, parseRepoConfig } from '../lib/repo-config.js';
import { gitPins } from '../lib/pull-request.js';
import { queueFolders, reasonFile } from '../lib/request-queue.js';
import { liveRunFiles } from '../lib/run-control.js';
import { listSecrets, resolveSecret } from '../lib/secrets.js';
import { DEFAULT_SKILLED_TREE } from '../lib/skill-proposal.js';
import { isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from '../lib/state-root.js';
import { captureCommit } from './capture.js';
import { installPackages, readBranch } from './clone-prep.js';
import { checkCloneState, gitEnv, readCommit } from './commit-build.js';
import { checkComponentUse, componentChecksOnly, rootWriters } from './component-use.js';
import { freezeDesign, variantNames } from './design-figma.js';
import {
  approvedComponents, componentChanges, DESIGN_MAP_FILE, designInstances, designMapChanges, designNode, parseDesignMap, parseFigmaLink, uncheckedVariants,
} from './design-map.js';
import { acquireFactoryLock, itemFile, readFactoryJson } from './factory-state.js';
import { checkRequestFolder, holdReason, readItems, runCycle } from './feeder.js';
import { createGithubClient } from './github-client.js';
import { factoryRunEnv } from './host-check.js';
import { readDesignFrame, reportOnlyChecks } from './parity-compare.js';
import { buildParityPage } from './parity-report.js';
import {
  loadProfile, profileApprovalFile, profileApproved, profileLines, readCommittedProfile, readProfileApproval, refuseFileSecrets, settingLines,
} from './profile.js';
import { parseWorkItem } from './records.js';
import { checkFolder } from './rules/parity.js';
import { hasOwnRules, parseStandardsState } from './rules/standards.js';
import { createClickupTracker } from './tracker-clickup.js';

import type { SpawnSyncReturns } from 'node:child_process';

import type { AnswerResult } from '../lib/answer.js';
import type { DefinitionApproval } from '../lib/approval.js';
import type { ParkedAnswer } from '../lib/needs-you.js';
import type { Result } from '../lib/repo-config.js';
import type { Shot, ShotRequest } from './capture.js';
import type { BranchState } from './clone-prep.js';
import type { WorkPlace } from './commit-build.js';
import type { ComponentUse, MeasuredState } from './component-use.js';
import type { DesignFile, DesignPicture } from './design-figma.js';
import type { BranchFile, DesignEntry, DesignMap, DesignState } from './design-map.js';
import type { FactoryPaths } from './factory-state.js';
import type { CycleEnd, FeederInput, Heartbeat, Hold } from './feeder.js';
import type { Box, Colour, MeasuredPage, ReportOnlyInput, ReportOnlyResult } from './parity-compare.js';
import type { ParityReportInput, ReportEntry } from './parity-report.js';
import type { LoadedProfile, ProfileApproval } from './profile.js';
import type { PublishVault } from './publisher.js';
import type { WorkItem } from './records.js';
import type { MeasuredEntry, Measurement } from './rules/parity.js';
import type { StandardsEntry } from './rules/standards.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What every verb of a person reads. The fields after `env` are for tests. */
export type PersonInput = Pick<FeederInput, 'checkout' | 'env' | 'clock' | 'skilledTree' | 'installer'>;

/** A cycle that repeats. */
export interface LoopInput extends FeederInput {
  /** Hears how each cycle ended, except the last one, which is the answer. */
  report?: (end: Result<CycleEnd>) => void;
  /** Waits between two cycles. For tests. */
  pause?: (milliseconds: number) => Promise<void>;
}

export interface ApproveProfileInput extends PersonInput {
  /** Shows a text and gives the typed line. The terminal of this process when absent. */
  ask?: (text: string) => Promise<string>;
}

export interface ApproveInput extends ApproveProfileInput {
  botId: string;
}

export interface AnswerQuestionInput extends PersonInput {
  itemId: string;
  /** The words of one answer. Left out when `answers` is given. */
  text?: string;
  /** The whole set of answers to a batch, one entry per question. */
  answers?: ParkedAnswer[];
}

/** The rule files of the standards bot. */
export interface RuleFilesStatus {
  /** What does not read, so the list below may lack something. */
  problems: string[];
  /** Each rule file with its last check, null when it was never checked. */
  files: Array<{ ruleFile: string; entry: StandardsEntry | null }>;
}

/** What a person needs to see of a factory. */
export interface FactoryStatus {
  heartbeat: Heartbeat | null;
  /** Why the heartbeat counts as stopped, or null while it is fresh. */
  stale: string | null;
  hold: Hold | null;
  /** The items that are not done and did not fail. */
  items: WorkItem[];
  /** Null in a factory without a standards bot. */
  standards: RuleFilesStatus | null;
  /** The requests that were put away because no item names them. */
  unknownRequests: string[];
}

/** One look at a branch. The fields after `branch` are for tests. */
export interface MeasureParityInput extends PersonInput {
  /** The name of a map entry, a Figma link that an entry has, or `components` for component use on every entry, also where an entry has that name. */
  target: string;
  branch: string;
  vault?: PublishVault;
  githubApiBase?: string;
  figmaApiBase?: string;
  fetchUrl?: string;
  capture?: typeof captureCommit;
}

/** A request for the check of one task. The fields after `taskId` are for tests. */
export interface AskParityInput extends PersonInput {
  taskId: string;
  vault?: PublishVault;
  clickupApiBase?: string;
}

/** A check that the next cycle takes up. */
export interface AskedCheck {
  itemId: string;
  /** Why no cycle may come by itself, or null while the feeder runs. */
  stale: string | null;
}

/** The page a look at a branch wrote. */
export interface ParityPage {
  /** Its path in the state folder. */
  page: string;
  entriesChecked: number;
  entriesTotal: number;
}

/** What one measurement of a commit needs. */
export interface MeasureDesignInput {
  place: Omit<WorkPlace, 'workFolder'>;
  commit: string;
  /** The folder whose `node_modules` the commit runs with, or null when it needs none. */
  packages: string | null;
  map: DesignMap;
  /** The frozen design of every entry of the map. */
  files: readonly DesignFile[];
  /** The entries to judge. Components they show are measured beside them, to tell the cause of a fault. */
  names: readonly string[];
  /** The entries of `names` whose visible focus and overflow at other widths are measured too, all of them when absent. It takes some seconds a page. */
  reportOnlyNames?: readonly string[];
  /** Belongs to this measurement alone. */
  folder: string;
  capture?: typeof captureCommit;
}

/** After these a next cycle in the same process can only end the same way. */
const LOOP_ENDS: ReadonlySet<string> = new Set(['inside-bot-run', 'inside-ai-session', 'claim-stuck']);

const MAX_PAUSE_MS = 30 * 60_000;
const BEAT_MS = 30_000;
const STALE_INTERVALS = 3;
const CLOSED_STATES: ReadonlySet<WorkItem['state']> = new Set(['done', 'failed']);
const UNKNOWN_REQUEST = 'factory-unknown-request';
const SETTINGS_FILE = 'bots/factory.json';
const SKILLS_FOLDER = '.skilled/skills/';
const RULES_HUB = `${SKILLS_FOLDER}sk-code/`;

const ALL_COMPONENTS = 'components';
/** The evidence folder of the looks a person takes. The id of an item always has a kind before it. */
const LOCAL_CHECKS = 'local';
const GIT_TIMEOUT_MS = 600_000;
const OUTPUT_MAX = 256 * 1024 * 1024;
const NO_REPORT_ONLY: ReportOnlyResult = { findings: [], notChecked: [] };
/** Stands for a shot without these measurements. Empty lists would read as a page that passed. */
const UNMEASURED: Pick<ReportOnlyInput, 'focus' | 'widths'> = { focus: null, widths: [{ width: 320, scrollWidth: null }, { width: 1920, scrollWidth: null }] };

// Text of a repository or a tracker could move the cursor or hide a part of itself with these.
const HIDDEN_CHARACTERS = /(?![\n\t])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

const printable = (text: string): string => text.replace(HIDDEN_CHARACTERS, (sign) => `\\u${(sign.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`);

function refusal(reason: string, detail: string): Extract<Result<never>, { ok: false }> {
  return { ok: false, reason, detail };
}

const HOST_VAULT: PublishVault = { list: listSecrets, read: resolveSecret, known: collectAllKnownSecrets };

const nowOf = (input: PersonInput): Date => (input.clock ?? (() => new Date()))();

// ───────────────────────────────────────────────────────────────────
// 2. RUN
// ───────────────────────────────────────────────────────────────────

/**
 * Turn Ctrl-C into SIGTERM. The runner ends the child of a run on that signal
 * only, so a bot would otherwise work on without its feeder.
 *
 * @returns Takes the listener off again.
 */
export function passOnInterrupt(): () => void {
  const listener = (): void => {
    process.kill(process.pid, 'SIGTERM');
  };
  process.on('SIGINT', listener);
  return () => process.removeListener('SIGINT', listener);
}

/**
 * How long to wait before the next cycle: the interval of the profile, doubled
 * for each failing cycle in a row up to half an hour.
 */
export function pauseAfter(failures: number, pollSeconds: number): number {
  const interval = pollSeconds * 1000;
  return Math.max(interval, Math.min(interval * 2 ** failures, MAX_PAUSE_MS));
}

/** Show that the loop lives while it waits. A cycle that another process runs writes its own beat. */
function beatWhileIdle(paths: FactoryPaths, clock: () => Date): void {
  const read = readFactoryJson(paths.heartbeat);
  const beat = read.ok ? (read.value as Heartbeat | null) : null;
  if (beat?.step === 'idle') writeStateFile(paths.heartbeat, { ...beat, time: clock().toISOString() });
}

/**
 * Repeat the cycle on the interval of the profile until the process is stopped.
 *
 * @returns Why the loop ended by itself: the profile does not load, this place
 *   may never run a cycle, or a claim that only a new process can free.
 */
export async function runLoop(input: LoopInput): Promise<Result<CycleEnd>> {
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { profile, paths } = loaded.value;
  const clock = input.clock ?? (() => new Date());
  const release = passOnInterrupt();
  try {
    for (let failures = 0; ;) {
      const end = await runCycle(input);
      // A run caught the signal, and the process ends as soon as that run is closed.
      if (processStopping() !== null || (!end.ok && LOOP_ENDS.has(end.reason))) return end;
      input.report?.(end);
      failures = end.ok ? 0 : failures + 1;
      const isOwn = end.ok || end.reason !== 'locked';
      const beat = setInterval(() => { if (isOwn) beatWhileIdle(paths, clock); }, BEAT_MS);
      try {
        await (input.pause ?? sleep)(pauseAfter(failures, profile.pollSeconds));
      } finally {
        clearInterval(beat);
      }
    }
  } finally {
    release();
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. APPROVE
// ───────────────────────────────────────────────────────────────────

/** Everything an approval pins, as the files are now. */
interface ApprovalView {
  definition: string;
  definitionDigest: string;
  references: string[];
  key: string;
}

function viewDefinition(loaded: LoadedProfile, skilledTree: string, botId: string): Result<ApprovalView> {
  const { clone } = loaded.profile;
  const path = definitionPath(clone, botId);
  let bytes: Buffer;
  try {
    bytes = readFileSync(path);
  } catch {
    return refusal('definition-missing', path);
  }
  const definition = bytes.toString('utf8');
  const parsed = parseDefinition(definition);
  if (!parsed.ok) return refusal('definition-invalid', `${path}: ${parsed.reason} ${parsed.detail ?? ''}`.trimEnd());
  const { skillReferences: references } = parsed.value;
  const definitionDigest = digestOf(bytes);
  const key = approvalKeyOf({
    schemaVersion: 1, botId, definitionDigest, configDigest: configDigest(clone), agentsDigest: agentsDigest(clone, botId),
    skillReferenceDigests: Object.fromEntries(references.map((ref) => [ref, referencePin(skilledTree, ref)])),
    approvedAt: '', approvedBy: 'enable',
  });
  return { ok: true, value: { definition, definitionDigest, references, key } };
}

/** The open questions of a bot. Each one ends when the approval its run had is replaced by another. */
function openQuestions(loaded: LoadedProfile, botId: string, now: Date): Result<string[]> {
  const listed = listNeedsYouItems(loaded.paths.botsState, loaded.identity, now, loaded.profile.clone);
  if (listed.listError !== null || listed.unreadable.length > 0) {
    return refusal('questions-unreadable', listed.listError ?? listed.unreadable.join(', '));
  }
  return {
    ok: true,
    value: listed.items
      .filter(({ item, state }) => state === 'open' && item.botId === botId && itemKind(item) === 'decision' && !isFatigueQuestion(item.question))
      .map(({ item }) => `${item.id}: ${item.questions === undefined ? item.question : questionsOf(item).map((question) => question.text).join(' ')}`),
  };
}

/** The other two files an approval pins, with their text, because a changed name alone shows nothing. */
function pinnedTexts(clone: string, botId: string): string[] {
  return [configRelativePath(clone), join(botsFolder(clone), botId, 'AGENTS.md')].flatMap((path) => {
    const file = join(clone, path);
    if (!existsSync(file)) return [];
    try {
      return [`--- ${path}`, readFileSync(file, 'utf8').trimEnd()];
    } catch {
      return [`--- ${path} does not read`];
    }
  });
}

/** The typed line, or an empty one when the person closed the input. */
function askTerminal(text: string): Promise<string> {
  // On stderr, so stdout holds the answer of the verb alone.
  const lines = createInterface({ input: process.stdin, output: process.stderr });
  // Only the last line is the prompt, because a correction while typing prints the prompt again.
  const start = text.lastIndexOf('\n') + 1;
  process.stderr.write(text.slice(0, start));
  return new Promise<string>((settle) => {
    lines.once('close', () => settle(''));
    lines.question(text.slice(start), settle);
  }).finally(() => lines.close());
}

/** Whether a person can answer: through the caller's own question or at the terminal of this process. */
const canAsk = ({ ask }: ApproveProfileInput): boolean => ask !== undefined || (process.stdin.isTTY && process.stderr.isTTY);

/**
 * Show a bot's definition with what changed since its last approval and record
 * a new approval after a typed `yes`.
 *
 * @returns The approval, or a refusal that wrote nothing: `bot-unknown`,
 *   `clone-missing`, `definition-missing`, `definition-invalid`,
 *   `questions-unreadable`, `approval-needs-terminal`, `approval-declined` or
 *   `definition-changed` when a file changed while the person was reading.
 */
export async function approveBot(input: ApproveInput): Promise<Result<DefinitionApproval>> {
  const { botId, skilledTree = DEFAULT_SKILLED_TREE } = input;
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { profile, paths, identity } = loaded.value;
  if (!Object.hasOwn(profile.bots, botId)) return refusal('bot-unknown', `the profile names ${Object.keys(profile.bots).join(', ')}`);
  if (!existsSync(profile.clone)) return refusal('clone-missing', profile.clone);
  const view = viewDefinition(loaded.value, skilledTree, botId);
  if (!view.ok) return view;
  if (!canAsk(input)) return refusal('approval-needs-terminal', 'a person reads the definition and types yes');

  const { definition, definitionDigest, references, key } = view.value;
  const target = { stateRoot: paths.botsState, identity, checkoutRoot: profile.clone, skilledTree, botId, definitionDigest };
  const before = readApproval(paths.botsState, identity, botId);
  const isChanged = before === null || approvalKeyOf(before) !== key;
  const questions = isChanged ? openQuestions(loaded.value, botId, nowOf(input)) : { ok: true as const, value: [] };
  if (!questions.ok) return questions;
  const changed = driftedFiles({ ...target, listedReferences: references });
  const list = (lines: readonly string[]): string[] => lines.map((line) => `  ${line}`);
  const shown = [
    `--- ${definitionPath(profile.clone, botId)}`,
    definition.trimEnd(),
    ...pinnedTexts(profile.clone, botId),
    ...(references.length === 0 ? [] : ['--- skill references', ...list(references)]),
    '',
    ...(before === null ? ['No approval is recorded yet.'] : [`Changed since the approval of ${before.approvedAt}:`, ...list(changed.length === 0 ? ['nothing'] : changed)]),
    ...(questions.value.length === 0 ? [] : ['This withdraws an open question, and its item fails:', ...list(questions.value)]),
  ].join('\n');
  const typed = await (input.ask ?? askTerminal)(`${printable(shown)}\n\nType yes to approve ${botId}: `);
  if (typed.trim() !== 'yes') return refusal('approval-declined', 'nothing was recorded');

  // A bot can write the clone, so what was shown has to be what gets approved.
  const now = viewDefinition(loaded.value, skilledTree, botId);
  if (!now.ok || now.value.key !== key) return refusal('definition-changed', 'a file changed while it was shown, so nothing was recorded');
  return { ok: true, value: approveDefinition({ ...target, by: 'enable', now: nowOf(input), skillReferences: references }) };
}

/**
 * Show what changed in the committed settings since their last approval, or
 * all of them the first time, and record an approval after a typed `yes`.
 *
 * @returns The approval, or a refusal that wrote nothing: one of `loadProfile`,
 *   `profile-missing` when the clone's commit holds no settings file,
 *   `approval-needs-terminal`, `actor-unknown`, `approval-declined` or
 *   `profile-changed` when the commit changed while the person was reading.
 */
export async function approveProfile(input: ApproveProfileInput): Promise<Result<ProfileApproval>> {
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { paths, identity } = loaded.value;
  const committed = readCommittedProfile(paths, identity, input.env);
  if (!committed.ok) return committed;
  const text = committed.value;
  if (text === null) return refusal('profile-missing', `${SETTINGS_FILE} is not in the HEAD commit of ${paths.clone}`);
  if (!canAsk(input)) return refusal('approval-needs-terminal', 'a person reads the settings and types yes');
  const actor = resolveActor({ env: input.env, scheduled: false });
  if (!actor.ok) return actor;
  if (actor.value === null) return refusal('actor-unknown', 'this host gives no name for the person');

  const changed = refusal('profile-changed', `${SETTINGS_FILE} changed while it was shown, so nothing was recorded`);
  // From the same text as the digest, so what is shown is what gets approved.
  const now = settingLines(text, paths.clone);
  if (now === null) return changed;
  const last = readProfileApproval(paths);
  const before = last === null ? null : settingLines(last.text, paths.clone);
  const changes = before === null ? [] : [
    ...before.filter((line) => !now.includes(line)).map((line) => `- ${line}`),
    ...now.filter((line) => !before.includes(line)).map((line) => `+ ${line}`),
  ];
  const shown = last === null || before === null
    ? [`--- ${SETTINGS_FILE}`, ...now, '', 'No approval to compare with is recorded.']
    : [`Changed in ${SETTINGS_FILE} since the approval of ${last.approvedAt}:`, ...(changes.length === 0 ? ['  nothing'] : changes)];
  const typed = await (input.ask ?? askTerminal)(`${printable(shown.join('\n'))}\n\nType yes to approve ${SETTINGS_FILE}: `);
  if (typed.trim() !== 'yes') return refusal('approval-declined', 'nothing was recorded');

  // The feeder can move the clone to a newer commit while the person reads.
  const reread = readCommittedProfile(paths, identity, input.env);
  if (!reread.ok || reread.value !== text) return changed;
  const approval: ProfileApproval = {
    version: 1, digest: digestOf(Buffer.from(text)), approvedAt: nowOf(input).toISOString(), approvedBy: actor.value, text,
  };
  writeStateFile(profileApprovalFile(paths), approval);
  return { ok: true, value: approval };
}

// ───────────────────────────────────────────────────────────────────
// 4. ANSWER
// ───────────────────────────────────────────────────────────────────

// The publisher reads the first word in the same way, so what passes here means the same there.
const firstWord = (text: string): string => text.trim().split(/[\s:,.!]/, 1)[0];

/**
 * Store a person's answer to the open question of a work item and queue the
 * run that goes on with it. The next cycle starts that run.
 *
 * @returns The queued request, or `item-unknown`, `item-unreadable`,
 *   `no-open-question`, `batch-needs-answers`, `answers-need-batch`,
 *   `answer-word-unknown`, `actor-unknown` or a refusal of
 *   `answerItem`, such as `item-expired`.
 */
export function answerQuestion(input: AnswerQuestionInput): Result<AnswerResult> {
  const { itemId, text, answers, skilledTree = DEFAULT_SKILLED_TREE } = input;
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { profile, paths, identity } = loaded.value;
  if (!isSafeSegment(itemId)) return refusal('item-unknown', itemId);
  const file = itemFile(paths, itemId);
  const read = readFactoryJson(file);
  if (!read.ok && read.reason === 'missing') return refusal('item-unknown', itemId);
  const item = read.ok ? parseWorkItem(read.value) : read;
  if (!item.ok) return refusal('item-unreadable', file);
  const { state, claim, questionId } = item.value;
  if (state !== 'waiting' || claim === null || questionId === null) return refusal('no-open-question', `${itemId} is ${state}`);

  const question = readNeedsYouItem(paths.botsState, identity, questionId);
  if (!question.ok) return refusal('questions-unreadable', questionId);
  // The two answer forms stay apart. A wrong form is refused before any word is judged.
  const isBatch = asksSeveral(question.value);
  if (isBatch && answers === undefined) return refusal('batch-needs-answers', 'answer this question with --answers');
  if (!isBatch && answers !== undefined) return refusal('answers-need-batch', 'answer this question with one text');
  if (answers !== undefined) {
    for (const entry of answers) {
      const asked = question.value.questions?.find((candidate) => candidate.id === entry.questionId);
      if (asked?.options === undefined || asked.options === null || asked.options.length === 0) continue;
      const words = asked.options.map((option) => firstWord(option.label));
      // A pick passes by itself. Typed words pass when they start with the first word of an option.
      if ((entry.selected ?? []).length === 0 && !words.includes(firstWord(entry.text ?? ''))) {
        return refusal('answer-word-unknown', `${asked.id}: start with one of: ${words.join(', ')}`);
      }
    }
  } else {
    const words = (question.value.options ?? []).map(firstWord);
    // Another word would be stored as an answer and end the ticket without a build.
    if (words.length > 0 && !words.includes(firstWord(text ?? ''))) return refusal('answer-word-unknown', `start with one of: ${words.join(', ')}`);
  }
  const actor = resolveActor({ env: input.env, scheduled: false });
  if (!actor.ok) return actor;
  // An approval without a name counts for nothing when the work is published.
  if (actor.value === null) return refusal('actor-unknown', 'this host gives no name for the person');

  return answerItem({
    checkoutRoot: profile.clone, skilledTree, itemId: questionId,
    ...(answers === undefined ? { text: text ?? '' } : { answers }),
    actor: actor.value, surface: 'terminal', env: factoryRunEnv(loaded.value, input.env), now: nowOf(input),
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. STATUS
// ───────────────────────────────────────────────────────────────────

/** Why the feeder counts as stopped. It beats every half minute, also with a shorter interval in the profile. */
function staleReason(heartbeat: Heartbeat | null, pollSeconds: number, now: Date): string | null {
  if (heartbeat === null) return 'no cycle has run yet';
  const age = now.getTime() - Date.parse(heartbeat.time);
  const limit = STALE_INTERVALS * Math.max(pollSeconds * 1000, BEAT_MS);
  // A time that does not read gives no number, which may not count as fresh.
  return age <= limit ? null : `the last beat was at ${heartbeat.time}, and more than ${limit / 1000} seconds is too old`;
}

function unknownRequests({ paths, identity }: LoadedProfile): string[] {
  const folders = queueFolders(paths.botsState, identity);
  if (!existsSync(folders.quarantine)) return [];
  return readdirSync(folders.quarantine).filter((name) => {
    const reason = readFactoryJson(reasonFile(folders, name));
    return reason.ok && (reason.value as { reason?: unknown } | null)?.reason === UNKNOWN_REQUEST;
  });
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * The rule files that take their turn, in the order of the standards rule, or
 * null when the declarations do not read. The names come from the working
 * files, which is enough to show them. The rule itself reads the commit.
 *
 * @param hasRuleChanges - Whether the files that govern Skilled itself count too.
 */
function declaredRuleFiles(clone: string, hasRuleChanges: boolean): string[] | null {
  type Row = { file?: unknown; hubRepo?: unknown } | null;
  type Mode = { packetKind?: unknown; packet?: unknown; quality?: { checklists?: unknown } } | null;
  const listIn = <T>(path: string, key: string): T[] | null => {
    const file = join(clone, RULES_HUB, path);
    // A bot can leave a pipe in its place, and a read of one waits for good.
    if (!isFile(file)) return null;
    const read = readFactoryJson(file);
    const list = read.ok ? (read.value as Record<string, unknown> | null)?.[key] : null;
    return Array.isArray(list) ? list as T[] : null;
  };
  const modes = listIn<Mode>('mode-registry.json', 'modes');
  const defaults = listIn<Row>('sk-code-quality/assets/quality-defaults.json', 'checklists');
  if (modes === null || defaults === null) return null;
  const rows = modes.flatMap((mode) => (Array.isArray(mode?.quality?.checklists) ? mode.quality.checklists as Row[] : []));
  const workflows = hasRuleChanges ? modes.filter((mode) => mode?.packetKind === 'workflow') : [];
  const seats = defaults.filter((row) => hasRuleChanges || row?.hubRepo !== true);
  if (![...rows, ...seats].every((row) => typeof row?.file === 'string')) return null;
  return [...new Set([
    ...rows.map((row) => `${RULES_HUB}${row?.file}`),
    ...workflows.map((mode) => `${RULES_HUB}${mode?.packet}/SKILL.md`),
    ...seats.map((row) => `${SKILLS_FOLDER}${String(row?.file).replace(/^hub:/, '')}`),
  ])];
}

function readRuleFiles({ profile, paths }: LoadedProfile): RuleFilesStatus | null {
  const bot = Object.values(profile.bots).find(({ rule }) => rule === 'standards');
  if (bot === undefined) return null;
  const declared = declaredRuleFiles(profile.clone, hasOwnRules({ repository: profile.clone, ruleChanges: bot.ruleChanges === true }));
  const read = readFactoryJson(paths.standards);
  const isAbsent = !read.ok && read.reason === 'missing';
  const state = parseStandardsState(read.ok ? read.value : isAbsent ? { version: 1, rules: {} } : null);
  const checks = state.ok ? state.value.rules : {};
  return {
    problems: [
      ...(declared === null ? ['registry-unreadable: the names of files that were never checked are missing'] : []),
      ...(state.ok ? [] : [`${state.reason}: ${state.detail}`]),
    ],
    // Without its state a file would be called never checked although it was.
    files: !state.ok ? [] : [...new Set([...(declared ?? []), ...Object.keys(checks)])]
      .map((ruleFile) => ({ ruleFile, entry: Object.hasOwn(checks, ruleFile) ? checks[ruleFile] : null })),
  };
}

function readHeartbeat(paths: FactoryPaths): Heartbeat | null {
  const read = readFactoryJson(paths.heartbeat);
  const beat = read.ok ? (read.value as Partial<Heartbeat> | null) : null;
  return typeof beat?.time === 'string' ? (beat as Heartbeat) : null;
}

/** Read what a factory is doing. Writes nothing and takes no lock, so it works beside a running feeder. */
export function readStatus(input: PersonInput): Result<FactoryStatus> {
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { paths, profile } = loaded.value;
  const now = nowOf(input);
  const heartbeat = readHeartbeat(paths);
  const items = readItems(paths);
  return {
    ok: true,
    value: {
      heartbeat,
      stale: staleReason(heartbeat, profile.pollSeconds, now),
      hold: holdReason(loaded.value, now),
      // The hold names an item that does not read.
      items: items.ok ? items.value.filter(({ state }) => !CLOSED_STATES.has(state)) : [],
      standards: readRuleFiles(loaded.value),
      unknownRequests: unknownRequests(loaded.value),
    },
  };
}

function itemLine({ id, state, attempt, title, claim, questionId, pullRequest, lastEnding }: WorkItem): string {
  return [
    `${id} ${state}, attempt ${attempt}: ${title}`,
    ...(claim !== null && state === 'waiting' ? [`question ${questionId ?? 'missing'}`] : []),
    ...(pullRequest === null ? [] : [`pull request ${pullRequest}`]),
    ...(lastEnding === null ? [] : [`last ending ${lastEnding.word}${lastEnding.tracker === 'pending' ? ', not yet on the tracker' : ''}`]),
  ].join(' | ');
}

function ruleFileLines({ problems, files }: RuleFilesStatus): string[] {
  return [
    ...problems.map((problem) => `rule files: ${problem}`),
    ...(files.length === 0 ? [] : [`rule files: ${files.length}`]),
    ...files.flatMap(({ ruleFile, entry }) => (entry === null ? [`  ${ruleFile}: never checked`] : [
      `  ${ruleFile}: checked ${entry.at}, result ${entry.word}, looked at ${entry.looked} of ${entry.governed} governed files`,
      ...entry.pending.map(({ verdict, title }) => `    ${verdict === 'code-drift' ? 'not fixed' : `held back: ${verdict}`}: ${title}`),
    ])),
  ];
}

/** The status in lines for a person. */
export function statusLines(status: FactoryStatus): string[] {
  const { heartbeat, hold, items, standards, unknownRequests: unknown } = status;
  return [
    heartbeat === null ? 'heartbeat: none' : `heartbeat: ${heartbeat.time}, cycle ${heartbeat.cycle}, step ${heartbeat.step}`,
    `hold: ${hold === null ? 'none' : `${hold.word}: ${hold.detail}`}`,
    `open items: ${items.length}`,
    ...items.map((item) => `  ${itemLine(item)}`),
    ...(standards === null ? [] : ruleFileLines(standards)),
    ...(heartbeat?.skips ?? []).map(({ itemId, reason }) => `skipped: ${itemId ?? 'factory'}: ${reason}`),
    ...unknown.map((name) => `put away: ${name}: ${UNKNOWN_REQUEST}`),
  ].map((line) => printable(line).replaceAll('\n', ' '));
}

// ───────────────────────────────────────────────────────────────────
// 6. TERMINAL APP
// ───────────────────────────────────────────────────────────────────

/** Whether the config of the clone would send the app to another state root. */
function checkStateRoot(clone: string): Result<null> {
  const file = join(clone, configRelativePath(clone));
  const read = readFactoryJson(file);
  if (!read.ok && read.reason === 'missing') return { ok: true, value: null };
  const config = read.ok ? parseRepoConfig(read.value) : read;
  if (!config.ok) return refusal('clone-state-root-set', `${file} does not read`);
  return config.value.stateRoot === null ? { ok: true, value: null } : refusal('clone-state-root-set', `stateRoot in ${file}`);
}

function realPath(path: string): string | null {
  try {
    return realpathSync.native(path);
  } catch {
    return null;
  }
}

/** The label of a hub job on the clone, or null. A job file that does not read counts as one. */
function jobOnClone(clone: string, installer: PersonInput['installer']): string | null {
  const { agentsDir, plutil } = { ...defaultSeams(), ...installer };
  const real = realPath(clone);
  const labels = (existsSync(agentsDir) ? readdirSync(agentsDir) : [])
    .filter((name) => name.startsWith(LABEL_PREFIX) && name.endsWith('.plist'))
    .map((name) => name.slice(0, -'.plist'.length));
  return labels.find((label) => {
    const checkout = jobCheckout(label, installer);
    if (checkout !== null) return realPath(checkout) === real;
    // A daemon job names no checkout and gives the same null.
    return plutil(['-convert', 'json', '-o', '-', join(agentsDir, `${label}.plist`)]).status !== 0;
  }) ?? null;
}

/**
 * Open the terminal app of the bots runtime on the factory's own bots. Takes no
 * lock and starts no bot, so it works while the feeder runs.
 *
 * @returns The exit status of the app, or the first thing that is missing or
 *   would make the commands behind the app read another state root.
 */
export function openApp(input: PersonInput): Result<number> {
  const { env, skilledTree = DEFAULT_SKILLED_TREE } = input;
  const loaded = loadProfile(input.checkout, env);
  if (!loaded.ok) return loaded;
  const { clone } = loaded.value.profile;
  const { botsState } = loaded.value.paths;
  const program = join(skilledTree, '.skilled', 'bin', 'bots.cjs');
  for (const [reason, path] of [['runtime-tree-missing', program], ['clone-missing', clone], ['bots-state-missing', botsState]]) {
    if (!existsSync(path)) return refusal(reason, path);
  }
  const root = checkStateRoot(clone);
  if (!root.ok) return root;
  const job = jobOnClone(clone, input.installer);
  if (job !== null) return refusal('clone-job-installed', job);

  const run = spawnSync(process.execPath, [program, 'ui', '--repo', clone, '--skilled-tree', skilledTree], {
    env: factoryRunEnv(loaded.value, env), stdio: 'inherit',
  });
  if (run.error !== undefined) return refusal('ui-failed', run.error.message);
  return { ok: true, value: run.status ?? 128 + (run.signal === null ? 0 : constants.signals[run.signal]) };
}

// ───────────────────────────────────────────────────────────────────
// 7. DESIGN MEASUREMENT
// ───────────────────────────────────────────────────────────────────

/** One state to picture, at one width of the window. */
interface PlannedState {
  entry: DesignEntry;
  state: DesignState;
  /** The frame in the design. */
  frame: Result<Box>;
  viewport: number;
}

function frameOf(files: readonly DesignFile[], entry: DesignEntry, variant: string | null): Result<Box> {
  const frame = readDesignFrame(designNode(files, entry, variant), {});
  if (!frame.ok) return frame;
  const box = frame.value.layers[0]?.box;
  return box === undefined ? refusal('design-unreadable', entry.name) : { ok: true, value: box };
}

const pixels = (length: number): number => Math.max(1, Math.round(length));

/**
 * Settle the width each state is measured at. A page has the width of its frame.
 * A component has the width of a page that shows it, because its own frame is
 * only as wide as itself and would break its text.
 */
function planStates(input: MeasureDesignInput): { checked: PlannedState[]; references: PlannedState[] } {
  const { map, files, names } = input;
  const approved = approvedComponents(map, files);
  const shownIn = (entry: DesignEntry, variant: string | null) =>
    designInstances(approved, files, entry, variant).flatMap(({ component, variant: shown }) => (component === null ? [] : [{ component, variant: shown }]));
  const pages = map.entries.filter(({ kind }) => kind === 'frame').sort((one, other) => Number(names.includes(other.name)) - Number(names.includes(one.name)));

  const plan = (entry: DesignEntry, state: DesignState, viewport?: number): PlannedState => {
    const frame = frameOf(files, entry, state.variant);
    return { entry, state, frame, viewport: viewport ?? (frame.ok ? pixels(frame.value.width) : 1) };
  };
  const pageWidth = (component: DesignEntry): number | undefined => {
    const shows = pages.find((page) => shownIn(page, null).some((one) => one.component.entries.some(({ name }) => name === component.name)));
    const page = shows ?? pages[0];
    const frame = page === undefined ? null : frameOf(files, page, null);
    return frame?.ok ? pixels(frame.value.width) : undefined;
  };

  const checked = names.flatMap((name) => map.entries.filter((entry) => entry.name === name)).flatMap((entry) => {
    const viewport = entry.kind === 'component' ? pageWidth(entry) : undefined;
    return entry.states.map((state) => plan(entry, state, viewport));
  });
  const keyOf = ({ entry, state, viewport }: Pick<PlannedState, 'entry' | 'state' | 'viewport'>): string => JSON.stringify([entry.name, state.variant, viewport]);
  const known = new Set(checked.map(keyOf));
  const references: PlannedState[] = [];
  for (const { entry, state, viewport } of checked) {
    for (const { component, variant } of shownIn(entry, state.variant)) {
      // Another theme or a forced state says nothing about what the page shows.
      const own = component.entries.filter(({ theme }) => theme === entry.theme)
        .flatMap((one) => one.states.filter((line) => line.variant === variant && line.force === null).map((line) => plan(one, line, viewport)));
      for (const one of own) {
        if (known.has(keyOf(one))) continue;
        known.add(keyOf(one));
        references.push(one);
      }
    }
  }
  return { checked, references };
}

/** The solid colour behind a text, or null when something else than one lies there or a part of the page around it is see-through. */
function backdropOf(page: MeasuredPage, id: string): Colour | null {
  const elements = new Map(page.elements.map((element) => [element.id, element]));
  let found: Colour | null = null;
  // Up to the top, because an element that is see-through fades the text and the colour behind it together.
  for (let at: string | null = id; at !== null;) {
    const element = elements.get(at);
    if (element === undefined || element.kind === 'image' || (element.values.opacity ?? 1) !== 1) return null;
    const { background } = element.values;
    if (found === null && background !== undefined && background?.[3] !== 0) {
      if (background?.[3] !== 255) return null;
      found = background;
    }
    at = element.parent;
  }
  return found;
}

/** What a shot tells beyond the design. What was not measured is named, so it never reads as checked. */
function reportOnlyOf(entry: DesignEntry, width: number, { page, reportOnly = UNMEASURED }: Shot): ReportOnlyResult {
  if (entry.kind !== 'frame') return NO_REPORT_ONLY;
  const texts = page.elements.flatMap(({ id, kind, text, values: { color, fontSize, fontWeight } }) =>
    (kind !== 'text' || text === null || !color || typeof fontSize !== 'number' || typeof fontWeight !== 'number' ? []
      : [{ where: text.slice(0, 40), color, backdrop: backdropOf(page, id), fontSize, fontWeight }]));
  return reportOnlyChecks({ kind: 'page', frameWidth: width, texts, ...reportOnly });
}

/**
 * Picture and compare entries of the design map on one commit, with the use of
 * the approved components in them. The same input gives the same states in the
 * same order.
 *
 * @returns One result per state of each name, or a refusal of them all: of
 *   `profileApproved`, before any command ran, or of `captureCommit`.
 * @throws When the design of an entry of the map is not in `files`.
 */
export async function measureDesign(input: MeasureDesignInput): Promise<Result<Measurement & { components: ComponentUse }>> {
  const { map, files, place, commit, reportOnlyNames = input.names } = input;
  const { profile } = place.loaded;
  const { design, commands } = profile;
  if (design === undefined) return refusal('design-not-set', 'the profile has no design block');
  const { checked, references } = planStates(input);
  const roots = map.entries.flatMap(({ root, code }) => (root === null || code === null ? [] : [root]));

  const requests = new Map<PlannedState, Result<ShotRequest>>([...checked, ...references].map((one, index) => {
    const { entry: { name, kind, root, theme, parts }, state: { at, force }, frame, viewport } = one;
    if (!frame.ok) return [one, frame];
    if (force !== null && root === null) return [one, refusal('capture-invalid', `${name} has no root that could be held in ${force}`)];
    return [one, {
      ok: true,
      value: {
        id: String(index), at, width: viewport, height: pixels(frame.value.height), theme,
        force: force === null || root === null ? null : { selector: root, state: force },
        selectors: [...new Set([...(root === null ? [] : [root]), ...parts.map(({ selector }) => selector), ...roots])],
        withReportOnly: kind === 'frame' && reportOnlyNames.includes(name),
      },
    }];
  }));
  // SEC: the build and the preview are commands of the settings, and every way to a capture comes through here.
  const approved = profileApproved(place.loaded, place.env);
  if (!approved.ok) return approved;
  const taken = await (input.capture ?? captureCommit)({
    place: { ...place, workFolder: profile.clone }, commit, packages: input.packages, folder: input.folder,
    commands: { build: commands.build, preview: design.preview, stories: design.stories },
    shots: [...requests.values()].flatMap((request) => (request.ok ? [request.value] : [])),
  });
  if (!taken.ok) return taken;

  const shotOf = (one: PlannedState) => {
    const request = requests.get(one);
    if (request === undefined || !request.ok) return request ?? refusal('capture-invalid', 'not asked for');
    return taken.value.shots.find(({ id }) => id === request.value.id)?.result ?? refusal('capture-invalid', 'no picture came back');
  };
  const statesOf = (planned: readonly PlannedState[]): MeasuredState[] => planned.flatMap((one) => {
    const shot = shotOf(one);
    return shot.ok ? [{ entry: one.entry.name, variant: one.state.variant, viewport: one.viewport, page: shot.value.page }] : [];
  });
  const components = checkComponentUse({ map, files, checked: statesOf(checked), references: statesOf(references) });
  const entries = checked.map((one): MeasuredEntry => {
    const { entry, state: { variant }, viewport } = one;
    const shot = shotOf(one);
    if (!shot.ok) return { entry: entry.name, state: variant, result: shot, picture: null, reportOnly: null };
    const compared = components.entries.find((each) => each.entry === entry.name && each.variant === variant)?.result;
    return {
      entry: entry.name, state: variant, result: compared ?? refusal('capture-invalid', 'not compared'),
      picture: shot.value.picture, reportOnly: reportOnlyOf(entry, viewport, shot.value),
    };
  });
  return { ok: true, value: { commit, entries, components } };
}

// ───────────────────────────────────────────────────────────────────
// 8. LOOK AT A BRANCH
// ───────────────────────────────────────────────────────────────────

/** The branch of a look, fetched and safe to run. */
interface LookedBranch {
  commit: string;
  changes: BranchFile[];
  map: DesignMap;
  mapChanges: string[];
  packages: string | null;
}

function cloneGit(place: WorkPlace, args: readonly string[], input?: string): SpawnSyncReturns<Buffer> {
  return spawnSync('git', ['-C', place.workFolder, ...gitPins(), ...args], { env: gitEnv(place), input, timeout: GIT_TIMEOUT_MS, maxBuffer: OUTPUT_MAX });
}

/** What a git query printed, or null when it failed. */
function askClone(place: WorkPlace, args: readonly string[]): string | null {
  const run = cloneGit(place, args);
  return run.status === 0 ? run.stdout.toString('utf8') : null;
}

function mapAt(place: WorkPlace, commit: string): Result<DesignMap> {
  const text = askClone(place, ['cat-file', 'blob', `${commit}:${DESIGN_MAP_FILE}`]);
  return text === null ? refusal('design-map-missing', `${DESIGN_MAP_FILE} is not in ${commit}`) : parseDesignMap(text);
}

function mapChangeLines(before: Result<DesignMap>, after: DesignMap): string[] {
  if (!before.ok && before.reason !== 'design-map-missing') return [`the map this branch started from does not read (${before.reason})`];
  return designMapChanges(before.ok ? before.value : null, after).flatMap(({ entry, change, fields }) => (change !== 'changed' ? [`${entry}: ${change}`]
    : fields.map(({ field, before: old, after: now }) => `${entry}: ${field} was ${old ?? 'not set'} and is ${now ?? 'not set'}`)));
}

/** Read the map of a fetched branch and how the branch changed it. */
function readLook(place: WorkPlace, { commit, mergeBase, changes }: BranchState): Result<Omit<LookedBranch, 'packages'>> {
  const map = mapAt(place, commit);
  if (!map.ok) return map;
  return { ok: true, value: { commit, changes, map: map.value, mapChanges: mapChangeLines(mapAt(place, mergeBase), map.value) } };
}

/** The names of the entries a person asked for. */
function askedEntries(map: DesignMap, target: string): Result<string[]> {
  const names = map.entries.map(({ name }) => name);
  if (target === ALL_COMPONENTS) return names.length > 0 ? { ok: true, value: names } : refusal('unmapped', `${DESIGN_MAP_FILE} has no entry`);
  const node = parseFigmaLink(target);
  if (node === null) return names.includes(target) ? { ok: true, value: [target] } : refusal('entry-unknown', `${target} is none of ${names.join(', ')}`);
  const linked = map.entries.filter(({ design }) => design.fileKey === node.fileKey && design.nodeId === node.nodeId).map(({ name }) => name);
  return linked.length > 0 ? { ok: true, value: linked } : refusal('unmapped', `no entry of ${DESIGN_MAP_FILE} has this link`);
}

/** The files of a commit that hold an attribute by which an approved component is found, or null when git cannot read them. */
function attributeSources(place: WorkPlace, commit: string, map: DesignMap): Array<{ path: string; text: string }> | null {
  const roots = map.entries.flatMap(({ root, code }) => (root === null || code === null ? [] : [root]));
  const names = new Set(roots.flatMap((root) => [...root.matchAll(/\[\s*([\w-]+)/g)].map(([, name]) => name)));
  if (names.size === 0) return [];
  const found = cloneGit(place, ['grep', '-l', '-z', '-I', '-F', ...[...names].flatMap((name) => ['-e', name]), commit]);
  // Git's word for no such file.
  if (found.status === 1) return [];
  const listed = found.status === 0 ? askClone(place, ['ls-tree', '-r', '-z', '--full-tree', commit]) : null;
  if (listed === null) return null;

  // By their ids, because a path can hold the sign that ends a line of the request.
  const ids = new Map(listed.split('\0').map((row) => [row.slice(row.indexOf('\t') + 1), row.split(/[ \t]/, 3)[2]]));
  const paths = found.stdout.toString('utf8').split('\0').filter((line) => line !== '').map((line) => line.slice(commit.length + 1));
  // One process for them all, because a branch can name an attribute that most of its files hold.
  const { status, stdout } = cloneGit(place, ['cat-file', '--batch'], paths.map((path) => `${ids.get(path)}\n`).join(''));
  if (status !== 0) return null;
  let at = 0;
  return paths.map((path) => {
    const start = stdout.indexOf('\n', at) + 1;
    const end = start + Number(stdout.toString('latin1', at, start).split(' ')[2]);
    at = end + 1;
    return { path, text: stdout.toString('utf8', start, end) };
  });
}

/** Put the measurement into the form of the page. Without a fix there is nothing to show after it. */
function lookReport(look: LookedBranch, measured: Measurement & { components: ComponentUse }, more: {
  place: WorkPlace;
  title: string;
  isComponentsOnly: boolean;
  names: readonly string[];
  files: readonly DesignFile[];
  pictures: readonly DesignPicture[];
  components: Pick<NonNullable<ParityReportInput['components']>, 'changed' | 'added'>;
}): ParityReportInput {
  const { map, commit } = look;
  const { names, files, isComponentsOnly } = more;
  const use = measured.components;
  const asked = names.flatMap((name) => map.entries.filter((entry) => entry.name === name));
  const entries = measured.entries.flatMap(({ entry: name, state, result, picture, reportOnly }): ReportEntry[] => {
    const entry = asked.find((one) => one.name === name);
    const design = more.pictures.find((one) => one.entry === name && one.variant === state);
    if (!result.ok || picture === null || entry === undefined || design === undefined) return [];
    const frame = frameOf(files, entry, state);
    const shown = isComponentsOnly ? componentChecksOnly(use, name, state, result.value) : result.value;
    return [{
      name, state,
      // What a page lacks beside its components is the affair of a check of that page, unless it leaves the result open.
      before: isComponentsOnly && shown.result !== 'incomplete' ? { ...shown, gaps: [] } : shown,
      after: null,
      pictures: {
        design: { png: readFileSync(design.path), origin: frame.ok ? { x: frame.value.x, y: frame.value.y } : { x: 0, y: 0 } },
        before: { png: readFileSync(picture), origin: { x: 0, y: 0 } }, after: null,
      },
      reportOnly: { before: isComponentsOnly ? NO_REPORT_ONLY : reportOnly ?? NO_REPORT_ONLY, after: null },
    }];
  });
  const sources = attributeSources(more.place, commit, map);
  const stateName = (name: string, state: string | null): string => (state === null ? name : `${name} (${state})`);
  return {
    title: more.title,
    designVersion: [...new Set(files.map(({ lastModified }) => lastModified.slice(0, 10)))].join(', '),
    startCommit: commit, branchHead: commit,
    fix: null, noAfterReason: 'This command only measures.', ci: null,
    entriesChecked: names.filter((name) => measured.entries.every(({ entry, result }) => entry !== name || result.ok)).length,
    entriesTotal: map.entries.length,
    entries, claims: [],
    notChecked: [
      ...measured.entries.flatMap(({ entry, state, result }) => (result.ok ? [] : [`${stateName(entry, state)}: ${result.reason}: ${result.detail ?? ''}`])),
      ...asked.flatMap((entry) => uncheckedVariants(entry, variantNames(designNode(files, entry, null))).map((variant) => `${stateName(entry.name, variant)}: no line in the map`)),
      ...(sources === null ? ['files that can pass as a component: git could not search the branch'] : []),
      ...(isComponentsOnly && names.includes(ALL_COMPONENTS) ? [`the entry ${ALL_COMPONENTS} beside its component use: this word asks for every entry, so ask for it by its Figma link`] : []),
    ],
    mapChanges: look.mapChanges,
    accepted: asked.flatMap(({ accepted }) => accepted),
    alsoChanged: [],
    components: { use, ...more.components, rootWriters: rootWriters(map, sources ?? []) },
  };
}

/** Make the folder of the next look. */
function nextLook(paths: FactoryPaths): string {
  const parent = join(paths.evidence, LOCAL_CHECKS);
  const last = existsSync(parent) ? Math.max(0, ...readdirSync(parent).filter((name) => /^\d+$/.test(name)).map(Number)) : 0;
  const folder = checkFolder(paths, LOCAL_CHECKS, last + 1);
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  return folder;
}

async function lookLocked(input: MeasureParityInput, loaded: LoadedProfile, vault: PublishVault): Promise<Result<ParityPage>> {
  const { profile, paths, identity } = loaded;
  const { design, clone } = profile;
  const { target, branch, env } = input;
  if (design === undefined) return refusal('design-not-set', 'the profile has no design block');
  // A run started by hand or left by a dead feeder holds no lock, and it could change the clone between its check and the git calls.
  const live = liveRunFiles(paths.botsState, identity);
  if (live.length > 0) return refusal('run-outside-feeder', live.map(({ botId, runId }) => `${botId} ${runId}`).join(', '));
  sweepRunTokens(paths.botsState, identity);
  const approved = profileApproved(loaded, env);
  if (!approved.ok) return approved;
  const known = vault.known(env, clone, paths.botsState, identity);
  if (!known.ok) return known;
  const { appId, installationId, keySecret } = profile.identity;
  const privateKey = vault.read(paths.botsState, identity, keySecret, { env });
  if (!privateKey.ok) return privateKey;
  const token = vault.read(paths.botsState, identity, design.tokenSecret, { env });
  if (!token.ok) return token;

  const place: WorkPlace = { loaded, env, workFolder: clone };
  if (!existsSync(join(clone, '.git'))) return refusal('clone-missing', clone);
  // A bot can write the git folder, and git runs programs that its config names.
  const state = checkCloneState(place, readCommit(place, 'HEAD') ?? '');
  if (!state.ok) return state;
  const github = createGithubClient({ appId, installationId, repository: identity, privateKey: privateKey.value, apiBase: input.githubApiBase });
  const fetched = await readBranch({ loaded, env, github, fetchUrl: input.fetchUrl, branch });
  if (!fetched.ok) return fetched;
  const read = readLook(place, fetched.value);
  if (!read.ok) return read;
  const { map, changes, commit } = read.value;
  const asked = askedEntries(map, target);
  if (!asked.ok) return asked;
  const packages = await installPackages({ loaded, env }, fetched.value.mergeBase);
  if (!packages.ok) return packages;

  const folder = nextLook(paths);
  // Every entry, because only then it is known which ones show a component the branch changes.
  const frozen = await freezeDesign({ folder: join(folder, 'design'), targets: map.entries, fileKeys: design.fileKeys, token: token.value, apiBase: input.figmaApiBase });
  if (!frozen.ok) return refusal(frozen.reason, `${frozen.detail}${frozen.notBefore === null ? '' : `, not before ${frozen.notBefore}`}`);
  const { files, pictures } = frozen.value;
  const components = componentChanges(map, files, changes);
  const names = [...new Set([...asked.value, ...components.changed.flatMap(({ entries, shownOn }) => [...entries, ...shownOn])])];
  const isComponentsOnly = target === ALL_COMPONENTS;
  const measured = await measureDesign({
    place: { loaded, env }, commit, packages: packages.value, map, files, names, folder: join(folder, 'capture'), capture: input.capture,
    // That page prints only findings about components.
    ...(isComponentsOnly ? { reportOnlyNames: [] } : {}),
  });
  if (!measured.ok) return measured;

  const report = lookReport({ ...read.value, packages: packages.value }, measured.value, {
    place, names, files, pictures, components, isComponentsOnly,
    title: isComponentsOnly ? `component use on ${branch}` : asked.value.join(', '),
  });
  const page = buildParityPage(report, known.value);
  if (!page.ok) return page;
  const path = join(folder, 'page.html');
  writeFileSync(path, page.value, { mode: STATE_FILE_MODE });
  return { ok: true, value: { page: path, entriesChecked: report.entriesChecked, entriesTotal: report.entriesTotal } };
}

/**
 * Hold a branch against its design and write a page about it in the state
 * folder. It starts no bot and writes nothing to GitHub, the tracker or a work
 * item. It holds the factory lock, so it never runs beside a cycle.
 *
 * @returns The page, or why there is none: `design-not-set`, `branch-invalid`,
 *   `link-invalid`, `branch-missing`, `dependencies-changed`, `design-map-missing`,
 *   `entry-unknown`, `unmapped`, `run-outside-feeder`, `secret` when the page would hold one, or a refusal
 *   of the profile, the lock, the vault, the clone, the design or the capture.
 */
export async function measureParity(input: MeasureParityInput): Promise<Result<ParityPage>> {
  const { target, branch } = input;
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  if (loaded.value.profile.design === undefined) return refusal('design-not-set', 'the profile has no design block');
  if (!BRANCH_NAME_PATTERN.test(branch)) return refusal('branch-invalid', branch);
  if (URL.canParse(target) && target.includes('://') && parseFigmaLink(target) === null) return refusal('link-invalid', 'not a link to one node of a Figma design file');
  const { vault = HOST_VAULT } = input;
  const secrets = refuseFileSecrets(loaded.value, vault.list);
  if (!secrets.ok) return secrets;
  const lock = acquireFactoryLock(loaded.value.paths.lock);
  if (!lock.ok) return lock;
  try {
    const looked = await lookLocked(input, loaded.value, vault);
    // The end of a log and the name of a file are written by the branch, and a person reads them in a terminal.
    return looked.ok || looked.detail === undefined ? looked : { ...looked, detail: printable(looked.detail) };
  } finally {
    lock.value.release();
  }
}

// ───────────────────────────────────────────────────────────────────
// 9. ASK FOR A CHECK
// ───────────────────────────────────────────────────────────────────

/**
 * Ask for one design check of a task. It only stores the request, which the
 * next listing of the feeder takes up like a task that got its tag. It takes
 * no lock, so it works beside a running feeder.
 *
 * @returns The item the check will have, or a refusal that stored nothing:
 *   `design-not-set`, `parity-not-set`, `task-unknown`, `author-not-allowed`,
 *   `tracker-unknown` or one of the profile or the vault.
 */
export async function askParity(input: AskParityInput): Promise<Result<AskedCheck>> {
  const { env, taskId, vault = HOST_VAULT } = input;
  const loaded = loadProfile(input.checkout, env);
  if (!loaded.ok) return loaded;
  const { profile, paths, identity } = loaded.value;
  if (profile.design === undefined) return refusal('design-not-set', 'the profile has no design block');
  const tracker = profile.trackers.find(({ parity }) => parity !== undefined);
  if (tracker === undefined || tracker.tokenSecret === null || !Object.values(profile.bots).some(({ rule }) => rule === 'parity')) {
    return refusal('parity-not-set', 'the profile needs a ClickUp tracker with parity and a bot with the rule parity');
  }
  const secrets = refuseFileSecrets(loaded.value, vault.list);
  if (!secrets.ok) return secrets;
  const token = vault.read(paths.botsState, identity, tracker.tokenSecret, { env });
  if (!token.ok) return token;

  // Asked here, because the feeder could only say in its heartbeat that there is no such task.
  const clickup = createClickupTracker({ tracker, token: token.value, apiBase: input.clickupApiBase });
  const ticket = await clickup.getTicket(taskId);
  if (!ticket.ok) return ticket;
  if (ticket.value === null || !isSafeSegment(ticket.value.id)) return refusal('task-unknown', taskId);
  const allowed = await clickup.startAllowed(ticket.value);
  if (!allowed.ok) return allowed;
  if (!allowed.value) return refusal('author-not-allowed', `the creator of ${taskId} may not start work`);

  const { id } = ticket.value;
  const now = nowOf(input);
  writeStateFile(join(checkRequestFolder(paths), `${id}.json`), { version: 1, taskId: id, at: now.toISOString() });
  return { ok: true, value: { itemId: `parity-${id}`, stale: staleReason(readHeartbeat(paths), profile.pollSeconds, now) } };
}
