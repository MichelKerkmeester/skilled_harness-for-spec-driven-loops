// ───────────────────────────────────────────────────────────────────
// MODULE: Status Index Tests
// ───────────────────────────────────────────────────────────────────
//
// The index is derived, so the key test is parity: build it, delete it,
// rebuild it, and find the same rows. The rest prove the pragmas, the stale
// signal, every retention bound and its folder boundary, that a run row is
// never rewritten, and that a damaged file or binding is reported with the
// rebuild named, never answered from the run folders. Every case runs in
// temp folders.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appendMessage, conversationFile, humanMessage } from '../lib/conversation.js';
import { identityKey } from '../lib/identity.js';
import { writeRunRecord } from '../lib/run-record.js';
import { agentLogFile, agentLogFolder, identityStatePaths, runRoot, statusIndexFile, writeGenerationStamp } from '../lib/state-root.js';
import { formatStatus, statusReport } from '../lib/status.js';
import { AGENT_LOG_CAP_BYTES, applyRetention, executeRetention, identityRowCount, indexRunRecord, openIndex, readIndex, rebuildIndex, recordUpdatedAt, retireIdentity, summarizeRecord, trimAgentLog } from '../lib/status-index.js';
import { statusCheckout, statusWorld, writeRecord, writeStatusItem } from './status-support.js';
import { cleanupTemp, HAS_SKILLED, tempDir } from './support.js';

import type { BotStatusRow, StatusReport } from '../lib/status.js';
import type { IndexSnapshot, RunSummary } from '../lib/status-index.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';

function at(minute: number): string {
  return new Date(Date.UTC(2026, 10, 20, 9, minute)).toISOString();
}

function runId(n: number): string {
  return `r${String(n).padStart(3, '0')}`;
}

/** The snapshot without its two build times, which differ between two builds. */
function withoutBuiltAt(snapshot: IndexSnapshot): Omit<IndexSnapshot, 'builtAt' | 'updatedAt'> {
  const { builtAt: _builtAt, updatedAt: _updatedAt, ...rest } = snapshot;
  return rest;
}

function snapshotOf(stateRoot: string): IndexSnapshot {
  const opened = openIndex(stateRoot);
  if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
  try {
    return readIndex(opened.value);
  } finally {
    opened.value.close();
  }
}

function rebuildOrThrow(stateRoot: string, now?: Date) {
  const built = rebuildIndex(stateRoot, now === undefined ? {} : { now });
  if (!built.ok) throw new Error(`${built.reason} ${built.detail ?? ''}`);
  return built.value;
}

describe('opening the index', () => {
  it('reads back WAL, a 5000 ms busy timeout and full sync from a freshly opened index, owner-only', () => {
    const world = statusWorld();
    rebuildOrThrow(world.stateRoot);
    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(opened.reason);
    try {
      expect(opened.value.db.pragma('journal_mode', { simple: true })).toBe('wal');
      expect(opened.value.db.pragma('busy_timeout', { simple: true })).toBe(5000);
      expect(opened.value.db.pragma('synchronous', { simple: true })).toBe(2);
    } finally {
      opened.value.close();
    }
    const path = statusIndexFile(world.stateRoot);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(statSync(join(world.stateRoot, 'index')).mode & 0o777).toBe(0o700);
    // Closing the last connection leaves no write-ahead side file behind.
    expect(readdirSync(join(world.stateRoot, 'index')).sort()).toEqual(['status.sqlite']);
  });

  it('names the file and the rebuild for a truncated index, and for a binding that does not load', () => {
    const world = statusWorld();
    rebuildOrThrow(world.stateRoot);
    const path = statusIndexFile(world.stateRoot);
    writeFileSync(path, readFileSync(path).subarray(0, 40));
    const corrupt = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    expect(corrupt.ok).toBe(false);
    if (corrupt.ok) return;
    expect(corrupt.reason).toBe('index-unreadable');
    expect(corrupt.detail).toContain(path);
    expect(corrupt.detail).toContain('--rebuild');

    const noBinding = statusReport({
      stateRoot: world.stateRoot,
      seams: world.seams,
      loader: () => {
        throw new Error('NODE_MODULE_VERSION mismatch');
      },
    });
    expect(noBinding).toMatchObject({ ok: false, reason: 'index-binding-failed' });
    if (!noBinding.ok) expect(noBinding.detail).toContain('--rebuild');
  });

  it('accepts a write into an index built by the old DDL', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));

    // An index built before the row existed carries a schema version and a builtAt and no updatedAt.
    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(opened.reason);
    try {
      opened.value.db.prepare("DELETE FROM meta WHERE key = 'updatedAt'").run();
    } finally {
      opened.value.close();
    }

    const reopened = openIndex(world.stateRoot);
    if (!reopened.ok) throw new Error(`${reopened.reason} ${reopened.detail ?? ''}`);
    try {
      expect(readIndex(reopened.value).updatedAt).toBeNull();
      const columns = reopened.value.db.prepare('PRAGMA table_info(runs)').all();
      const second = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
      indexRunRecord(reopened.value, { ...second, actor: 'ada' }, { skippedSlotsPerSummary: 10 });
      recordUpdatedAt(reopened.value, '2026-11-23T12:00:00.000Z');
      const snapshot = readIndex(reopened.value);
      const row = snapshot.runs.find((candidate) => candidate.runId === runId(2));
      expect(JSON.parse(row?.summary ?? '{}')).toMatchObject({ actor: 'ada' });
      expect(snapshot.updatedAt).toBe('2026-11-23T12:00:00.000Z');
      expect(snapshot.builtAt).toBe('2026-11-21T00:00:00.000Z');
      // The row lives in the meta table, so the runs table keeps the columns it was built with.
      expect(reopened.value.db.prepare('PRAGMA table_info(runs)').all()).toEqual(columns);
    } finally {
      reopened.value.close();
    }
  });
});

