// ───────────────────────────────────────────────────────────────────
// MODULE: Run History Tests
// ───────────────────────────────────────────────────────────────────
//
// The history is a read of the records already on disk, so the cases cover
// the order it answers in across identities, that an entry carries the bot,
// exit and measures its record holds, that a record which does not parse is
// named rather than dropped, and that the read creates and writes nothing.
// The verb prints that same list. A bot's own child may read it because the
// read writes nothing a run marker has to refuse.
// Every case runs in a temp state root and is removed afterwards.

import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { readApproval } from '../lib/approval.js';
import { formatRunDetail, formatRunLine, listRunHistory, runDetail } from '../lib/run-history.js';
import { writeRunRecord } from '../lib/run-record.js';
import { identityStatePaths } from '../lib/state-root.js';
import { botWorld, IDENTITY, runCli } from './runner-support.js';
import { statusWorld, writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { RunHistoryEntry } from '../lib/run-history.js';
import type { PullRequestEvidence, RunRecord, WorktreeEvidence } from '../lib/run-record.js';
import type { RunChange } from '../lib/run-changes.js';

afterEach(cleanupTemp);

const OTHER = 'other/repo';

/** A failed create call whose push already landed. */
const PUSHED_FAILURE: PullRequestEvidence = {
  state: 'failed',
  reason: 'pr-api-failed',
  detail: 'HTTP 422: Validation Failed',
  branch: 'bots/fix',
  base: 'main',
  pushed: true,
  number: null,
  url: null,
};

/** The words that evidence reads as. */
const PUSHED_FAILURE_LINE = 'pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed';

/** Every path under a folder, recursively, so a read that made or removed anything shows as a difference. */
function pathsUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true }).map(String).sort();
}

