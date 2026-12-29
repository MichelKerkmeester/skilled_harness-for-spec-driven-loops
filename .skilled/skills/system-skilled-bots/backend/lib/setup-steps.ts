// ───────────────────────────────────────────────────────────────────
// MODULE: Setup Steps (the step engine and the setup record)
// ───────────────────────────────────────────────────────────────────
//
// A stopped setup must resume where it stopped without trusting its own
// record, so every run re-checks each step live and the record only says
// who did a step, what to undo and why it waits. The record is setup.json
// in the identity folder, written at 0600 under setup.lock beside it, and
// it holds secret names, never a value.
// Every write goes through one locked read and write, so two setups of
// one identity never lose each other's progress.

import { readFileSync } from 'node:fs';
import { endianness } from 'node:os';

import { withStateLock } from './channel.js';
import { checkBrowser } from './definition.js';
import { setupFile, setupLockFile, writeStateFile } from './state-root.js';

import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The setup record's one schema version. */
export const SETUP_SCHEMA_VERSION = 1;

/** The record scope of the first-run setup of one repository, beside the `channel:<name>` scopes. */
export const FIRST_RUN_SCOPE = 'first-run';

/** Every state a setup step can end in. */
export const STEP_STATES = ['done', 'missing', 'manual', 'skipped', 'failed', 'unavailable'] as const;

/** One state a setup step can end in. */
export type StepState = (typeof STEP_STATES)[number];

/** Who put a step in its state: setup itself, or a live check that found it that way. */
export type StepBy = 'setup' | 'found';

/** What --remove reverses for a step setup itself did. */
export type StepUndo =
  | { kind: 'job'; id: string }
  | { kind: 'link'; channel: string }
  | { kind: 'secret'; name: string }
  | { kind: 'brew'; tool: string }
  | null;

/** One repository file a step wrote, so --remove deletes or trims it only while it still reads as setup left it. */
export interface FileUndo {
  /** The path relative to the checkout root, with forward slashes. */
  path: string;
  /** The sha256 hex digest of the bytes setup last wrote. */
  sha256: string;
  /** The top-level JSON keys setup added to a file that existed before, or absent when setup created the file. */
  keys?: string[];
}

/** What the record holds for one step. */
export interface StepEntry {
  /** The state the last check or apply left the step in. */
  state: StepState;
  /** Who did the step, or null when nobody did. */
  by: StepBy | null;
  /** When this entry was written, as an ISO timestamp. */
  at: string;
  /** Why the step is in its state, when there is something to say. */
  detail: string | null;
  /** What --remove reverses for the step, or null when setup left nothing to reverse. */
  undo: StepUndo;
  /** The repository files the step wrote, for a step setup did. Absent for every channel step. */
  files?: FileUndo[];
}

/** What the record holds for one scope. */
export interface ScopeRecord {
  /** When the scope's first entry was written, as an ISO timestamp. */
  startedAt: string;
  /** When the scope was last written, as an ISO timestamp. */
  updatedAt: string;
  /** One entry per step id. */
  steps: Record<string, StepEntry>;
}

/** The whole setup record, one scope per channel or subsystem. */
export interface SetupRecord {
  schemaVersion: 1;
  scopes: Record<string, ScopeRecord>;
}

/** Exit codes of the setup verbs. */
export const SETUP_EXIT = { done: 0, failed: 1, needsTty: 4, waiting: 5 } as const;

/** What a live check found. A check makes no network call, asks no question and writes nothing. */
export interface StepCheck {
  state: StepState;
  detail: string | null;
}

/** What an apply did. `waiting` stops the run until the operator acts (a declined yes, an empty prompt, an expired code). */
export interface StepApply {
  state: 'done' | 'skipped' | 'manual' | 'failed' | 'waiting';
  detail: string | null;
  undo?: StepUndo;
  /** The repository files this apply wrote. */
  files?: FileUndo[];
}

/** One step of a channel setup. */
export interface SetupStep {
  id: string;
  /** The exact commands a plan shows for this step while it is pending. Empty when the step runs none. */
  commands(): string[];
  check(): Promise<StepCheck>;
  apply(): Promise<StepApply>;
}

/** How a run of steps ended. */
export type RunOutcome =
  | { kind: 'done' }
  | { kind: 'waiting'; step: string; detail: string | null }
  | { kind: 'failed'; step: string; detail: string | null };

/** One row of a --check report. */
export interface CheckRow {
  id: string;
  state: StepState;
  by: StepBy | null;
  detail: string | null;
  commands: string[];
}