describe('building and rebuilding', () => {
  it('indexes three runs with a builtAt, and a rebuild after deleting the file gives the same rows', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    for (const n of [1, 2, 3]) {
      writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(n), dispatchedAt: at(n), repositoryPath: checkout, skilledTree: world.skilledTree });
    }
    const first = rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));
    expect(first.runs).toBe(3);
    const before = snapshotOf(world.stateRoot);
    expect(before.runs).toHaveLength(3);
    expect(before.builtAt).toBe('2026-11-21T00:00:00.000Z');

    rmSync(statusIndexFile(world.stateRoot));
    rebuildOrThrow(world.stateRoot, new Date('2026-11-22T00:00:00Z'));
    const after = snapshotOf(world.stateRoot);
    expect(after.builtAt).toBe('2026-11-22T00:00:00.000Z');
    expect(withoutBuiltAt(after)).toEqual(withoutBuiltAt(before));
    // The delivery target can carry a token and is never copied into the index.
    expect(readFileSync(statusIndexFile(world.stateRoot)).includes('T0KEN')).toBe(false);
  });

  it('says it is stale, with builtAt, once a run writes a newer generation stamp', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeGenerationStamp(world.stateRoot, IDENTITY);
    rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));
    const fresh = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    expect(fresh).toMatchObject({ ok: true, value: { stale: false } });

    writeGenerationStamp(world.stateRoot, IDENTITY);
    // A read brings a stale identity up to date, so a moved stamp alone no longer leaves the index stale.
    const moved = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    expect(moved).toMatchObject({ ok: true, value: { stale: false } });

    // Stale now means a refresh that could not complete, so the stamp moves again and the item folder stops listing.
    writeGenerationStamp(world.stateRoot, IDENTITY);
    const needsYou = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    mkdirSync(needsYou, { recursive: true });
    chmodSync(needsYou, 0o000);
    try {
      const stale = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
      if (!stale.ok) throw new Error(stale.reason);
      expect(stale.value.stale).toBe(true);
      expect(stale.value.staleIdentities).toEqual([IDENTITY]);
      const text = formatStatus(stale.value).join('\n');
      expect(text).toContain('stale');
      expect(text).toContain('2026-11-21T00:00:00.000Z');
    } finally {
      chmodSync(needsYou, 0o700);
    }
  });

  it('carries the actor in the run summary', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    const first = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    const named = writeRunRecord(world.stateRoot, { ...first, actor: 'ada' });
    if (!named.ok) throw new Error(named.reason);

    rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));
    const snapshot = snapshotOf(world.stateRoot);
    const summaries = snapshot.runs.map((row) => JSON.parse(row.summary) as RunSummary);
    expect(summaries.map((summary) => summary.actor)).toEqual(['ada', null]);
    // A build stamps both times with the same instant.
    expect(snapshot.updatedAt).toBe(snapshot.builtAt);
  });

  it('summary carries the run\'s approval key', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    const key = `sha256:${'1'.repeat(64)}`;
    const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    const stamped = { ...record, identity: { ...record.identity, approvalKey: key } };
    const saved = writeRunRecord(world.stateRoot, stamped);
    if (!saved.ok) throw new Error(saved.reason);
    const legacy = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    expect(summarizeRecord(stamped, 10).approvalKey).toBe(key);
    expect(summarizeRecord(legacy, 10).approvalKey ?? null).toBeNull();

    rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));
    const snapshot = snapshotOf(world.stateRoot);
    const summaries = snapshot.runs.map((row) => JSON.parse(row.summary) as RunSummary);
    expect(summaries.find((summary) => summary.runId === runId(1))?.approvalKey).toBe(key);
    expect(summaries.find((summary) => summary.runId === runId(2))?.approvalKey ?? null).toBeNull();
  });
});