describe('IO-15 run records are listed newest first', () => {
  it('lists every record across identities newest first', () => {
    const world = statusWorld();
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'b', runId: 'r2', dispatchedAt: '2026-11-20T10:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    writeRecord(world.stateRoot, { identity: OTHER, botId: 'c', runId: 'r3', dispatchedAt: '2026-11-20T09:30:00.000Z', repositoryPath: '/checkouts/other-repo' });

    const history = listRunHistory(world.stateRoot);
    expect(history.entries.map((entry) => entry.runId)).toEqual(['r2', 'r3', 'r1']);
    expect(history.skipped).toEqual([]);
  });

  it('orders two runs of one instant by run id, highest first', () => {
    const world = statusWorld();
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'b', runId: 'r2', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });

    const history = listRunHistory(world.stateRoot);
    expect(history.entries.map((entry) => entry.runId)).toEqual(['r2', 'r1']);
  });

  it('keeps an unknown duration and cost null', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const rewritten = writeRunRecord(world.stateRoot, {
      ...record,
      budget: { ...record.budget, measured: { iterations: null, elapsedMinutes: null, costUsd: null, costSource: null } },
    });
    expect(rewritten.ok).toBe(true);

    const entries = listRunHistory(world.stateRoot).entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].durationMinutes).toBeNull();
    expect(entries[0].costUsd).toBeNull();
  });

  it('carries the bot, exit and measures of the record', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const measuredRecord: RunRecord = {
      ...record,
      budget: { ...record.budget, measured: { iterations: 1, elapsedMinutes: 12.25, costUsd: 0.4567891, costSource: 'executor@subscription' } },
    };
    const rewritten = writeRunRecord(world.stateRoot, measuredRecord);
    expect(rewritten.ok).toBe(true);

    const entries = listRunHistory(world.stateRoot).entries;
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry.botId).toBe('a');
    expect(entry.exitReason).toBe('converged');
    expect(entry.exitClass).toBeNull();
    expect(formatRunLine(entry)).toBe('2026-11-20T09:00:00.000Z\tacme/tool\ta\tr1\tconverged\tduration 12.3m\tcost $0.4568');
    // The plain line keeps its old form whatever source the record names; only the JSON read carries the source.
    expect(entry.costSource).toBe('executor@subscription');
    const detail = runDetail(measuredRecord, null, null);
    expect(detail.costSource).toBe('executor@subscription');
    expect(formatRunDetail(detail)).toEqual(formatRunDetail({ ...detail, costSource: null }));
    expect(formatRunDetail(detail)).toContain('duration 12.3m cost $0.4568');

    const unmeasured: RunHistoryEntry = {
      identity: IDENTITY,
      botId: 'a',
      runId: 'r2',
      dispatchedAt: '2026-11-20T09:00:00.000Z',
      exitReason: 'converged',
      exitClass: null,
      durationMinutes: null,
      costUsd: null,
      costSource: null,
    };
    expect(formatRunLine(unmeasured).endsWith('\tduration -\tcost -')).toBe(true);
    expect(formatRunLine({ ...unmeasured, costSource: 'unpriced:deepseek-flash' })).toBe(formatRunLine(unmeasured));
  });

  it('names a record that does not parse and still lists the rest', () => {
    const world = statusWorld();
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const broken = join(identityStatePaths(world.stateRoot, IDENTITY).records, 'broken.json');
    writeFileSync(broken, 'not json');

    const history = listRunHistory(world.stateRoot);
    expect(history.skipped).toEqual([broken]);
    expect(history.entries.map((entry) => entry.runId)).toEqual(['r1']);
  });

  it('writes nothing and answers empty for a state root that is absent', () => {
    const world = statusWorld();
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const before = pathsUnder(world.stateRoot);
    listRunHistory(world.stateRoot);
    expect(pathsUnder(world.stateRoot)).toEqual(before);

    const missing = join(tempDir('bots-history-'), 'never-made');
    expect(listRunHistory(missing)).toEqual({ entries: [], skipped: [] });
    expect(existsSync(missing)).toBe(false);
  });

  it('bots runs prints one line per record, newest first', () => {
    const world = botWorld();
    const one = runCli(world, ['run', 'manual-ok']);
    expect(one.status).toBe(0);
    const two = runCli(world, ['run', 'manual-ok']);
    expect(two.status).toBe(0);

    const listed = runCli(world, ['runs']);
    expect(listed.status).toBe(0);
    expect(listed.stderr).toBe('');
    const lines = listed.stdout.split('\n').filter((line) => line !== '');
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\t/);
      expect(line).toContain(`\t${IDENTITY}\tmanual-ok\t`);
    }
    // The newest record prints first. Two runs of one instant may tie, so the first line is never earlier.
    const [firstLine, secondLine] = lines;
    expect(Date.parse(firstLine.split('\t')[0])).toBeGreaterThanOrEqual(Date.parse(secondLine.split('\t')[0]));

    const json = runCli(world, ['runs', '--json']);
    expect(json.status).toBe(0);
    const payload = JSON.parse(json.stdout) as { runs: RunHistoryEntry[]; skipped: string[] };
    expect(payload.runs).toHaveLength(2);
    expect(payload.skipped).toEqual([]);
    expect(payload.runs[0].runId).toBe(firstLine.split('\t')[3]);
  }, 120_000);

  it('bots runs names a record that does not read on stderr', () => {
    const world = botWorld();
    const ran = runCli(world, ['run', 'manual-ok']);
    expect(ran.status).toBe(0);
    // A record that does not read is named on stderr, so a short list never reads as the whole history.
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).records, 'broken.json'), 'not json');

    const listed = runCli(world, ['runs']);
    expect(listed.status).toBe(0);
    expect(listed.stdout.split('\n').filter((line) => line !== '')).toHaveLength(1);
    expect(listed.stderr).toContain('broken.json did not read and was left out');
  }, 120_000);

  it('bots runs answers inside a bot run', () => {
    const world = botWorld();
    // The read writes nothing, so a run marker changes no answer it gives.
    const child = { ...world, env: { ...world.env, SKILLED_BOT_RUN_ID: 'x' } };
    const listed = runCli(child, ['runs']);
    expect(listed.status).toBe(0);
    expect(listed.stdout).toContain('bots: no runs recorded');
    expect(listed.stderr).not.toContain('child-write-refused');
  }, 120_000);

  it('carries the pull request evidence and its line into the run detail', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });

    // A bot that declares no pull request step carries neither key and prints no line.
    const bare = runDetail(record, null, null);
    expect(bare.pullRequest).toBeNull();
    expect(bare.pullRequestLine).toBeNull();
    expect(formatRunDetail(bare).some((line) => line.startsWith('pr'))).toBe(false);

    const detail = runDetail({ ...record, evidence: { ...record.evidence, pullRequest: PUSHED_FAILURE } }, null, null);
    expect(detail.pullRequest).toEqual(PUSHED_FAILURE);
    expect(detail.pullRequestLine).toBe(PUSHED_FAILURE_LINE);
    expect(formatRunDetail(detail)).toContain(PUSHED_FAILURE_LINE);
  });

  it('prints the pull request line after the delivery lines', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const lines = formatRunDetail(runDetail({ ...record, evidence: { ...record.evidence, pullRequest: PUSHED_FAILURE } }, null, null));
    const at = lines.indexOf(PUSHED_FAILURE_LINE);
    expect(at).toBeGreaterThan(-1);
    expect(lines[at - 1]).toMatch(/^delivery /);
    expect(lines[at + 1]).toMatch(/^run folder /);
  });

  it('names the work commit of a kept tree after its branch, and adds nothing for a tree without one', () => {
    const world = statusWorld();
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'a', runId: 'r1', dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: '/checkouts/acme-tool' });
    const workCommit = '0123456789ab'.padEnd(40, 'c');
    const worktree = { postureSource: 'definition' as const, baseCommit: workCommit, links: [], createdDirs: [], setupMs: 1, disposition: 'kept' as const, keptReason: 'dirty', detail: null };
    const change: RunChange = { state: 'read', files: [{ path: 'a.txt', status: 'changed', top: false, added: null, removed: null }], folders: [], added: null, removed: null };
    const detailOf = (tree: WorktreeEvidence) => runDetail({ ...record, evidence: { ...record.evidence, worktreePath: '/trees/001-bot-a', branch: 'worktrees/001-bot-a', worktree: tree } }, null, change);

    const plain = detailOf(worktree);
    expect(plain.worktree).toEqual({ path: '/trees/001-bot-a', branch: 'worktrees/001-bot-a', keptReason: 'dirty', diffStat: '1 file changed' });
    expect(formatRunDetail(plain)).toContain('worktree /trees/001-bot-a branch worktrees/001-bot-a kept dirty: 1 file changed');

    const atCommit = detailOf({ ...worktree, workCommit });
    expect(atCommit.worktree).toEqual({ ...plain.worktree, workCommit });
    expect(formatRunDetail(atCommit)).toContain('worktree /trees/001-bot-a branch worktrees/001-bot-a commit 0123456789ab kept dirty: 1 file changed');
  });

  it('run detail carries the success line since the approval', () => {
    const world = botWorld();
    const first = runCli(world, ['run', 'manual-ok']);
    expect(first.status, first.stderr).toBe(0);
    const second = runCli(world, ['run', 'manual-ok']);
    expect(second.status, second.stderr).toBe(0);
    const approval = readApproval(world.stateRoot, IDENTITY, 'manual-ok');
    if (approval === null) throw new Error('no approval');
    const history = listRunHistory(world.stateRoot);
    const runId = history.entries[0]?.runId;
    if (runId === undefined) throw new Error('no run recorded');

    const json = runCli(world, ['runs', 'show', runId, '--json']);
    expect(json.status, json.stderr).toBe(0);
    const payload = JSON.parse(json.stdout) as { run: { sinceApproval: { approvedAt: string; done: number; failed: number } | null } };
    expect(payload.run.sinceApproval).toEqual({ approvedAt: approval.approvedAt, done: 2, failed: 0 });

    const text = runCli(world, ['runs', 'show', runId]);
    expect(text.status, text.stderr).toBe(0);
    expect(text.stdout).toContain(`since approval ${approval.approvedAt}: 2 of 2 runs done`);
  }, 120_000);
});
