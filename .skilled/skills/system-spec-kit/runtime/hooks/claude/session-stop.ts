#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Stop Hook — Session Stop
// ───────────────────────────────────────────────────────────────────
// Runs on the Claude Code Stop event (async). Records queued operator answers
// in the bound packet and reports the ones that still wait for a save.

import { spawnSync } from 'node:child_process';
import { existsSync, openSync, fstatSync, readSync, closeSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  parseHookStdin, hookLog, withTimeout, HOOK_TIMEOUT_MS,
  type HookInput,
} from './shared.js';
import { cleanStaleStates, ensureStateDir } from './hook-state.js';
import { isMainModule } from '../../lib/esm-entry.js';

const require = createRequire(import.meta.url);

function sessionLifecycleHookEnabled(): boolean {
  try {
    const { isHookEnabled } = require(
      fileURLToPath(new URL('../../../../../../hooks/shared/hook-flags.cjs', import.meta.url)),
    );
    return typeof isHookEnabled !== 'function' || isHookEnabled('session-lifecycle') !== false;
  } catch {
    return true;
  }
}

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Default max age (ms) for stale state cleanup in --finalize mode */
const FINALIZE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

/** Limit spec-folder detection to the transcript tail where recent messages live. */
const DEFAULT_SPEC_FOLDER_TAIL_BYTES = 50 * 1024;
const SPEC_FOLDER_TAIL_BYTES_ENV = 'SPECKIT_STOP_HOOK_SPEC_TAIL_BYTES';
const SPEC_FOLDER_PATH_RE = /(?:\.opencode\/)?specs\/[^\s"'`\\]+/g;
const SPEC_FOLDER_PREFIXES = ['.opencode/specs/', 'specs/'] as const;
const SPEC_FOLDER_CANONICAL_PREFIX = 'specs/';
const SPEC_FOLDER_SEGMENT_RE = /^\d{2,3}(?:--|-)[\w-]+$/;
const SPEC_FOLDER_NAMESPACE_SEGMENT_RE = /^[a-z][\w-]+$/i;
const STOP_PROJECT_DIR_GIT_TIMEOUT_MS = 1_000;
const IS_CLI_ENTRY = isMainModule(import.meta.url);

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Resolve the checkout Stop must read because the spec-gate hooks wrote state there. */
export function resolveStopProjectDir(
  input: HookInput,
  env: NodeJS.ProcessEnv | Record<string, string> = process.env,
): string {
  if (typeof input.cwd === 'string' && input.cwd.length > 0) {
    try {
      const result = spawnSync(
        'git',
        ['-c', 'core.fsmonitor=false', 'rev-parse', '--show-toplevel'],
        {
          cwd: input.cwd,
          encoding: 'utf-8',
          timeout: STOP_PROJECT_DIR_GIT_TIMEOUT_MS,
          stdio: ['ignore', 'pipe', 'ignore'],
        },
      );
      const gitRoot = result.stdout.trim();
      if (result.status === 0 && gitRoot.length > 0) return gitRoot;
    } catch {}
    return input.cwd;
  }

  const projectDir = env.CLAUDE_PROJECT_DIR;
  if (typeof projectDir === 'string' && projectDir.length > 0) return projectDir;
  return process.cwd();
}

// A captured answer only becomes durable once a decision record quotes it, so the
// session end reports what is still queued. Best-effort by design: a missing or
// unreadable queue must never fail the Stop hook.
export async function decisionCaptureNudge(
  projectDir: string,
  sessionId: string,
): Promise<string | null> {
  try {
    const corePath = join(projectDir, '.skilled', 'hooks', 'decision-capture', 'lib', 'capture-core.mjs');
    const core = (await import(pathToFileURL(corePath).href)) as {
      takeNudge?: (dir: string, session: string) => number;
    };
    const count = core.takeNudge?.(projectDir, sessionId) ?? 0;
    if (count > 0) {
      return `${count} operator answer(s) captured this session are not in a decision record yet. Run /speckit:save with --full-auto to record them; the save's transcript sweep offers chat answers, and an answer already in a hand-written table is matched with match-decision-table.`;
    }
    return null;
  } catch {
    return null;
  }
}

// The decision-capture kill switch lives in the shared hook-flags module. The source
// tree and the compiled tree sit at different depths below `.skilled`, so both
// locations are tried before the concern counts as on by default.
function decisionCaptureEnabled(env: NodeJS.ProcessEnv | Record<string, string> | undefined): boolean {
  const candidates = [
    new URL('../../../../../../hooks/shared/hook-flags.cjs', import.meta.url),
    new URL('../../../../../hooks/shared/hook-flags.cjs', import.meta.url),
  ].map((url) => fileURLToPath(url));
  const flagsPath = candidates.find((candidate) => existsSync(candidate));
  if (!flagsPath) return true;
  try {
    const { isHookEnabled } = require(flagsPath) as {
      isHookEnabled?: (concern: string, env?: unknown) => boolean;
    };
    return typeof isHookEnabled !== 'function' || isHookEnabled('decision-capture', env) !== false;
  } catch {
    return true;
  }
}

export interface AutoRecordOptions {
  /** Environment to read the child marker and kill switch from. Defaults to the process environment. */
  env?: NodeJS.ProcessEnv | Record<string, string>;
}

export interface AutoRecordResult {
  status: 'recorded' | 'skipped' | 'failed';
  count: number;
  folder?: string;
  reason?: 'child_session' | 'disabled' | 'nothing_pending' | 'no_transcript' | 'not_one_packet' | 'no_spec' | 'not_bound_packet' | 'save_in_progress' | 'consumed_not_recorded';
  detail?: string;
}

interface QueuedAnswer {
  key?: unknown;
  kind?: unknown;
  question?: unknown;
  options?: unknown;
  answer?: unknown;
}

interface SpecGateState {
  status?: unknown;
  boundSpecFolder?: { path?: unknown };
  validatedResolvedPath?: unknown;
}

function realPathOrNull(path: string): string | null {
  try {
    return realpathSync(path);
  } catch {
    return null;
  }
}

// The spec gate owns its state file, so its own reader says which packet the session
// is bound to. A missing gate, a skipped or unbound session, or a read that fails all
// count as not bound. The gate stores the folder's real path, so both sides are
// compared as real paths: a project reached through a symlink still matches.
async function isSessionBoundPacket(projectDir: string, sessionId: string, absoluteFolder: string): Promise<boolean> {
  try {
    const gatePath = join(
      projectDir, '.skilled', 'skills', 'system-spec-kit', 'runtime', 'hooks', 'lib', 'spec-gate', 'spec-gate-core.mjs',
    );
    const gate = (await import(pathToFileURL(gatePath).href)) as {
      resolveGuardPaths?: (dir: string) => { stateDir: string };
      readGateState?: (stateDir: string, session: string) => SpecGateState;
    };
    if (typeof gate.resolveGuardPaths !== 'function' || typeof gate.readGateState !== 'function') return false;
    const state = gate.readGateState(gate.resolveGuardPaths(projectDir).stateDir, sessionId);
    if (state.status !== 'satisfied') return false;
    const target = realPathOrNull(absoluteFolder);
    if (!target) return false;
    // A bare folder name is resolved by the gate, not against the project root, so
    // only a bound path with a slash can stand in for the stored real path.
    const boundPath = typeof state.boundSpecFolder?.path === 'string' ? state.boundSpecFolder.path : null;
    const candidates = [
      typeof state.validatedResolvedPath === 'string' ? state.validatedResolvedPath : null,
      boundPath !== null && /[\\/]/.test(boundPath) ? resolve(projectDir, boundPath.replace(/^\.opencode[\\/]/, '')) : null,
    ];
    return candidates.some((candidate) => candidate !== null && realPathOrNull(candidate) === target);
  } catch {
    return false;
  }
}

// A queued answer becomes durable only once a decision record quotes it. When the
// session plainly worked in one packet and the spec gate bound it there, Stop writes
// the answers there at the end of the turn, so a session that ends without a save
// leaves nothing orphaned. Several packets, none, or one the session is not bound
// to leave the choice to a person, and the nudge that follows still asks for a save. The keys are consumed here, so no later save offers them again:
// each entry says it was recorded automatically and gives no reason, and a person
// edits the row to add one. Best-effort: any failure leaves the answers pending.
export async function autoRecordDecisions(
  projectDir: string,
  sessionId: string,
  transcriptPath: string | null,
  options: AutoRecordOptions = {},
): Promise<AutoRecordResult> {
  const env = options.env ?? process.env;
  if (env.AI_SESSION_CHILD === '1') {
    return { status: 'skipped', count: 0, reason: 'child_session' };
  }
  if (!decisionCaptureEnabled(options.env)) {
    return { status: 'skipped', count: 0, reason: 'disabled' };
  }

  // Writing the rows and marking their keys consumed are separate steps. Once the
  // rows are on disk the answers are durable, so a failed append must not report
  // them as skipped: the next Stop reuses the same keys and adds no duplicate row.
  let recorded: { count: number; folder: string } | null = null;

  try {
    const corePath = join(projectDir, '.skilled', 'hooks', 'decision-capture', 'lib', 'capture-core.mjs');
    const core = (await import(pathToFileURL(corePath).href)) as {
      pendingRecords?: (dir: string, session: string) => QueuedAnswer[];
    };
    const pending = (core.pendingRecords?.(projectDir, sessionId) ?? []).filter((record) =>
      record.kind === 'tool'
      && typeof record.key === 'string'
      && typeof record.question === 'string'
      && record.question.trim() !== ''
      && typeof record.answer === 'string');
    if (pending.length === 0) {
      return { status: 'skipped', count: 0, reason: 'nothing_pending' };
    }
    if (!transcriptPath) {
      return { status: 'skipped', count: 0, reason: 'no_transcript' };
    }

    const tail = collectTailSpecFolders(transcriptPath, resolveSpecFolderTailBytes());
    const folders = [...new Set(tail.folders)];
    if (tail.ioFailed || folders.length !== 1) {
      return { status: 'skipped', count: 0, reason: 'not_one_packet' };
    }
    const folder = folders[0];
    const absoluteFolder = join(projectDir, folder);
    if (!existsSync(join(absoluteFolder, 'spec.md'))) {
      return { status: 'skipped', count: 0, folder, reason: 'no_spec' };
    }
    // The tail shows where the session ended, not what each answer was about: a
    // session that answered in one packet and then touched another names only the
    // second. The tail is trusted only when it agrees with the packet the spec gate
    // bound the session to, and otherwise the answers wait for a save.
    if (!(await isSessionBoundPacket(projectDir, sessionId, absoluteFolder))) {
      return { status: 'skipped', count: 0, folder, reason: 'not_bound_packet' };
    }

    // The record is rebuilt from disk and renamed into place, so a save running at
    // the same time would drop one of the two writes. The save path takes this same
    // lock; while a save holds it the answers stay queued for that save to offer.
    const lockModulePath = join(
      projectDir, '.skilled', 'skills', 'system-spec-kit', 'runtime', 'cli', 'dist', 'continuity', 'generate-context.js',
    );
    const lockModule = (await import(pathToFileURL(lockModulePath).href)) as {
      acquireCanonicalSaveLock: (specFolderPath: string) => string | null;
      releaseCanonicalSaveLock: (lockPath: string | null) => void;
    };
    let lock: string | null;
    try {
      lock = lockModule.acquireCanonicalSaveLock(absoluteFolder);
    } catch {
      return { status: 'skipped', count: 0, folder, reason: 'save_in_progress' };
    }

    try {
      const writer = await import('../../lib/continuity/decision-record-writer.js');
      const entries = pending.map((record) => ({
        sourceKey: record.key as string,
        decided: `Recorded automatically: ${record.answer as string}`,
        carriedBy: 'Not linked to a requirement yet.',
        question: record.question as string,
        options: Array.isArray(record.options) ? record.options.map((option) => String(option)) : [],
        answer: record.answer as string,
      }));
      const result = writer.writeDecisionRecord(absoluteFolder, entries, { keepExistingRows: true });
      recorded = { count: entries.length, folder };
      writer.recordConsumedKeys(projectDir, folder, result.ids, new Date().toISOString());
      hookLog('info', 'session-stop', `Recorded ${entries.length} queued answer(s) in ${folder}/decision-record.md`);
      return { status: 'recorded', count: entries.length, folder };
    } finally {
      lockModule.releaseCanonicalSaveLock(lock);
    }
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    if (recorded) {
      hookLog(
        'warn',
        'session-stop',
        `Recorded ${recorded.count} queued answer(s) in ${recorded.folder}/decision-record.md but could not mark them consumed: ${detail}`,
      );
      return { status: 'failed', count: recorded.count, folder: recorded.folder, reason: 'consumed_not_recorded', detail };
    }
    hookLog('warn', 'session-stop', `Auto-record of queued answers skipped: ${detail}`);
    return { status: 'failed', count: 0, detail };
  }
}

// The chat is the only place an operator learns what the Stop hook did, and a row
// written automatically still needs a reason from a person. The outcome and the
// nudge share one message so the hook never writes two JSON lines.
export function composeStopMessage(
  recorded: AutoRecordResult,
  nudge: string | null,
): string | null {
  const parts: string[] = [];
  if (recorded.status === 'recorded') {
    parts.push(
      `Recorded ${recorded.count} answer(s) automatically in ${recorded.folder}/decision-record.md. Add a reason to each "Recorded automatically" row.`,
    );
  } else if (recorded.status === 'failed') {
    const detail = recorded.detail ?? 'unknown error';
    parts.push(
      recorded.count > 0
        ? `Recorded ${recorded.count} answer(s) in ${recorded.folder}/decision-record.md, but could not mark them consumed: ${detail}`
        : `Could not record the captured answers automatically: ${detail}. Run /speckit:save to record them.`,
    );
  }
  if (nudge) {
    parts.push(nudge);
  }
  return parts.length > 0 ? parts.join(' ') : null;
}

function resolveSpecFolderTailBytes(): number {
  const configuredTailBytes = Number.parseInt(process.env[SPEC_FOLDER_TAIL_BYTES_ENV] ?? '', 10);
  if (Number.isInteger(configuredTailBytes) && configuredTailBytes > 0) {
    return configuredTailBytes;
  }

  return DEFAULT_SPEC_FOLDER_TAIL_BYTES;
}

// ───────────────────────────────────────────────────────────────────
// 3. MAIN
// ───────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  if (!sessionLifecycleHookEnabled()) return;
  ensureStateDir();

  // --finalize mode: manual cleanup of stale session states
  if (process.argv.includes('--finalize')) {
    const cleanup = cleanStaleStates(FINALIZE_MAX_AGE_MS);
    hookLog(
      'info',
      'session-stop',
      `Finalize: cleaned ${cleanup.removed} stale state file(s) older than 24h; skipped ${cleanup.skipped}`,
    );
    return;
  }

  const input = await withTimeout(parseHookStdin(), HOOK_TIMEOUT_MS, null);
  if (!input) {
    hookLog('warn', 'session-stop', 'No stdin input received');
    return;
  }

  if (typeof input.session_id === 'string' && input.session_id.length > 0) {
    const projectDir = resolveStopProjectDir(input);
    const transcriptPath = typeof input.transcript_path === 'string' ? input.transcript_path : null;
    const recorded = await autoRecordDecisions(projectDir, input.session_id, transcriptPath);
    const nudge = await decisionCaptureNudge(projectDir, input.session_id);
    const message = composeStopMessage(recorded, nudge);
    if (message) {
      process.stdout.write(`${JSON.stringify({ systemMessage: message })}\n`);
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. SPEC FOLDER DETECTION
// ───────────────────────────────────────────────────────────────────

/** Read the transcript tail and return every spec folder path it names, normalized. */
// A path that ends a sentence carries its punctuation and would not normalize. The
// punctuation is trimmed, so a second packet named that way still counts against the
// one-packet rule instead of silently dropping out.
export function collectTailSpecFolders(
  transcriptPath: string,
  tailBytes: number,
): { folders: string[]; ioFailed: boolean } {
  let fileDescriptor: number | undefined;

  try {
    fileDescriptor = openSync(transcriptPath, 'r');
    const { size } = fstatSync(fileDescriptor);
    if (size === 0) {
      return { folders: [], ioFailed: false };
    }

    const bytesToRead = Math.min(size, tailBytes);
    const startPosition = Math.max(0, size - bytesToRead);
    const buffer = Buffer.alloc(bytesToRead);
    const bytesRead = readSync(fileDescriptor, buffer, 0, bytesToRead, startPosition);
    const content = buffer.toString('utf-8', 0, bytesRead);
    const folders: string[] = [];
    for (const rawPath of content.match(SPEC_FOLDER_PATH_RE) ?? []) {
      const normalizedPath = normalizeSpecFolderPath(rawPath.replace(/[.,;:!?)\]}>]+$/, ''));
      if (normalizedPath) {
        folders.push(normalizedPath);
      }
    }
    return { folders, ioFailed: false };
  } catch {
    return { folders: [], ioFailed: true };
  } finally {
    if (fileDescriptor !== undefined) {
      closeSync(fileDescriptor);
    }
  }
}

