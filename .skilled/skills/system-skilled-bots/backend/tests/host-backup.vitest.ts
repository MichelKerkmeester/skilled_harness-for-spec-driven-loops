// ───────────────────────────────────────────────────────────────────
// MODULE: Host Backup Tests
// ───────────────────────────────────────────────────────────────────
//
// A backup is a tar stream piped into age. No test here needs the real
// age program. A stand-in program stands in for it and obeys the same
// argument shape this module uses. It writes the recipient into a header
// and stores the payload as base64. Decrypt needs the key file content
// for that recipient. The stand-in proves the module logic. A real age
// round trip runs in a Linux container outside this file.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { listDeadLetters, queueFolder } from '../lib/channel-queue.js';
import {
  ensureIdentityState,
  grantsFolder,
  hostFile,
  identityStatePaths,
  listLiveGrants,
  readHost,
  writeBypassGrant,
  writeHost,
  writeStandingGrant,
} from '../lib/state-root.js';
import { cleanupTemp, tempDir } from './support.js';

// A move inside a mounted state root runs without a pause, so a writer in the middle of it needs a hook on the rename.
const renames = vi.hoisted(() => ({ before: null as ((from: string, to: string) => void) | null }));
vi.mock('node:fs', async (load) => {
  const actual = await load<typeof import('node:fs')>();
  return {
    ...actual,
    renameSync: (from: string, to: string): void => {
      renames.before?.(from, to);
      actual.renameSync(from, to);
    },
  };
});

afterEach(() => {
  renames.before = null;
  cleanupTemp();
});

const IDENTITY = 'acme/tool';
const PLANTED = 'planted-secret-4411-backup-value';
const PUB = `age1${'a1'.repeat(29)}`;
const OTHER_PUB = `age1${'b2'.repeat(29)}`;
const PRIVATE_FOR_PUB = `secret-for:${PUB}`;
const MANIFEST_FALLBACK = '.bots-backup-manifest.json';
const BOTS_CLI = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'bots.cjs');

type BackupResult<T> = { ok: true; value: T } | { ok: false; reason: string; detail?: string };

interface CreateInput {
  stateRoot: string;
  file: string;
  publicKey?: string;
  ageCommand?: string;
  freeSpaceBytes?: number;
}

interface RestoreInput {
  stateRoot: string;
  file: string;
  privateKeyFile?: string;
  ageCommand?: string;
  freeSpaceBytes?: number;
}

interface BackupApi {
  BACKUP_VERSION?: number;
  BACKUP_MANIFEST_NAME?: string;
  createBackup?: (input: CreateInput) => Promise<BackupResult<{ file: string; bytes: number; files: number }>>;
  restoreBackup?: (input: RestoreInput) => Promise<BackupResult<RestoreReport>>;
}

interface RestoreReport {
  version: number;
  sourceRole: string;
  role: string;
  waitingRequests: string[];
  waitingMessages: string[];
  droppedStandingPermissions: number;
  resetSecrets: string[];
  executorLogins: string[];
  schedules: string[];
  rosters: Array<{ identity: string; owner: string | null; members: string[] }>;
}

/** Load the backup module inside a case so an older tree fails by assertion and never at load time. */
async function loadBackup(): Promise<BackupApi> {
  try {
    return (await import('../lib/host-backup.js')) as BackupApi;
  } catch {
    return {};
  }
}

/** The create verb of the module, after asserting that it exists. */
function needCreate(api: BackupApi) {
  expect(typeof api.createBackup).toBe('function');
  if (api.createBackup === undefined) throw new Error('createBackup missing');
  return api.createBackup;
}

/** The restore verb of the module, after asserting that it exists. */
function needRestore(api: BackupApi) {
  expect(typeof api.restoreBackup).toBe('function');
  if (api.restoreBackup === undefined) throw new Error('restoreBackup missing');
  return api.restoreBackup;
}

let fakeAgeCached: string | null = null;

/** The path of the age stand-in program, written once into a temp folder. */
function fakeAge(): string {
  if (fakeAgeCached !== null && existsSync(fakeAgeCached)) return fakeAgeCached;
  const lines = [
    '#!/usr/bin/env node',
    "'use strict';",
    "const fs = require('node:fs');",
    'const args = process.argv.slice(2);',
    'function arg(name) { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; }',
    'const input = fs.readFileSync(0);',
    "if (args.includes('-r')) {",
    "  const recipient = arg('-r');",
    "  const out = arg('-o');",
    "  fs.writeFileSync(out, 'FAKEAGE1 recipient=' + recipient + '\\n' + input.toString('base64') + '\\n', { mode: 0o600 });",
    '  process.exit(0);',
    '}',
    "if (args.includes('-d')) {",
    "  const key = fs.readFileSync(arg('-i'), 'utf8').trim();",
    "  const raw = input.toString('utf8');",
    "  const cut = raw.indexOf('\\n');",
    "  const head = cut >= 0 ? raw.slice(0, cut) : '';",
    "  const found = /recipient=(\\S+)/.exec(head);",
    "  const recipient = found ? found[1] : '';",
    "  if (!found || key !== 'secret-for:' + recipient) { fs.writeSync(2, 'fake age: wrong key\\n'); process.exit(1); }",
    "  fs.writeSync(1, Buffer.from(raw.slice(cut + 1).trim(), 'base64'));",
    '  process.exit(0);',
    '}',
    "process.stderr.write('fake age: bad args\\n');",
    'process.exit(2);',
  ];
  const dir = tempDir('bots-fake-age-');
  const path = join(dir, 'fake-age.cjs');
  writeFileSync(path, `${lines.join('\n')}\n`, { mode: 0o755 });
  fakeAgeCached = path;
  return path;
}

/** A stand-in that writes one late file into a target on its second decrypt pass. */
function fakeAgeWritingDuringDecrypt(root: string, lateFile: string): string {
  const counter = join(root, 'decrypt-count.txt');
  const lines = [
    '#!/usr/bin/env node',
    "'use strict';",
    "const fs = require('node:fs');",
    'const args = process.argv.slice(2);',
    'function arg(name) { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; }',
    'const input = fs.readFileSync(0);',
    "if (args.includes('-d')) {",
    `  const counterPath = ${JSON.stringify(counter)};`,
    '  let count = 0;',
    "  try { count = Number.parseInt(fs.readFileSync(counterPath, 'utf8'), 10) || 0; } catch { count = 0; }",
    '  count += 1;',
    "  fs.writeFileSync(counterPath, String(count), { mode: 0o600 });",
    '  if (count === 2) {',
    `    fs.mkdirSync(require('node:path').dirname(${JSON.stringify(lateFile)}), { recursive: true });`,
    `    fs.writeFileSync(${JSON.stringify(lateFile)}, 'written during restore\\n', { mode: 0o600 });`,
    '  }',
    "  const key = fs.readFileSync(arg('-i'), 'utf8').trim();",
    "  const raw = input.toString('utf8');",
    "  const cut = raw.indexOf('\\n');",
    "  const head = cut >= 0 ? raw.slice(0, cut) : '';",
    "  const found = /recipient=(\\S+)/.exec(head);",
    "  const recipient = found ? found[1] : '';",
    "  if (!found || key !== 'secret-for:' + recipient) { fs.writeSync(2, 'fake age: wrong key\\n'); process.exit(1); }",
    "  fs.writeSync(1, Buffer.from(raw.slice(cut + 1).trim(), 'base64'));",
    '  process.exit(0);',
    '}',
    "process.stderr.write('fake age: bad args\\n');",
    'process.exit(2);',
  ];
  const path = join(root, 'fake-age-writing.cjs');
  writeFileSync(path, `${lines.join('\n')}\n`, { mode: 0o755 });
  return path;
}

