#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Evidence State Fingerprint Validator
// ───────────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isMainModule } from '../lib/esm-entry.js';
import { buildContinuityFingerprint } from '@spec-kit/runtime/api';

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RULE_ID = 'EVIDENCE_STATE_FINGERPRINT';
const WATCH_SET_OPEN = '<!-- ANCHOR:watch-set -->';
const WATCH_SET_CLOSE = '<!-- /ANCHOR:watch-set -->';
const PLACEHOLDER_MARK = 'YOUR_VALUE_HERE';
// The marker is appended at the end of a row, so the last token on the line is
// the row's own. An earlier one is the row's text quoting the convention.
const MARKER_RE = /\[VERIFIED_AT:([^\]]*)\](?!.*\[VERIFIED_AT:)/;
const MARKER_VALUE_RE = /^([0-9a-f]{7,40})(?::([0-9a-f]{12}))?$/i;
const ZERO_DIGEST = '000000000000';
const DIGEST_LENGTH = 12;
const DISABLE_VALUES = ['0', 'false', 'no', 'off'];

// A file-system monitor daemon that never answers its IPC leaves git waiting
// at 0% CPU, and the spec validator with it. Turning the monitor off costs a
// plain index scan and returns the same output.
const GIT_NO_FSMONITOR = ['-c', 'core.fsmonitor=false'];

// Highest first. The packet reports the worst outcome any row reached, so one
// stale row is never hidden behind a fresh one.
const ROW_OUTCOME_RANK: readonly RowOutcome[] = [
  'stale',
  'unknown_commit',
  'zero_fingerprint',
  'missing_verified_at',
  'fresh',
];

// ───────────────────────────────────────────────────────────────────
// 3. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────

type ResultStatus = 'pass' | 'warn';

type RowOutcome = 'stale' | 'unknown_commit' | 'zero_fingerprint' | 'missing_verified_at' | 'fresh';

/** Result of the EVIDENCE_STATE_FINGERPRINT rule: status, code, message and one detail per row that is not fresh. */
export interface EvidenceStateFingerprintResult {
  readonly rule: typeof RULE_ID;
  readonly status: ResultStatus;
  readonly code:
    | RowOutcome
    | 'not_opted_in'
    | 'missing_watch_set'
    | 'malformed_watch_set'
    | 'not_a_git_repo'
    | 'path_outside_repo';
  readonly message: string;
  readonly details: string[];
}

/** Runs one git command with the given arguments and returns stdout; throws when git exits non-zero. */
export type GitRunner = (args: string[]) => string;

/** Options for validateEvidenceStateFingerprint. A test injects `git` to count or fake git calls. */
export interface EvidenceStateFingerprintOptions {
  readonly git?: GitRunner;
  readonly env?: NodeJS.ProcessEnv;
  readonly listDigests?: boolean;
}

interface EvidenceRow {
  readonly id: string;
  readonly text: string;
  readonly marker: string | null;
}

type WatchSetRead =
  | { kind: 'missing' }
  | { kind: 'malformed'; reason: string }
  | { kind: 'paths'; paths: string[] };

interface CliOptions {
  folder: string;
  json: boolean;
  digests: boolean;
}

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────

function defaultGit(args: string[]): string {
  return execFileSync('git', [...GIT_NO_FSMONITOR, ...args], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

// Opt-out rather than opt-in: the rule only warns and costs nothing on a packet
// without a watch set. Only a recognised off value disables it, so a mistyped
// value leaves the check running instead of silently turning it off.
function isDisabled(env: NodeJS.ProcessEnv): boolean {
  return DISABLE_VALUES.includes((env.SPECKIT_EVIDENCE_STATE_FINGERPRINT ?? '').toLowerCase().trim());
}

function build(
  status: ResultStatus,
  code: EvidenceStateFingerprintResult['code'],
  message: string,
  details: string[] = [],
): EvidenceStateFingerprintResult {
  return { rule: RULE_ID, status, code, message, details };
}

// A packet file that exists but cannot be read, such as a directory in its
// place, is treated as absent so the rule still prints a verdict.
function readIfExists(filePath: string): string | null {
  try {
    return fs.statSync(filePath).isFile() ? fs.readFileSync(filePath, 'utf-8') : null;
  } catch {
    return null;
  }
}

function readWatchSet(specMarkdown: string | null): WatchSetRead {
  if (specMarkdown === null) return { kind: 'missing' };
  const openIndex = specMarkdown.indexOf(WATCH_SET_OPEN);
  if (openIndex === -1) return { kind: 'missing' };
  const closeIndex = specMarkdown.indexOf(WATCH_SET_CLOSE, openIndex);
  if (closeIndex === -1) return { kind: 'malformed', reason: 'watch-set anchor is never closed' };

  const lines = specMarkdown.slice(openIndex + WATCH_SET_OPEN.length, closeIndex).replace(/\r\n/g, '\n').split('\n');
  const fenceStart = lines.findIndex((line) => line.trim().startsWith('```'));
  if (fenceStart === -1) return { kind: 'malformed', reason: 'watch-set block holds no fenced path list' };
  const fenceLength = lines.slice(fenceStart + 1).findIndex((line) => line.trim().startsWith('```'));
  if (fenceLength === -1) return { kind: 'malformed', reason: 'watch-set fence is opened and never closed' };

  const entries = lines
    .slice(fenceStart + 1, fenceStart + 1 + fenceLength)
    .map((line) => line.trim().replace(/^`(.*)`$/, '$1').trim())
    .filter(Boolean);
  const paths = entries.filter((entry) => !entry.includes(PLACEHOLDER_MARK));
  // A block still holding only the template placeholder was never filled in,
  // which is the same as not declaring one.
  if (paths.length === 0 && entries.length > 0) return { kind: 'missing' };
  if (paths.length === 0) return { kind: 'malformed', reason: 'watch-set fence lists no path' };
  return { kind: 'paths', paths };
}

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function rowDigest(rowText: string): string {
  return buildContinuityFingerprint(rowText).replace(/^sha256:/, '').slice(0, DIGEST_LENGTH);
}

function readTaskRows(tasksMarkdown: string | null): EvidenceRow[] {
  if (tasksMarkdown === null) return [];
  const rows: EvidenceRow[] = [];
  tasksMarkdown.replace(/\r\n/g, '\n').split('\n').forEach((line, index) => {
    if (!/^\s*- \[[xX]\]/.test(line)) return;
    const marker = line.match(MARKER_RE);
    const taskId = line.match(/\b(T\d{3,}|CHK-[A-Z0-9-]+)\b/)?.[1];
    rows.push({
      id: `tasks.md:${index + 1}${taskId ? ` ${taskId}` : ''}`,
      text: collapseSpaces(line.replace(MARKER_RE, '')),
      marker: marker ? marker[1] : null,
    });
  });
  return rows;
}

// An escaped pipe inside a cell, such as a jq filter in a Verification cell,
// is cell content, so only an unescaped pipe separates cells.
function splitCells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
}

// Cells are located by header name, never by position, so a column added
// later cannot shift which cell is read as Status or Verified-At.
function readAcceptanceRows(acceptanceMarkdown: string | null): EvidenceRow[] {
  if (acceptanceMarkdown === null) return [];
  const rows: EvidenceRow[] = [];
  let header: string[] | null = null;
  for (const line of acceptanceMarkdown.replace(/\r\n/g, '\n').split('\n')) {
    if (/^\|\s*AC-ID\s*\|/.test(line)) {
      header = splitCells(line);
      continue;
    }
    if (!header) continue;
    if (!line.trim().startsWith('|')) {
      header = null;
      continue;
    }
    if (!/^\|\s*AC-\d+\s*\|/.test(line)) continue;
    const cells = splitCells(line);
    const statusIndex = header.indexOf('Status');
    if (statusIndex === -1 || cells[statusIndex] !== 'Met') continue;
    const verifiedIndex = header.indexOf('Verified-At');
    const rawMarker = verifiedIndex === -1 ? '' : (cells[verifiedIndex] ?? '').replace(/`/g, '').trim();
    const textCells = verifiedIndex === -1 ? cells : cells.slice(0, verifiedIndex);
    rows.push({
      id: `acceptance-criteria.md ${cells[0]}`,
      text: textCells.join(' | '),
      marker: rawMarker === '' || rawMarker === '-' ? null : rawMarker,
    });
  }
  return rows;
}

function isInsideRoot(root: string, candidate: string): boolean {
  const resolved = path.resolve(root, candidate);
  return resolved === root || resolved.startsWith(`${root}${path.sep}`);
}

// ───────────────────────────────────────────────────────────────────
// 5. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/** Compare each verified row's recorded commit and digest against the packet's watch set and report stale evidence. */
export function validateEvidenceStateFingerprint(
  folderPath: string,
  options: EvidenceStateFingerprintOptions = {},
): EvidenceStateFingerprintResult {
  const git = options.git ?? defaultGit;
  const env = options.env ?? process.env;
  const digestHints: string[] = [];
  const specFolderPath = path.resolve(folderPath);

  if (isDisabled(env)) {
    return build('pass', 'not_opted_in', 'Evidence state fingerprint skipped: SPECKIT_EVIDENCE_STATE_FINGERPRINT is off');
  }

  const watchSet = readWatchSet(readIfExists(path.join(specFolderPath, 'spec.md')));
  if (watchSet.kind === 'missing') {
    return build('pass', 'missing_watch_set', 'Evidence state fingerprint skipped: spec.md declares no Watch Set');
  }
  if (watchSet.kind === 'malformed') {
    return build('pass', 'malformed_watch_set', 'Evidence state fingerprint skipped: the Watch Set block cannot be read', [watchSet.reason]);
  }

  let gitRoot: string;
  try {
    gitRoot = path.resolve(git(['-C', specFolderPath, 'rev-parse', '--show-toplevel']).trim());
  } catch {
    return build('pass', 'not_a_git_repo', 'Evidence state fingerprint skipped: the packet is not inside a git repository');
  }

  const details: string[] = [];
  const watchedPaths = watchSet.paths.filter((watchPath) => {
    const keep = !path.isAbsolute(watchPath) && isInsideRoot(gitRoot, watchPath);
    if (!keep) details.push(`path_outside_repo ${watchPath}`);
    return keep;
  });
  if (watchedPaths.length === 0) {
    return build('pass', 'path_outside_repo', 'Evidence state fingerprint skipped: every Watch Set path is absolute or outside the repository', details);
  }

  const rows = [
    ...readTaskRows(readIfExists(path.join(specFolderPath, 'tasks.md'))),
    ...readAcceptanceRows(readIfExists(path.join(specFolderPath, 'acceptance-criteria.md'))),
  ];
  if (rows.length === 0) {
    return build('pass', 'missing_verified_at', 'Evidence state fingerprint: no completed task or Met acceptance row records a commit', details);
  }

  // A path git has never recorded can never move, so every row would read
  // fresh against it forever. It stays watched, but the detail says so.
  for (const watchPath of watchedPaths) {
    try {
      if (git(['--literal-pathspecs', '-C', gitRoot, 'log', '-1', '--format=%H', '--', watchPath]).trim() === '') {
        details.push(`path_not_in_history ${watchPath}`);
      }
    } catch {
      details.push(`path_not_in_history ${watchPath}`);
    }
  }

  const commitExists = new Map<string, boolean>();
  const movedPaths = new Map<string, string[] | null>();
  const resolveCommit = (sha: string): boolean => {
    if (!commitExists.has(sha)) {
      try {
        git(['-C', gitRoot, 'cat-file', '-e', `${sha}^{commit}`]);
        commitExists.set(sha, true);
      } catch {
        commitExists.set(sha, false);
      }
    }
    return commitExists.get(sha)!;
  };
  // Literal pathspecs keep a watch-set entry such as `:(exclude)x` from being
  // read as git pathspec magic. A history git cannot walk, such as a shallow
  // clone cut above the recorded commit, answers null rather than fresh.
  const pathsMovedSince = (sha: string): string[] | null => {
    if (!movedPaths.has(sha)) {
      try {
        movedPaths.set(sha, watchedPaths.filter((watchPath) => {
          const count = Number.parseInt(
            git(['--literal-pathspecs', '-C', gitRoot, 'rev-list', '--count', `${sha}..HEAD`, '--', watchPath]).trim(),
            10,
          );
          return Number.isFinite(count) && count > 0;
        }));
      } catch {
        movedPaths.set(sha, null);
      }
    }
    return movedPaths.get(sha)!;
  };

  const outcomes = rows.map((row): RowOutcome => {
    const parsed = row.marker === null ? null : row.marker.match(MARKER_VALUE_RE);
    if (!parsed) {
      details.push(row.marker === null
        ? `${row.id} missing_verified_at expected_digest=${rowDigest(row.text)}`
        : `${row.id} missing_verified_at malformed=${row.marker}`);
      return 'missing_verified_at';
    }
    const [, sha, digest] = parsed;
    if (digest === ZERO_DIGEST) {
      details.push(`${row.id} zero_fingerprint`);
      return 'zero_fingerprint';
    }
    if (!resolveCommit(sha)) {
      details.push(`${row.id} unknown_commit ${sha}`);
      return 'unknown_commit';
    }
    const currentDigest = rowDigest(row.text);
    if (digest !== undefined && digest.toLowerCase() !== currentDigest) {
      details.push(`${row.id} stale digest stored=${digest} current=${currentDigest}`);
      return 'stale';
    }
    const moved = pathsMovedSince(sha);
    if (moved === null) {
      details.push(`${row.id} unknown_commit history since ${sha} cannot be walked`);
      return 'unknown_commit';
    }
    if (moved.length > 0) {
      details.push(`${row.id} stale since ${sha}: ${moved.join(', ')}`);
      return 'stale';
    }
    if (digest === undefined) digestHints.push(`${row.id} expected_digest=${currentDigest}`);
    return 'fresh';
  });

  const code = ROW_OUTCOME_RANK.find((outcome) => outcomes.includes(outcome))!;
  const staleCount = outcomes.filter((outcome) => outcome === 'stale').length;
  const messages: Record<RowOutcome, string> = {
    stale: `Evidence state fingerprint is stale: ${staleCount} of ${rows.length} verified rows predate a change to the Watch Set or to their own text`,
    unknown_commit: 'Evidence state fingerprint cannot verify: a row records a commit this repository does not have',
    zero_fingerprint: 'Evidence state fingerprint skipped a row that carries only the zero digest placeholder',
    missing_verified_at: 'Evidence state fingerprint cannot verify: a completed row records no commit',
    fresh: `Evidence state fingerprint is fresh: no Watch Set path changed since any of ${rows.length} verified rows`,
  };
  // A fresh row's digest is a copy-paste hint, not a finding. Listing one line
  // per row buried the findings in a validate.sh run, so by default the hints
  // collapse to one line and --digests prints them all.
  if (options.listDigests) {
    details.push(...digestHints);
  } else if (digestHints.length > 0) {
    details.push(`${digestHints.length} fresh rows carry no digest; run evidence-state-fingerprint.js --folder <spec-folder> --digests to list them`);
  }
  return build(code === 'stale' ? 'warn' : 'pass', code, messages[code], details);
}

// ───────────────────────────────────────────────────────────────────
// 6. CLI ENTRY
// ───────────────────────────────────────────────────────────────────

function parseArgs(argv: string[]): CliOptions {
  let folder = '';
  let json = false;
  let digests = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      console.log([
        'evidence-state-fingerprint: warn when a watched path moved past the commit a verified row records',
        '',
        'Usage:',
        '  node evidence-state-fingerprint.js --folder <spec-folder> [--json] [--strict] [--digests]',
        '',
        '  --digests  list expected_digest for every fresh row that records no digest',
      ].join('\n'));
      process.exit(0);
    }
    if (arg === '--folder') {
      folder = argv[index + 1] ?? '';
      index += 1;
      continue;
    }
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (arg === '--digests') {
      digests = true;
      continue;
    }
    // The orchestrator passes --strict to every registry rule. This rule warns
    // the same way with or without it, so the flag is accepted and ignored.
    if (arg === '--strict') continue;
    throw new Error(`Unknown argument: ${arg}`);
  }

  if (!folder) {
    throw new Error('--folder is required');
  }
  return { folder, json, digests };
}

function printBridgeOutput(result: EvidenceStateFingerprintResult): void {
  process.stdout.write(`rule\t${result.rule}\n`);
  process.stdout.write(`status\t${result.status}\n`);
  process.stdout.write(`code\t${result.code}\n`);
  process.stdout.write(`message\t${result.message}\n`);
  for (const detail of result.details) {
    process.stdout.write(`detail\t${detail}\n`);
  }
}

function runCli(): void {
  const options = parseArgs(process.argv.slice(2));
  const result = validateEvidenceStateFingerprint(options.folder, { listDigests: options.digests });

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    printBridgeOutput(result);
  }

  // A pass that exits non-zero is turned into an error by the orchestrator, so
  // the exit code follows the printed status exactly.
  process.exit(result.status === 'warn' ? 1 : 0);
}

if (isMainModule(import.meta.url)) {
  runCli();
}