describe('retention', () => {
  it('cuts index rows, run folders and the skipped-slot list to their bounds from bots/config.json', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { indexRowsPerIdentity: 5, runFoldersPerBot: 3, skippedSlotsPerSummary: 4 } });
    for (let n = 1; n <= 8; n += 1) {
      const slots = Array.from({ length: 10 }, (_, i) => at(i));
      writeRecord(world.stateRoot, {
        identity: IDENTITY,
        botId: 'nightly',
        runId: runId(n),
        dispatchedAt: at(10 + n),
        repositoryPath: checkout,
        skilledTree: world.skilledTree,
        skippedSlots: n === 8 ? { count: 10, slots, first: slots[0] ?? null, last: slots[9] ?? null } : null,
      });
    }
    rebuildOrThrow(world.stateRoot);
    const snapshot = snapshotOf(world.stateRoot);
    expect(snapshot.runs.map((run) => run.runId)).toEqual([runId(4), runId(5), runId(6), runId(7), runId(8)]);
    const runsFolder = join(runRoot(world.skilledTree), identityKey(IDENTITY), 'runs');
    expect(readdirSync(runsFolder).sort()).toEqual([runId(6), runId(7), runId(8)]);
    const newest = JSON.parse(snapshot.runs[4]?.summary ?? '{}') as { skippedSlots: { count: number; slots: string[] } };
    expect(newest.skippedSlots.count).toBe(10);
    expect(newest.skippedSlots.slots).toHaveLength(4);
    // Run records are the source and are never deleted by retention.
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).records)).toHaveLength(8);
  });

  it('never rewrites a run row: every kept row stays byte-identical to its first write', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { indexRowsPerIdentity: 5 } });
    rebuildOrThrow(world.stateRoot);
    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(opened.reason);
    const firstWrite = new Map<string, string>();
    const dump = () => readIndex(opened.value).runs;
    try {
      const retention = { skippedSlotsPerSummary: 100 };
      const records = [];
      for (let n = 1; n <= 9; n += 1) {
        const record = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(n), dispatchedAt: at(n), repositoryPath: checkout, skilledTree: world.skilledTree });
        records.push(record);
        indexRunRecord(opened.value, record, retention);
        const row = dump().find((candidate) => candidate.runId === runId(n));
        firstWrite.set(runId(n), JSON.stringify(row));
      }
      // A later pass records delivery and even a different exit; the terminal row must not move.
      const changed = { ...records[8], exit: { reason: 'tampered', class: null, needsYouItemId: null }, delivery: [] } as unknown as (typeof records)[number];
      indexRunRecord(opened.value, changed, retention);
      applyRetention(opened.value, world.stateRoot, identityKey(IDENTITY), { indexRowsPerIdentity: 5, runFoldersPerBot: 200, skippedSlotsPerSummary: 100, closedNeedsYouPerIdentity: 200, doneRequestsPerIdentity: 200 });
      const kept = dump();
      expect(kept).toHaveLength(5);
      for (const row of kept) expect(JSON.stringify(row)).toBe(firstWrite.get(row.runId));
      expect(readIndex(opened.value).deliveries.filter((entry) => entry.runId === runId(9))).toEqual([]);
    } finally {
      opened.value.close();
    }
  });

  it('deletes run folders only inside the identity runs folder: a link out and another identity folder stay', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { runFoldersPerBot: 1 } });
    const runsFolder = join(runRoot(world.skilledTree), identityKey(IDENTITY), 'runs');
    mkdirSync(runsFolder, { recursive: true });
    const outside = tempDir('bots-outside-');
    writeFileSync(join(outside, 'keep.txt'), 'outside the runs folder');
    symlinkSync(outside, join(runsFolder, runId(1)));
    const other = writeRecord(world.stateRoot, { identity: 'acme/other', botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeFileSync(join(other.evidence.runFolder, 'evidence.txt'), 'another identity');

    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, runFolder: join(runsFolder, runId(1)) });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(3), dispatchedAt: at(3), repositoryPath: checkout, runFolder: other.evidence.runFolder });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(4), dispatchedAt: at(4), repositoryPath: checkout, skilledTree: world.skilledTree });
    const old = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(0), dispatchedAt: at(0), repositoryPath: checkout, skilledTree: world.skilledTree });

    const built = rebuildOrThrow(world.stateRoot);
    expect(readFileSync(join(outside, 'keep.txt'), 'utf8')).toBe('outside the runs folder');
    expect(readFileSync(join(other.evidence.runFolder, 'evidence.txt'), 'utf8')).toBe('another identity');
    expect(built.retention.runFoldersRefused.sort()).toEqual([join(runsFolder, runId(1)), other.evidence.runFolder].sort());
    expect(built.retention.runFoldersDeleted).toEqual([old.evidence.runFolder]);
    expect(existsSync(old.evidence.runFolder)).toBe(false);
  });

  it('keeps the closed-item bound and every open item, deleting only closed item files', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY, { retention: { closedNeedsYouPerIdentity: 4 } });
    const now = new Date('2026-11-23T12:00:00Z');
    for (let n = 1; n <= 7; n += 1) {
      writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: `a${n}`, createdAt: at(n), expiresAt: '2026-12-30T00:00:00.000Z', answer: 'merge', resumeRequestId: `req-a${n}` });
    }
    for (let n = 1; n <= 7; n += 1) {
      writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: `e${n}`, createdAt: at(20 + n), expiresAt: '2026-11-21T00:00:00.000Z' });
    }
    for (let n = 1; n <= 3; n += 1) {
      writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: `o${n}`, createdAt: at(n), expiresAt: '2026-12-30T00:00:00.000Z' });
    }
    rebuildOrThrow(world.stateRoot, now);
    const files = readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou).sort();
    expect(files).toHaveLength(4 + 3);
    expect(files).toEqual(expect.arrayContaining(['o1.json', 'o2.json', 'o3.json']));
    // The four newest closed items are the newest expired ones.
    expect(files.filter((name) => name.startsWith('e'))).toEqual(['e4.json', 'e5.json', 'e6.json', 'e7.json']);
    expect(snapshotOf(world.stateRoot).items).toHaveLength(7);
  });

  it('keeps the newest done requests and removes the rest, leaving the claimed, seen and quarantine folders alone', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { doneRequestsPerIdentity: 2 } });
    // A done request belongs to an identity the index holds a row of, so the identity has one run.
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    const requests = identityStatePaths(world.stateRoot, IDENTITY).requests;
    for (const folder of [requests.done, requests.claimed, requests.seen, requests.quarantine]) mkdirSync(folder, { recursive: true });
    for (const [index, name] of ['rq-a', 'rq-b', 'rq-c'].entries()) writeFileSync(join(requests.done, `${name}.json`), JSON.stringify({ enqueuedAt: at(index + 1) }));
    writeFileSync(join(requests.claimed, 'rq-claimed.json'), '{"enqueuedAt":"2026-11-20T09:00:00.000Z"}');
    writeFileSync(join(requests.seen, 'marker.txt'), 'seen');
    writeFileSync(join(requests.quarantine, 'rq-stop.json'), '{"enqueuedAt":"2026-11-20T09:00:00.000Z"}');

    const built = rebuildOrThrow(world.stateRoot);
    expect(readdirSync(requests.done).sort()).toEqual(['rq-b.json', 'rq-c.json']);
    expect(built.retention.doneRequestsDeleted).toEqual([join(requests.done, 'rq-a.json')]);
    expect(readdirSync(requests.claimed)).toEqual(['rq-claimed.json']);
    expect(readdirSync(requests.seen)).toEqual(['marker.txt']);
    expect(readdirSync(requests.quarantine)).toEqual(['rq-stop.json']);
  });

  it('removes a planned done request only from its own identity\'s done folder, never another\'s or through a link', () => {
    const world = statusWorld();
    const own = identityStatePaths(world.stateRoot, IDENTITY).requests;
    const other = identityStatePaths(world.stateRoot, 'acme/other').requests;
    for (const folder of [own.done, other.done]) mkdirSync(folder, { recursive: true });
    writeFileSync(join(own.done, 'rq-own.json'), '{}');
    writeFileSync(join(other.done, 'rq-other.json'), '{}');
    symlinkSync(join(other.done, 'rq-other.json'), join(own.done, 'rq-link.json'));

    const report = executeRetention({
      rowsDeleted: 0,
      runFolders: [],
      itemFiles: [],
      doneFiles: [
        { path: join(own.done, 'rq-own.json'), identity: IDENTITY },
        { path: join(other.done, 'rq-other.json'), identity: IDENTITY },
        { path: join(own.done, 'rq-link.json'), identity: IDENTITY },
      ],
      agentLogs: [],
      conversations: null,
    });
    expect(report.doneRequestsDeleted).toEqual([join(own.done, 'rq-own.json')]);
    expect(readdirSync(own.done)).toEqual(['rq-link.json']);
    expect(readdirSync(other.done)).toEqual(['rq-other.json']);
  });
});