/** A PATH whose first folder holds the stand-in under the name age. */
function fakeAgePathEnv(): { PATH: string } {
  const dir = dirname(fakeAge());
  const link = join(dir, 'age');
  if (!existsSync(link)) symlinkSync(fakeAge(), link);
  return { PATH: `${dir}:${process.env.PATH ?? ''}` };
}

/** Every regular file under a folder, by relative path. */
function treeFiles(root: string, base = root): Map<string, string> {
  const found = new Map<string, string>();
  if (!existsSync(root)) return found;
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    const info = lstatSync(path);
    if (info.isDirectory()) {
      for (const [rel, text] of treeFiles(path, base)) found.set(rel, text);
    } else if (info.isFile()) {
      found.set(path.slice(base.length + 1), readFileSync(path, 'utf8'));
    }
  }
  return found;
}

/** Whether any file text in a map holds a needle. */
function anyHolds(files: Map<string, string>, needle: string): boolean {
  return [...files.values()].some((text) => text.includes(needle));
}

/** A queue entry of the current schema, for one state. */
function queueEntry(key: string, state: string, attempts: number, partState: string) {
  const at = '2026-01-01T00:00:00.000Z';
  return {
    schemaVersion: 2,
    idempotencyKey: key,
    channel: 'telegram',
    conversationId: 'chat-1',
    text: `text for ${key}`,
    itemId: null,
    runId: null,
    threadRunId: null,
    editMessageId: null,
    editSuffix: null,
    editForm: null,
    parts: [{ text: `text for ${key}`, state: partState, platformMessageIds: [] }],
    platformMessageIds: [],
    state,
    attempts,
    nextAttemptAt: state === 'queued' ? at : null,
    enqueuedAt: at,
    updatedAt: at,
    error: null,
  };
}

/** Fill one state root with bot data of every kind the restore rules name. */
function seedSource(source: string): void {
  const paths = identityStatePaths(source, IDENTITY);
  ensureIdentityState(source, IDENTITY);
  writeHost(source, { name: 'old-host', role: 'standby' });
  writeFileSync(join(paths.conversations, 'manual.jsonl'), `{"role":"human","text":"hello ${PLANTED}"}\n`, { mode: 0o600 });
  mkdirSync(join(source, 'memory'), { recursive: true });
  writeFileSync(join(source, 'memory', 'shared.md'), 'shared memory line\n', { mode: 0o600 });
  mkdirSync(paths.memory, { recursive: true });
  writeFileSync(join(paths.memory, 'manual-ok.md'), 'per bot memory line\n', { mode: 0o600 });
  writeFileSync(join(paths.records, 'run-1.json'), '{"runId":"run-1"}\n', { mode: 0o600 });
  writeFileSync(join(paths.needsYou, 'item-1.json'), '{"id":"item-1"}\n', { mode: 0o600 });
  writeFileSync(join(paths.switches, 'manual-ok.disabled.json'), '{"botId":"manual-ok"}\n', { mode: 0o600 });
  writeFileSync(join(paths.requests.inbox, 'req-inbox.json'), '{"id":"req-inbox"}\n', { mode: 0o600 });
  writeFileSync(join(paths.requests.claimed, 'req-claimed.json'), '{"id":"req-claimed"}\n', { mode: 0o600 });
  writeFileSync(join(paths.requests.claimed, 'req-claimed.owner.json'), '{"pid":99999999}\n', { mode: 0o600 });
  writeFileSync(join(paths.requests.done, 'req-done.json'), '{"id":"req-done"}\n', { mode: 0o600 });
  writeFileSync(join(paths.requests.seen, 'req-done.seen'), 'seen\n', { mode: 0o600 });
  const index = {
    schemaVersion: 1,
    entries: {
      'api-token': { backend: 'file', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', setBy: 'ada' },
      'mail-token': { backend: 'keychain', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', setBy: 'ada' },
    },
  };
  writeFileSync(join(paths.secrets, 'index.json'), `${JSON.stringify(index, null, 2)}\n`, { mode: 0o600 });
  writeFileSync(join(paths.secrets, 'api-token.value'), PLANTED, { mode: 0o600 });
  writeFileSync(join(paths.installs, 'manual-ok.json'), `${JSON.stringify({ schemaVersion: 1, agent: 'bot', botId: 'manual-ok', identity: IDENTITY, executor: { kind: 'cli-codex', path: null } })}\n`, { mode: 0o600 });
  writeFileSync(join(paths.installs, 'drain.json'), `${JSON.stringify({ schemaVersion: 1, agent: 'drain', botId: 'drain', identity: IDENTITY, executors: [{ kind: 'cli-claude-code', path: null }, { kind: 'cli-codex', path: null }] })}\n`, { mode: 0o600 });
  writeFileSync(join(paths.installs, 'listen-telegram.json'), `${JSON.stringify({ schemaVersion: 1, agent: 'listen', botId: 'listen:telegram', identity: IDENTITY })}\n`, { mode: 0o600 });
  writeFileSync(join(paths.base, 'operators.json'), `${JSON.stringify({ owner: 'ada', members: ['bo'] })}\n`, { mode: 0o600 });
  const queue = queueFolder(source, IDENTITY);
  mkdirSync(queue, { recursive: true });
  writeFileSync(join(queue, 'msg-queued.json'), `${JSON.stringify(queueEntry('msg-queued', 'queued', 0, 'queued'))}\n`, { mode: 0o600 });
  writeFileSync(join(queue, 'msg-sending.json'), `${JSON.stringify(queueEntry('msg-sending', 'sending', 1, 'sending'))}\n`, { mode: 0o600 });
  const grant = writeStandingGrant(source, IDENTITY, {
    botId: 'manual-ok',
    kind: 'delete',
    grantedBy: 'ada',
    hours: 2,
    approvalKey: 'approval-key-1',
    checkout: '/some/checkout',
    itemId: 'item-1',
    action: 'delete the draft file',
  });
  expect(grant.ok).toBe(true);
  const bypass = writeBypassGrant(source, IDENTITY, {
    botId: 'manual-ok',
    grantedBy: 'ada',
    hours: 1,
    approvalKey: 'approval-key-1',
    checkout: '/some/checkout',
    itemId: 'item-1',
  });
  expect(bypass.ok).toBe(true);
  mkdirSync(join(source, 'index'), { recursive: true });
  writeFileSync(join(source, 'index', 'status.sqlite'), `sqlite bytes ${PLANTED}`, { mode: 0o600 });
  writeFileSync(join(paths.leases, 'dead.lock'), '{"owner_pid":99999999,"started_at_iso":"2026-01-01T00:00:00.000Z"}\n', { mode: 0o600 });
  mkdirSync(join(paths.base, 'gateway', 'tokens'), { recursive: true });
  writeFileSync(join(paths.base, 'gateway', 'tokens', 'tok-1.json'), '{"token":"gateway-token-value"}\n', { mode: 0o600 });
  mkdirSync(join(paths.base, 'git-tokens'), { recursive: true });
  writeFileSync(join(paths.base, 'git-tokens', 'run-1.json'), '{"token":"git-token-value"}\n', { mode: 0o600 });
  const channels = join(paths.base, 'channels');
  mkdirSync(channels, { recursive: true });
  writeFileSync(join(channels, 'discord-session.json'), '{"sessionId":"stale-session"}\n', { mode: 0o600 });
  writeFileSync(join(channels, 'discord-health.json'), '{"healthy":true}\n', { mode: 0o600 });
  writeFileSync(join(channels, 'teams-keys.json'), '{"keys":[]}\n', { mode: 0o600 });
  writeFileSync(join(paths.base, 'drain-backoff.json'), '{"until":"2099-01-01T00:00:00.000Z"}\n', { mode: 0o600 });
}

/** An empty target of the kind a setup run leaves behind. */
function setupEmptyTarget(target: string): void {
  ensureIdentityState(target, IDENTITY);
  writeHost(target, { name: 'new-host', role: 'standby' });
  writeFileSync(join(identityStatePaths(target, IDENTITY).base, 'setup.json'), '{"schemaVersion":1}\n', { mode: 0o600 });
}

/** The private key file for one public key, holding the stand-in secret. */
function writePrivateKey(root: string, pub: string, name = 'key.txt'): string {
  const path = join(root, name);
  writeFileSync(path, `secret-for:${pub}\n`, { mode: 0o600 });
  return path;
}

/** Write one backup of a seeded source and return its path and the root. */
async function standardBackup(api: BackupApi, root: string): Promise<string> {
  const createBackup = needCreate(api);
  const source = join(root, 'src-state');
  seedSource(source);
  const file = join(root, 'backup.age');
  const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
  expect(made.ok).toBe(true);
  return file;
}

/** One raw tar header for a crafted archive entry. */
function tarHeader(name: string, size: number, type: string, linkname: string): Buffer {
  const head = Buffer.alloc(512, 0);
  head.write(name, 0, 100, 'utf8');
  head.write('0000600\0', 100, 'utf8');
  head.write('0000000\0', 108, 'utf8');
  head.write('0000000\0', 116, 'utf8');
  head.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 'utf8');
  head.write('00000000000\0', 136, 'utf8');
  head.write('        ', 148, 'utf8');
  head.write(type, 156, 'utf8');
  if (linkname !== '') head.write(linkname, 157, 'utf8');
  head.write('ustar\0', 257, 'utf8');
  head.write('00', 263, 'utf8');
  let sum = 0;
  for (const byte of head) sum += byte;
  head.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'utf8');
  return head;
}