function normalizeSpecFolderPath(rawPath: string): string | null {
  const matchedPrefix = SPEC_FOLDER_PREFIXES.find((prefix) => rawPath.includes(prefix));
  if (!matchedPrefix) {
    return null;
  }

  const relativeSegments = rawPath
    .slice(rawPath.indexOf(matchedPrefix) + matchedPrefix.length)
    .split('/')
    .filter(Boolean);
  const specSegments: string[] = [];
  let seenNumberedSegment = false;

  for (const segment of relativeSegments) {
    if (SPEC_FOLDER_SEGMENT_RE.test(segment)) {
      seenNumberedSegment = true;
      specSegments.push(segment);
      continue;
    }

    if (!seenNumberedSegment && SPEC_FOLDER_NAMESPACE_SEGMENT_RE.test(segment)) {
      specSegments.push(segment);
      continue;
    }

    if (seenNumberedSegment) {
      break;
    }
    return null;
  }

  if (specSegments.length === 0 || !seenNumberedSegment) {
    return null;
  }

  return `${SPEC_FOLDER_CANONICAL_PREFIX}${specSegments.join('/')}`;
}

// ───────────────────────────────────────────────────────────────────
// 5. ENTRYPOINT
// ───────────────────────────────────────────────────────────────────

// Run — exit cleanly even on error (async hook, but still must not crash)
if (IS_CLI_ENTRY) {
  main().catch((err: unknown) => {
    hookLog('error', 'session-stop', `Unhandled error: ${err instanceof Error ? err.message : String(err)}`);
  }).finally(() => {
    process.exit(0);
  });
}