describe('retention of agent logs and conversations', () => {
  /** Store one human message of a conversation at the given time. */
  function talk(stateRoot: string, conversationId: string, when: string): void {
    const path = conversationFile(stateRoot, IDENTITY, conversationId);
    if (!path.ok) throw new Error(path.reason);
    const appended = appendMessage(path.value, humanMessage({ id: `m-${conversationId}`, conversationId, botId: 'hello', text: 'hi', by: 'ada', at: new Date(when) }), { create: true });
    if (!appended.ok) throw new Error(appended.reason);
  }

  it('trims an agent log over the cap to its newest whole lines, in place, and leaves a log under the cap alone', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY);
    const big = agentLogFile(world.stateRoot, IDENTITY, 'com.skilled.bots.acme-tool.listen-slack');
    const small = agentLogFile(world.stateRoot, IDENTITY, 'com.skilled.bots.acme-tool.drain');
    mkdirSync(agentLogFolder(world.stateRoot, IDENTITY), { recursive: true });
    // Numbered lines of 40 bytes each, so the oldest and the newest line can be told apart after the cut.
    const line = (n: number): string => `bots: slack connect failed ${String(n).padStart(11, '0')}\n`;
    const count = Math.ceil((AGENT_LOG_CAP_BYTES * 2) / line(0).length);
    writeFileSync(big, Array.from({ length: count }, (_, n) => line(n)).join(''));
    writeFileSync(small, 'one quiet line\n');
    const inode = statSync(big).ino;

    const built = rebuildOrThrow(world.stateRoot);
    const kept = readFileSync(big, 'utf8');
    expect(Buffer.byteLength(kept)).toBeLessThanOrEqual(AGENT_LOG_CAP_BYTES);
    expect(kept.endsWith(line(count - 1))).toBe(true);
    // The cut lands on a line start, so the first kept line is whole and the oldest lines are gone.
    expect(kept.startsWith('bots: slack connect failed ')).toBe(true);
    expect(kept).not.toContain(line(0));
    // Trimmed in place, so a job holding the file open for append keeps writing to the same file.
    expect(statSync(big).ino).toBe(inode);
    expect(readFileSync(small, 'utf8')).toBe('one quiet line\n');
    expect(built.retention.agentLogsTrimmed).toEqual([big]);
    expect(readdirSync(agentLogFolder(world.stateRoot, IDENTITY)).sort()).toEqual(['com.skilled.bots.acme-tool.drain.log', 'com.skilled.bots.acme-tool.listen-slack.log']);
  });

  it('keeps the newest lines when a second trim of the same log runs inside the first, round after round', () => {
    const folder = tempDir('bots-trim-race-');
    const log = join(folder, 'job.log');
    const cap = 4096;
    const line = (n: number): string => `retry ${String(n).padStart(8, '0')}\n`;
    let next = 0;
    for (let round = 0; round < 20; round += 1) {
      // Each round the job has written past the cap again, and two sweeps meet on the log.
      writeFileSync(log, Array.from({ length: 600 }, () => line(next++)).join(''), { flag: 'a' });
      trimAgentLog(log, cap, { afterSizeRead: () => { trimAgentLog(log, cap); } });
      const kept = readFileSync(log, 'utf8');
      expect(Buffer.byteLength(kept), `round ${round}`).toBeGreaterThan(cap / 2);
      expect(Buffer.byteLength(kept), `round ${round}`).toBeLessThanOrEqual(cap);
      expect(kept.endsWith(line(next - 1)), `round ${round}`).toBe(true);
    }
  });

  it('leaves a log another trim holds, and takes over a lock a dead trim left behind', () => {
    const folder = tempDir('bots-trim-lock-');
    const log = join(folder, 'job.log');
    const cap = 4096;
    writeFileSync(log, 'retry line\n'.repeat(1000));
    writeFileSync(`${log}.trim.lock`, '');
    expect(trimAgentLog(log, cap)).toBe(false);
    expect(statSync(log).size).toBe(11_000);
    const old = new Date(Date.now() - 10 * 60_000);
    utimesSync(`${log}.trim.lock`, old, old);
    expect(trimAgentLog(log, cap)).toBe(true);
    expect(statSync(log).size).toBeLessThanOrEqual(cap);
    expect(existsSync(`${log}.trim.lock`)).toBe(false);
  });

  it('gives up a stale-lock takeover when the file moved carries another token, even under the same inode', () => {
    const folder = tempDir('bots-trim-takeover-');
    const log = join(folder, 'job.log');
    const lock = `${log}.trim.lock`;
    writeFileSync(log, 'retry line\n'.repeat(1000));
    writeFileSync(lock, 'dead-trim');
    const old = new Date(Date.now() - 10 * 60_000);
    utimesSync(lock, old, old);
    const inode = statSync(lock).ino;
    // Between this trim's stale judgment and its takeover, the lock comes to carry another trim's token in the
    // same inode, the way a file system that hands a freed inode number to the next file would leave it.
    const other = (): void => {
      writeFileSync(lock, 'other-trim');
    };
    expect(trimAgentLog(log, 4096, { afterStaleJudged: other })).toBe(false);
    expect(statSync(log).size).toBe(11_000);
    expect(inode).toBeGreaterThan(0);
    // The moved lock is not put back, so nothing is left behind once both trims end.
    expect(readdirSync(folder).sort()).toEqual(['job.log']);
  });

  it('aborts before the cut when its lock was taken from it, and releases only its own lock', () => {
    const folder = tempDir('bots-trim-release-');
    const log = join(folder, 'job.log');
    const lock = `${log}.trim.lock`;
    writeFileSync(log, 'retry line\n'.repeat(1000));
    const steal = (): void => {
      rmSync(lock);
      writeFileSync(lock, 'other-trim');
    };
    expect(trimAgentLog(log, 4096, { afterSizeRead: steal })).toBe(false);
    expect(statSync(log).size).toBe(11_000);
    expect(readFileSync(lock, 'utf8')).toBe('other-trim');
  });

  it('never trims through a link in the agent log folder', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY);
    const outside = join(tempDir('bots-outside-'), 'kept.log');
    writeFileSync(outside, 'x'.repeat(AGENT_LOG_CAP_BYTES + 10));
    mkdirSync(agentLogFolder(world.stateRoot, IDENTITY), { recursive: true });
    symlinkSync(outside, agentLogFile(world.stateRoot, IDENTITY, 'linked'));
    const built = rebuildOrThrow(world.stateRoot);
    expect(statSync(outside).size).toBe(AGENT_LOG_CAP_BYTES + 10);
    expect(built.retention.agentLogsTrimmed).toEqual([]);
  });

  it('removes a conversation older than the default conversation age and keeps a recent one, so the removed transcript is gone', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY);
    const now = new Date('2026-12-13T00:00:00.000Z');
    talk(world.stateRoot, 'old-talk', '2026-10-01T00:00:00.000Z');
    talk(world.stateRoot, 'fresh-talk', '2026-12-10T00:00:00.000Z');
    const built = rebuildOrThrow(world.stateRoot, now);
    expect(built.retention.conversationsDeleted).toEqual(['old-talk']);
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).conversations)).toEqual(['fresh-talk.jsonl']);
  });

  it('keeps every conversation when channels.conversationDays is 0, and honours a shorter age a repository sets', () => {
    const keepAll = statusWorld();
    statusCheckout(keepAll, IDENTITY, { channels: { conversationDays: 0 } });
    const now = new Date('2026-12-13T00:00:00.000Z');
    talk(keepAll.stateRoot, 'ancient', '2019-06-01T00:00:00.000Z');
    expect(rebuildOrThrow(keepAll.stateRoot, now).retention.conversationsDeleted).toEqual([]);
    expect(readdirSync(identityStatePaths(keepAll.stateRoot, IDENTITY).conversations)).toEqual(['ancient.jsonl']);

    const short = statusWorld();
    statusCheckout(short, IDENTITY, { channels: { conversationDays: 2 } });
    talk(short.stateRoot, 'last-week', '2026-12-06T00:00:00.000Z');
    talk(short.stateRoot, 'today', '2026-12-12T12:00:00.000Z');
    expect(rebuildOrThrow(short.stateRoot, now).retention.conversationsDeleted).toEqual(['last-week']);
  });
});