/** A crafted archive encrypted with the stand-in, for archive refusal cases. */
function craftBackup(root: string, entries: Array<{ name: string; body?: string; type?: string; linkname?: string }>, name = 'crafted.age'): string {
  const chunks: Buffer[] = [];
  for (const entry of entries) {
    const body = Buffer.from(entry.body ?? '', 'utf8');
    chunks.push(tarHeader(entry.name, body.length, entry.type ?? '0', entry.linkname ?? ''));
    chunks.push(body);
    const pad = (512 - (body.length % 512)) % 512;
    if (pad > 0) chunks.push(Buffer.alloc(pad, 0));
  }
  chunks.push(Buffer.alloc(1024, 0));
  const tar = Buffer.concat(chunks);
  const file = join(root, name);
  const run = spawnSync(fakeAge(), ['-r', PUB, '-o', file], { input: tar });
  expect(run.status).toBe(0);
  return file;
}

/** The manifest entry of a crafted archive. */
function manifestEntry(version: number, api: BackupApi) {
  const name = api.BACKUP_MANIFEST_NAME ?? MANIFEST_FALLBACK;
  return { name, body: `${JSON.stringify({ version, createdAt: '2026-01-01T00:00:00.000Z', sourceRole: 'active', totalBytes: 10, fileCount: 1 })}\n` };
}

