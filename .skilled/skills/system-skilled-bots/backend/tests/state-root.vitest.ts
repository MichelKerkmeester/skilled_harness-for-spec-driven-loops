// ───────────────────────────────────────────────────────────────────
// MODULE: State Layout Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove the state layout: where the user state root resolves, which
// folders and files the user-level layout names and how a run folder is placed
// in an ignored Skilled tree. They also prove the placement guards keep every
// test path out of the real checkout and the real home.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { defaultRepoConfig } from '../lib/repo-config.js';
import {
  CURSOR_VALUE_MAX,
  actionDigestOf,
  cursorFile,
  deliveryClaimFolder,
  bypassGrantId,
  ensureIdentityState,
  grantHistoryFile,
  grantIdParts,
  identityStatePaths,
  installFile,
  lastCursorLine,
  listLiveGrants,
  listStoredGrants,
  needsYouFile,
  readBotCursor,
  readGrantHistory,
  readLiveBypass,
  readLiveGrant,
  receiptFolder,
  recordFile,
  resolveRunFolder,
  revokeBotGrants,
  revokeStandingGrant,
  runFolderPath,
  runRoot,
  sharedStatePaths,
  userStateRoot,
  writeBotCursor,
  writeBypassGrant,
  writeStandingGrant,
} from '../lib/state-root.js';
import { setSecret } from '../lib/secrets.js';
import { ADA, GRANT_BINDING } from './runner-support.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree } from './support.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';

function mode(path: string): number {
  return statSync(path).mode & 0o777;
}

describe('userStateRoot', () => {
  it('uses XDG_STATE_HOME when set', () => {
    const state = tempDir();
    expect(userStateRoot(defaultRepoConfig(), { XDG_STATE_HOME: state })).toBe(join(state, 'system-skilled-bots'));
  });

  it('falls back to HOME/.local/state when XDG_STATE_HOME is unset', () => {
    const home = tempDir();
    expect(userStateRoot(defaultRepoConfig(), { HOME: home })).toBe(
      join(home, '.local', 'state', 'system-skilled-bots'),
    );
  });

  it('honors the stateRoot override', () => {
    const override = tempDir();
    const config = { ...defaultRepoConfig(), stateRoot: override };
    expect(userStateRoot(config, { XDG_STATE_HOME: tempDir() })).toBe(override);
  });
});

describe('user-level layout', () => {
  it('names and creates every folder owner-only under the state root', () => {
    const stateRoot = userStateRoot(defaultRepoConfig(), { XDG_STATE_HOME: tempDir() });
    const paths = ensureIdentityState(stateRoot, IDENTITY);
    expect(paths.base).toBe(join(stateRoot, 'acme%2Ftool'));
    expect(paths.watches).toBe(join(paths.base, 'watches'));
    expect(existsSync(paths.watches)).toBe(false);
    expect(readdirSync(paths.requests.root).sort()).toEqual(['claimed', 'done', 'inbox', 'quarantine', 'seen', 'tmp']);
    expect(readdirSync(paths.base).sort()).toEqual(['conversations', 'installs', 'leases', 'needs-you', 'receipts', 'records', 'requests', 'secrets', 'switches']);
    expect(mode(stateRoot)).toBe(0o700);
    expect(mode(paths.base)).toBe(0o700);
    expect(mode(paths.requests.inbox)).toBe(0o700);
    expect(sharedStatePaths(stateRoot)).toEqual({
      index: join(stateRoot, 'index'),
      registeredRoots: join(stateRoot, 'registered-roots'),
      authority: join(stateRoot, 'authority'),
    });
    expect(existsSync(join(stateRoot, 'index'))).toBe(true);
  });

  it('names the record, item and install files and refuses unsafe ids', () => {
    const stateRoot = tempDir();
    const base = identityStatePaths(stateRoot, IDENTITY).base;
    expect(recordFile(stateRoot, IDENTITY, 'r1')).toBe(join(base, 'records', 'r1.json'));
    expect(needsYouFile(stateRoot, IDENTITY, 'r1')).toBe(join(base, 'needs-you', 'r1.json'));
    expect(installFile(stateRoot, IDENTITY, 'nightly')).toBe(join(base, 'installs', 'nightly.json'));
    expect(receiptFolder(stateRoot, IDENTITY, 'r1')).toBe(join(base, 'receipts', 'r1'));
    expect(() => recordFile(stateRoot, IDENTITY, '../escape')).toThrow('run-id-invalid');
    expect(() => receiptFolder(stateRoot, IDENTITY, '../escape')).toThrow('run-id-invalid');
    expect(() => installFile(stateRoot, IDENTITY, '.hidden')).toThrow('bot-id-invalid');
  });

  it('names the delivery claim folder without creating it', () => {
    const stateRoot = tempDir();
    const base = identityStatePaths(stateRoot, IDENTITY).base;
    expect(deliveryClaimFolder(stateRoot, IDENTITY)).toBe(join(base, 'deliveries'));
    expect(existsSync(join(base, 'deliveries'))).toBe(false);
  });
});