describe('what retention never deletes', () => {
  it('keeps an answered item whose resume is queued, claimed or not yet recorded, past the bound', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY, { retention: { closedNeedsYouPerIdentity: 1 } });
    const now = new Date('2026-11-23T12:00:00Z');
    const requests = identityStatePaths(world.stateRoot, IDENTITY).requests;
    mkdirSync(requests.inbox, { recursive: true });
    mkdirSync(requests.claimed, { recursive: true });
    writeFileSync(join(requests.inbox, 'req-queued.json'), '{}');
    writeFileSync(join(requests.claimed, 'req-claimed.json'), '{}');
    const answered = (id: string, minute: number, resumeRequestId: string | null) =>
      writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id, createdAt: at(minute), expiresAt: '2026-12-30T00:00:00.000Z', answer: 'merge', resumeRequestId });
    answered('queued', 1, 'req-queued');
    answered('claimed', 2, 'req-claimed');
    answered('unsent', 3, null);
    answered('drained1', 4, 'req-done1');
    answered('drained2', 5, 'req-done2');
    rebuildOrThrow(world.stateRoot, now);
    // Of the two whose resume left the queue, the bound keeps the newest; the three still waiting all stay.
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou).sort()).toEqual(['claimed.json', 'drained2.json', 'queued.json', 'unsent.json']);
  });

  it('keeps the run folder of a run an open item names, past the per-bot bound', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { runFoldersPerBot: 1 } });
    const parked = writeRecord(world.stateRoot, {
      identity: IDENTITY,
      botId: 'nightly',
      runId: runId(1),
      dispatchedAt: at(1),
      repositoryPath: checkout,
      skilledTree: world.skilledTree,
      exit: { reason: 'awaiting-decision', class: 'operator', needsYouItemId: runId(1) },
    });
    const plain = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(3), dispatchedAt: at(3), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: runId(1), createdAt: at(1), expiresAt: '2099-01-01T00:00:00.000Z' });
    rebuildOrThrow(world.stateRoot);
    expect(existsSync(parked.evidence.runFolder)).toBe(true);
    expect(existsSync(plain.evidence.runFolder)).toBe(false);
  });

  it('prunes nothing for an identity whose checkout cannot be read, even when the defaults would', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { closedNeedsYouPerIdentity: 300 } });
    for (let n = 0; n < 210; n += 1) {
      writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: `e${String(n).padStart(3, '0')}`, createdAt: at(n % 60), expiresAt: '2026-11-21T00:00:00.000Z' });
    }
    rmSync(checkout, { recursive: true, force: true });
    const built = rebuildOrThrow(world.stateRoot, new Date('2026-11-23T12:00:00Z'));
    expect(built.retentionSkipped).toEqual([IDENTITY]);
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou)).toHaveLength(210);
  });

  it('deletes nothing when the build fails before its new index is in place', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY, { retention: { runFoldersPerBot: 1 } });
    const old = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    // A folder where the index file belongs makes the final rename fail.
    mkdirSync(join(statusIndexFile(world.stateRoot), 'blocker'), { recursive: true });
    const built = rebuildIndex(world.stateRoot);
    expect(built).toMatchObject({ ok: false, reason: 'index-build-failed' });
    expect(existsSync(old.evidence.runFolder)).toBe(true);
  });
});