/** Run the CLI as its own process with a pinned state root. */
function cli(args: string[], stateRoot: string, extra: Record<string, string>, input = '') {
  const home = tempDir('bots-home-');
  const checkout = tempDir('bots-checkout-');
  const run = spawnSync(process.execPath, [BOTS_CLI, ...args, '--repo', checkout], {
    encoding: 'utf8',
    input,
    timeout: 60_000,
    env: {
      PATH: process.env.PATH ?? '',
      HOME: home,
      SKILLED_BOTS_TEST: '1',
      SKILLED_BOTS_STATE_ROOT: stateRoot,
      ...extra,
    },
  });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

describe('backup creation', () => {
  it('round trip restores kept bot data to an empty state root', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made.ok).toBe(true);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const key = writePrivateKey(root, PUB);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: key, ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    const paths = identityStatePaths(target, IDENTITY);
    expect(readFileSync(join(paths.conversations, 'manual.jsonl'), 'utf8')).toBe(readFileSync(join(identityStatePaths(source, IDENTITY).conversations, 'manual.jsonl'), 'utf8'));
    expect(readFileSync(join(paths.memory, 'manual-ok.md'), 'utf8')).toContain('per bot memory line');
    expect(readFileSync(join(target, 'memory', 'shared.md'), 'utf8')).toContain('shared memory line');
    expect(existsSync(join(paths.records, 'run-1.json'))).toBe(true);
    expect(readFileSync(join(paths.secrets, 'api-token.value'), 'utf8')).toBe(PLANTED);
    expect(existsSync(join(paths.needsYou, 'item-1.json'))).toBe(true);
    expect(statSync(join(paths.secrets, 'api-token.value')).mode & 0o777).toBe(0o600);
    expect(statSync(paths.secrets).mode & 0o777).toBe(0o700);
    expect(existsSync(join(target, 'index', 'status.sqlite'))).toBe(false);
    expect(readdirSync(paths.leases)).toEqual([]);
    expect(existsSync(join(paths.base, 'gateway', 'tokens', 'tok-1.json'))).toBe(false);
    expect(existsSync(join(paths.base, 'git-tokens', 'run-1.json'))).toBe(false);
    expect(existsSync(join(paths.base, 'channels', 'discord-session.json'))).toBe(false);
    expect(existsSync(join(paths.base, 'channels', 'discord-health.json'))).toBe(false);
    expect(existsSync(join(paths.base, 'channels', 'teams-keys.json'))).toBe(false);
    expect(existsSync(join(paths.base, 'drain-backoff.json'))).toBe(false);
  });

  it('no readable copy holds the planted secret outside the source state root', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made.ok).toBe(true);
    expect(readFileSync(file).toString('utf8')).not.toContain(PLANTED);
    expect(JSON.stringify(made)).not.toContain(PLANTED);
    const around = treeFiles(root);
    for (const [rel, text] of around) {
      if (rel.startsWith('src-state')) continue;
      expect(text.includes(PLANTED), rel).toBe(false);
    }
    expect([...around.keys()].some((rel) => rel.includes('manifest'))).toBe(false);
  });

  it('an active host refuses a backup and names the standby command', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    writeHost(source, { name: 'old-host', role: 'active' });
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made).toMatchObject({ ok: false, reason: 'backup-host-active' });
    if (!made.ok) expect(made.detail ?? '').toContain('bots host role standby');
    expect(existsSync(file)).toBe(false);
  });

  it('a held lease refuses a backup and names the stop command', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    writeFileSync(join(identityStatePaths(source, IDENTITY).leases, 'live.lock'), `${JSON.stringify({ owner_pid: process.pid, started_at_iso: '2026-01-01T00:00:00.000Z' })}\n`, { mode: 0o600 });
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made).toMatchObject({ ok: false, reason: 'backup-lease-held' });
    if (!made.ok) expect(made.detail ?? '').toContain('bots stop');
    expect(existsSync(file)).toBe(false);
  });

  it('a running listener refuses a backup and names the stop command', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const channels = join(identityStatePaths(source, IDENTITY).base, 'channels');
    mkdirSync(channels, { recursive: true });
    writeFileSync(join(channels, 'listen-telegram.lease'), `${JSON.stringify({ schemaVersion: 1, pid: process.pid, nonce: 'abc', startedAt: new Date().toISOString() })}\n`, { mode: 0o600 });
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made).toMatchObject({ ok: false, reason: 'backup-listener-running' });
    if (!made.ok) expect(made.detail ?? '').toContain('bots schedule uninstall listen:telegram');
    expect(existsSync(file)).toBe(false);
  });

  it('a missing key refuses backup and restore at the module and the CLI', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const file = join(root, 'backup.age');
    expect(await createBackup({ stateRoot: source, file, ageCommand: fakeAge() })).toMatchObject({ ok: false, reason: 'backup-public-key-missing' });
    expect(existsSync(file)).toBe(false);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    expect(await restoreBackup({ stateRoot: target, file, ageCommand: fakeAge() })).toMatchObject({ ok: false, reason: 'backup-private-key-missing' });
    const noFile = cli(['host', 'backup'], target, {});
    expect(noFile.status).toBe(2);
    expect(noFile.stderr).toContain('host backup needs a file');
    const noRecipient = cli(['host', 'backup', file], target, {});
    expect(noRecipient.status).toBe(2);
    expect(noRecipient.stderr).toContain('--recipient');
    const noPrivate = cli(['host', 'restore', file], target, {});
    expect(noPrivate.status).toBe(2);
    expect(noPrivate.stderr).toContain('--private-key');
  });

  it('too little free space refuses a backup before anything is written', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge(), freeSpaceBytes: 1 });
    expect(made).toMatchObject({ ok: false, reason: 'backup-free-space' });
    expect(existsSync(file)).toBe(false);
  });

  it('a link in the source refuses a backup and writes nothing', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const outside = join(root, 'outside.txt');
    writeFileSync(outside, 'outside\n', { mode: 0o600 });
    const conversations = identityStatePaths(source, IDENTITY).conversations;
    symlinkSync(outside, join(conversations, 'linked.txt'));
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made).toMatchObject({ ok: false, reason: 'backup-link-refused' });
    if (!made.ok) expect(made.detail ?? '').toContain('linked.txt');
    expect(existsSync(file)).toBe(false);
  });
});