describe('run folders', () => {
  it('resolves and creates an owner-only run folder in an ignored Skilled tree', () => {
    const tree = tempSkilledTree(true);
    const result = resolveRunFolder({ skilledTree: tree, identity: IDENTITY, runId: 'r1' });
    const expected = join(tree, '.skilled', 'skills', '.state', 'system-skilled-bots', 'acme%2Ftool', 'runs', 'r1');
    expect(result).toEqual({ ok: true, value: expected });
    expect(mode(expected)).toBe(0o700);
    expect(execFileSync('git', ['-C', tree, 'status', '--short'], { env: isolatedEnv(), encoding: 'utf8' })).toBe(
      '?? .gitignore\n',
    );
  });

  it('refuses a tree git does not ignore and creates nothing', () => {
    const tree = tempSkilledTree(false);
    const result = resolveRunFolder({ skilledTree: tree, identity: IDENTITY, runId: 'r1' });
    expect(result).toMatchObject({ ok: false, reason: 'run-folder-not-ignored' });
    expect(existsSync(runRoot(tree))).toBe(false);
  });

  it('refuses a folder that is not in a git repository', () => {
    const tree = tempDir();
    expect(resolveRunFolder({ skilledTree: tree, identity: IDENTITY, runId: 'r1' })).toMatchObject({
      ok: false,
      reason: 'run-folder-not-ignored',
    });
  });

  it('refuses a linked worktree, whose cleanup would delete the evidence', () => {
    const tree = tempSkilledTree(true);
    const env = isolatedEnv();
    const git = (args: string[]) => execFileSync('git', ['-C', tree, ...args], { env, stdio: 'ignore' });
    git(['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'base']);
    const linked = join(tempDir(), 'linked');
    git(['worktree', 'add', '-q', '--detach', linked]);
    expect(resolveRunFolder({ skilledTree: linked, identity: IDENTITY, runId: 'r1' })).toEqual({
      ok: false,
      reason: 'skilled-tree-is-worktree',
    });
  });

  it('follows a symlinked .skilled to the Skilled checkout that holds it', () => {
    const tree = tempSkilledTree(true);
    const consumer = tempRepo();
    symlinkSync(join(tree, '.skilled'), join(consumer, '.skilled'));
    const result = resolveRunFolder({ skilledTree: consumer, identity: IDENTITY, runId: 'r1' });
    expect(result).toEqual({ ok: true, value: runFolderPath(tree, IDENTITY, 'r1') });
    expect(existsSync(runFolderPath(tree, IDENTITY, 'r1'))).toBe(true);
  });

  it('refuses an unsafe run id', () => {
    const tree = tempSkilledTree(true);
    expect(resolveRunFolder({ skilledTree: tree, identity: IDENTITY, runId: '../x' })).toEqual({
      ok: false,
      reason: 'run-id-invalid',
    });
  });

  it('keeps the run root in the Skilled tree whatever stateRoot says', () => {
    const tree = tempSkilledTree(true);
    const config = { ...defaultRepoConfig(), stateRoot: tempDir() };
    expect(userStateRoot(config, {})).toBe(config.stateRoot);
    expect(runRoot(tree)).toBe(join(tree, '.skilled', 'skills', '.state', 'system-skilled-bots'));
  });
});

describe('placement guards', () => {
  it('puts only the run folder inside the Skilled tree', () => {
    const tree = tempSkilledTree(true);
    const stateRoot = userStateRoot(defaultRepoConfig(), { XDG_STATE_HOME: tempDir() });
    const paths = identityStatePaths(stateRoot, IDENTITY);
    const userLevel = [
      paths.base,
      ...Object.values(paths.requests),
      paths.leases,
      paths.switches,
      paths.needsYou,
      paths.records,
      paths.installs,
      paths.receipts,
      receiptFolder(stateRoot, IDENTITY, 'r1'),
      ...Object.values(sharedStatePaths(stateRoot)),
      recordFile(stateRoot, IDENTITY, 'r1'),
      needsYouFile(stateRoot, IDENTITY, 'r1'),
      installFile(stateRoot, IDENTITY, 'b1'),
    ];
    for (const path of userLevel) expect(path.startsWith(tree)).toBe(false);
    expect(runFolderPath(tree, IDENTITY, 'r1').startsWith(runRoot(tree))).toBe(true);
  });

  it('never resolves under the real checkout or the real home during tests', () => {
    const tree = tempSkilledTree(true);
    const stateRoot = userStateRoot(defaultRepoConfig(), { XDG_STATE_HOME: tempDir() });
    for (const path of [stateRoot, runRoot(tree)]) {
      expect(path.startsWith(REAL_CHECKOUT)).toBe(false);
      expect(path.startsWith(join(homedir(), '.local', 'state'))).toBe(false);
    }
  });
});

describe('WF-15 bot cursor file', () => {
  it('reads the value of the last tagged line', () => {
    expect(lastCursorLine('done\n[CURSOR] 2026-12-01T10:00:00Z\n')).toBe('2026-12-01T10:00:00Z');
    expect(lastCursorLine('[CURSOR] a\nwork\n  [CURSOR]   b  \n')).toBe('b');
    expect(lastCursorLine('no tag here')).toBeNull();
    expect(lastCursorLine('[CURSOR] a\n[CURSOR]\n')).toBeNull();
    expect(lastCursorLine(`[CURSOR] ${'x'.repeat(CURSOR_VALUE_MAX + 1)}`)).toBeNull();
    expect(lastCursorLine('[CURSOR] a\u0007b')).toBeNull();
    expect(lastCursorLine('[CURSOR]x')).toBeNull();
  });

  it('stores a cursor owner only and reads it back', () => {
    const root = tempDir('cursor-');
    expect(readBotCursor(root, IDENTITY, 'poller')).toEqual({ ok: true, value: null });
    writeBotCursor(root, IDENTITY, 'poller', 'page-7', 'run-1');
    expect(JSON.parse(readFileSync(cursorFile(root, IDENTITY, 'poller'), 'utf8'))).toMatchObject({ schemaVersion: 1, cursor: 'page-7', runId: 'run-1' });
    expect(readBotCursor(root, IDENTITY, 'poller')).toEqual({ ok: true, value: 'page-7' });
    expect(mode(cursorFile(root, IDENTITY, 'poller'))).toBe(0o600);
    writeBotCursor(root, IDENTITY, 'poller', 'page-8', 'run-2');
    expect(readBotCursor(root, IDENTITY, 'poller')).toEqual({ ok: true, value: 'page-8' });
  });

  it('refuses a damaged or newer cursor file by name and refuses a bad value or id', () => {
    const root = tempDir('cursor-');
    const file = cursorFile(root, IDENTITY, 'poller');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, '{not json');
    expect(readBotCursor(root, IDENTITY, 'poller')).toMatchObject({ ok: false, reason: 'cursor-unreadable' });
    writeFileSync(file, JSON.stringify({ cursor: '' }));
    expect(readBotCursor(root, IDENTITY, 'poller')).toMatchObject({ ok: false, reason: 'cursor-unreadable' });
    writeFileSync(file, JSON.stringify({ schemaVersion: 2, cursor: 'page-3' }));
    expect(readBotCursor(root, IDENTITY, 'poller')).toMatchObject({ ok: false, reason: 'cursor-unreadable' });
    writeFileSync(file, JSON.stringify({ cursor: 'page-3' }));
    expect(readBotCursor(root, IDENTITY, 'poller')).toMatchObject({ ok: false, reason: 'cursor-unreadable' });
    expect(() => writeBotCursor(root, IDENTITY, 'poller', '', 'run-3')).toThrow('cursor-invalid');
    expect(() => cursorFile(root, IDENTITY, '../x')).toThrow('bot-id-invalid');
  });
});

/** The action a delete grant of these tests covers. */
const RM = '{"command":"rm -r drafts"}';
const DELETE_ID = `notes.delete.${actionDigestOf(RM).slice(0, 12)}`;
const POST_ID = `notes.post.${actionDigestOf('recipient:ada@example.com').slice(0, 12)}`;

describe('grant history', () => {
  const IDENT = 'acme/tool';

  it('history: an issue, a replace and a revoke append three lines in order, and the history outlives the revoke', () => {
    const root = tempDir('bots-grant-history-');
    ensureIdentityState(root, IDENT);
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 13, 10, minute));
    const first = writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 2, now: at(0), action: RM });
    expect(first.ok).toBe(true);
    const second = writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'bob', hours: 1, action: RM, now: at(5) });
    expect(second.ok).toBe(true);
    expect(revokeStandingGrant(root, IDENT, DELETE_ID, { by: 'ada', now: at(10) })).toEqual({ ok: true, value: DELETE_ID });
    expect(readLiveGrant(root, IDENT, 'notes', 'delete', at(11))).toBeNull();

    const history = readGrantHistory(root, IDENT);
    if (!history.ok) throw new Error(history.reason);
    expect(history.value.map((line) => [line.event, line.grantId, line.by, line.target])).toEqual([
      ['issue', DELETE_ID, 'ada', null],
      ['replace', DELETE_ID, 'bob', null],
      ['revoke', DELETE_ID, 'ada', null],
    ]);
    expect(history.value.map((line) => [line.covers, line.actionDigest, line.action])).toEqual([['action', actionDigestOf(RM), RM], ['action', actionDigestOf(RM), RM], [undefined, undefined, undefined]]);
    expect(history.value.map((line) => line.at)).toEqual([at(0), at(5), at(10)].map((date) => date.toISOString()));
    expect(history.value[2]?.expiresAt).toBeNull();
    expect(statSync(grantHistoryFile(root, IDENT)).mode & 0o777).toBe(0o600);

    // A grant given after the last one ended is an issue again, not a replace.
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, action: RM, now: at(20) }).ok).toBe(true);
    const later = readGrantHistory(root, IDENT);
    expect(later.ok && later.value.at(-1)?.event).toBe('issue');
  });

  it('history: no stored value reaches the file, and a torn line is skipped', () => {
    const root = tempDir('bots-grant-history-');
    ensureIdentityState(root, IDENT);
    const value = 'history-check-value-5c1d';
    expect(setSecret({ stateRoot: root, identity: IDENT, name: 'demo', value, store: 'file', setBy: 'ada' }).ok).toBe(true);
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, action: RM }).ok).toBe(true);
    expect(revokeStandingGrant(root, IDENT, DELETE_ID).ok).toBe(true);
    const text = readFileSync(grantHistoryFile(root, IDENT), 'utf8');
    expect(text).not.toContain(value);
    expect(text.trim().split('\n')).toHaveLength(2);
    writeFileSync(grantHistoryFile(root, IDENT), `${text}{"schemaVersion":1,"at":`);
    const read = readGrantHistory(root, IDENT);
    expect(read.ok && read.value.length).toBe(2);
    // The next event after a torn line starts a line of its own, so the torn line never swallows it.
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'post', target: ADA, grantedBy: 'ada', hours: 1 }).ok).toBe(true);
    const after = readGrantHistory(root, IDENT);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.map((line) => [line.event, line.grantId])).toEqual([
      ['issue', DELETE_ID],
      ['revoke', DELETE_ID],
      ['issue', POST_ID],
    ]);
  });

  it('history: a revoke waits for the grants lock a live holder keeps, and is refused grants-busy past the wait', () => {
    const root = tempDir('bots-grant-history-');
    ensureIdentityState(root, IDENT);
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, action: RM }).ok).toBe(true);
    const lock = join(identityStatePaths(root, IDENT).base, 'grants.lock');
    // This process is alive and the lock is fresh, so the revoke cannot take it over.
    writeFileSync(lock, JSON.stringify({ pid: process.pid, nonce: 'held', createdAt: new Date().toISOString() }));
    expect(revokeStandingGrant(root, IDENT, DELETE_ID)).toMatchObject({ ok: false, reason: 'grants-busy' });
    expect(readLiveGrant(root, IDENT, 'notes', 'delete')).not.toBeNull();
    const history = readGrantHistory(root, IDENT);
    expect(history.ok && history.value.map((line) => line.event)).toEqual(['issue']);
    // A lock its owner left long ago is taken over, and the revoke and its line land.
    writeFileSync(lock, JSON.stringify({ pid: 999_999, nonce: 'gone', createdAt: '2026-01-01T00:00:00.000Z' }));
    expect(revokeStandingGrant(root, IDENT, DELETE_ID)).toEqual({ ok: true, value: DELETE_ID });
    expect(existsSync(lock)).toBe(false);
    const after = readGrantHistory(root, IDENT);
    expect(after.ok && after.value.map((line) => line.event)).toEqual(['issue', 'revoke']);
  }, 30_000);

  it('history: a history that cannot be written prints one line and the grant still stands', () => {
    const root = tempDir('bots-grant-history-');
    ensureIdentityState(root, IDENT);
    // A folder where the file should be makes every append fail.
    mkdirSync(grantHistoryFile(root, IDENT));
    const lines: string[] = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string | Uint8Array) => {
      lines.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, action: RM }).ok).toBe(true);
    } finally {
      process.stderr.write = original;
    }
    expect(readLiveGrant(root, IDENT, 'notes', 'delete')).not.toBeNull();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^bots: grant history not written for issue of notes\.delete\.[0-9a-f]{12}: /);
  });

  it('grants: a grant needs what its kind covers, and two commands of one bot stand side by side', () => {
    const root = tempDir('bots-grant-covers-');
    ensureIdentityState(root, IDENT);
    const give = (input: Partial<Parameters<typeof writeStandingGrant>[2]>) => writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, ...input });
    expect(give({})).toMatchObject({ ok: false, reason: 'grant-question-unclear', detail: 'not-shown' });
    expect(give({ action: RM, target: ADA })).toMatchObject({ ok: false, reason: 'grant-target-invalid' });
    expect(give({ kind: 'post', action: RM })).toMatchObject({ ok: false, reason: 'grant-target-required' });
    expect(give({ action: RM }).ok && give({ action: '{"command":"rm -r tmp"}' }).ok && give({ botId: 'notes.delete', action: RM }).ok).toBe(true);
    const stored = listStoredGrants(root, IDENT);
    expect(stored.ok && stored.value).toHaveLength(3);
    expect(revokeStandingGrant(root, IDENT, DELETE_ID).ok).toBe(true);
    expect(readLiveGrant(root, IDENT, 'notes', 'delete')).toMatchObject({ action: '{"command":"rm -r tmp"}' });
    const ended = revokeBotGrants(root, IDENT, 'notes');
    expect(ended.ok && ended.value).toHaveLength(1);
    expect(readLiveGrant(root, IDENT, 'notes.delete', 'delete')).not.toBeNull();
  });

  it('grants: reads the id of a grant and that of an older one', () => {
    expect(grantIdParts(DELETE_ID)).toEqual({ botId: 'notes', kind: 'delete', digest: actionDigestOf(RM).slice(0, 12) });
    expect(grantIdParts('notes.delete')).toEqual({ botId: 'notes', kind: 'delete', digest: null });
    expect(grantIdParts('notes.bypass.0123456789ab')).toBeNull();
    expect(grantIdParts('0123456789ab')).toBeNull();
  });

  it('history: a grant file whose cover does not read grants nothing', () => {
    const root = tempDir('bots-grant-history-');
    ensureIdentityState(root, IDENT);
    const written = writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, action: RM });
    if (!written.ok) throw new Error(written.reason);
    const path = join(identityStatePaths(root, IDENT).base, 'grants', `${DELETE_ID}.json`);
    const { covers: _covers, ...older } = written.value;
    const other = '{"command":"rm -r /"}';
    for (const doubtful of [older, { ...written.value, covers: 'kind' }, { ...written.value, target: ADA }, { ...written.value, action: other }, { ...written.value, action: other, actionDigest: actionDigestOf(other) }]) {
      writeFileSync(path, JSON.stringify(doubtful));
      expect(readLiveGrant(root, IDENT, 'notes', 'delete')).toBeNull();
    }
    writeFileSync(path, JSON.stringify(written.value));
    expect(readLiveGrant(root, IDENT, 'notes', 'delete')).not.toBeNull();
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'delete', grantedBy: 'ada', hours: 1, target: { type: 'channel', value: 'OPS' } as never })).toMatchObject({ ok: false, reason: 'grant-target-invalid' });
  });
});