/** The --check --json document. */
export interface CheckDocument {
  version: 1;
  scope: string;
  steps: Array<{ id: string; state: StepState; by: StepBy | null; detail: string | null }>;
  next: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. THE SETUP RECORD
// ───────────────────────────────────────────────────────────────────

/** The value a missing record file reads as. */
function emptySetupRecord(): SetupRecord {
  return { schemaVersion: SETUP_SCHEMA_VERSION, scopes: {} };
}

/** A refusal that names the record file, never its contents. */
function malformed(path: string): Result<SetupRecord> {
  return { ok: false, reason: 'setup-record-malformed', detail: path };
}

/** --remove reads this field of a known undo kind to build its undo command, so a record without it must be refused. */
const UNDO_FIELD_BY_KIND: Record<string, 'id' | 'channel' | 'name' | 'tool'> = {
  job: 'id',
  link: 'channel',
  secret: 'name',
  brew: 'tool',
};

/** A caller reads these fields without checking, so a wrong shape must be refused here rather than throw there. */
function isScopeShape(scopes: Record<string, unknown>): boolean {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

  return Object.values(scopes).every((scope) => {
    if (!isObject(scope) || !isObject(scope.steps)) return false;
    return Object.values(scope.steps).every((entry) => {
      if (!isObject(entry)) return false;
      // Every entry carries its undo, null or a kind, because --remove reads undo.kind on each step setup did.
      if (!('undo' in entry)) return false;
      if (entry.undo !== null) {
        if (!isObject(entry.undo) || typeof entry.undo.kind !== 'string') return false;
        const field = UNDO_FIELD_BY_KIND[entry.undo.kind];
        if (field !== undefined) {
          const value: unknown = entry.undo[field];
          if (typeof value !== 'string' || value === '') return false;
        }
      }
      if (entry.files === undefined) return true;
      if (!Array.isArray(entry.files)) return false;
      return entry.files.every(
        (file) =>
          isObject(file) &&
          typeof file.path === 'string' &&
          typeof file.sha256 === 'string' &&
          (file.keys === undefined || (Array.isArray(file.keys) && file.keys.every((key) => typeof key === 'string'))),
      );
    });
  });
}

/**
 * Read the setup record of one identity.
 *
 * A missing file is an empty record. A file that does not parse, whose
 * schemaVersion is not the current one, whose scopes is not an object, or whose
 * scopes, steps, step entries, undo values or files lists do not have the
 * record's shape is a refusal, so a damaged record is never read as empty and
 * never replaced. A read writes nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns The record, or a refusal that names the record file.
 */
export function readSetupRecord(stateRoot: string, identity: string): Result<SetupRecord> {
  const path = setupFile(stateRoot, identity);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: emptySetupRecord() };
    return malformed(path);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return malformed(path);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return malformed(path);

  const file = parsed as { schemaVersion?: unknown; scopes?: unknown };
  if (file.schemaVersion !== SETUP_SCHEMA_VERSION) return malformed(path);
  const scopes = file.scopes;
  if (typeof scopes !== 'object' || scopes === null || Array.isArray(scopes)) return malformed(path);
  if (!isScopeShape(scopes as Record<string, unknown>)) return malformed(path);
  return { ok: true, value: { schemaVersion: SETUP_SCHEMA_VERSION, scopes: scopes as Record<string, ScopeRecord> } };
}

/**
 * Change one scope of the setup record under its lock.
 *
 * The record is read inside the lock, so two writers never lose an update. A
 * record that does not read is refused and nothing is written, because a
 * damaged record must never be replaced by one that forgot its undo. The
 * mutation receives the scope's current value, or null when the scope is new,
 * and returning null deletes the scope.
 *
 * A lock another setup still holds past the wait is refused as `setup-busy`
 * and names the lock file, so a caller reports a refusal instead of a throw
 * and never a write nobody proved safe.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param scope - The scope key, one per channel or subsystem.
 * @param mutate - Builds the scope's next value from its current one, or deletes it with null.
 * @returns The record as written, or the refusal that stopped the write.
 */
