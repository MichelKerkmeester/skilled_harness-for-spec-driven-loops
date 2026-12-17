// ───────────────────────────────────────────────────────────────────
// MODULE: Evidence State Fingerprint Tests
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { afterEach, describe, expect, it } from 'vitest';

import {
  validateEvidenceStateFingerprint,
  type GitRunner,
} from '../validation/evidence-state-fingerprint.js';

const createdRoots = new Set<string>();
const UNKNOWN_SHA = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef';
const ON = { env: {} as NodeJS.ProcessEnv };

// Hooks and signing from the operator's global config must not run inside a
// throwaway fixture repository.
const GIT_FIXTURE_CONFIG = [
  '-c', 'core.hooksPath=/dev/null',
  '-c', 'commit.gpgsign=false',
  '-c', 'user.name=fixture',
  '-c', 'user.email=fixture@example.invalid',
];

function git(cwd: string, args: string[]): string {
  return execFileSync('git', [...GIT_FIXTURE_CONFIG, ...args], { cwd, encoding: 'utf-8' }).trim();
}

function write(root: string, relativePath: string, content: string): void {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

function commitAll(root: string, message: string): string {
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']);
}

interface Fixture {
  root: string;
  packet: string;
  baseSha: string;
}

function makeRepo(): Fixture {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-state-fingerprint-')));
  createdRoots.add(root);
  git(root, ['init', '-q']);
  write(root, 'src/watched.txt', 'one\n');
  write(root, 'src/unwatched.txt', 'one\n');
  const baseSha = commitAll(root, 'base');
  const packet = path.join(root, 'specs', 'packet');
  fs.mkdirSync(packet, { recursive: true });
  return { root, packet, baseSha };
}

function watchSetBlock(paths: string[]): string {
  return [
    '<!-- ANCHOR:watch-set -->',
    '### Watch Set',
    '```text',
    ...paths,
    '```',
    '<!-- /ANCHOR:watch-set -->',
  ].join('\n');
}

function writeSpec(packet: string, block: string | null): void {
  fs.writeFileSync(path.join(packet, 'spec.md'), ['# Spec', '', block ?? 'No watch set here.', ''].join('\n'), 'utf-8');
}

function writeTasks(packet: string, lines: string[]): void {
  fs.writeFileSync(path.join(packet, 'tasks.md'), ['# Tasks', '', ...lines, ''].join('\n'), 'utf-8');
}

function writeAcceptance(packet: string, rows: string[]): void {
  fs.writeFileSync(path.join(packet, 'acceptance-criteria.md'), [
    '# Acceptance',
    '',
    '| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |',
    '|-------|-----|---------------------|--------------|--------|--------|-------------|',
    ...rows,
    '',
  ].join('\n'), 'utf-8');
}

function countingGit(): { runner: GitRunner; calls: string[][] } {
  const calls: string[][] = [];
  const runner: GitRunner = (args) => {
    calls.push(args);
    return execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  };
  return { runner, calls };
}

// Moves the watched file past the base commit, so a row pinned to the base is stale.
function moveWatchedFile(fixture: Fixture): string {
  write(fixture.root, 'src/watched.txt', 'two\n');
  return commitAll(fixture.root, 'move watched');
}

afterEach(() => {
  for (const root of createdRoots) fs.rmSync(root, { recursive: true, force: true });
  createdRoots.clear();
});

// ───────────────────────────────────────────────────────────────────
// Matrix: four row states crossed with three declaration states
// ───────────────────────────────────────────────────────────────────

type RowState = 'no marker' | 'unknown sha' | 'stale sha' | 'fresh sha';

function taskLineFor(state: RowState, fixture: Fixture): string {
  if (state === 'no marker') return '- [x] T001 Did the thing';
  if (state === 'unknown sha') return `- [x] T001 Did the thing [VERIFIED_AT:${UNKNOWN_SHA}]`;
  if (state === 'stale sha') return `- [x] T001 Did the thing [VERIFIED_AT:${fixture.baseSha}]`;
  // Fresh even though HEAD moved: only an unwatched file changed after the
  // recorded commit, which proves the rule reads the watch set and nothing else.
  write(fixture.root, 'src/unwatched.txt', 'two\n');
  commitAll(fixture.root, 'move unwatched');
  // The row quotes the marker convention before its own appended marker.
  return `- [x] T001 Document \`[VERIFIED_AT:<sha>]\` [VERIFIED_AT:${fixture.baseSha}]`;
}

const ROW_STATES: RowState[] = ['no marker', 'unknown sha', 'stale sha', 'fresh sha'];

describe('watch set absent', () => {
  for (const state of ROW_STATES) {
    it(`${state}: reports missing_watch_set and makes no git call`, () => {
      const fixture = makeRepo();
      writeSpec(fixture.packet, null);
      writeTasks(fixture.packet, [taskLineFor(state, fixture)]);
      if (state === 'stale sha') moveWatchedFile(fixture);
      const { runner, calls } = countingGit();

      const result = validateEvidenceStateFingerprint(fixture.packet, { ...ON, git: runner });

      expect(result.status).toBe('pass');
      expect(result.code).toBe('missing_watch_set');
      expect(calls).toHaveLength(0);
    });
  }
});

describe('watch set present', () => {
  const expected: Record<RowState, { status: string; code: string }> = {
    'no marker': { status: 'pass', code: 'missing_verified_at' },
    'unknown sha': { status: 'pass', code: 'unknown_commit' },
    'stale sha': { status: 'warn', code: 'stale' },
    'fresh sha': { status: 'pass', code: 'fresh' },
  };

  for (const state of ROW_STATES) {
    it(`${state}: reports ${expected[state].code}`, () => {
      const fixture = makeRepo();
      writeSpec(fixture.packet, watchSetBlock(['src/watched.txt']));
      writeTasks(fixture.packet, [taskLineFor(state, fixture)]);
      if (state === 'stale sha') moveWatchedFile(fixture);

      const result = validateEvidenceStateFingerprint(fixture.packet, ON);

      expect(result.status).toBe(expected[state].status);
      expect(result.code).toBe(expected[state].code);
      if (state === 'stale sha') {
        expect(result.details.some((detail) => detail.includes('T001') && detail.includes('src/watched.txt'))).toBe(true);
        // The repository root and a backticked entry are both in-repo paths that
        // cover the moved file; a path git never saw is kept and flagged.
        writeSpec(fixture.packet, watchSetBlock(['.']));
        expect(validateEvidenceStateFingerprint(fixture.packet, ON).code).toBe('stale');
        writeSpec(fixture.packet, watchSetBlock(['`src/watched.txt`', 'src/never.txt']));
        const quoted = validateEvidenceStateFingerprint(fixture.packet, ON);
        expect(quoted.code).toBe('stale');
        expect(quoted.details).toContain('path_not_in_history src/never.txt');
      }
      if (state === 'no marker') {
        expect(result.details.some((detail) => detail.includes('expected_digest='))).toBe(true);
        // A packet with no completed row at all verified nothing, so it is never fresh.
        writeTasks(fixture.packet, ['- [ ] T001 Not done yet']);
        expect(validateEvidenceStateFingerprint(fixture.packet, ON).code).toBe('missing_verified_at');
      }
    });
  }
});

describe('watch set naming only outside paths', () => {
  for (const state of ROW_STATES) {
    it(`${state}: reports path_outside_repo and compares no row`, () => {
      const fixture = makeRepo();
      writeSpec(fixture.packet, watchSetBlock(['/etc/hosts', '../outside.txt', 'src/../../escape.txt']));
      writeTasks(fixture.packet, [taskLineFor(state, fixture)]);
      if (state === 'stale sha') moveWatchedFile(fixture);

      const result = validateEvidenceStateFingerprint(fixture.packet, ON);

      expect(result.status).toBe('pass');
      expect(result.code).toBe('path_outside_repo');
      expect(result.details.filter((detail) => detail.startsWith('path_outside_repo'))).toHaveLength(3);
    });
  }
});

// ───────────────────────────────────────────────────────────────────
// Named cases outside the matrix
// ───────────────────────────────────────────────────────────────────

describe('named cases', () => {
  it('digest match: a Met acceptance row whose digest matches its text is fresh, read past an escaped pipe', () => {
    const fixture = makeRepo();
    writeSpec(fixture.packet, watchSetBlock(['src/watched.txt']));
    const row = (marker: string): string => `| AC-001 | REQ-001 | Given x, When y, Then z | \`jq -r .a \\| .b\` prints 1 | Met | - | ${marker} |`;
    writeAcceptance(fixture.packet, [row(fixture.baseSha)]);
    // By default the per-row digest hints collapse to one summary line.
    const summary = validateEvidenceStateFingerprint(fixture.packet, ON);
    expect(summary.details.some((detail) => detail.includes('expected_digest='))).toBe(false);
    expect(summary.details).toContain('1 fresh rows carry no digest; run evidence-state-fingerprint.js --folder <spec-folder> --digests to list them');
    const first = validateEvidenceStateFingerprint(fixture.packet, { ...ON, listDigests: true });
    const digest = first.details.join('\n').match(/AC-001 expected_digest=([0-9a-f]{12})/)?.[1];
    expect(first.code).toBe('fresh');
    expect(digest).toBeDefined();

    writeAcceptance(fixture.packet, [row(`${fixture.baseSha}:${digest}`)]);
    const result = validateEvidenceStateFingerprint(fixture.packet, ON);

    expect(result.status).toBe('pass');
    expect(result.code).toBe('fresh');
  });

  it('digest mismatch: a row edited after its digest was recorded warns as stale and names the row', () => {
    const fixture = makeRepo();
    writeSpec(fixture.packet, watchSetBlock(['src/watched.txt']));
    writeTasks(fixture.packet, [`- [x] T007 Original text [VERIFIED_AT:${fixture.baseSha}]`]);
    const digest = validateEvidenceStateFingerprint(fixture.packet, { ...ON, listDigests: true }).details.join('\n').match(/expected_digest=([0-9a-f]{12})/)?.[1];
    expect(digest).toBeDefined();

    writeTasks(fixture.packet, [`- [x] T007 Edited text [VERIFIED_AT:${fixture.baseSha}:${digest}]`]);
    const result = validateEvidenceStateFingerprint(fixture.packet, ON);

    expect(result.status).toBe('warn');
    expect(result.code).toBe('stale');
    expect(result.details.some((detail) => detail.includes('T007') && detail.includes('digest'))).toBe(true);
  });

  it('zero digest: a row carrying the all-zero placeholder is skipped as zero_fingerprint', () => {
    const fixture = makeRepo();
    writeSpec(fixture.packet, watchSetBlock(['src/watched.txt']));
    writeTasks(fixture.packet, [`- [x] T001 Placeholder [VERIFIED_AT:${UNKNOWN_SHA}:000000000000]`]);

    const result = validateEvidenceStateFingerprint(fixture.packet, ON);

    expect(result.status).toBe('pass');
    expect(result.code).toBe('zero_fingerprint');
  });

  it('not_opted_in: an off value disables the rule and a malformed value leaves it on', () => {
    const fixture = makeRepo();
    writeSpec(fixture.packet, watchSetBlock(['src/watched.txt']));
    writeTasks(fixture.packet, [`- [x] T001 Did it [VERIFIED_AT:${fixture.baseSha}]`]);
    moveWatchedFile(fixture);

    const off = validateEvidenceStateFingerprint(fixture.packet, { env: { SPECKIT_EVIDENCE_STATE_FINGERPRINT: '0' } });
    const malformed = validateEvidenceStateFingerprint(fixture.packet, { env: { SPECKIT_EVIDENCE_STATE_FINGERPRINT: 'maybe' } });

    expect(off.code).toBe('not_opted_in');
    expect(off.status).toBe('pass');
    expect(malformed.code).toBe('stale');
  });

  it('not_a_git_repo: a packet outside any repository compares nothing', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-state-fingerprint-nogit-'));
    createdRoots.add(root);
    writeSpec(root, watchSetBlock(['src/watched.txt']));
    writeTasks(root, [`- [x] T001 Did it [VERIFIED_AT:${UNKNOWN_SHA}]`]);
    const failingGit: GitRunner = () => {
      throw new Error('fatal: not a git repository');
    };

    const result = validateEvidenceStateFingerprint(root, { ...ON, git: failingGit });

    expect(result.status).toBe('pass');
    expect(result.code).toBe('not_a_git_repo');
  });

  it('malformed_watch_set: a fence opened and never closed is reported, not read', () => {
    const fixture = makeRepo();
    writeSpec(fixture.packet, ['<!-- ANCHOR:watch-set -->', '```text', 'src/watched.txt', '<!-- /ANCHOR:watch-set -->'].join('\n'));
    writeTasks(fixture.packet, [`- [x] T001 Did it [VERIFIED_AT:${fixture.baseSha}]`]);
    const { runner, calls } = countingGit();

    const result = validateEvidenceStateFingerprint(fixture.packet, { ...ON, git: runner });

    expect(result.status).toBe('pass');
    expect(result.code).toBe('malformed_watch_set');
    expect(calls).toHaveLength(0);
  });
});