describe('an empty state root', () => {
  it('builds an index with no rows and a builtAt', () => {
    const world = statusWorld();
    const report = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    if (!report.ok) throw new Error(report.reason);
    expect(report.value.rows).toEqual([]);
    expect(report.value.builtAt).not.toBeNull();
    expect(report.value.stale).toBe(false);
  });
});

const FIXTURES = 'specs/system-skilled-bots/003-openbot-parity-build/004-computer-exposure/design/fixtures';

/** A repository-relative path from a fixture, resolved from this file. */
function repoPath(path: string): string {
  return resolve(import.meta.dirname, '..', '..', '..', '..', '..', path);
}

describe('working place', () => {
  it.skipIf(!HAS_SKILLED)('summary fields (needs the specs computer-exposure fixtures)', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    const worktreeRun = runId(2);
    const goldens = [
      { file: 'evidence.shared-branch.json', runId: runId(1) },
      { file: 'evidence.worktree-branch.json', runId: worktreeRun },
      { file: 'evidence.detached.json', runId: runId(3) },
    ];
    for (const [index, golden] of goldens.entries()) {
      const evidence = JSON.parse(readFileSync(repoPath(`${FIXTURES}/${golden.file}`), 'utf8')) as { worktreePath: string | null; branch: string | null };
      const written = writeRecord(world.stateRoot, {
        identity: IDENTITY,
        botId: 'nightly',
        runId: golden.runId,
        dispatchedAt: at(index + 1),
        repositoryPath: checkout,
        skilledTree: world.skilledTree,
      });
      const placed = { ...written, evidence: { ...written.evidence, worktreePath: evidence.worktreePath, branch: evidence.branch } };
      const saved = writeRunRecord(world.stateRoot, placed);
      if (!saved.ok) throw new Error(saved.reason);
      const summary = summarizeRecord(placed, 10);
      expect(summary.worktreePath).toBe(evidence.worktreePath);
      expect(summary.branch).toBe(evidence.branch);
    }

    rebuildOrThrow(world.stateRoot, new Date('2026-11-21T00:00:00Z'));
    const stored = snapshotOf(world.stateRoot).runs.find((row) => row.runId === worktreeRun);
    const withFields = JSON.parse(readFileSync(repoPath(`${FIXTURES}/run-summary.with-fields.json`), 'utf8')) as { worktreePath: string; branch: string };
    const storedSummary = JSON.parse(stored?.summary ?? '{}') as RunSummary;
    // The stored summary carries more keys than the golden, so only the two fields are compared.
    expect(storedSummary.worktreePath).toBe(withFields.worktreePath);
    expect(storedSummary.branch).toBe(withFields.branch);

    const withoutFields = JSON.parse(readFileSync(repoPath(`${FIXTURES}/run-summary.without-fields.json`), 'utf8')) as Record<string, unknown>;
    // An index built before the fields existed holds a summary with neither key.
    expect('worktreePath' in withoutFields).toBe(false);
    expect('branch' in withoutFields).toBe(false);
  });
});