describe('restore rules', () => {
  it('a restored host is standby whatever role the backup held', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'active' })}\n` },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    if (restored.ok) {
      expect(restored.value.role).toBe('standby');
      expect(restored.value.sourceRole).toBe('active');
    }
    expect(readHost(target)).toEqual({ name: 'old-host', role: 'standby' });
  });

  it('a waiting request is set aside in quarantine and listed in the report', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    if (restored.ok) expect(restored.value.waitingRequests).toEqual(['req-claimed', 'req-inbox']);
    const requests = identityStatePaths(target, IDENTITY).requests;
    expect(existsSync(join(requests.quarantine, 'req-inbox.json'))).toBe(true);
    expect(existsSync(join(requests.quarantine, 'req-claimed.json'))).toBe(true);
    const reason = JSON.parse(readFileSync(join(requests.quarantine, 'req-inbox.json.reason.json'), 'utf8')) as { reason: string };
    expect(reason.reason).toBe('restored-waiting');
    expect(readdirSync(requests.inbox).filter((name) => name.endsWith('.json'))).toEqual([]);
    expect(readdirSync(requests.claimed)).toEqual([]);
    expect(existsSync(join(requests.seen, 'req-done.seen'))).toBe(true);
  });

  it('a waiting message becomes a dead letter and is listed in the report', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    if (restored.ok) expect(restored.value.waitingMessages).toEqual(['msg-queued', 'msg-sending']);
    const dead = listDeadLetters(target, IDENTITY, new Date('2026-01-02T00:00:00.000Z')).map((row) => row.key).sort();
    expect(dead).toEqual(['msg-queued', 'msg-sending']);
    const byKey = new Map(listDeadLetters(target, IDENTITY).map((row) => [row.key, row]));
    expect(byKey.get('msg-queued')?.state).toBe('failed');
    expect(byKey.get('msg-sending')?.state).toBe('unknown');
    expect(byKey.get('msg-sending')?.mayHaveLanded).toBe(true);
  });

  it('no standing permission comes back from a restore', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const source = join(root, 'src-state');
    const before = listLiveGrants(source, IDENTITY);
    expect(before.ok).toBe(true);
    if (before.ok) expect(before.value.length).toBeGreaterThanOrEqual(2);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    if (restored.ok) expect(restored.value.droppedStandingPermissions).toBeGreaterThanOrEqual(2);
    expect(listLiveGrants(target, IDENTITY)).toEqual({ ok: true, value: [] });
    expect(readdirSync(grantsFolder(target, IDENTITY))).toEqual([]);
  });

  it('a state root that is not empty refuses a restore and changes nothing', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    writeFileSync(join(identityStatePaths(target, IDENTITY).needsYou, 'item-9.json'), '{"id":"item-9"}\n', { mode: 0o600 });
    const before = treeFiles(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-state-not-empty' });
    expect(treeFiles(target)).toEqual(before);
  });

  it('an outside path in the archive refuses a restore before any write', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    rmSync('/tmp/evil-abs.txt', { force: true });
    const cases = [
      { name: '../evil.txt', body: 'evil\n' },
      { name: '/tmp/evil-abs.txt', body: 'evil\n' },
    ];
    for (const [index, bad] of cases.entries()) {
      const file = craftBackup(root, [manifestEntry(1, api), bad], `crafted-${index}.age`);
      const target = join(root, `dst-state-${index}`);
      setupEmptyTarget(target);
      const before = treeFiles(target);
      const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
      expect(restored).toMatchObject({ ok: false, reason: 'backup-archive-outside-path' });
      if (!restored.ok) expect(restored.detail ?? '').toContain(bad.name);
      expect(treeFiles(target)).toEqual(before);
    }
    expect(existsSync(join(root, 'evil.txt'))).toBe(false);
    expect(existsSync('/tmp/evil-abs.txt')).toBe(false);
  });

  it('a link in the archive refuses a restore before any write', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'link-out', type: '2', linkname: '/etc/hosts' },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const before = treeFiles(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'backup-archive-link' });
    expect(treeFiles(target)).toEqual(before);
    expect(existsSync(join(target, 'link-out'))).toBe(false);
  });

  it('a newer version backup refuses a restore and changes nothing', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = craftBackup(root, [
      manifestEntry(999, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'standby' })}\n` },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const before = treeFiles(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'backup-version-newer' });
    if (!restored.ok) expect(restored.detail ?? '').toContain('999');
    expect(treeFiles(target)).toEqual(before);
  });

  it('the restore report names what to set again and holds no secret value', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    if (!restored.ok) return;
    expect(restored.value.resetSecrets).toEqual(['mail-token']);
    expect(restored.value.executorLogins).toContain('cli-codex');
    expect(restored.value.executorLogins).toContain('cli-claude-code');
    expect(restored.value.schedules).toEqual(expect.arrayContaining(['manual-ok', 'drain', 'listen:telegram']));
    expect(restored.value.rosters).toEqual([{ identity: IDENTITY, owner: 'ada', members: ['bo'] }]);
    expect(JSON.stringify(restored.value)).not.toContain(PLANTED);
    expect(JSON.stringify(restored.value)).not.toContain('gateway-token-value');
  });

  it('the private key is never copied into the restored state or printed', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const key = writePrivateKey(root, PUB);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: key, ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    expect(anyHolds(treeFiles(target), PRIVATE_FOR_PUB)).toBe(false);
    expect(JSON.stringify(restored)).not.toContain(PRIVATE_FOR_PUB);
    expect(readFileSync(file).toString('utf8')).not.toContain(PRIVATE_FOR_PUB);
    expect(readFileSync(hostFile(target), 'utf8')).not.toContain(PRIVATE_FOR_PUB);
  });

  it('an empty state backs up and restores to the same emptiness', async () => {
    const api = await loadBackup();
    const createBackup = needCreate(api);
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    ensureIdentityState(source, IDENTITY);
    writeHost(source, { name: 'old-host', role: 'standby' });
    const file = join(root, 'backup.age');
    const made = await createBackup({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() });
    expect(made.ok).toBe(true);
    const target = join(root, 'dst-state');
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    expect(readHost(target).role).toBe('standby');
    const paths = identityStatePaths(target, IDENTITY);
    expect(existsSync(paths.conversations)).toBe(true);
    expect(readdirSync(paths.needsYou)).toEqual([]);
    expect(readdirSync(paths.conversations)).toEqual([]);
  });

  it('the wrong key refuses a restore and changes nothing', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const before = treeFiles(target);
    const siblingsBefore = readdirSync(root).sort();
    const wrongKey = writePrivateKey(root, OTHER_PUB, 'wrong-key.txt');
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: wrongKey, ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'backup-decrypt-failed' });
    expect(treeFiles(target)).toEqual(before);
    const siblingsAfter = readdirSync(root).filter((name) => name !== 'wrong-key.txt').sort();
    expect(siblingsAfter).toEqual(siblingsBefore);
  });

  it('a file where a folder belongs in the archive refuses by name', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const encoded = encodeURIComponent(IDENTITY);
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'standby' })}\n` },
      { name: `${encoded}/leases`, body: 'not a folder\n' },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const before = treeFiles(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'backup-archive-invalid' });
    expect(treeFiles(target)).toEqual(before);
    expect(readdirSync(root).filter((name) => name.includes('.restore-'))).toEqual([]);
  });

  it('bot data written into the target during a restore refuses and stays', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const lateFile = join(target, 'late-record.txt');
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAgeWritingDuringDecrypt(root, lateFile) });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-state-not-empty' });
    if (!restored.ok) expect(restored.detail ?? '').toContain('late-record.txt');
    expect(readFileSync(lateFile, 'utf8')).toBe('written during restore\n');
    expect(readHost(target).name).toBe('new-host');
    expect(readdirSync(root).filter((name) => name.includes('.restore-'))).toEqual([]);
  });

  it('derived files in the target do not block a restore', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    writeFileSync(join(target, 'index', 'status.sqlite'), 'built index bytes\n', { mode: 0o600 });
    writeFileSync(join(target, 'registered-roots'), '/old/checkout\n', { mode: 0o600 });
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    const paths = identityStatePaths(target, IDENTITY);
    expect(readFileSync(join(paths.conversations, 'manual.jsonl'), 'utf8')).toContain('hello');
    expect(existsSync(join(target, 'index', 'status.sqlite'))).toBe(false);
    expect(existsSync(join(target, 'registered-roots'))).toBe(false);
  });

  // Root writes into any folder, so a closed parent stands for a mount point only for another user.
  it.skipIf(process.getuid?.() === 0)('a state root that cannot be renamed takes the copy in place, and a failure puts the old files back', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const privateKeyFile = writePrivateKey(root, PUB);
    const parent = join(root, 'closed');
    const target = join(parent, 'dst-state');
    mkdirSync(parent);
    setupEmptyTarget(target);
    writeHost(target, { name: 'new-host', role: 'active' });
    writeFileSync(join(target, 'registered-roots'), '/old/checkout\n', { mode: 0o600 });
    const stuck = join(target, 'index');
    mkdirSync(stuck, { recursive: true });
    const before = readdirSync(target).sort();
    chmodSync(parent, 0o500);
    // A folder this user may not write cannot move to another parent, so the move stops there.
    chmodSync(stuck, 0o500);
    try {
      const failed = await restoreBackup({ stateRoot: target, file, privateKeyFile, ageCommand: fakeAge() });
      expect(failed).toMatchObject({ ok: false, reason: 'restore-failed', detail: expect.stringContaining('run the restore again') });
      expect(readdirSync(target).sort()).toEqual(before);
      expect(readHost(target).role).toBe('active');
      chmodSync(stuck, 0o700);
      const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile, ageCommand: fakeAge() });
      expect(restored.ok, JSON.stringify(restored)).toBe(true);
      expect(readHost(target).role).toBe('standby');
      expect(readFileSync(join(identityStatePaths(target, IDENTITY).conversations, 'manual.jsonl'), 'utf8')).toContain('hello');
      expect(readdirSync(target).filter((name) => name.startsWith('.') || name === 'registered-roots')).toEqual([]);
      expect(readdirSync(parent)).toEqual(['dst-state']);
    } finally {
      chmodSync(parent, 0o700);
    }
  });

  /** Restore into a state root that stays in place, because its parent takes no change, and run a hook before each rename. */
  async function restoreInside(before: (from: string, to: string, target: string) => void, seedFile?: (root: string, api: BackupApi) => string) {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = seedFile === undefined ? await standardBackup(api, root) : seedFile(root, api);
    const parent = join(root, 'closed');
    const target = join(parent, 'dst-state');
    mkdirSync(parent);
    setupEmptyTarget(target);
    writeHost(target, { name: 'new-host', role: 'active' });
    writeFileSync(join(target, 'registered-roots'), '/old/checkout\n', { mode: 0o600 });
    chmodSync(target, 0o755);
    const restore = async () => {
      chmodSync(parent, 0o500);
      try {
        return await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
      } finally {
        renames.before = null;
        chmodSync(parent, 0o700);
      }
    };
    renames.before = (from, to) => before(from, to, target);
    return { restored: await restore(), restore, target };
  }
  const isRoot = process.getuid?.() === 0;
  const identityName = basename(identityStatePaths('/state', IDENTITY).base);

  it.skipIf(isRoot)('a move that cannot be taken back keeps the old files, stays on standby and names the folder', async () => {
    const { restored, restore, target } = await restoreInside((from, to, state) => {
      // A bot run makes its folder again after the old one moved away, so neither the copy nor the old folder can take its place.
      if (to === join(state, identityName)) mkdirSync(join(to, 'records', 'late'), { recursive: true });
    });
    const [left] = readdirSync(target).filter((name) => name.startsWith('.dst-state.restore-'));
    const staging = join(target, left as string);
    const old = join(staging, readdirSync(staging).find((name) => name.startsWith('.old-')) as string);
    expect(restored).toMatchObject({ ok: false, reason: 'restore-failed', detail: expect.stringContaining(old) });
    expect(readHost(target).role).toBe('standby');
    expect(existsSync(join(old, identityName, 'setup.json'))).toBe(true);
    expect(JSON.parse(readFileSync(join(old, 'host.json'), 'utf8'))).toMatchObject({ name: 'new-host', role: 'active' });
    // One step that fails does not stop the other steps back.
    expect(readFileSync(join(target, 'registered-roots'), 'utf8')).toBe('/old/checkout\n');

    expect(await restore()).toMatchObject({ ok: false, reason: 'restore-state-not-empty', detail: expect.stringContaining(old) });
    expect(existsSync(join(old, identityName, 'setup.json'))).toBe(true);
  });

  it.skipIf(isRoot)('a file a run writes while the parts move stops the restore and stays', async () => {
    const { restored, target } = await restoreInside((from, to, state) => {
      if (from === join(state, identityName)) writeFileSync(join(from, 'records', 'late.json'), '{}\n');
    });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-failed', detail: expect.stringContaining('late.json was written while the restore ran') });
    expect(existsSync(join(target, identityName, 'records', 'late.json'))).toBe(true);
    expect(readHost(target)).toMatchObject({ name: 'new-host', role: 'active' });
    expect(readdirSync(target).filter((name) => name.startsWith('.'))).toEqual([]);
  });

  it.skipIf(isRoot)('a file a run writes under a name of the copy is not replaced', async () => {
    const { restored, target } = await restoreInside((from, to, state) => {
      if (to === join(state, identityName)) writeFileSync(join(state, 'notes.json'), 'late\n');
    }, (root, api) => craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: '{"name":"old-host","role":"standby"}\n' },
      { name: `${identityName}/records/run-1.json`, body: '{}\n' },
      { name: 'notes.json', body: 'from the copy\n' },
    ]));
    expect(restored).toMatchObject({ ok: false, reason: 'restore-failed', detail: expect.stringContaining('notes.json was written while the restore ran') });
    expect(readFileSync(join(target, 'notes.json'), 'utf8')).toBe('late\n');
    expect(readHost(target).role).toBe('active');
  });

  it.skipIf(isRoot)('a finished move leaves an owner-only state root and drops what no backup packs', async () => {
    const { restored, target } = await restoreInside(() => {}, (root, api) => craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: '{"name":"old-host","role":"standby"}\n' },
      { name: 'lost+found/1234', body: 'x\n' },
      { name: '.src-state.restore-abc123/host.json', body: '{}\n' },
    ]));
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    expect(statSync(target).mode & 0o777).toBe(0o700);
    expect(readdirSync(target).filter((name) => name !== 'host.json' && name !== identityName)).toEqual([]);
  });

  it('the folder of a stopped restore is named by the next restore and left out of a backup', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const left = join(target, '.dst-state.restore-abc123');
    mkdirSync(join(left, identityName), { recursive: true });
    writeFileSync(join(left, identityName, 'copy.json'), '{}\n');
    const input = { stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() };
    expect(await restoreBackup(input)).toMatchObject({ ok: false, reason: 'restore-state-not-empty', detail: expect.stringContaining(`${left} is left of a restore that was stopped before it changed anything`) });

    const made = await needCreate(api)({ stateRoot: target, file: join(root, 'second.age'), publicKey: PUB, ageCommand: fakeAge() });
    expect(made.ok, JSON.stringify(made)).toBe(true);
    const next = join(root, 'next-state');
    expect((await restoreBackup({ ...input, stateRoot: next, file: join(root, 'second.age') })).ok).toBe(true);
    expect(readdirSync(next).filter((name) => name.startsWith('.'))).toEqual([]);
  });

  it('an identity whose folder name reads like a staging folder is packed and does not block a restore', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const names = ['.a.restore-1/b', '.dst-state.restore-x/b', '.a/.restore-x'];
    for (const name of names) {
      ensureIdentityState(source, name);
      writeFileSync(join(identityStatePaths(source, name).conversations, 'manual.jsonl'), `${name}\n`);
    }
    const file = join(root, 'backup.age');
    expect((await needCreate(api)({ stateRoot: source, file, publicKey: PUB, ageCommand: fakeAge() })).ok).toBe(true);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    ensureIdentityState(target, names[1] as string);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    for (const name of names) {
      expect(readFileSync(join(identityStatePaths(target, name).conversations, 'manual.jsonl'), 'utf8')).toBe(`${name}\n`);
    }
  });

  it('a left folder is named for a state root with a percent sign, and a plain file of that name is not', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst%state');
    const left = join(root, '.dst%state.restore-abc123');
    const input = { stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() };
    mkdirSync(left);
    expect(await restoreBackup(input)).toMatchObject({ ok: false, reason: 'restore-state-not-empty', detail: expect.stringContaining(left) });
    rmSync(left, { recursive: true });
    writeFileSync(left, 'a file\n');
    expect((await restoreBackup(input)).ok).toBe(true);
    expect(readFileSync(left, 'utf8')).toBe('a file\n');
  });

  it('two restores into one state root at the same moment never replace each other', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    const input = { stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() };
    const results = await Promise.all([restoreBackup(input), restoreBackup(input)]);
    expect(results.filter((result) => result.ok).length).toBeLessThan(2);
    for (const result of results) {
      if (!result.ok) expect(result.reason).toBe('restore-state-not-empty');
    }
    expect(readdirSync(root).filter((name) => /\.(restore|old)-/.test(name))).toEqual([]);
  });

  it('a folder a stopped restore left beside the state root is named and not touched', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    const input = { stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() };
    for (const [name, text] of [['.dst-state.restore-abc123', 'holds a readable copy of the backup'], ['.dst-state.old-0123456789ab', 'holds the state root that stood here before']] as const) {
      const left = join(root, name);
      mkdirSync(left);
      writeFileSync(join(left, 'kept.json'), '{}\n');
      const refused = await restoreBackup(input);
      expect(refused).toMatchObject({ ok: false, reason: 'restore-state-not-empty', detail: expect.stringContaining(left) });
      expect(refused).toMatchObject({ detail: expect.stringContaining(text) });
      expect(readFileSync(join(left, 'kept.json'), 'utf8')).toBe('{}\n');
      rmSync(left, { recursive: true });
    }
    expect((await restoreBackup(input)).ok).toBe(true);
  });

  it('a state root that is a link names the folder it points to', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const real = join(root, 'real-state');
    setupEmptyTarget(real);
    symlinkSync('real-state', join(root, 'dst-state'));
    const restored = await restoreBackup({ stateRoot: join(root, 'dst-state'), file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-state-invalid', detail: expect.stringContaining(`is a link to ${real}; set SKILLED_BOTS_STATE_ROOT`) });
  });

  it('the mount table gives the mount points with their real names', async () => {
    const { mountPointsOf } = await import('../lib/host-backup.js');
    const table = '36 35 98:0 /state /srv/bots/state rw,noatime master:1 - ext4 /dev/sda1 rw\n37 35 98:0 /a /srv/my\\040bots\\134x rw - ext4 /dev/sda1 rw\n';
    expect([...mountPointsOf(table)]).toEqual(['/srv/bots/state', '/srv/my bots\\x']);
  });

  it('an install record in the target still refuses a restore', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const drain = join(identityStatePaths(target, IDENTITY).installs, 'drain.json');
    writeFileSync(drain, '{"botId":"drain"}\n', { mode: 0o600 });
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-state-not-empty' });
    expect(readFileSync(drain, 'utf8')).toBe('{"botId":"drain"}\n');
  });

  it('stale channel and drain files in a crafted archive do not come back', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const encoded = encodeURIComponent(IDENTITY);
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'standby' })}\n` },
      { name: `${encoded}/channels/discord-session.json`, body: '{"sessionId":"stale"}\n' },
      { name: `${encoded}/channels/discord-health.json`, body: '{"healthy":true}\n' },
      { name: `${encoded}/channels/teams-keys.json`, body: '{"keys":[]}\n' },
      { name: `${encoded}/drain-backoff.json`, body: '{"until":"2099-01-01T00:00:00.000Z"}\n' },
      { name: `${encoded}/channels/config.json`, body: '{"channels":[]}\n' },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    const base = identityStatePaths(target, IDENTITY).base;
    expect(existsSync(join(base, 'channels', 'discord-session.json'))).toBe(false);
    expect(existsSync(join(base, 'channels', 'discord-health.json'))).toBe(false);
    expect(existsSync(join(base, 'channels', 'teams-keys.json'))).toBe(false);
    expect(existsSync(join(base, 'drain-backoff.json'))).toBe(false);
    expect(existsSync(join(base, 'channels', 'config.json'))).toBe(true);
  });

  it('lock files and a folder in place of a channel file in a crafted archive do not come back', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const encoded = encodeURIComponent(IDENTITY);
    const dropped = ['setup.lock', 'secrets/index.lock', 'secrets/owners/bot-a/index.lock', 'needs-you/item-1.lock', 'channels/discord-session.json/inner.json'];
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'standby' })}\n` },
      ...dropped.map((name) => ({ name: `${encoded}/${name}`, body: '{}\n' })),
      { name: `${encoded}/needs-you/item-1.json`, body: '{}\n' },
    ]);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge() });
    expect(restored.ok, JSON.stringify(restored)).toBe(true);
    const base = identityStatePaths(target, IDENTITY).base;
    expect([...dropped, 'channels/discord-session.json'].filter((name) => existsSync(join(base, name)))).toEqual([]);
    expect(existsSync(join(base, 'needs-you', 'item-1.json'))).toBe(true);
    expect(existsSync(join(base, 'leases'))).toBe(true);
    expect(existsSync(join(base, 'requests', 'tmp'))).toBe(true);
  });

  it('the backup leave-out list drops the four stale files', async () => {
    let stateRootApi: { backupExcludedRelativePath?: (relativePath: string) => boolean } = {};
    try {
      stateRootApi = (await import('../lib/state-root.js')) as typeof stateRootApi;
    } catch {
      stateRootApi = {};
    }
    expect(typeof stateRootApi.backupExcludedRelativePath).toBe('function');
    if (stateRootApi.backupExcludedRelativePath === undefined) throw new Error('backupExcludedRelativePath missing');
    const excluded = stateRootApi.backupExcludedRelativePath;
    const encoded = encodeURIComponent(IDENTITY);
    expect(excluded(`${encoded}/channels/discord-session.json`)).toBe(true);
    expect(excluded(`${encoded}/channels/discord-health.json`)).toBe(true);
    expect(excluded(`${encoded}/channels/teams-keys.json`)).toBe(true);
    expect(excluded(`${encoded}/drain-backoff.json`)).toBe(true);
    expect(excluded(`${encoded}/channels/config.json`)).toBe(false);
    expect(excluded(`${encoded}/channels/queue/msg.json`)).toBe(false);
    expect(excluded(`${encoded}/channels/listen-telegram.lease`)).toBe(true);
    expect(excluded(`${encoded}/channels/listen-telegram.health.json`)).toBe(true);
  });

  it('the restore free space guard floors the need at the encrypted size', async () => {
    const api = await loadBackup();
    const restoreBackup = needRestore(api);
    const root = tempDir();
    const encoded = encodeURIComponent(IDENTITY);
    const file = craftBackup(root, [
      manifestEntry(1, api),
      { name: 'host.json', body: `${JSON.stringify({ name: 'old-host', role: 'standby' })}\n` },
      { name: `${encoded}/conversations/manual.jsonl`, body: `${'x'.repeat(400)}\n` },
    ]);
    const encryptedBytes = statSync(file).size;
    expect(encryptedBytes).toBeGreaterThan(20);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const before = treeFiles(target);
    const restored = await restoreBackup({ stateRoot: target, file, privateKeyFile: writePrivateKey(root, PUB), ageCommand: fakeAge(), freeSpaceBytes: encryptedBytes - 1 });
    expect(restored).toMatchObject({ ok: false, reason: 'restore-free-space' });
    expect(treeFiles(target)).toEqual(before);
  });
});

describe('the host verbs at the CLI', () => {
  it('both verbs refuse inside a bot run', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const file = join(root, 'backup.age');
    const key = writePrivateKey(root, PUB);
    const env = { SKILLED_BOT_RUN_ID: 'run-1' };
    const backup = cli(['host', 'backup', file, '--recipient', PUB], source, env);
    expect(backup.status).toBe(2);
    expect(backup.stderr).toContain('child-write-refused');
    expect(existsSync(file)).toBe(false);
    const restore = cli(['host', 'restore', file, '--private-key', key], target, env);
    expect(restore.status).toBe(2);
    expect(restore.stderr).toContain('child-write-refused');
  });

  it('the typed yes gates becoming active at the host role verb', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const target = join(root, 'state');
    setupEmptyTarget(target);
    const declined = cli(['host', 'role', 'active'], target, {}, 'no\n');
    expect(declined.status).toBe(4);
    expect(declined.stderr).toContain('Type yes');
    expect(declined.stdout).toContain('old host is off');
    expect(readHost(target).role).toBe('standby');
    const accepted = cli(['host', 'role', 'active'], target, {}, 'yes\n');
    expect(accepted.status).toBe(0);
    expect(readHost(target).role).toBe('active');
  });

  it('a blank key value at the CLI exits 2 and names the missing argument', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const file = join(root, 'backup.age');
    const blankRecipient = cli(['host', 'backup', file, '--recipient', ''], target, {});
    expect(blankRecipient.status).toBe(2);
    expect(blankRecipient.stderr).toContain('--recipient');
    const blankRecipientSpaces = cli(['host', 'backup', file, '--recipient', '   '], target, {});
    expect(blankRecipientSpaces.status).toBe(2);
    expect(blankRecipientSpaces.stderr).toContain('--recipient');
    const blankPrivate = cli(['host', 'restore', file, '--private-key', ''], target, {});
    expect(blankPrivate.status).toBe(2);
    expect(blankPrivate.stderr).toContain('--private-key');
    const blankPrivateSpaces = cli(['host', 'restore', file, '--private-key', '  '], target, {});
    expect(blankPrivateSpaces.status).toBe(2);
    expect(blankPrivateSpaces.stderr).toContain('--private-key');
  });

  it('the backup verb prints one json document on success and on refusal', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const source = join(root, 'src-state');
    seedSource(source);
    const file = join(root, 'backup.age');
    const pathEnv = fakeAgePathEnv();
    const made = cli(['host', 'backup', file, '--recipient', PUB, '--json'], source, pathEnv);
    expect(made.status, made.stderr).toBe(0);
    const document = JSON.parse(made.stdout.trim()) as { version: number; ok: boolean; file: string; files: number };
    expect(document.version).toBe(1);
    expect(document.ok).toBe(true);
    expect(document.file).toBe(file);
    expect(document.files).toBeGreaterThan(0);
    writeHost(source, { name: 'old-host', role: 'active' });
    const refused = cli(['host', 'backup', file, '--recipient', PUB, '--json'], source, pathEnv);
    expect(refused.status).toBe(4);
    const refusal = JSON.parse(refused.stderr.trim()) as { version: number; reason: string; detail: string | null };
    expect(refusal.version).toBe(1);
    expect(refusal.reason).toBe('backup-host-active');
    expect(refusal.detail ?? '').toContain('bots host role standby');
  });

  it('the restore verb prints one json document on success and on refusal', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const key = writePrivateKey(root, PUB);
    const pathEnv = fakeAgePathEnv();
    const restored = cli(['host', 'restore', file, '--private-key', key, '--json'], target, pathEnv);
    expect(restored.status, restored.stderr).toBe(0);
    const document = JSON.parse(restored.stdout.trim()) as { version: number; ok: boolean; report: { role: string; waitingRequests: string[] } };
    expect(document.version).toBe(1);
    expect(document.ok).toBe(true);
    expect(document.report.role).toBe('standby');
    expect(document.report.waitingRequests).toEqual(['req-claimed', 'req-inbox']);
    const targetTwo = join(root, 'dst-state-2');
    setupEmptyTarget(targetTwo);
    const wrongKey = writePrivateKey(root, OTHER_PUB, 'wrong-key.txt');
    const refused = cli(['host', 'restore', file, '--private-key', wrongKey, '--json'], targetTwo, pathEnv);
    expect(refused.status).toBe(4);
    const refusal = JSON.parse(refused.stderr.trim()) as { version: number; reason: string };
    expect(refusal.version).toBe(1);
    expect(refusal.reason).toBe('backup-decrypt-failed');
  });

  it('the restore prose prints runnable roster commands', async () => {
    const api = await loadBackup();
    expect(typeof api.createBackup).toBe('function');
    const root = tempDir();
    const file = await standardBackup(api, root);
    const target = join(root, 'dst-state');
    setupEmptyTarget(target);
    const key = writePrivateKey(root, PUB);
    const pathEnv = fakeAgePathEnv();
    const restored = cli(['host', 'restore', file, '--private-key', key], target, pathEnv);
    expect(restored.status, restored.stderr).toBe(0);
    expect(restored.stdout).toContain('bots channel roster add <name>');
    expect(restored.stdout).toContain('bots channel roster remove <name>');
    expect(restored.stdout).not.toContain('bots channel roster add or remove');
  });
});
