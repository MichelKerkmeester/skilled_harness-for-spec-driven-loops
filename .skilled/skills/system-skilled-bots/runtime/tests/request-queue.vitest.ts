// ───────────────────────────────────────────────────────────────────
// MODULE: Request Queue Tests
// ───────────────────────────────────────────────────────────────────
//
// Request queue: every move is one rename between sibling folders on one
// filesystem.

import { chmodSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import * as browserRunModule from '../lib/browser-run.js';
import * as dispatchModule from '../lib/dispatch.js';
import * as egressModule from '../lib/egress.js';
import { routeOutcome } from '../lib/request-drain.js';
import { enqueueCommit, enqueueFromCheckout, listInbox, supersedeRewritten, SUPERSEDED_REASON } from '../lib/request-queue.js';
import { buildRequest, eventDigest } from '../lib/request-record.js';
import {
  claimRequest,
  doneRequestsPastBound,
  dropClaim,
  enqueueRequest,
  finishRequest,
  pruneSeenMarkers,
  queueFolders,
  quarantineByReason,
  quarantineRequest,
  queuePaths,
  readClaimed,
  readQuarantineReasons,
  retryRequest,
  takeWaitingRequest,
} from '../lib/request-queue.js';
import * as runRecordModule from '../lib/run-record.js';
import { FAILED_RUN_REASONS } from '../lib/runner.js';
import * as seatbeltModule from '../lib/seatbelt.js';
import { REQUEST_FOLDERS } from '../lib/state-root.js';
import { drain } from './queue-support.js';
import { botWorld, FIXTURE_BOTS, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';
import type { RunOutcome } from '../lib/runner.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';

function request(eventId: string, prompt = 'p') {
  const built = buildRequest({ workflowId: 'review', source: 'webhook', eventId, prompt, target: { identity: IDENTITY, path: '/tmp/x' } });
  if (!built.ok) throw new Error(built.reason);
  return built.value;
}

/** The folders that hold a file of this name. */
function foldersHolding(folders: ReturnType<typeof queueFolders>, name: string): string[] {
  return REQUEST_FOLDERS.filter((folder) => existsSync(join(folders[folder], name)));
}

describe('request queue', () => {
  it('puts every folder on one device and leaves only the finished request in the watched folder', () => {
    const stateRoot = tempDir();
    const sent = enqueueRequest(stateRoot, request('evt-1'));
    expect(sent).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    const folders = queueFolders(stateRoot, IDENTITY);
    const devices = new Set(REQUEST_FOLDERS.map((folder) => statSync(folders[folder]).dev));
    expect(devices.size).toBe(1);
    expect(readdirSync(folders.inbox)).toHaveLength(1);
    expect(readdirSync(folders.tmp)).toHaveLength(0);
    expect(readdirSync(folders.seen)).toHaveLength(1);
  });

  it('reports a re-sent event as a duplicate and writes nothing more', () => {
    const stateRoot = tempDir();
    enqueueRequest(stateRoot, request('evt-1', 'first'));
    const again = enqueueRequest(stateRoot, request('evt-1', 'changed'));
    expect(again).toMatchObject({ ok: true, value: { status: 'duplicate', path: null } });
    const folders = queueFolders(stateRoot, IDENTITY);
    expect(readdirSync(folders.inbox)).toHaveLength(1);
    expect(readdirSync(folders.tmp)).toHaveLength(0);
  });

  it('returns a refusal, not a throw, when the request cannot be written to tmp', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    chmodSync(folders.tmp, 0o500);
    try {
      const sent = enqueueRequest(stateRoot, request('evt-1'));
      expect(sent).toMatchObject({ ok: false, reason: 'enqueue-write-failed', detail: 'EACCES' });
    } finally {
      chmodSync(folders.tmp, 0o700);
    }
    expect(readdirSync(folders.seen)).toHaveLength(0);
    expect(readdirSync(folders.inbox)).toHaveLength(0);
  });

  it('lets only one claim win and keeps a request in exactly one folder after each move', () => {
    const stateRoot = tempDir();
    const sent = request('evt-1');
    enqueueRequest(stateRoot, sent);
    const folders = queueFolders(stateRoot, IDENTITY);
    const name = `${sent.id}.json`;

    expect(claimRequest(folders, name).ok).toBe(true);
    expect(claimRequest(folders, name)).toMatchObject({ ok: false, reason: 'claim-lost' });
    expect(foldersHolding(folders, name)).toEqual(['claimed']);

    expect(retryRequest(folders, name, sent).ok).toBe(true);
    expect(foldersHolding(folders, name)).toEqual(['inbox']);
    claimRequest(folders, name);
    expect(readClaimed(folders, name)).toMatchObject({ ok: true, value: { attempts: 1 } });

    expect(quarantineRequest(folders, name, sent.id, 'disabled', null).ok).toBe(true);
    expect(foldersHolding(folders, name)).toEqual(['quarantine']);
    expect(readQuarantineReasons(folders)).toMatchObject([{ requestId: sent.id, reason: 'disabled' }]);
    expect(finishRequest(folders, name)).toMatchObject({ ok: false, reason: 'request-vanished' });
  });

  it('reads a file that is not a request as a refusal, never as a request', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    writeFileSync(join(folders.claimed, 'junk.json'), '{not json');
    expect(readClaimed(folders, 'junk.json')).toMatchObject({ ok: false, reason: 'request-invalid' });
    expect(readFileSync(join(folders.claimed, 'junk.json'), 'utf8')).toBe('{not json');
  });
});