describe('IO-34 the rows an identity shows are counted', () => {
  it('counts one row per bot with a run, and another identity does not change it', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    const otherCheckout = statusCheckout(world, 'other/repo');
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'weekly', runId: runId(3), dispatchedAt: at(3), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: 'other/repo', botId: 'nightly', runId: runId(4), dispatchedAt: at(4), repositoryPath: otherCheckout, skilledTree: world.skilledTree });
    rebuildOrThrow(world.stateRoot);

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      expect(identityRowCount(opened.value, IDENTITY)).toBe(2);
      expect(identityRowCount(opened.value, 'other/repo')).toBe(1);
    } finally {
      opened.value.close();
    }
  });

  it('adds one row for an unanswered item and none for an answered one', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'weekly', runId: runId(3), dispatchedAt: at(3), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: 'i1', createdAt: at(4), expiresAt: '2026-12-30T00:00:00.000Z' });
    writeStatusItem(world.stateRoot, { identity: IDENTITY, botId: 'nightly', id: 'i2', createdAt: at(5), expiresAt: '2026-11-21T09:05:00.000Z', answer: 'merge' });
    rebuildOrThrow(world.stateRoot, new Date('2026-11-23T12:00:00Z'));

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      expect(identityRowCount(opened.value, IDENTITY)).toBe(3);
    } finally {
      opened.value.close();
    }
  });

  it('counts nothing for an identity with nothing indexed', () => {
    const world = statusWorld();
    statusCheckout(world, IDENTITY);
    rebuildOrThrow(world.stateRoot);

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      expect(identityRowCount(opened.value, IDENTITY)).toBe(0);
    } finally {
      opened.value.close();
    }
  });

  it('counts an installed bot that never ran once', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    rebuildOrThrow(world.stateRoot);

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      expect(identityRowCount(opened.value, IDENTITY, ['weekly'])).toBe(2);
      // A bot both installed and run is still one row.
      expect(identityRowCount(opened.value, IDENTITY, ['nightly', 'weekly'])).toBe(2);
    } finally {
      opened.value.close();
    }
  });

  it('counts 0 for an identity already retired', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'nightly', runId: runId(1), dispatchedAt: at(1), repositoryPath: checkout, skilledTree: world.skilledTree });
    writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'weekly', runId: runId(2), dispatchedAt: at(2), repositoryPath: checkout, skilledTree: world.skilledTree });
    rebuildOrThrow(world.stateRoot);

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      retireIdentity(opened.value, IDENTITY, at(10));
      expect(identityRowCount(opened.value, IDENTITY)).toBe(0);
      expect(identityRowCount(opened.value, IDENTITY, ['nightly'])).toBe(0);
    } finally {
      opened.value.close();
    }
  });
});

