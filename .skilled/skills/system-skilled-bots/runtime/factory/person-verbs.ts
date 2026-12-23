// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Person Verbs
// ───────────────────────────────────────────────────────────────────
//
// What a person does with a factory from a terminal: keep it running, approve
// a bot, answer a question, look at its state and open the terminal app on it.
// The factory has a bots state root of its own, so every call here names that
// root and never the one the person's own bots use.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { constants } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';

import { resolveActor } from '../lib/actor.js';
import { answerItem } from '../lib/answer.js';
import { agentsDigest, approvalKeyOf, approveDefinition, configDigest, digestOf, driftedFiles, readApproval, referencePin } from '../lib/approval.js';
import { definitionPath, parseDefinition } from '../lib/definition.js';
import { defaultSeams, jobCheckout } from '../lib/installer.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { isFatigueQuestion, itemKind, listNeedsYouItems, readNeedsYouItem } from '../lib/needs-you.js';
import { processStopping } from '../lib/process-stop.js';
import { CONFIG_RELATIVE_PATH, parseRepoConfig } from '../lib/repo-config.js';
import { queueFolders, reasonFile } from '../lib/request-queue.js';
import { DEFAULT_SKILLED_TREE } from '../lib/skill-proposal.js';
import { isSafeSegment, writeStateFile } from '../lib/state-root.js';
import { itemFile, readFactoryJson } from './factory-state.js';
import { holdReason, readItems, runCycle } from './feeder.js';
import { factoryRunEnv } from './host-check.js';
import { loadProfile } from './profile.js';
import { parseWorkItem } from './records.js';

import type { AnswerResult } from '../lib/answer.js';
import type { DefinitionApproval } from '../lib/approval.js';
import type { Result } from '../lib/repo-config.js';
import type { FactoryPaths } from './factory-state.js';
import type { CycleEnd, FeederInput, Heartbeat, Hold } from './feeder.js';
import type { LoadedProfile } from './profile.js';
import type { WorkItem } from './records.js';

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

export interface ApproveInput extends PersonInput {
  botId: string;
  /** Shows a text and gives the typed line. The terminal of this process when absent. */
  ask?: (text: string) => Promise<string>;
}

export interface AnswerQuestionInput extends PersonInput {
  itemId: string;
  text: string;
}

/** What a person needs to see of a factory. */
export interface FactoryStatus {
  heartbeat: Heartbeat | null;
  /** Why the heartbeat counts as stopped, or null while it is fresh. */
  stale: string | null;
  hold: Hold | null;
  /** The items that are not done and did not fail. */
  items: WorkItem[];
  /** The requests that were put away because no item names them. */
  unknownRequests: string[];
}

/** After these a next cycle in the same process can only end the same way. */
const LOOP_ENDS: ReadonlySet<string> = new Set(['inside-bot-run', 'inside-ai-session', 'claim-stuck']);

const MAX_PAUSE_MS = 30 * 60_000;
const BEAT_MS = 30_000;
const STALE_INTERVALS = 3;
const CLOSED_STATES: ReadonlySet<WorkItem['state']> = new Set(['done', 'failed']);
const UNKNOWN_REQUEST = 'factory-unknown-request';

// Text of a repository or a tracker could move the cursor or hide a part of itself with these.
const HIDDEN_CHARACTERS = /(?![\n\t])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

const printable = (text: string): string => text.replace(HIDDEN_CHARACTERS, (sign) => `\\u${(sign.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`);

function refusal(reason: string, detail: string): Extract<Result<never>, { ok: false }> {
  return { ok: false, reason, detail };
}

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
      .map(({ item }) => `${item.id}: ${item.question}`),
  };
}

/** The other two files an approval pins, with their text, because a changed name alone shows nothing. */
function pinnedTexts(clone: string, botId: string): string[] {
  return [CONFIG_RELATIVE_PATH, join('bots', botId, 'AGENTS.md')].flatMap((path) => {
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
  if (input.ask === undefined && !(process.stdin.isTTY && process.stderr.isTTY)) {
    return refusal('approval-needs-terminal', 'a person reads the definition and types yes');
  }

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
 *   `no-open-question`, `answer-word-unknown`, `actor-unknown` or a refusal of
 *   `answerItem`, such as `item-expired`.
 */
export function answerQuestion(input: AnswerQuestionInput): Result<AnswerResult> {
  const { itemId, text, skilledTree = DEFAULT_SKILLED_TREE } = input;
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
  const words = (question.value.options ?? []).map(firstWord);
  // Another word would be stored as an answer and end the ticket without a build.
  if (words.length > 0 && !words.includes(firstWord(text))) return refusal('answer-word-unknown', `start with one of: ${words.join(', ')}`);
  const actor = resolveActor({ env: input.env, scheduled: false });
  if (!actor.ok) return actor;
  // An approval without a name counts for nothing when the work is published.
  if (actor.value === null) return refusal('actor-unknown', 'this host gives no name for the person');

  return answerItem({
    checkoutRoot: profile.clone, skilledTree, itemId: questionId, text, actor: actor.value, surface: 'terminal',
    env: factoryRunEnv(loaded.value, input.env), now: nowOf(input),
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

/** Read what a factory is doing. Writes nothing and takes no lock, so it works beside a running feeder. */
export function readStatus(input: PersonInput): Result<FactoryStatus> {
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const { paths, profile } = loaded.value;
  const now = nowOf(input);
  const read = readFactoryJson(paths.heartbeat);
  const beat = read.ok ? (read.value as Partial<Heartbeat> | null) : null;
  const heartbeat = typeof beat?.time === 'string' ? (beat as Heartbeat) : null;
  const items = readItems(paths);
  return {
    ok: true,
    value: {
      heartbeat,
      stale: staleReason(heartbeat, profile.pollSeconds, now),
      hold: holdReason(loaded.value, now),
      // The hold names an item that does not read.
      items: items.ok ? items.value.filter(({ state }) => !CLOSED_STATES.has(state)) : [],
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

/** The status in lines for a person. */
export function statusLines(status: FactoryStatus): string[] {
  const { heartbeat, hold, items, unknownRequests: unknown } = status;
  return [
    heartbeat === null ? 'heartbeat: none' : `heartbeat: ${heartbeat.time}, cycle ${heartbeat.cycle}, step ${heartbeat.step}`,
    `hold: ${hold === null ? 'none' : `${hold.word}: ${hold.detail}`}`,
    `open items: ${items.length}`,
    ...items.map((item) => `  ${itemLine(item)}`),
    ...(heartbeat?.skips ?? []).map(({ itemId, reason }) => `skipped: ${itemId ?? 'factory'}: ${reason}`),
    ...unknown.map((name) => `put away: ${name}: ${UNKNOWN_REQUEST}`),
  ].map((line) => printable(line).replaceAll('\n', ' '));
}

// ───────────────────────────────────────────────────────────────────
// 6. TERMINAL APP
// ───────────────────────────────────────────────────────────────────

/** Whether the config of the clone would send the app to another state root. */
function checkStateRoot(clone: string): Result<null> {
  const file = join(clone, CONFIG_RELATIVE_PATH);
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