describe('a waiting request is taken back', () => {
  it('takes one that waits, so no drain can claim it, and leaves nothing of it', () => {
    const stateRoot = tempDir();
    const sent = request('evt-1');
    expect(enqueueRequest(stateRoot, sent).ok).toBe(true);
    const folders = queueFolders(stateRoot, IDENTITY);
    const name = `${sent.id}.json`;
    expect(takeWaitingRequest(folders, name)).toEqual({ ok: true, value: 'taken' });
    expect(claimRequest(folders, name)).toMatchObject({ ok: false, reason: 'claim-lost' });
    dropClaim(folders, name);
    expect(foldersHolding(folders, name)).toEqual([]);
    expect(readdirSync(folders.claimed)).toEqual([]);
    expect(takeWaitingRequest(folders, name)).toEqual({ ok: true, value: 'absent' });
  });

  it('leaves one a drain has, one a run was started for and one that does not read where they are', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const claimed = request('evt-1');
    const retried = request('evt-2');
    for (const one of [claimed, retried]) {
      expect(enqueueRequest(stateRoot, one).ok).toBe(true);
      expect(claimRequest(folders, `${one.id}.json`).ok).toBe(true);
    }
    expect(retryRequest(folders, `${retried.id}.json`, retried).ok).toBe(true);
    expect(takeWaitingRequest(folders, `${claimed.id}.json`)).toEqual({ ok: true, value: 'started' });
    expect(foldersHolding(folders, `${claimed.id}.json`)).toEqual(['claimed']);
    expect(takeWaitingRequest(folders, `${retried.id}.json`)).toEqual({ ok: true, value: 'started' });
    expect(foldersHolding(folders, `${retried.id}.json`)).toEqual(['inbox']);
    writeFileSync(join(folders.inbox, 'torn.json'), '{');
    expect(takeWaitingRequest(folders, 'torn.json')).toMatchObject({ ok: false, reason: 'request-invalid' });
    expect(foldersHolding(folders, 'torn.json')).toEqual(['inbox']);
  });
});