/** The report without its two build times, which differ between two builds. */
function withoutReportTimes(report: StatusReport): Omit<StatusReport, 'builtAt' | 'updatedAt'> {
  const { builtAt: _builtAt, updatedAt: _updatedAt, ...rest } = report;
  return rest;
}

describe('PF-07 the status read names the newest run of each bot', () => {
  it('names the newest run of each bot by dispatch time, keeps every run and reads the same after a rebuild', () => {
    const world = statusWorld();
    const checkout = statusCheckout(world, IDENTITY);

    // Forty records over two bots, each taking a time from a scrambled walk of the hour, so the write
    // order is neither the dispatch order nor its reverse.
    const written: Array<{ botId: string; runId: string; dispatchedAt: string }> = [];
    for (let n = 1; n <= 40; n += 1) {
      const botId = n % 2 === 0 ? 'weekly' : 'nightly';
      const dispatchedAt = at((((n - 1) * 7) % 40) + 1);
      writeRecord(world.stateRoot, { identity: IDENTITY, botId, runId: runId(n), dispatchedAt, repositoryPath: checkout, skilledTree: world.skilledTree });
      written.push({ botId, runId: runId(n), dispatchedAt });
    }

    const newest = new Map<string, { runId: string; dispatchedAt: string }>();
    for (const record of written) {
      const held = newest.get(record.botId);
      if (held === undefined || Date.parse(record.dispatchedAt) > Date.parse(held.dispatchedAt)) newest.set(record.botId, record);
    }
    // The last record written is the newest of neither bot, so a row cannot name it by write order alone.
    expect(newest.size).toBe(2);
    expect([...newest.values()].map((record) => record.runId)).not.toContain(runId(40));

    const first = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    if (!first.ok) throw new Error(`${first.reason} ${first.detail ?? ''}`);
    const rows = first.value.rows.filter((row): row is BotStatusRow => row.kind === 'bot');
    expect(first.value.rows).toHaveLength(2);
    expect(rows.map((row) => row.botId).sort()).toEqual(['nightly', 'weekly']);
    for (const row of rows) {
      const expected = newest.get(row.botId);
      if (expected === undefined) throw new Error(`no record for ${row.botId}`);
      expect(row.lastRun).toMatchObject({ runId: expected.runId, dispatchedAt: expected.dispatchedAt });
    }

    const opened = openIndex(world.stateRoot);
    if (!opened.ok) throw new Error(`${opened.reason} ${opened.detail ?? ''}`);
    try {
      expect(readIndex(opened.value).runs).toHaveLength(40);
    } finally {
      opened.value.close();
    }

    rebuildOrThrow(world.stateRoot);
    const second = statusReport({ stateRoot: world.stateRoot, seams: world.seams });
    if (!second.ok) throw new Error(`${second.reason} ${second.detail ?? ''}`);
    expect(withoutReportTimes(second.value)).toEqual(withoutReportTimes(first.value));
  });
});