describe('bypass grant', () => {
  const IDENT = 'acme/tool';
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 13, 10, minute));

  it('bypass: an issue, a replace and a revoke land under <bot>.bypass, listed as kind bypass, with three history lines', () => {
    const root = tempDir('bots-bypass-');
    ensureIdentityState(root, IDENT);
    const first = writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: 1, now: at(0) });
    if (!first.ok) throw new Error(first.reason);
    expect(first.value).toMatchObject({ grantId: 'notes.bypass', kind: 'bypass', expiresAt: new Date(at(0).getTime() + 3_600_000).toISOString() });
    expect(mode(join(identityStatePaths(root, IDENT).base, 'grants', 'notes.bypass.json'))).toBe(0o600);
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'bob', hours: 1, now: at(5) }).ok).toBe(true);
    expect(readLiveBypass(root, IDENT, 'notes', at(6))).toMatchObject({ grantedBy: 'bob' });
    // A kind grant on the same bot stays its own file beside the bypass.
    expect(writeStandingGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', kind: 'post', target: ADA, grantedBy: 'ada', hours: 1, now: at(6) }).ok).toBe(true);
    const listed = listLiveGrants(root, IDENT, at(7));
    expect(listed.ok && listed.value.map((grant) => [grant.grantId, grant.kind])).toEqual([
      ['notes.bypass', 'bypass'],
      [POST_ID, 'post'],
    ]);
    expect(revokeStandingGrant(root, IDENT, bypassGrantId('notes'), { by: 'ada', now: at(10) })).toEqual({ ok: true, value: 'notes.bypass' });
    expect(readLiveBypass(root, IDENT, 'notes', at(11))).toBeNull();
    expect(readLiveGrant(root, IDENT, 'notes', 'post', at(11))).not.toBeNull();
    const history = readGrantHistory(root, IDENT);
    if (!history.ok) throw new Error(history.reason);
    expect(history.value.filter((line) => line.kind === 'bypass').map((line) => [line.event, line.by])).toEqual([
      ['issue', 'ada'],
      ['replace', 'bob'],
      ['revoke', 'ada'],
    ]);
  });

  it('bypass: anything but one hour and an unsafe bot id are refused and write nothing', () => {
    const root = tempDir('bots-bypass-');
    ensureIdentityState(root, IDENT);
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: undefined })).toMatchObject({ ok: false, reason: 'grant-expiry-required' });
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: 0 })).toMatchObject({ ok: false, reason: 'grant-expiry-required' });
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: 1.5 })).toMatchObject({ ok: false, reason: 'grant-expiry-required' });
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: 2 })).toMatchObject({ ok: false, reason: 'grant-expiry-over-cap', detail: '2' });
    expect(writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: '../x', grantedBy: 'ada', hours: 1 })).toMatchObject({ ok: false, reason: 'bot-id-invalid' });
    expect(readLiveBypass(root, IDENT, 'notes')).toBeNull();
    expect(existsSync(grantHistoryFile(root, IDENT))).toBe(false);
  });

  it('bypass: a future-dated, a two-hour, an ended or a targeted file grants nothing', () => {
    const root = tempDir('bots-bypass-');
    ensureIdentityState(root, IDENT);
    const written = writeBypassGrant(root, IDENT, { ...GRANT_BINDING, botId: 'notes', grantedBy: 'ada', hours: 1, now: at(0) });
    if (!written.ok) throw new Error(written.reason);
    const path = join(identityStatePaths(root, IDENT).base, 'grants', 'notes.bypass.json');
    expect(readLiveBypass(root, IDENT, 'notes', at(30))).not.toBeNull();
    // Ended: an hour after it was given.
    expect(readLiveBypass(root, IDENT, 'notes', at(60))).toBeNull();
    // Future-dated: given after now.
    writeFileSync(path, JSON.stringify({ ...written.value, grantedAt: at(40).toISOString(), expiresAt: new Date(at(40).getTime() + 3_600_000).toISOString() }));
    expect(readLiveBypass(root, IDENT, 'notes', at(30))).toBeNull();
    // A window wider than the hour a bypass may last, though a permission for one action may last it.
    writeFileSync(path, JSON.stringify({ ...written.value, expiresAt: new Date(at(0).getTime() + 2 * 3_600_000).toISOString() }));
    expect(readLiveBypass(root, IDENT, 'notes', at(30))).toBeNull();
    // A bypass is never narrowed, so a target marks a file this store did not write.
    writeFileSync(path, JSON.stringify({ ...written.value, target: { type: 'channel', value: '#ops' } }));
    expect(readLiveBypass(root, IDENT, 'notes', at(30))).toBeNull();
    const listed = listLiveGrants(root, IDENT, at(30));
    expect(listed.ok && listed.value).toEqual([]);
  });
});