describe('WF-11 quarantined requests are grouped by reason', () => {
  /** The suffix a reason file carries, beside the quarantined entry of the same name. */
  const REASON_SUFFIX = '.reason.json';

  /** Enqueue one request, claim it, then quarantine it under one reason. */
  function quarantineOne(stateRoot: string, eventId: string, reason: string): string {
    const folders = queueFolders(stateRoot, IDENTITY);
    const sent = request(eventId);
    enqueueRequest(stateRoot, sent);
    const name = `${sent.id}.json`;
    claimRequest(folders, name);
    quarantineRequest(folders, name, sent.id, reason, null);
    return sent.id;
  }

  it('groups the requests by reason and sorts each group', () => {
    const stateRoot = tempDir();
    const pausedA = quarantineOne(stateRoot, 'evt-paused-a', 'paused');
    const pausedB = quarantineOne(stateRoot, 'evt-paused-b', 'paused');
    const disabled = quarantineOne(stateRoot, 'evt-disabled', 'disabled');
    const folders = queueFolders(stateRoot, IDENTITY);
    expect(quarantineByReason(folders)).toEqual([
      { reason: 'disabled', count: 1, requestIds: [disabled] },
      { reason: 'paused', count: 2, requestIds: [pausedA, pausedB].sort() },
    ]);
  });

  it('does not list a reason file when its quarantined request is gone', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const sent = request('evt-orphaned-quarantine-reason');
    const name = `${sent.id}.json`;
    const record = {
      name,
      requestId: sent.id,
      reason: 'retry-bound',
      detail: null,
      quarantinedAt: '2026-11-30T00:00:00.000Z',
    };
    writeFileSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`), JSON.stringify(record));

    expect(quarantineByReason(folders)).toEqual([]);
  });

  it('removes both quarantine files when a claimed request finishes', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const sent = request('evt-finish-quarantined-request');
    const name = `${sent.id}.json`;
    const record = {
      name,
      requestId: sent.id,
      reason: 'retry-bound',
      detail: null,
      quarantinedAt: '2026-11-30T00:00:00.000Z',
    };
    writeFileSync(join(folders.claimed, name), JSON.stringify(sent));
    writeFileSync(join(folders.quarantine, name), JSON.stringify(sent));
    writeFileSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`), JSON.stringify(record));

    expect(finishRequest(folders, name).ok).toBe(true);
    expect(foldersHolding(folders, name)).toEqual(['done']);
    expect(existsSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`))).toBe(false);
  });

  it('sorts the groups by reason, not by file order', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const entries = [
      { sent: request('evt-rq-a'), reason: 'paused' },
      { sent: request('evt-rq-b'), reason: 'disabled' },
      { sent: request('evt-rq-c'), reason: 'held-needs-you' },
    ];
    for (const { sent, reason } of entries) {
      const name = `${sent.id}.json`;
      const record = {
        name,
        requestId: sent.id,
        reason,
        detail: null,
        quarantinedAt: '2026-11-30T00:00:00.000Z',
      };
      writeFileSync(join(folders.quarantine, name), JSON.stringify(sent));
      writeFileSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`), JSON.stringify(record));
    }
    expect(quarantineByReason(folders)).toEqual([
      { reason: 'disabled', count: 1, requestIds: [entries[1].sent.id] },
      { reason: 'held-needs-you', count: 1, requestIds: [entries[2].sent.id] },
      { reason: 'paused', count: 1, requestIds: [entries[0].sent.id] },
    ]);
  });

  it('counts a reason file that does not parse under the unreadable reason, without throwing', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const sent = request('evt-torn-quarantine-reason');
    const name = `${sent.id}.json`;
    writeFileSync(join(folders.quarantine, name), JSON.stringify(sent));
    writeFileSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`), 'torn');
    expect(quarantineByReason(folders)).toEqual([
      { reason: 'reason-unreadable', count: 1, requestIds: [sent.id] },
    ]);
  });

  it('leaves out a quarantined request whose copy was queued again and is still live', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const requeued = request('evt-requeued');
    const held = request('evt-still-held');
    for (const sent of [requeued, held]) {
      const name = `${sent.id}.json`;
      writeFileSync(join(folders.quarantine, name), JSON.stringify(sent));
      writeFileSync(join(folders.quarantine, `${name}${REASON_SUFFIX}`), JSON.stringify({ name, requestId: sent.id, reason: 'paused', detail: null, quarantinedAt: '2026-11-30T00:00:00.000Z' }));
    }
    writeFileSync(join(folders.inbox, `${requeued.id}.json`), JSON.stringify(requeued));
    expect(quarantineByReason(folders)).toEqual([{ reason: 'paused', count: 1, requestIds: [held.id] }]);
  });

  it('reads a quarantine folder that does not exist as empty and leaves it absent', () => {
    const stateRoot = tempDir();
    const folders = queuePaths(stateRoot, IDENTITY);
    expect(quarantineByReason(folders)).toEqual([]);
    expect(existsSync(folders.quarantine)).toBe(false);
  });
});

describe('WF-18 seen marker prune', () => {
  const NOW = new Date('2026-12-01T00:00:00.000Z');

  /** A clock reading a whole number of days before NOW. */
  function at(daysAgo: number): Date {
    return new Date(NOW.getTime() - daysAgo * 86_400_000);
  }

  /** One request from a named source, so its source and its clock are known. */
  function sourced(source: string, eventId: string, now: Date) {
    const built = buildRequest({ workflowId: 'review', source, eventId, prompt: 'p', target: { identity: IDENTITY, path: '/tmp/x' }, now });
    if (!built.ok) throw new Error(built.reason);
    return built.value;
  }

  it('keeps an old ClickUp marker as a duplicate and removes an old Linear marker', () => {
    const stateRoot = tempDir();
    const clickup = sourced('clickup', 'wh-1:hist-1', at(40));
    const linear = sourced('linear', 'dlv-1', at(40));
    expect(enqueueRequest(stateRoot, clickup)).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    expect(enqueueRequest(stateRoot, linear)).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    const folders = queueFolders(stateRoot, IDENTITY);
    const linearMarker = eventDigest('review', linear.idempotencyKey);

    expect(pruneSeenMarkers(folders, { sources: ['linear'], maxAgeDays: 30, now: NOW })).toEqual({
      ok: true,
      value: { removed: [linearMarker], kept: 1 },
    });
    expect(enqueueRequest(stateRoot, clickup)).toMatchObject({ ok: true, value: { status: 'duplicate' } });
    expect(existsSync(join(folders.seen, linearMarker))).toBe(false);
  });

  it('keeps a Linear marker younger than the retention age', () => {
    const stateRoot = tempDir();
    enqueueRequest(stateRoot, sourced('linear', 'dlv-young', at(10)));
    const folders = queueFolders(stateRoot, IDENTITY);
    expect(pruneSeenMarkers(folders, { sources: ['linear'], maxAgeDays: 30, now: NOW })).toEqual({
      ok: true,
      value: { removed: [], kept: 1 },
    });
  });

  it('keeps a marker in the older one-line form', () => {
    const stateRoot = tempDir();
    const sent = request('evt-1');
    enqueueRequest(stateRoot, sent);
    const folders = queueFolders(stateRoot, IDENTITY);
    const marker = join(folders.seen, eventDigest('review', sent.idempotencyKey));
    writeFileSync(marker, `${sent.id}\n`);

    expect(pruneSeenMarkers(folders, { sources: ['webhook'], maxAgeDays: 1, now: NOW })).toEqual({
      ok: true,
      value: { removed: [], kept: 1 },
    });
    expect(existsSync(marker)).toBe(true);
  });

  it('writes the marker as one JSON object naming the request, its source and when it was seen', () => {
    const stateRoot = tempDir();
    const sent = sourced('linear', 'dlv-2', at(1));
    enqueueRequest(stateRoot, sent);
    const folders = queueFolders(stateRoot, IDENTITY);
    const text = readFileSync(join(folders.seen, eventDigest('review', sent.idempotencyKey)), 'utf8');

    expect(JSON.parse(text)).toEqual({ requestId: sent.id, source: 'linear', seenAt: sent.enqueuedAt });
  });

  it('refuses a retention age that is not a positive whole number', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);

    expect(pruneSeenMarkers(folders, { sources: ['linear'], maxAgeDays: 0, now: NOW })).toEqual({
      ok: false,
      reason: 'seen-prune-age-invalid',
    });
    expect(pruneSeenMarkers(folders, { sources: ['linear'], maxAgeDays: 1.5, now: NOW })).toEqual({
      ok: false,
      reason: 'seen-prune-age-invalid',
    });
  });
});

describe('a bound on the done folder', () => {
  /** Enqueue one request at a known time and run it to the done folder, under its request id. */
  function finished(stateRoot: string, eventId: string, now: Date): string {
    const built = buildRequest({ workflowId: 'review', source: 'webhook', eventId, target: { identity: IDENTITY, path: '/tmp/x' }, now });
    if (!built.ok) throw new Error(built.reason);
    const sent = enqueueRequest(stateRoot, built.value);
    if (!sent.ok) throw new Error(sent.reason);
    const folders = queueFolders(stateRoot, IDENTITY);
    const name = `${sent.value.requestId}.json`;
    const claimed = claimRequest(folders, name);
    if (!claimed.ok) throw new Error(claimed.reason);
    const done = finishRequest(folders, name);
    if (!done.ok) throw new Error(done.reason);
    return name;
  }

  it('lists the oldest file past the bound and deletes nothing', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    const names = ['evt-1', 'evt-2', 'evt-3'].map((eventId, index) => finished(stateRoot, eventId, new Date(Date.UTC(2026, 10, 20, 9, index))));
    expect(readdirSync(folders.done)).toHaveLength(3);

    expect(doneRequestsPastBound(folders, 2)).toEqual([names[0]]);
    expect(readdirSync(folders.done)).toHaveLength(3);
  });

  it('lists nothing for a bound at or above the file count, for a file that does not read, and for a bound that is not a positive whole number', () => {
    const stateRoot = tempDir();
    const folders = queueFolders(stateRoot, IDENTITY);
    finished(stateRoot, 'evt-1', new Date(Date.UTC(2026, 10, 20, 9, 0)));
    expect(doneRequestsPastBound(folders, 1)).toEqual([]);
    expect(doneRequestsPastBound(folders, 5)).toEqual([]);

    // A file that does not parse is never listed, so a bound can never delete data it could not read.
    finished(stateRoot, 'evt-2', new Date(Date.UTC(2026, 10, 20, 9, 1)));
    writeFileSync(join(folders.done, 'junk.json'), '{not json');
    expect(doneRequestsPastBound(folders, 2)).toEqual([]);

    expect(doneRequestsPastBound(folders, 0)).toEqual([]);
    expect(doneRequestsPastBound(folders, 1.5)).toEqual([]);
    expect(doneRequestsPastBound(folders, Number.NaN)).toEqual([]);
  });
});

describe('the runtime library imports form no cycle', () => {
  it('reaches no module again from itself through value imports', () => {
    // A type-only import is erased by the compiler, so only an import that loads a module can close a cycle.
    const lib = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib');
    const edges = new Map<string, string[]>();
    for (const file of readdirSync(lib).filter((name) => name.endsWith('.ts'))) {
      const text = readFileSync(join(lib, file), 'utf8');
      const loaded = [...text.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'\.\/([\w-]+)\.js';/gms)].map((match) => match[1] as string);
      edges.set(file.replace(/\.ts$/, ''), [...new Set(loaded)]);
    }
    expect(edges.get('request-queue')).toContain('definition');

    const cycles: string[] = [];
    const done = new Set<string>();
    const walk = (module: string, path: string[]): void => {
      if (path.includes(module)) {
        cycles.push([...path.slice(path.indexOf(module)), module].join(' -> '));
        return;
      }
      if (done.has(module)) return;
      for (const next of edges.get(module) ?? []) walk(next, [...path, module]);
      done.add(module);
    };
    for (const module of [...edges.keys()].sort()) walk(module, []);
    expect(cycles).toEqual([]);
  });
});

describe('routeOutcome', () => {
  /** One refusal the runner closed, carrying the id of the run it opened, or null when it opened none. */
  function refusal(runId: string | null): RunOutcome {
    return { kind: 'refused', cause: 'identity-unknown', detail: 'no identity', runId, recordPath: null, itemId: null };
  }

  it('stops the pass on an environment refusal only when no run was recorded, and quarantines the same refusal once a run exists', () => {
    // A refusal that carries a run id happened after that run was dispatched, so
    // stopping the pass would put its request back and dispatch it a second time;
    // only a refusal from before any run exists is a setup fault worth stopping for.
    expect(routeOutcome(refusal(null))).toEqual({ kind: 'stop', detail: 'identity-unknown: no identity' });
    expect(routeOutcome(refusal('run-1'))).toEqual({ kind: 'quarantine', reason: 'identity-unknown', detail: 'no identity' });
  });

  /** One failed run, ended on the given reason. */
  function failed(reason: string): RunOutcome {
    return { kind: 'failed', reason, class: null, runId: 'run-1', recordPath: null, recursionGuard: false };
  }

  // One row per reason dispatch and the runner can end a run on. A run that spent its budget, or
  // that already did work a second dispatch would redo, is quarantined rather than run again.
  const FAILED_ROUTES: ReadonlyArray<{ reason: string; retryTimeout?: boolean; route: string }> = [
    { reason: 'provider-unavailable', route: 'defer' },
    { reason: 'executor-unavailable', route: 'stop' },
    { reason: 'executor-command-invalid', route: 'retry' },
    { reason: 'recursion-guard', route: 'retry' },
    { reason: 'recursion-guard-ancestry', route: 'retry' },
    { reason: 'vibe-run-unfinished', route: 'retry' },
    // The runner turns this one into a refusal before the drain sees it, so its row only keeps the list whole.
    { reason: 'read-only-unconfined', route: 'retry' },
    { reason: 'browser-tool-unsupported', route: 'retry' },
    { reason: 'recursion-guard-lineage', route: 'retry' },
    { reason: 'recursion-guard-stack', route: 'retry' },
    { reason: 'recursion-guard-env', route: 'retry' },
    { reason: 'recursion-guard-lockfile', route: 'retry' },
    { reason: 'maxDurationReached', route: 'quarantine' },
    { reason: 'maxDurationReached', retryTimeout: true, route: 'quarantine' },
    { reason: 'timeout', route: 'quarantine' },
    { reason: 'timeout', retryTimeout: true, route: 'retry' },
    { reason: 'crash', route: 'retry' },
    { reason: 'missing_output', route: 'retry' },
    { reason: 'invalid_output', route: 'retry' },
    { reason: 'model_mismatch', route: 'retry' },
    { reason: 'other', route: 'retry' },
    { reason: 'dispatch_receipt_write_failed', route: 'retry' },
    { reason: 'stalled', route: 'retry' },
    { reason: 'stopped-by-operator', route: 'quarantine' },
    // A run ended for repeating one tool error would loop on it again.
    { reason: 'stuck-repeating-error', route: 'quarantine' },
    // A ceiling the bot chose ended it, and a second run would write the same output again.
    { reason: 'output-capped', route: 'quarantine' },
    { reason: 'action-kind-invalid', route: 'retry' },
    { reason: 'needs-you-item-refused:item-unwritable', route: 'retry' },
    { reason: 'decision-marker-empty', route: 'quarantine' },
    // Malformed action arguments come from the bot's own output and repeat on every attempt.
    { reason: 'args-invalid', route: 'quarantine' },
    { reason: 'action-too-long', route: 'quarantine' },
    { reason: 'postcheck-failed', route: 'quarantine' },
    // The run may have done its whole work, so it is not done twice because its answer was lost.
    { reason: 'answer-unreadable', route: 'quarantine' },
    { reason: 'error', route: 'retry' },
    { reason: 'result-event-unrecorded', route: 'quarantine' },
    { reason: 'runner-error', route: 'retry' },
    // A run whose own process was signalled may have done part of its work, so it is never started again.
    { reason: 'runner-killed', route: 'quarantine' },
    // A fenced run may have done part of its work while another host holds the lease, so it is never started again.
    { reason: 'lease-fenced', route: 'quarantine' },
    // A run stopped at its spend cap would meet the same spent cap on every attempt, so a retry never gives it a fresh one.
    { reason: 'cost-capped', route: 'quarantine' },
    // A gateway that did not answer is the host's to bring back, so the request waits with no attempt counted.
    { reason: 'gateway-unavailable', route: 'defer' },
    // A proxy endpoint dispatch cannot use is retried within the attempt bound, like other host faults.
    { reason: 'egress-unavailable', route: 'retry' },
    // A nested seatbelt or a host that cannot apply one fails the same way on every attempt.
    { reason: 'seatbelt-nested', route: 'quarantine' },
    { reason: 'seatbelt-unavailable', route: 'quarantine' },
  ];

  it.each(FAILED_ROUTES)('routes a failed run on $reason (retryTimeout $retryTimeout) to $route', ({ reason, retryTimeout, route }) => {
    const routed = routeOutcome(failed(reason), retryTimeout === undefined ? undefined : { retryTimeout });
    expect(routed.kind).toBe(route);
    if (routed.kind === 'quarantine') expect(routed.reason).toBe(reason);
  });

  it('quarantines a seatbelt-nested outcome at once, because the same host refuses it the same way again', () => {
    expect(routeOutcome(failed('seatbelt-nested'))).toEqual({ kind: 'quarantine', reason: 'seatbelt-nested', detail: null });
  });

  it('reads the timeout opt-in from the bot that ran, so only an opted-in bot is run again', async () => {
    const world = botWorld();
    const base = readFileSync(join(FIXTURE_BOTS, 'manual-ok', 'BOT.md'), 'utf8');
    writeBot(world, 'retries', base.replace('id: manual-ok', 'id: retries').replace('\nisolation: shared\n', '\nisolation: shared\nretry_timeout: true\n'));
    for (const [botId, eventId] of [['manual-ok', 'evt-plain'], ['retries', 'evt-opted']] as const) {
      const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: botId, source: 'test', eventId }, world.env);
      if (!sent.ok) throw new Error(sent.reason);
    }
    const timedOut = async (input: { botId: string }): Promise<RunOutcome> => ({ ...failed('timeout'), runId: `run-${input.botId}` }) as RunOutcome;
    const report = await drain(world, { runBot: timedOut });
    if (!report.ok) throw new Error(report.reason);
    const byBot = new Map(report.value.lines.map((line) => [line.runId, line.outcome]));
    expect(byBot.get('run-manual-ok')).toBe('quarantined');
    expect(byBot.get('run-retries')).toBe('retry');
  });

  it('puts a chat request back when its run was refused because the process was told to end', async () => {
    const world = botWorld();
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'chat', eventId: 'msg-stopping-1', prompt: 'hello', conversationId: 'manual-ok' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    // The run never started, so the chat line is not answered twice by running it later.
    const stopping = async (): Promise<RunOutcome> => ({ kind: 'refused', cause: 'process-stopping', detail: 'the process was told to end by SIGTERM', runId: null, recordPath: null, itemId: null });
    const report = await drain(world, { runBot: stopping });
    expect(report).toMatchObject({ ok: false, reason: 'drain-stopped' });
    const folders = queueFolders(world.stateRoot, IDENTITY);
    expect(readdirSync(folders.inbox).filter((name) => name.endsWith('.json'))).toEqual([`${sent.value.requestId}.json`]);
    expect(readQuarantineReasons(folders)).toEqual([]);
  });

  it('holds a row for every reason a failed run can end on', () => {
    const rows = new Set(FAILED_ROUTES.map((row) => row.reason));
    expect(FAILED_RUN_REASONS.filter((reason) => !rows.has(reason))).toEqual([]);
    expect(rows.has('needs-you-item-refused:item-unwritable')).toBe(true);
  });

  it('lists every reason dispatch, the runner and the audited executor runner can name', () => {
    // A reason left off the list would fall through to the default retry unseen, so a new one fails here first.
    const lib = resolve(import.meta.dirname, '..', 'lib');
    const constants: Record<string, unknown> = { ...browserRunModule, ...dispatchModule, ...egressModule, ...runRecordModule, ...seatbeltModule };
    const named = new Set<string>();
    for (const file of ['dispatch.ts', 'runner.ts']) {
      const text = readFileSync(join(lib, file), 'utf8');
      // Each failure object, one line or many, up to its first closing brace.
      for (const start of text.matchAll(/clean: false|kind: 'failed'|exit = \{|ended = \{/g)) {
        const object = text.slice(start.index, text.indexOf('}', start.index));
        // A literal a condition compares against is not a reason the object can carry.
        const reason = (/reason:([^,\n]+)/.exec(object)?.[1] ?? '').replace(/[!=]==\s*'[^']*'/g, '');
        for (const literal of reason.matchAll(/'([^']+)'/g)) named.add(literal[1] as string);
        for (const name of reason.matchAll(/\b[A-Z][A-Z_]+\b(?!\.)/g)) {
          const value = constants[name[0]];
          if (typeof value !== 'string') throw new Error(`unresolved reason constant ${name[0]} in ${file}`);
          named.add(value);
        }
      }
    }
    // Dispatch passes the audited runner's failure rows on as they are, so its whole reason union counts.
    const audit = readFileSync(resolve(lib, '..', '..', '..', 'system-deep-loop', 'runtime', 'lib', 'deep-loop', 'executor-audit.ts'), 'utf8');
    for (const union of ['DispatchFailureReason', 'RecursionGuardFailureReason']) {
      const body = new RegExp(`export type ${union} =([^;]+);`).exec(audit)?.[1] ?? '';
      const members = [...body.matchAll(/'([^']+)'/g)].map((match) => match[1] as string);
      expect(members.length, union).toBeGreaterThan(0);
      for (const member of members) named.add(member);
    }
    // A parked run's exit is no failure; a completed run's exit names a member of a stop table, skipped above.
    named.delete(runRecordModule.AWAITING_DECISION);
    expect(named.size).toBeGreaterThan(15);
    expect([...named].filter((reason) => !FAILED_RUN_REASONS.includes(reason))).toEqual([]);
  });
});

describe('a rewrite supersedes the waiting request of each replaced commit', () => {
  const OLD = 'a'.repeat(40);
  const NEW = 'b'.repeat(40);
  const HOOK_BOT = ['---', 'id: on-commit', 'trigger: {kind: git-hook}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Review the commit.', ''].join('\n');

  function hookWorld(gitHookTrigger = true) {
    const world = botWorld();
    writeConfig(world.checkoutRoot, { identity: 'acme/tool', gitHookTrigger });
    writeBot(world, 'on-commit', HOOK_BOT);
    const folders = queuePaths(world.stateRoot, 'acme/tool');
    return { world, folders };
  }

  function requestIdFor(sha: string, world: ReturnType<typeof botWorld>): string {
    const built = buildRequest({ kind: 'run', workflowId: 'on-commit', source: 'git-commit', eventId: sha, origin: `commit ${sha}`, target: { identity: 'acme/tool', path: world.checkoutRoot } });
    if (!built.ok) throw new Error(built.reason);
    return built.value.id;
  }

  it('quarantines the old request as superseded and leaves one live request, for the new SHA', () => {
    const { world, folders } = hookWorld();
    expect(enqueueCommit(world.checkoutRoot, OLD, world.env).ok).toBe(true);
    expect(enqueueCommit(world.checkoutRoot, NEW, world.env).ok).toBe(true);
    const result = supersedeRewritten(world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], world.env);
    if (!result.ok) throw new Error(result.reason);
    expect(result.value).toMatchObject([{ botId: 'on-commit', oldSha: OLD, newSha: NEW, requestId: requestIdFor(OLD, world), replacement: { ok: true, value: { status: 'duplicate' } } }]);
    expect(listInbox(folders)).toEqual([`${requestIdFor(NEW, world)}.json`]);
    expect(readQuarantineReasons(folders)).toMatchObject([{ requestId: requestIdFor(OLD, world), reason: SUPERSEDED_REASON, detail: `rewritten as ${NEW}` }]);
  });

  it('supersedes nothing when the same rewrite is replayed', () => {
    const { world, folders } = hookWorld();
    expect(enqueueCommit(world.checkoutRoot, OLD, world.env).ok).toBe(true);
    expect(enqueueCommit(world.checkoutRoot, NEW, world.env).ok).toBe(true);
    const first = supersedeRewritten(world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], world.env);
    if (!first.ok) throw new Error(first.reason);
    expect(first.value).toHaveLength(1);
    const snapshot = () => REQUEST_FOLDERS.filter((folder) => folder !== 'tmp').map((folder) => [folder, readdirSync(folders[folder]).sort()]);
    const before = snapshot();
    expect(supersedeRewritten(world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], world.env)).toEqual({ ok: true, value: [] });
    expect(snapshot()).toEqual(before);
  });

  it('enqueues the new SHA itself when post-commit never queued it', () => {
    const { world, folders } = hookWorld();
    expect(enqueueCommit(world.checkoutRoot, OLD, world.env).ok).toBe(true);
    const result = supersedeRewritten(world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], world.env);
    if (!result.ok) throw new Error(result.reason);
    expect(result.value[0]?.replacement).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    expect(listInbox(folders)).toEqual([`${requestIdFor(NEW, world)}.json`]);
  });

  it('leaves a claimed request alone and supersedes nothing for a repository that did not opt in', () => {
    const { world, folders } = hookWorld();
    expect(enqueueCommit(world.checkoutRoot, OLD, world.env).ok).toBe(true);
    const name = `${requestIdFor(OLD, world)}.json`;
    expect(claimRequest(folders, name).ok).toBe(true);
    expect(supersedeRewritten(world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], world.env)).toEqual({ ok: true, value: [] });
    expect(readdirSync(folders.claimed)).toContain(name);
    expect(listInbox(folders)).toEqual([]);
    const off = hookWorld(false);
    expect(supersedeRewritten(off.world.checkoutRoot, [{ oldSha: OLD, newSha: NEW }], off.world.env)).toEqual({ ok: true, value: [] });
  });
});