export function updateSetupScope(
  stateRoot: string,
  identity: string,
  scope: string,
  mutate: (current: ScopeRecord | null) => ScopeRecord | null,
): Result<SetupRecord> {
  const lockFile = setupLockFile(stateRoot, identity);
  try {
    return withStateLock(lockFile, () => {
      const read = readSetupRecord(stateRoot, identity);
      if (!read.ok) return read;

      const next = mutate(read.value.scopes[scope] ?? null);
      const scopes: Record<string, ScopeRecord> = { ...read.value.scopes };
      if (next === null) delete scopes[scope];
      else scopes[scope] = next;

      const written: SetupRecord = { schemaVersion: SETUP_SCHEMA_VERSION, scopes };
      writeStateFile(setupFile(stateRoot, identity), written);
      return { ok: true, value: written };
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('channel-busy')) {
      return { ok: false, reason: 'setup-busy', detail: lockFile };
    }
    throw error;
  }
}

/**
 * Remove one scope from the setup record under its lock. Nothing else in the
 * record changes.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param scope - The scope key to remove.
 * @returns The record as written, or the read refusal that stopped the write.
 */
export function deleteSetupScope(stateRoot: string, identity: string, scope: string): Result<SetupRecord> {
  return updateSetupScope(stateRoot, identity, scope, () => null);
}

// ───────────────────────────────────────────────────────────────────
// 3. STEP ENGINE
// ───────────────────────────────────────────────────────────────────

/** Whether a state needs no further work. */
export function isSettled(state: StepState): boolean {
  return state === 'done' || state === 'skipped';
}

/** The entry a live check leaves. A step setup did keeps its provenance and its undo, so --remove still finds it. */
function checkedEntry(existing: StepEntry | null, check: StepCheck, at: string): StepEntry {
  if (existing !== null && existing.by === 'setup') {
    return {
      state: check.state,
      by: 'setup',
      at,
      detail: check.detail,
      undo: existing.undo,
      ...(existing.files === undefined ? {} : { files: existing.files }),
    };
  }
  return { state: check.state, by: 'found', at, detail: check.detail, undo: null };
}

/** The entry an apply leaves. A waited step is stored as manual and only a done step becomes setup's own. */
function appliedEntry(existing: StepEntry | null, apply: StepApply, at: string): StepEntry {
  const files = apply.files ?? existing?.files;
  return {
    state: apply.state === 'waiting' ? 'manual' : apply.state,
    by: apply.state === 'done' ? 'setup' : (existing?.by ?? null),
    at,
    detail: apply.detail,
    undo: apply.undo === undefined ? (existing?.undo ?? null) : apply.undo,
    ...(files === undefined ? {} : { files }),
  };
}

/** The scope value after one entry write. A new scope starts at the write and every write moves updatedAt. */
function withStep(
  current: ScopeRecord | null,
  stepId: string,
  at: string,
  entry: (existing: StepEntry | null) => StepEntry,
): ScopeRecord {
  return {
    startedAt: current?.startedAt ?? at,
    updatedAt: at,
    steps: { ...(current?.steps ?? {}), [stepId]: entry(current?.steps[stepId] ?? null) },
  };
}

/** One entry write, all of it decided under the record's lock. */
interface StepWrite {
  stateRoot: string;
  identity: string;
  scope: string;
  stepId: string;
  at: string;
  entry: (existing: StepEntry | null) => StepEntry;
}

/** Write one step's entry through the locked record update. */
function writeStep(write: StepWrite): Result<SetupRecord> {
  return updateSetupScope(write.stateRoot, write.identity, write.scope, (current) =>
    withStep(current, write.stepId, write.at, write.entry),
  );
}

/**
 * Run a scope's steps in order and record each one.
 *
 * A step the record calls done is still checked live, so a record that lies
 * about the host never skips work. The record never decides a state: only
 * `check` and `apply` do. A step that fails or waits stops the run, and the
 * next run starts from the same step after checking it again.
 *
 * The record is read once before the first step, because a step must not run
 * when its undo could not be written.
 *
 * @returns Done once every step settled, else the step that stopped the run.
 */
export async function runSteps(input: {
  stateRoot: string;
  identity: string;
  scope: string;
  steps: SetupStep[];
  now: () => Date;
}): Promise<RunOutcome> {
  if (input.steps.length === 0) return { kind: 'done' };

  const readable = readSetupRecord(input.stateRoot, input.identity);
  if (!readable.ok) return { kind: 'failed', step: input.steps[0].id, detail: readable.reason };

  for (const step of input.steps) {
    const check = await step.check();
    if (isSettled(check.state)) {
      const at = input.now().toISOString();
      const written = writeStep({
        stateRoot: input.stateRoot,
        identity: input.identity,
        scope: input.scope,
        stepId: step.id,
        at,
        entry: (existing) => checkedEntry(existing, check, at),
      });
      if (!written.ok) return { kind: 'failed', step: step.id, detail: written.reason };
      continue;
    }

    const apply = await step.apply();
    const at = input.now().toISOString();
    const written = writeStep({
      stateRoot: input.stateRoot,
      identity: input.identity,
      scope: input.scope,
      stepId: step.id,
      at,
      entry: (existing) => appliedEntry(existing, apply, at),
    });
    if (!written.ok) return { kind: 'failed', step: step.id, detail: written.reason };
    if (apply.state === 'failed') return { kind: 'failed', step: step.id, detail: apply.detail };
    if (apply.state === 'manual' || apply.state === 'waiting') {
      return { kind: 'waiting', step: step.id, detail: apply.detail };
    }
  }

  return { kind: 'done' };
}

/**
 * Check every step of a scope without running one and without writing anything.
 *
 * @param input - The scope, its steps and the state root to read the record from.
 * @returns One row per step, in step order, or the refusal that stopped the read.
 */
export async function checkSteps(input: {
  stateRoot: string;
  identity: string;
  scope: string;
  steps: SetupStep[];
}): Promise<Result<CheckRow[]>> {
  const record = readSetupRecord(input.stateRoot, input.identity);
  if (!record.ok) return record;

  const recorded = record.value.scopes[input.scope] ?? null;
  const rows: CheckRow[] = [];
  for (const step of input.steps) {
    const check = await step.check();
    const existing = recorded?.steps[step.id] ?? null;
    const by: StepBy | null = existing !== null ? existing.by : check.state === 'done' ? 'found' : null;
    rows.push({
      id: step.id,
      state: check.state,
      by,
      detail: check.detail,
      commands: isSettled(check.state) ? [] : step.commands(),
    });
  }
  return { ok: true, value: rows };
}

// ───────────────────────────────────────────────────────────────────
// 4. REPORTING
// ───────────────────────────────────────────────────────────────────

/**
 * The --check --json document. `next` is null once every row settled, so a reader never reprints a command.
 *
 * A caller whose step can never be done on this host, such as a screen build in a tree with no crate, passes a
 * predicate that also counts that state as settled.
 */
export function checkDocument(
  scope: string,
  rows: CheckRow[],
  next: string,
  settled: (state: StepState) => boolean = isSettled,
): CheckDocument {
  return {
    version: 1,
    scope,
    steps: rows.map((row) => ({ id: row.id, state: row.state, by: row.by, detail: row.detail })),
    next: rows.every((row) => settled(row.state)) ? null : next,
  };
}

/**
 * The exit code of a --check report: 0 once every step settled, else 1.
 *
 * A caller whose step can never be done on this host, such as a screen build in a tree with no crate, passes a
 * predicate that also counts that state as settled.
 */
export function checkExit(rows: CheckRow[], settled: (state: StepState) => boolean = isSettled): number {
  return rows.every((row) => settled(row.state)) ? SETUP_EXIT.done : SETUP_EXIT.failed;
}

/**
 * The exit code of a step run: 0 for done, 1 for failed and 5 for waiting.
 *
 * @param outcome - What the run returned.
 */
export function outcomeExit(outcome: RunOutcome): number {
  if (outcome.kind === 'done') return SETUP_EXIT.done;
  if (outcome.kind === 'failed') return SETUP_EXIT.failed;
  return SETUP_EXIT.waiting;
}

/**
 * What --remove reverses, walking the caller's step table backwards.
 *
 * Only a step setup itself did is in the plan, so a tool the operator already
 * had is never uninstalled, and a step with no recorded undo is never guessed.
 *
 * @param scope - The scope record to read.
 * @param order - Every step id of the channel, in table order.
 * @returns One plan entry per reversible step, newest first.
 */
export function removalPlan(scope: ScopeRecord, order: string[]): Array<{ id: string; undo: Exclude<StepUndo, null> }> {
  const plan: Array<{ id: string; undo: Exclude<StepUndo, null> }> = [];
  for (const id of [...order].reverse()) {
    const entry = scope.steps[id];
    if (entry === undefined || entry.by !== 'setup' || entry.undo === null) continue;
    plan.push({ id, undo: entry.undo });
  }
  return plan;
}

// ───────────────────────────────────────────────────────────────────
// 5. EXECUTOR LOGIN STEP
// ───────────────────────────────────────────────────────────────────

/** The id of the step that proves each executor login with one model round trip. */
export const EXECUTOR_LOGIN_STEP = 'executor-login';

/** The detail the login step records when no bot names an executor. */
export const NO_EXECUTORS = 'no executors in use';

/** The detail the login step records when the operator said no to the probe, so the check stops counting it. */
export const LOGIN_PROBE_NO = 'operator said no to the login probe';

/** What one login probe found: a fixed word in `detail`, never executor output or a credential. */
export interface LoginProbeOutcome {
  kind: string;
  ok: boolean;
  detail: string;
}

/** Sends the fixed prompt to one executor kind and judges the answer. */
export type LoginProber = (kind: string) => Promise<LoginProbeOutcome>;

/** The tool version read for each kind, or null when no version reads for it. */
export type LoginProofVersions = Readonly<Record<string, string | null | undefined>>;

/** The line a probe prints for one kind. */
export function loginLine(result: LoginProbeOutcome): string {
  return `bots: login ${result.kind}: ${result.ok ? 'ok' : `failed (${result.detail})`}`;
}

/**
 * One version as the detail carries it.
 *
 * The separators a reader of the detail splits on are percent-encoded rather than folded to one
 * character, so two versions that differ only in a separator, in spacing or in a later line stay
 * apart and a changed tool still reads as changed.
 */
function provenVersion(version: string | null | undefined): string {
  const label = (version ?? '').trim();
  if (label === '') return 'unknown';
  return label.replace(/[%@,\s]/g, (char) => encodeURIComponent(char));
}

/**
 * The detail a passed probe records, naming the kinds it proved so a changed set is proved again.
 *
 * When versions are given each kind carries the version that was proved, so a tool that changed
 * its version since the proof reads as unproven until it is proved again. Without versions the
 * detail names the kinds alone, which is the shape older records hold.
 */
export function provenDetail(kinds: string[], versions?: LoginProofVersions): string {
  if (versions === undefined) return `proven for ${kinds.join(', ')}`;
  return `proven for ${kinds.map((kind) => `${kind}@${provenVersion(versions[kind])}`).join(', ')}`;
}

/**
 * The executor kinds a recorded login proof names, the inverse of provenDetail.
 * A version a kind carries in the detail is dropped, so a kind reads the same either way.
 *
 * A detail that does not carry the proof prefix, or names no kind, proves none,
 * so a missing or damaged record never reads as every kind proven.
 *
 * @param detail - The recorded step detail, or null when none was recorded.
 * @returns The kind names in the order the detail names them.
 */
export function provenKinds(detail: string | null | undefined): string[] {
  return provenEntries(detail).map((entry) => entry.kind);
}

/** One kind a recorded proof names, with the version it carries when the detail named one. */
interface ProvenEntry {
  kind: string;
  version?: string;
}

/** The entries a recorded proof names, in the order it names them. */
function provenEntries(detail: string | null | undefined): ProvenEntry[] {
  const prefix = 'proven for ';
  if (typeof detail !== 'string' || !detail.startsWith(prefix)) return [];
  return detail
    .slice(prefix.length)
    .split(',')
    .map((named) => {
      const trimmed = named.trim();
      const at = trimmed.indexOf('@');
      if (at === -1) return { kind: trimmed };
      return { kind: trimmed.slice(0, at).trim(), version: trimmed.slice(at + 1).trim() };
    })
    .filter((entry) => entry.kind !== '');
}

/**
 * The kinds a recorded proof still proves at the versions read now.
 *
 * A kind counts only when the detail carries the version it was proved at and that version still
 * reads the same, so a kind whose tool changed version since the proof waits for a new proof. A
 * kind-only entry left by an older record names no version, so it counts only when no versions
 * are given at all. A version that no longer reads counts as `unknown` on both sides.
 *
 * @param detail - The recorded step detail, or null when none was recorded.
 * @param versions - The present tool version per kind, or none when no reader supplied any.
 * @returns The kind names still proved, in the order the detail names them.
 */
export function provenKindsAtVersions(detail: string | null | undefined, versions?: LoginProofVersions): string[] {
  const entries = provenEntries(detail);
  if (versions === undefined) return entries.map((entry) => entry.kind);
  return entries
    .filter((entry) => entry.version !== undefined && entry.version === provenVersion(versions[entry.kind]))
    .map((entry) => entry.kind);
}

/**
 * The versions a reader reads now, or none for any kind when it throws.
 *
 * A throwing reader reads like a version that does not read, so a broken reader degrades to
 * `unknown` instead of escaping the step as an exception.
 */
function readProofVersions(versions: (() => LoginProofVersions) | undefined): LoginProofVersions | undefined {
  if (versions === undefined) return undefined;
  try {
    return versions() ?? {};
  } catch {
    return {};
  }
}

/**
 * Probe every kind in turn, one line each.
 *
 * A failed or thrown probe never stops the others, so one run of setup names
 * every login that needs the operator rather than the first.
 *
 * @param kinds - The executor kinds in use, in the order to probe them.
 * @param probe - The probe for one kind.
 * @param out - Prints one line.
 * @returns One result per kind, in the order given.
 */
export async function probeLogins(kinds: string[], probe: LoginProber, out: (line: string) => void): Promise<LoginProbeOutcome[]> {
  const results: LoginProbeOutcome[] = [];
  for (const kind of kinds) {
    let result: LoginProbeOutcome;
    try {
      result = await probe(kind);
    } catch (error: unknown) {
      result = { kind, ok: false, detail: error instanceof Error ? error.name : 'probe-threw' };
    }
    out(loginLine(result));
    results.push(result);
  }
  return results;
}

/**
 * The step that proves each executor a bot uses is logged in.
 *
 * A login is proved only by a model round trip, never by a status command, and
 * a round trip spends an executor call, so the check makes none: it reads the
 * proof the last apply recorded, and a changed set of kinds reads as missing.
 * When the caller reads tool versions the recorded proof names the version it
 * proved each kind at, so a kind whose tool changed version reads as missing
 * until it is proved again. A reader that throws reads as no version for any
 * kind. A caller that reads no versions keeps the older kind-only proof, so
 * its recorded detail stays comparable.
 * The apply asks once before it sends anything, and a no is recorded skipped so
 * the check stops counting the step.
 *
 * @param input - The kinds in use, their tool versions when read, the probe, the terminal and the recorded entry.
 * @returns The step.
 */
export function executorLoginStep(input: {
  kinds: () => string[];
  versions?: () => LoginProofVersions;
  probe: LoginProber;
  confirm: (commands: string[]) => Promise<boolean>;
  out: (line: string) => void;
  recorded: () => StepEntry | undefined;
}): SetupStep {
  const commands = (): string[] => input.kinds().map((kind) => `send one test prompt to ${kind}`);
  return {
    id: EXECUTOR_LOGIN_STEP,
    commands,
    check: async () => {
      const kinds = input.kinds();
      if (kinds.length === 0) return { state: 'skipped', detail: NO_EXECUTORS };
      const entry = input.recorded();
      if (entry?.state === 'done' && entry.detail === provenDetail(kinds, readProofVersions(input.versions))) return { state: 'done', detail: entry.detail };
      if (entry?.state === 'skipped' && entry.detail === LOGIN_PROBE_NO) return { state: 'skipped', detail: LOGIN_PROBE_NO };
      return { state: 'missing', detail: `not proven: ${kinds.join(', ')}` };
    },
    apply: async () => {
      const kinds = input.kinds();
      if (kinds.length === 0) {
        input.out(`bots: ${NO_EXECUTORS}`);
        return { state: 'skipped', detail: NO_EXECUTORS };
      }
      if (!(await input.confirm(commands()))) return { state: 'skipped', detail: LOGIN_PROBE_NO };
      // Read once before probing, so the proof binds the version that was proved and not one a tool reaches while probing.
      const versionsAtProbe = readProofVersions(input.versions);
      const results = await probeLogins(kinds, input.probe, input.out);
      const failed = results.filter((result) => !result.ok);
      if (failed.length === 0) return { state: 'done', detail: provenDetail(kinds, versionsAtProbe), undo: null };
      return { state: 'failed', detail: failed.map((result) => `${result.kind}: ${result.detail}`).join('; ') };
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 6. HOST CHECK
// ───────────────────────────────────────────────────────────────────

/** The ids of the host group, in the order a run walks them. The executor login step follows them. */
export const HOST_STEP_IDS = ['host:linger', 'host:state-root', 'host:loopback', 'host:unit-env'] as const;

/** The ids of the host group on a host without systemd, where one serve row replaces linger and the unit environment. */
export const SERVE_HOST_STEP_IDS = ['host:serve', 'host:state-root', 'host:loopback'] as const;

/** The id of the host row that judges the browser a bot asked for. The row follows the host group and appears only when a bot asks for the browser. */
export const BROWSER_HOST_STEP_ID = 'host:browser';

/** What the serve health read answers for the host row. */
export interface HostServeCheck {
  ok: boolean;
  detail: string;
}

/**
 * Filesystem types that are not the host's own disk. A network mount can drop
 * out under a running bot and two hosts can share it, and a memory filesystem
 * loses every pending question at a reboot, so the state root fails on each.
 * A container temporary layer is emptied when the container is recreated, so
 * `overlay` and `fuse.fuse-overlayfs` fail for the same reason. The `fakeowner`
 * type is a folder of the Mac that Docker Desktop shares with a container, so
 * it fails like `virtiofs`: a shared mount is not a disk only this host writes.
 */
export const NON_LOCAL_FILESYSTEMS: readonly string[] = [
  '9p', 'afs', 'ceph', 'cifs', 'davfs', 'fakeowner', 'fuse.davfs', 'fuse.fuse-overlayfs', 'fuse.gcsfuse', 'fuse.rclone',
  'fuse.s3fs', 'fuse.sshfs', 'glusterfs', 'lustre', 'nfs', 'nfs4', 'overlay', 'ramfs', 'smb3', 'smbfs', 'tmpfs', 'virtiofs',
];

/** What one browser read found: the platform, the egress switch and the local tools a closed browser needs. */
export interface BrowserFacts {
  /** The platform value the browser row judges. */
  platform: string;
  /** Whether the repository config sets egress enforcement on. */
  egressEnforced: boolean;
  /** Whether the bubblewrap command is installed. */
  bubblewrap: boolean;
  /** Whether a normal user may create a user namespace on this host. */
  userNamespace: boolean;
  /** Whether a Chromium is installed on this host. */
  chromium: boolean;
  /** Whether agent-browser is installed on this host. */
  agentBrowser: boolean;
  /** Whether flock is installed for the profile lock of the browser supervisor. */
  flock: boolean;
  /** Whether the Chromium start script the browser daemon launches through is installed. */
  startScript: boolean;
  /** Whether the forwarder that joins the closed browser to the egress proxy is present. */
  forwardScript: boolean;
  /** The folder that hides Chromium from a run, or null when a run can start it. */
  chromiumHiddenBy: string | null;
}

/** What one host read runs, so a test hands in fakes and never reaches loginctl, the mount table or the socket tables. */
export interface HostProbes {
  /** The account whose linger is read. */
  user: string;
  /** The absolute state root. */
  stateRoot: string;
  /** Runs loginctl with the given arguments. */
  loginctl(args: string[]): { status: number | null; stdout: string; stderr: string };
  /** The mount table in the form of /proc/self/mounts, or null when it does not read. */
  mounts(): string | null;
  /** The real path of a folder, or of its nearest parent that exists. */
  realPath(path: string): string;
  /** Whether the host is a container, whose disk at `/` is emptied when the container is recreated. */
  isContainer(): boolean;
  /** The kernel's TCP tables in the form of /proc/net/tcp and /proc/net/tcp6 joined, or null when they do not read. */
  sockets(): string | null;
  /** Every port a bots listener binds, each with the listener that binds it. */
  ports: ReadonlyArray<readonly [number, string]>;
  /** The environment the user manager starts every unit with, or null when it does not read. */
  unitEnvironment(): Record<string, string> | null;
  /** The provider key names that bill an API budget. */
  meteredKeys: readonly string[];
  /** Whether a bot in this checkout chose metered billing with `metered: true`. */
  meteredChosen(): boolean;
  /** `serve` on a host without systemd, where linger and the unit environment do not exist. */
  scheduler?: 'systemd' | 'serve';
  /** Whether the serve process lives, keeps time and can write its state. */
  serveCheck?(): HostServeCheck;
  /**
   * What the browser row reads on each check, or null when no bot in this checkout asks for
   * the browser. Absent when a caller wires no browser read so the row then never appears
   * and a walk with no browser bot stays as it was.
   */
  browser?(): BrowserFacts | null;
}

/** One host item's verdict: a pass names what it found, and a fail names what fixes it. */
interface HostVerdict {
  pass: boolean;
  detail: string;
  /** What fixes a failure, shown beside the detail. */
  fix: string | null;
  /** The one command that answers a failure, which is empty when the fix is an edit only the operator can make. */
  commands: string[];
}

/** A pass. */
function hostPass(detail: string): HostVerdict {
  return { pass: true, detail, fix: null, commands: [] };
}

/**
 * A fail, whose detail ends with what fixes it.
 *
 * @param detail - What the read found.
 * @param fix - What fixes it, shown with the detail.
 * @param command - The command a plan may print, or null when the fix is an edit no verb makes.
 */
function hostFail(detail: string, fix: string, command: string | null = fix): HostVerdict {
  return { pass: false, detail, fix, commands: command === null ? [] : [command] };
}

/**
 * Read `Linger=yes` or `Linger=no` out of `loginctl show-user --property=Linger`.
 *
 * @returns True for yes, false for no, and null when the output holds neither.
 */
export function lingerOf(stdout: string): boolean | null {
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === 'Linger=yes') return true;
    if (trimmed === 'Linger=no') return false;
  }
  return null;
}

/** The mount table escapes a space, tab, newline and backslash in a path as three octal digits. */
function unescapeMountPath(text: string): string {
  return text.replace(/\\([0-7]{3})/g, (_, octal: string) => String.fromCharCode(Number.parseInt(octal, 8)));
}

/**
 * The mount that holds a path: the longest mount point that is the path or one of its parents.
 *
 * @param path - An absolute real path.
 * @param mounts - The mount table in the form of /proc/self/mounts.
 * @returns The mount point and its filesystem type, or null when no line covers the path.
 */
export function filesystemOf(path: string, mounts: string): { mountPoint: string; type: string } | null {
  let best: { mountPoint: string; type: string } | null = null;
  for (const line of mounts.split('\n')) {
    const fields = line.trim().split(/\s+/);
    if (fields.length < 3) continue;
    const mountPoint = unescapeMountPath(fields[1] as string);
    const covers = mountPoint === '/' || path === mountPoint || path.startsWith(`${mountPoint}/`);
    // A later line for the same mount point is a mount on top, so it wins a tie.
    if (covers && (best === null || mountPoint.length >= best.mountPoint.length)) best = { mountPoint, type: fields[2] as string };
  }
  return best;
}

/** One listening TCP socket: its local address in text form and its port. */
export interface ListeningSocket {
  address: string;
  port: number;
  loopback: boolean;
}

/** The kernel prints each 32-bit word of an address in host byte order, so the decode follows the host. */
function addressBytes(hex: string, order: 'LE' | 'BE'): number[] | null {
  if (!/^[0-9A-Fa-f]+$/.test(hex) || (hex.length !== 8 && hex.length !== 32)) return null;
  const bytes: number[] = [];
  for (let word = 0; word < hex.length; word += 8) {
    const chunk = hex.slice(word, word + 8);
    if (order === 'BE') {
      for (let at = 0; at < 8; at += 2) bytes.push(Number.parseInt(chunk.slice(at, at + 2), 16));
      continue;
    }
    for (let at = 6; at >= 0; at -= 2) bytes.push(Number.parseInt(chunk.slice(at, at + 2), 16));
  }
  return bytes;
}

/**
 * Every listening socket in the kernel's TCP tables, the rows whose state is 0A.
 *
 * @param tables - /proc/net/tcp and /proc/net/tcp6 joined, header lines included.
 * @param order - The host's byte order, which the kernel prints address words in.
 * @returns One entry per listening socket, in table order.
 */
export function listeningSockets(tables: string, order: 'LE' | 'BE' = endianness()): ListeningSocket[] {
  const sockets: ListeningSocket[] = [];
  for (const line of tables.split('\n')) {
    const fields = line.trim().split(/\s+/);
    if (fields.length < 4 || fields[3] !== '0A') continue;
    const [hex = '', portHex = ''] = (fields[1] as string).split(':');
    const bytes = addressBytes(hex, order);
    if (bytes === null || !/^[0-9A-Fa-f]{4}$/.test(portHex)) continue;
    const port = Number.parseInt(portHex, 16);
    if (bytes.length === 4) {
      sockets.push({ address: bytes.join('.'), port, loopback: bytes[0] === 127 });
      continue;
    }
    const mapped = bytes.slice(0, 10).every((byte) => byte === 0) && bytes[10] === 0xff && bytes[11] === 0xff;
    const v6Loopback = bytes.slice(0, 15).every((byte) => byte === 0) && bytes[15] === 1;
    const words: string[] = [];
    for (let at = 0; at < 16; at += 2) words.push((((bytes[at] as number) << 8) | (bytes[at + 1] as number)).toString(16));
    sockets.push({ address: mapped ? `::ffff:${bytes.slice(12).join('.')}` : words.join(':'), port, loopback: v6Loopback || (mapped && bytes[12] === 127) });
  }
  return sockets;
}

/** A user name a shell carries as one word: a letter or underscore, then letters, digits, dots, underscores and hyphens. */
const USER_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/** Linger keeps the user manager running with nobody logged in, so a timer fires after a reboot or a closed SSH session. */
function lingerVerdict(probes: HostProbes): HostVerdict {
  // The name is quoted and held to what a shell reads as one word, so a name carrying a space or a
  // metacharacter never turns the printed command into a different one. A name outside that set falls
  // back to the shell's own variable, which always holds this account's name.
  const fix = `sudo loginctl enable-linger ${USER_NAME_PATTERN.test(probes.user) ? `'${probes.user}'` : '"$USER"'}`;
  const shown = probes.loginctl(['show-user', probes.user, '--property=Linger']);
  if (shown.status !== 0) {
    const why = shown.stderr.trim().split('\n')[0] || `exit ${String(shown.status)}`;
    return hostFail(`loginctl show-user did not answer (${why})`, fix);
  }
  const linger = lingerOf(shown.stdout);
  if (linger === true) return hostPass('Linger=yes');
  return hostFail(linger === false ? 'Linger=no' : 'loginctl printed no Linger line', fix);
}

/** The state root holds every lease and pending question, so it must sit on a disk only this host writes and a reboot keeps. */
function stateRootVerdict(probes: HostProbes): HostVerdict {
  const inContainer = probes.isContainer();
  const fix = inContainer
    ? 'set "stateRoot" in bots/config.json to a folder on a mounted volume, which no verb writes for you'
    : 'set "stateRoot" in bots/config.json to a folder on the host\'s own disk, which no verb writes for you';
  // No verb writes that setting, so the row shows the edit and offers no command a plan could print.
  const edit = (why: string): HostVerdict => hostFail(why, fix, null);
  const mounts = probes.mounts();
  if (mounts === null) return edit('the mount table does not read');
  const real = probes.realPath(probes.stateRoot);
  const mount = filesystemOf(real, mounts);
  if (mount === null) return edit(`no mount holds ${real}`);
  if (NON_LOCAL_FILESYSTEMS.includes(mount.type)) return edit(`${real} is on ${mount.type} at ${mount.mountPoint}`);
  // A container root disk is emptied when the container is recreated, whatever type the host shows for it.
  if (inContainer && mount.mountPoint === '/') return edit(`${real} is on ${mount.type} at ${mount.mountPoint}`);
  return hostPass(`${mount.type} at ${mount.mountPoint}`);
}

/** The tunnel is the host's only public side, so a bots port bound outside loopback fails, whoever bound it. */
function loopbackVerdict(probes: HostProbes): HostVerdict {
  const tables = probes.sockets();
  if (tables === null) return hostFail('the TCP tables do not read', 'run this check on a Linux host with /proc mounted');
  const owners = new Map(probes.ports);
  const exposed = listeningSockets(tables).filter((socket) => owners.has(socket.port) && !socket.loopback);
  if (exposed.length === 0) return hostPass(`no bots port listens outside loopback (${[...owners.keys()].join(', ')})`);
  const first = exposed[0] as ListeningSocket;
  const listed = exposed.map((socket) => `${socket.port} (${owners.get(socket.port) as string}) on ${socket.address}`).join(', ');
  return hostFail(`listening outside loopback: ${listed}`, `bind port ${first.port} to 127.0.0.1, or stop the process that holds it (ss -ltnp 'sport = :${first.port}')`);
}

/** A metered key in the user manager's environment reaches every unit, so it fails unless a bot chose metered billing. */
function unitEnvVerdict(probes: HostProbes): HostVerdict {
  const environment = probes.unitEnvironment();
  if (environment === null) return hostFail("the user manager's environment does not read", 'turn linger on, then check systemctl --user show-environment answers');
  const keys = probes.meteredKeys.filter((key) => Object.hasOwn(environment, key));
  if (keys.length === 0) return hostPass('no metered key');
  if (probes.meteredChosen()) return hostPass(`${keys.join(', ')} chosen by a bot with metered: true`);
  // The unset command answers the user manager; the file that would set the key again is the
  // operator's own edit, so it rides in the detail and never in the command a plan prints.
  return hostFail(
    `the user manager hands every unit ${keys.join(', ')}, which no bot chose; remove ${keys.length === 1 ? 'it' : 'them'} from ~/.config/environment.d`,
    `systemctl --user unset-environment ${keys.join(' ')}`,
  );
}

/** The serve process keeps every job running here, so a dead one fails the host however healthy the disk is. */
function serveVerdict(probes: HostProbes): HostVerdict {
  const checked = probes.serveCheck?.();
  if (checked === undefined) return hostFail('the serve process check is not wired', 'start it with bots host serve');
  if (checked.ok) return hostPass(checked.detail);
  return hostFail(checked.detail, 'start it with bots host serve');
}

/** Whether the browser row belongs to this walk. A read that throws keeps the row, so the failure lands there and not on the other rows. */
function browserRowApplies(probes: HostProbes): boolean {
  try {
    return probes.browser?.() != null;
  } catch {
    return true;
  }
}

/** The browser a bot asked for needs a Linux host under the egress proxy with its local tools in place. */
function browserVerdict(probes: HostProbes): HostVerdict {
  let facts: BrowserFacts | null | undefined;
  try {
    facts = probes.browser?.();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return hostFail(`the browser read did not answer: ${reason}`, 'repair what the message names, then check again', null);
  }
  if (facts === null || facts === undefined) return hostPass('no bot asks for the browser');
  // The row judges only the enforcement switch so the site list stays with the bot definition.
  const checked = checkBrowser({ browser: true }, { egress: { enforce: facts.egressEnforced, allow: [] } }, facts.platform);
  if (!checked.ok) {
    const fix = checked.reason === 'browser-needs-egress'
      ? 'set egress.enforce to true in bots/config.json'
      : 'run this bot on a Linux host';
    // No verb writes that config switch or moves a bot to another host so the row offers no command.
    return hostFail(checked.detail ?? checked.reason, fix, null);
  }
  if (!facts.bubblewrap) {
    return hostFail('bubblewrap is not installed on this host', 'install bubblewrap (the bwrap command) on this host, or run the bot in the bots image', null);
  }
  if (!facts.userNamespace) {
    return hostFail('no user namespace works for a normal user on this host', 'allow unprivileged user namespaces for normal users on this host, or run the bot in the bots image', null);
  }
  if (!facts.chromium) {
    return hostFail('no Chromium is installed on this host', 'install Chromium on this host, or run the bot in the bots image', null);
  }
  if (facts.chromiumHiddenBy !== null) {
    return hostFail(`Chromium stands under ${facts.chromiumHiddenBy}, a folder a bot run cannot read`, 'install Chromium outside your home folder, the state root, the checkout and /tmp, or run the bot in the bots image', null);
  }
  if (!facts.agentBrowser) {
    return hostFail('agent-browser is not installed on this host', 'install agent-browser on this host, or run the bot in the bots image', null);
  }
  if (!facts.startScript) {
    return hostFail('the Chromium start script is not installed on this host', 'install the Chromium start script on this host or run the bot in the bots image', null);
  }
  if (!facts.forwardScript) {
    return hostFail('the browser forwarder forward.mjs is missing from this copy of the bots skill', 'restore backend/browser/forward.mjs from the repository or run the bot in the bots image', null);
  }
  if (facts.flock) return hostPass('on Linux with egress enforced and the browser tools installed');
  return hostPass('on Linux with egress enforced and the browser tools installed but no flock program was found so a browser killed hard can block its profile');
}

/** The line a host row carries: what a pass found, or what failed and what fixes it. */
function verdictDetail(verdict: HostVerdict): string {
  return verdict.fix === null ? verdict.detail : `${verdict.detail}; fix: ${verdict.fix}`;
}

/** One host step. It changes nothing on the host: a failure waits on the operator's own fix. */
function hostStep(id: string, read: () => HostVerdict): SetupStep {
  return {
    id,
    commands: () => {
      const verdict = read();
      return verdict.commands;
    },
    check: async () => {
      const verdict = read();
      return { state: verdict.pass ? 'done' : 'failed', detail: verdictDetail(verdict) };
    },
    apply: async () => {
      const verdict = read();
      return verdict.pass ? { state: 'done', detail: verdictDetail(verdict), undo: null } : { state: 'manual', detail: verdictDetail(verdict) };
    },
  };
}

/**
 * The host group: what an always-on Linux host needs before bots can run on it
 * unattended. Linger is on, the state root sits on the host's own disk, every
 * bots port listens on loopback only and the unit environment holds no metered
 * key no bot chose. On a host without systemd one serve row replaces linger
 * and the unit environment, because one process carries every job there.
 * Each row passes or fails with what fixes it, and it offers a command only
 * when one command answers the failure, because setup never runs a fix itself.
 * A browser row follows the group only when the browser probe reports a bot
 * that asks for the browser, because a host with no such bot owes no browser.
 *
 * @param probes - The host reads, faked in tests. A caller that wants the browser row
 *   passes `browser` returning the facts of this checkout or null when no bot asks.
 * @returns The host steps, in HOST_STEP_IDS or SERVE_HOST_STEP_IDS order with the browser row last when it appears.
 */
export function hostCheckSteps(probes: HostProbes): SetupStep[] {
  // One read at build time decides whether the row exists so a walk with no browser bot stays as it was.
  const browserRow = browserRowApplies(probes) ? [hostStep(BROWSER_HOST_STEP_ID, () => browserVerdict(probes))] : [];
  if (probes.scheduler === 'serve') {
    return [
      hostStep('host:serve', () => serveVerdict(probes)),
      hostStep('host:state-root', () => stateRootVerdict(probes)),
      hostStep('host:loopback', () => loopbackVerdict(probes)),
      ...browserRow,
    ];
  }
  return [
    hostStep('host:linger', () => lingerVerdict(probes)),
    hostStep('host:state-root', () => stateRootVerdict(probes)),
    hostStep('host:loopback', () => loopbackVerdict(probes)),
    hostStep('host:unit-env', () => unitEnvVerdict(probes)),
    ...browserRow,
  ];
}
