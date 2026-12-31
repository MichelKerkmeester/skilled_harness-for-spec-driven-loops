// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Readiness Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case works in a temp checkout and state root. The vault is file
// backed, the host probes are fakes, the login prober is a spy and the
// scheduler seams answer in memory, so no case reaches a real credential,
// message, host or schedule.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { approveDefinition, digestOf } from '../lib/approval.js';
import { writeChannelConfig } from '../lib/channel.js';
import { linksFile } from '../lib/channel-link.js';
import { translateCron } from '../lib/cron-translator.js';
import { definitionPath } from '../lib/definition.js';
import { detectSkilledTree } from '../lib/installer.js';
import { buildBotLabel } from '../lib/label.js';
import { renderBotPlist } from '../lib/plist-render.js';
import { botReadiness, formatReadiness, readinessExit } from '../lib/readiness.js';
import { setSecret } from '../lib/secrets.js';
import { provenDetail } from '../lib/setup-steps.js';
import { identityStatePaths, installFile, setupFile, userStateRoot, writeStateFile } from '../lib/state-root.js';
import { cleanupTemp, tempDir, TEST_MARKER_ENV } from './support.js';
import { fakeInstall, statusCheckout, statusWorld } from './status-support.js';
import { BOTS_CLI, IDENTITY } from './runner-support.js';

import type { HostProbes } from '../lib/setup-steps.js';
import type { InstallRecord } from '../lib/installer.js';
import type { ReadinessInput } from '../lib/readiness.js';
import type { StatusWorld } from './status-support.js';

afterEach(cleanupTemp);

const INTERCEPT = resolve(import.meta.dirname, 'fixtures', 'launchctl-intercept.cjs');
const TCP_HEADER = '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode';
const SECRET_VALUE = 'fake-vault-value-7f3a-not-printed';

/** One checkout and state root whose scheduler and install folders live in temp folders. */
interface World {
  status: StatusWorld;
  checkout: string;
  stateRoot: string;
  identity: string;
  home: string;
  env: NodeJS.ProcessEnv;
}

function makeWorld(): World {
  const status = statusWorld();
  const checkout = statusCheckout(status, IDENTITY);
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH ?? '',
    HOME: status.home,
    ...TEST_MARKER_ENV,
  };
  return { status, checkout, stateRoot: status.stateRoot, identity: IDENTITY, home: status.home, env };
}

function readiness(world: World, extra: Partial<ReadinessInput> = {}) {
  return botReadiness({
    checkoutRoot: world.checkout,
    stateRoot: world.stateRoot,
    identity: world.identity,
    env: world.env,
    seams: world.status.seams,
    host: { platform: 'darwin' },
    // No case may read the real process tree or lockfiles of the host running the tests.
    guard: { ancestryCmdlines: [], statePaths: [] },
    toolVersions: (kinds) => Object.fromEntries(kinds.map((kind) => [kind, '1.0'])),
    ...extra,
  });
}

function putBot(
  world: World,
  id: string,
  options: {
    trigger?: string;
    runtime?: string;
    isolation?: string;
    delivery?: string;
    secrets?: string;
    extra?: string;
    body?: string;
  } = {},
): void {
  const lines = [
    `id: ${id}`,
    options.trigger ?? 'trigger: {kind: manual}',
    options.runtime ?? 'runtime: {kind: native}',
    options.isolation ?? 'isolation: shared',
    options.delivery ?? 'delivery: local-only',
    ...(options.secrets === undefined ? [] : [`secrets: ${options.secrets}`]),
    ...(options.extra === undefined ? [] : [options.extra]),
  ];
  const folder = join(world.checkout, 'bots', id);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'BOT.md'), `---\n${lines.join('\n')}\n---\n${options.body ?? 'Report on the notes folder.'}\n`);
}

function approve(world: World, id: string): void {
  approveDefinition({
    stateRoot: world.stateRoot,
    identity: world.identity,
    checkoutRoot: world.checkout,
    botId: id,
    skilledTree: world.status.skilledTree,
    definitionDigest: digestOf(readFileSync(definitionPath(world.checkout, id))),
    by: 'enable',
  });
}

function storeSecret(world: World, name: string, value: string, now?: Date): void {
  const stored = setSecret({
    stateRoot: world.stateRoot,
    identity: world.identity,
    name,
    value,
    store: 'file',
    setBy: null,
    env: { PATH: '' },
    ...(now === undefined ? {} : { now }),
  });
  if (!stored.ok) throw new Error(stored.reason);
}

function setLoginProof(world: World, detail: string, state: 'done' | 'skipped' = 'done'): void {
  const at = '2026-12-01T00:00:00.000Z';
  writeStateFile(setupFile(world.stateRoot, world.identity), {
    schemaVersion: 1,
    scopes: {
      'first-run': {
        startedAt: at,
        updatedAt: at,
        steps: {
          'executor-login': { state, by: 'setup', at, detail, undo: null },
        },
      },
    },
  });
}

function installBot(world: World, id: string, changes: Partial<InstallRecord> = {}): void {
  fakeInstall(world.status, world.identity, id, world.checkout);
  const file = installFile(world.stateRoot, world.identity, id);
  const record = JSON.parse(readFileSync(file, 'utf8')) as InstallRecord;
  writeStateFile(file, { ...record, ...changes });
}

const HOST_BOT = ['---', 'id: host-bot', 'trigger: {kind: manual}', 'runtime: {kind: native}', 'isolation: shared', 'delivery: local-only', '---', 'Report on the notes folder.', ''].join('\n');

function putHostBot(world: World, id = 'host-bot'): void {
  const folder = join(world.checkout, 'bots', id);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'BOT.md'), HOST_BOT.replace('id: host-bot', `id: ${id}`));
}

function listenRow(address: string, port: number): string {
  return `   0: ${address}:${port.toString(16).toUpperCase().padStart(4, '0')} 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 12345 1`;
}

function hostProbes(overrides: Partial<HostProbes> = {}): Partial<HostProbes> {
  return {
    user: 'ada',
    stateRoot: '/home/ada/.local/state/system-skilled-bots',
    loginctl: () => ({ status: 0, stdout: 'Linger=yes\n', stderr: '' }),
    mounts: () => '/dev/sda1 / ext4 rw,relatime 0 0\n',
    realPath: (path) => path,
    isContainer: () => false,
    sockets: () => [TCP_HEADER, listenRow('0100007F', 47800)].join('\n'),
    ports: [[47800, 'the event intake']],
    unitEnvironment: () => ({ HOME: '/home/ada', PATH: '/usr/bin:/bin' }),
    meteredKeys: ['OPENAI_API_KEY'],
    meteredChosen: () => false,
    ...overrides,
  };
}

/** A stand-in program folder with the start script the env lookup names. */
function browserBin(): { bin: string; startScript: string } {
  const bin = tempDir('bots-browser-bin-');
  for (const name of ['bwrap', 'agent-browser', 'chromium', 'flock']) {
    writeFileSync(join(bin, name), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  }
  const startScript = join(bin, 'start-chromium.sh');
  writeFileSync(startScript, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  return { bin, startScript };
}

/** Put a valid bot that asks for the browser and an enforced egress config into the world. */
function putBrowserBot(world: World): void {
  putBot(world, 'web-bot', { extra: 'browser: true\negress: {allow: [example.com]}' });
  writeFileSync(
    join(world.checkout, 'bots', 'config.json'),
    JSON.stringify({ identity: world.identity, stateRoot: world.stateRoot, egress: { enforce: true, allow: ['example.com'] } }),
  );
}

/** Write one installed bot job that pins the state root and identity, as an install leaves. */
function pinJob(world: World, botId: string): void {
  const label = buildBotLabel(world.identity, botId, 0);
  if (!label.ok) throw new Error(label.reason);
  const tree = detectSkilledTree(world.checkout);
  if (!tree.ok) throw new Error(tree.reason);
  const translation = translateCron('0 9 * * *');
  if (!translation.ok) throw new Error(translation.reason);
  const rendered = renderBotPlist({
    label: label.value,
    interpreter: process.execPath,
    runnerPath: tree.value.repoRunnerRealPath,
    botId,
    scheduleIndex: 0,
    checkoutRoot: realpathSync(world.checkout),
    skilledTree: world.status.skilledTree,
    translation: translation.value,
    logPath: join(world.status.agentsDir, `${label.value}.log`),
    pinned: { stateRoot: world.stateRoot, identity: world.identity },
  });
  if (!rendered.ok) throw new Error(rendered.reason);
  writeFileSync(join(world.status.agentsDir, `${label.value}.plist`), rendered.value);
}

function cli(world: World, args: string[]) {
  const log = join(tempDir('bots-ready-log-'), 'calls.jsonl');
  const run = spawnSync(
    process.execPath,
    ['--require', INTERCEPT, BOTS_CLI, ...args, '--repo', world.checkout, '--skilled-tree', world.status.skilledTree],
    {
      cwd: world.checkout,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: process.env.PATH,
        HOME: world.home,
        GIT_CONFIG_NOSYSTEM: '1',
        BOTS_TEST_LAUNCHCTL_LOG: log,
        BOTS_TEST_ACCOUNT_HOME: world.home,
        ...TEST_MARKER_ENV,
      },
    },
  );
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

function snapshotFolder(root: string): Array<{ path: string; size: number; mtimeMs: number }> {
  const rows: Array<{ path: string; size: number; mtimeMs: number }> = [];
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder).sort()) {
      const path = join(folder, name);
      const info = statSync(path);
      if (info.isDirectory()) {
        walk(path);
        continue;
      }
      rows.push({ path: relative(root, path), size: info.size, mtimeMs: info.mtimeMs });
    }
  };
  walk(root);
  return rows;
}

describe('botReadiness', () => {
  it('session note: a session hosted by the bot executor gets a note and ready stays true', async () => {
    const world = makeWorld();
    putBot(world, 'coder', { runtime: 'runtime: {kind: cli-codex}' });
    approve(world, 'coder');
    setLoginProof(world, provenDetail(['cli-codex'], { 'cli-codex': '1.0' }));

    const hosted = await readiness(world, { env: { ...world.env, CODEX_SESSION_ID: 'session-1' } });
    expect(hosted.bots[0]).toMatchObject({ botId: 'coder', ready: true, gaps: [] });
    expect(hosted.bots[0]?.notes).toHaveLength(1);
    expect(hosted.bots[0]?.notes?.[0]).toContain('(env layer)');
    expect(hosted.bots[0]?.notes?.[0]).toContain('plain terminal or on its schedule');
    expect(formatReadiness(hosted)).toEqual(['coder\tready', `coder\tnote\t${hosted.bots[0]?.notes?.[0]}`]);
    expect(readinessExit(hosted)).toBe(0);

    const plain = await readiness(world);
    expect(plain.bots[0]?.ready).toBe(true);
    expect(plain.bots[0]?.notes).toBeUndefined();
    expect(formatReadiness(plain)).toEqual(['coder\tready']);
  });

  it('secret gap: reports missing, file-present and unreadable keychain rows and an unreadable index', async () => {
    const missing = makeWorld();
    putBot(missing, 'deploy', { secrets: 'deploy-key' });
    const missingReport = await readiness(missing);
    expect(missingReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'secret',
      reason: 'secret-missing',
      fix: 'bots secret set deploy-key',
    }));
    expect(readinessExit(missingReport)).toBe(1);

    const present = makeWorld();
    putBot(present, 'deploy', { secrets: 'deploy-key' });
    storeSecret(present, 'deploy-key', SECRET_VALUE);
    const presentReport = await readiness(present);
    expect(presentReport.bots[0]?.gaps.filter((gap) => gap.kind === 'secret')).toEqual([]);

    const keychain = makeWorld();
    putBot(keychain, 'deploy', { secrets: 'deploy-key' });
    const secretsFolder = identityStatePaths(keychain.stateRoot, keychain.identity).secrets;
    writeFileSync(join(secretsFolder, 'index.json'), JSON.stringify({
      schemaVersion: 1,
      entries: {
        'deploy-key': {
          backend: 'keychain',
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
          setBy: null,
        },
      },
    }));
    const keychainReport = await readiness(keychain, { secretOptions: { env: { PATH: '' }, platform: 'darwin' } });
    expect(keychainReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({ kind: 'secret', reason: 'secret-unreadable' }));

    const unreadable = makeWorld();
    putBot(unreadable, 'deploy', { secrets: 'deploy-key' });
    putBot(unreadable, 'plain');
    writeFileSync(join(identityStatePaths(unreadable.stateRoot, unreadable.identity).secrets, 'index.json'), 'not json');
    const unreadableReport = await readiness(unreadable);
    const broken = unreadableReport.bots.find((bot) => bot.botId === 'deploy');
    const plain = unreadableReport.bots.find((bot) => bot.botId === 'plain');
    expect(broken?.gaps).toContainEqual(expect.objectContaining({ kind: 'secret', reason: 'secret-store-unreadable' }));
    expect(plain?.gaps.filter((gap) => gap.kind === 'secret')).toEqual([]);
    expect(readinessExit(unreadableReport)).toBe(1);
  });

  it('old secret note: no key and false give no note, true and a day count note an old row, and ready stays true', async () => {
    const now = Date.parse('2027-06-01T00:00:00.000Z');
    const daysAgo = (days: number) => new Date(now - days * 86_400_000);
    const world = makeWorld();
    putBot(world, 'nokey', { secrets: 'alpha-key' });
    putBot(world, 'falsekey', { secrets: 'beta-key', extra: 'secret_max_age: false' });
    putBot(world, 'truekey', { secrets: 'gamma-key', extra: 'secret_max_age: true' });
    putBot(world, 'daykey', { secrets: 'delta-key', extra: 'secret_max_age: 30' });
    putBot(world, 'within', { secrets: 'epsilon-key', extra: 'secret_max_age: 365' });
    putBot(world, 'future', { secrets: 'zeta-key', extra: 'secret_max_age: 365' });
    for (const id of ['nokey', 'falsekey', 'truekey', 'daykey', 'within', 'future']) approve(world, id);
    storeSecret(world, 'alpha-key', SECRET_VALUE, daysAgo(400));
    storeSecret(world, 'beta-key', SECRET_VALUE, daysAgo(400));
    storeSecret(world, 'gamma-key', SECRET_VALUE, daysAgo(400));
    storeSecret(world, 'delta-key', SECRET_VALUE, daysAgo(400));
    storeSecret(world, 'epsilon-key', SECRET_VALUE, daysAgo(365));
    storeSecret(world, 'zeta-key', SECRET_VALUE, new Date(now + 10 * 86_400_000));

    // The clock is set, never waited on, so the ages below are exact.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(now);
      const report = await readiness(world);
      const bot = (id: string) => report.bots.find((candidate) => candidate.botId === id);
      for (const id of ['nokey', 'falsekey', 'within', 'future']) {
        expect(bot(id), id).toMatchObject({ ready: true, gaps: [] });
        expect(bot(id)?.notes, id).toBeUndefined();
      }
      expect(bot('truekey')).toMatchObject({ ready: true, gaps: [] });
      expect(bot('truekey')?.notes).toEqual([
        'secret-old: gamma-key is 400 days old, over the limit of 365 days, run bots secret set gamma-key',
      ]);
      expect(bot('daykey')).toMatchObject({ ready: true, gaps: [] });
      expect(bot('daykey')?.notes).toEqual([
        'secret-old: delta-key is 400 days old, over the limit of 30 days, run bots secret set delta-key',
      ]);
      expect(readinessExit(report)).toBe(0);
      const lines = formatReadiness(report);
      expect(lines).toContain('truekey\tready');
      expect(lines).toContain(`truekey\tnote\t${bot('truekey')?.notes?.[0]}`);
      expect(lines.some((line) => line.startsWith('nokey\tnote'))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('old secret note: the note and the json carry no value and the state root is unchanged', async () => {
    const now = Date.parse('2027-06-01T00:00:00.000Z');
    const world = makeWorld();
    putBot(world, 'vaulted', { secrets: 'deploy-key', extra: 'secret_max_age: true' });
    approve(world, 'vaulted');
    storeSecret(world, 'deploy-key', SECRET_VALUE, new Date(now - 400 * 86_400_000));
    const before = snapshotFolder(world.stateRoot);

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(now);
      const report = await readiness(world);
      expect(report.bots[0]?.notes?.[0]).toContain('secret-old');
      const lines = formatReadiness(report).join('\n');
      const json = JSON.stringify(report);
      expect(lines).not.toContain(SECRET_VALUE);
      expect(json).not.toContain(SECRET_VALUE);
      expect(snapshotFolder(world.stateRoot)).toEqual(before);
    } finally {
      vi.useRealTimers();
    }
  });

  it('approval gap: reports unapproved then drifted against BOT.md, including manual bots', async () => {
    const unapproved = makeWorld();
    putBot(unapproved, 'cronbot', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    const unapprovedReport = await readiness(unapproved);
    expect(unapprovedReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'approval',
      reason: 'definition-unapproved',
      fix: 'bots enable cronbot',
    }));

    const drifted = makeWorld();
    putBot(drifted, 'cronbot', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(drifted, 'cronbot');
    writeFileSync(definitionPath(drifted.checkout, 'cronbot'), `${readFileSync(definitionPath(drifted.checkout, 'cronbot'), 'utf8')}Changed.\n`);
    const driftedReport = await readiness(drifted);
    const approval = driftedReport.bots[0]?.gaps.find((gap) => gap.kind === 'approval');
    expect(approval).toMatchObject({ kind: 'approval', reason: 'definition-drifted' });
    expect(approval?.detail).toContain('bots/cronbot/BOT.md');

    const manual = makeWorld();
    putBot(manual, 'byhand');
    const manualReport = await readiness(manual);
    expect(manualReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'approval',
      reason: 'definition-unapproved',
      fix: 'bots enable byhand',
    }));
    expect(manualReport.bots[0]?.ready).toBe(false);
    approve(manual, 'byhand');
    const approvedReport = await readiness(manual);
    expect(approvedReport.bots[0]?.gaps.filter((gap) => gap.kind === 'approval')).toEqual([]);
    expect(approvedReport.bots[0]?.ready).toBe(true);
  });

  it('executor-login gap: proves only recorded kinds, leaves native alone and calls no prober', async () => {
    const world = makeWorld();
    putBot(world, 'codex', { runtime: 'runtime: {kind: cli-codex}' });
    putBot(world, 'claude', { runtime: 'runtime: {kind: cli-claude-code}' });
    putBot(world, 'native', { runtime: 'runtime: {kind: native}' });
    for (const id of ['codex', 'claude', 'native']) approve(world, id);
    setLoginProof(world, provenDetail(['cli-claude-code'], { 'cli-claude-code': '2.0' }));
    const prober = vi.fn();
    const toolVersions = vi.fn(() => ({ 'cli-claude-code': '2.0' }));
    const report = await readiness(world, { loginProbe: prober, toolVersions });
    expect(toolVersions.mock.calls).toEqual([[['cli-claude-code']]]);
    const updated = await readiness(world, { toolVersions: () => ({ 'cli-claude-code': '2.1' }) });
    expect(updated.bots.find((bot) => bot.botId === 'claude')?.gaps).toContainEqual(expect.objectContaining({ reason: 'login-unproven' }));
    const codex = report.bots.find((bot) => bot.botId === 'codex');
    const claude = report.bots.find((bot) => bot.botId === 'claude');
    const native = report.bots.find((bot) => bot.botId === 'native');
    expect(codex?.gaps).toContainEqual(expect.objectContaining({
      kind: 'executor-login',
      reason: 'login-unproven',
      fix: 'bots setup',
    }));
    expect(claude?.gaps.filter((gap) => gap.kind === 'executor-login')).toEqual([]);
    expect(native?.gaps).toEqual([]);
    expect(native?.ready).toBe(true);
    expect(prober).toHaveBeenCalledTimes(0);
  });

  it('channel gap: reports missing config, an unlinked number and an ntfy reply path without an answer key', async () => {
    const telegram = makeWorld();
    putBot(telegram, 'notify', { delivery: 'delivery: {targets: ["telegram:123"]}' });
    const telegramReport = await readiness(telegram);
    expect(telegramReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'channel',
      reason: 'telegram-not-set-up',
      fix: 'bots setup channel telegram',
    }));

    const sms = makeWorld();
    putBot(sms, 'textme', { delivery: 'delivery: {targets: ["sms:+15550123"]}' });
    writeChannelConfig(sms.stateRoot, sms.identity, { schemaVersion: 1, channels: { sms: { secret: 'sms', enabled: true } } });
    const smsReport = await readiness(sms);
    expect(smsReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({ kind: 'channel', reason: 'channel-not-linked' }));

    const ntfy = makeWorld();
    putBot(ntfy, 'phone', { delivery: 'delivery: {targets: ["ntfy:skilled-alerts"]}' });
    writeChannelConfig(ntfy.stateRoot, ntfy.identity, { schemaVersion: 1, channels: { ntfy: { secret: 'ntfy', enabled: true } } });
    storeSecret(ntfy, 'ntfy-reply', 'skilled-alerts');
    writeStateFile(linksFile(ntfy.stateRoot, ntfy.identity), {
      schemaVersion: 1,
      links: {
        'ntfy:skilled-alerts': {
          channel: 'ntfy',
          chatId: 'skilled-alerts',
          senderId: 'skilled-alerts',
          actor: 'ada',
          linkedAt: '2026-12-01T00:00:00.000Z',
        },
      },
      codes: {},
      lockouts: {},
    });
    const ntfyReport = await readiness(ntfy);
    expect(ntfyReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'channel',
      reason: 'ntfy-answer-key-unset',
      fix: 'bots channel link ntfy',
    }));

    const local = makeWorld();
    putBot(local, 'quiet', { delivery: 'delivery: local-only' });
    const localReport = await readiness(local);
    expect(localReport.bots[0]?.gaps.filter((gap) => gap.kind === 'channel')).toEqual([]);

    const desktop = makeWorld();
    putBot(desktop, 'notice', { delivery: 'delivery: {targets: ["desktop"]}' });
    const desktopReport = await readiness(desktop, { platform: 'linux', host: { platform: 'darwin' } });
    const desktopGap = desktopReport.bots[0]?.gaps.find((gap) => gap.kind === 'channel');
    expect(desktopGap?.detail).toContain('desktop unavailable on linux');
  });

  it('schedule gap: reports missing installs, needs-reinstall reasons and a hold, not manual or queue bots', async () => {
    const missing = makeWorld();
    putBot(missing, 'nightly', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(missing, 'nightly');
    const missingReport = await readiness(missing);
    expect(missingReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'schedule',
      reason: 'schedule-not-installed',
      fix: 'bots schedule install nightly',
    }));

    const reinstall = makeWorld();
    putBot(reinstall, 'nightly', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(reinstall, 'nightly');
    installBot(reinstall, 'nightly', { hold: null });
    unlinkSync(join(reinstall.checkout, '.skilled', 'bin', 'bots.cjs'));
    const reinstallReport = await readiness(reinstall);
    const needs = reinstallReport.bots[0]?.gaps.find((gap) => gap.kind === 'schedule' && gap.reason === 'schedule-needs-reinstall');
    expect(needs).toBeDefined();
    expect(needs?.detail).toContain('runner-missing');

    const held = makeWorld();
    putBot(held, 'nightly', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(held, 'nightly');
    installBot(held, 'nightly');
    const heldReport = await readiness(held);
    expect(heldReport.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'schedule',
      reason: 'schedule-held',
      fix: 'bots enable nightly',
    }));

    const other = makeWorld();
    putBot(other, 'byhand');
    putBot(other, 'queued', { trigger: 'trigger: {kind: queue, name: "inbox"}' });
    approve(other, 'queued');
    const otherReport = await readiness(other);
    for (const bot of otherReport.bots) expect(bot.gaps.filter((gap) => gap.kind === 'schedule')).toEqual([]);
  });

  it('host leg: fakes one unsettled host row into a host gap and makes every bot unready, clean rows leave host empty', async () => {
    const world = makeWorld();
    putHostBot(world);
    approve(world, 'host-bot');
    const clean = await readiness(world, { host: { platform: 'linux', probes: hostProbes() } });
    expect(clean.host).toEqual([]);
    expect(clean.bots[0]).toMatchObject({ botId: 'host-bot', ready: true, gaps: [] });
    expect(formatReadiness(clean)).toEqual(['host-bot\tready']);

    const failed = await readiness(world, {
      host: {
        platform: 'linux',
        probes: hostProbes({ loginctl: () => ({ status: 0, stdout: 'Linger=no\n', stderr: '' }) }),
      },
    });
    expect(failed.host).toHaveLength(1);
    expect(failed.host[0]).toMatchObject({ kind: 'host', reason: 'host:linger' });
    expect(failed.host[0]?.detail).toContain("Linger=no; fix: sudo loginctl enable-linger 'ada'");
    expect(failed.host[0]?.fix).toContain("sudo loginctl enable-linger 'ada'");
    expect(failed.bots[0]?.gaps).toEqual([]);
    expect(failed.bots[0]?.ready).toBe(false);
    expect(readinessExit(failed)).toBe(1);
    const lines = formatReadiness(failed);
    expect(lines).toContain("host-bot\thost-blocked\tblocked by host gap host:linger");
    expect(lines.join('\n')).not.toContain('host-bot\tready');
  });

  it('host leg: fails the root disk of a container whatever type it shows', async () => {
    const world = makeWorld();
    const mounts = () => '/dev/vda1 / btrfs rw,relatime 0 0\n';
    const server = await readiness(world, { host: { platform: 'linux', probes: hostProbes({ mounts }) } });
    expect(server.host).toEqual([]);
    const container = await readiness(world, { host: { platform: 'linux', probes: hostProbes({ mounts, isContainer: () => true }) } });
    expect(container.host).toHaveLength(1);
    expect(container.host[0]).toMatchObject({ kind: 'host', reason: 'host:state-root' });
    expect(container.host[0]?.fix).toContain('a folder on a mounted volume');
  });

  it('host leg browser: no browser bot gives no browser gap on a host without the tools', async () => {
    const world = makeWorld();
    putHostBot(world);
    const report = await readiness(world, {
      host: { platform: 'linux', probes: hostProbes() },
      env: { ...world.env, PATH: tempDir('bots-empty-bin-') },
    });
    expect(report.host).toEqual([]);
  });

  it('host leg browser: a browser bot on a host without the tools gives the row with its next step', async () => {
    const world = makeWorld();
    putBrowserBot(world);
    // The lookup also reads the system folders, so the case names a missing Chromium and holds on a host with every tool.
    const { bin } = browserBin();
    const report = await readiness(world, {
      host: { platform: 'linux', probes: hostProbes() },
      env: { ...world.env, PATH: bin, BOTS_CHROMIUM: join(bin, 'none') },
    });
    expect(report.host).toHaveLength(1);
    expect(report.host[0]).toMatchObject({ kind: 'host', reason: 'host:browser' });
    expect(report.host[0]?.detail).toContain('no Chromium is installed');
    expect(report.host[0]?.fix).toContain('install Chromium');
  });

  it('host leg browser: stand-in programs pass the browser row', async () => {
    const world = makeWorld();
    putBrowserBot(world);
    const { bin, startScript } = browserBin();
    const report = await readiness(world, {
      host: { platform: 'linux', probes: hostProbes() },
      env: { ...world.env, PATH: bin, AGENT_BROWSER_EXECUTABLE_PATH: startScript },
    });
    expect(report.host).toEqual([]);
  });

  it('definition gap: one unreadable definition names the doctor and the valid bot still appears', async () => {
    const world = makeWorld();
    mkdirSync(join(world.checkout, 'bots', 'broken'), { recursive: true });
    writeFileSync(join(world.checkout, 'bots', 'broken', 'BOT.md'), 'not a bot definition\n');
    putBot(world, 'good');
    approve(world, 'good');
    const report = await readiness(world);
    const broken = report.bots.find((bot) => bot.botId === 'broken');
    const good = report.bots.find((bot) => bot.botId === 'good');
    expect(broken?.ready).toBe(false);
    expect(broken?.gaps).toHaveLength(1);
    expect(broken?.gaps[0]).toMatchObject({ kind: 'definition', reason: 'definition-unreadable', fix: '/doctor:bots' });
    expect(broken?.gaps[0]?.detail).toContain('/doctor:bots');
    expect(good).toMatchObject({ botId: 'good', ready: true, gaps: [] });
  });

  it('no leak and no write: a stored fake value appears nowhere and the state root is unchanged', async () => {
    const world = makeWorld();
    putBot(world, 'vaulted', { secrets: 'deploy-key', delivery: 'delivery: {targets: ["telegram:123"]}' });
    approve(world, 'vaulted');
    storeSecret(world, 'deploy-key', SECRET_VALUE);
    const before = snapshotFolder(world.stateRoot);

    const report = await readiness(world);
    expect(report.bots[0]?.gaps.filter((gap) => gap.kind === 'secret')).toEqual([]);
    const lines = formatReadiness(report).join('\n');
    const json = JSON.stringify(report);
    expect(lines).not.toContain(SECRET_VALUE);
    expect(json).not.toContain(SECRET_VALUE);

    const plain = cli(world, ['status', '--ready']);
    const document = cli(world, ['status', '--ready', '--json']);
    expect(plain.status).toBe(1);
    expect(document.status).toBe(1);
    for (const output of [plain.stdout, plain.stderr, document.stdout, document.stderr]) {
      expect(output).not.toContain(SECRET_VALUE);
    }
    // The command reads its real host, which on Linux has rows the pinned report leaves out.
    expect({ ...JSON.parse(document.stdout), host: [] }).toEqual(report);
    expect(snapshotFolder(world.stateRoot)).toEqual(before);
  });

  it('edge case: fifty bots with every gap kind open each get one line per gap and exit 1', async () => {
    const world = makeWorld();
    for (let index = 0; index < 49; index += 1) {
      const id = `bot-${String(index).padStart(2, '0')}`;
      putBot(world, id, {
        trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}',
        runtime: 'runtime: {kind: cli-codex}',
        delivery: 'delivery: {targets: ["telegram:123"]}',
        secrets: 'deploy-key',
      });
    }
    mkdirSync(join(world.checkout, 'bots', 'broken'), { recursive: true });
    writeFileSync(join(world.checkout, 'bots', 'broken', 'BOT.md'), 'not a bot definition\n');
    const started = Date.now();
    const report = await readiness(world, {
      host: {
        rows: [{
          id: 'host:linger',
          state: 'failed',
          by: null,
          detail: "Linger=no; fix: sudo loginctl enable-linger 'ada'",
          commands: ["sudo loginctl enable-linger 'ada'"],
        }],
      },
    });
    const elapsed = Date.now() - started;
    expect(report.bots).toHaveLength(50);
    expect(elapsed).toBeLessThan(5_000);
    const lines = formatReadiness(report);
    const kinds = new Set([...report.host, ...report.bots.flatMap((bot) => bot.gaps)].map((gap) => gap.kind));
    expect([...kinds].sort()).toEqual(['approval', 'channel', 'definition', 'executor-login', 'host', 'schedule', 'secret']);
    const gapCount = report.host.length + report.bots.reduce((sum, bot) => sum + bot.gaps.length, 0);
    expect(lines).toHaveLength(gapCount);
    expect(lines.some((line) => line.startsWith('bot-48\t'))).toBe(true);
    expect(readinessExit(report)).toBe(1);
  });

  it('definition gap: a BOT.md whose id disagrees with its folder reports definition-unreadable only', async () => {
    const world = makeWorld();
    const folder = join(world.checkout, 'bots', 'foo');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'BOT.md'), '---\nid: bar\ntrigger: {kind: manual}\nruntime: {kind: native}\nisolation: shared\ndelivery: local-only\n---\nReport on the notes folder.\n');
    putBot(world, 'good');
    approve(world, 'good');
    const report = await readiness(world);
    const mismatch = report.bots.find((bot) => bot.botId === 'foo');
    const good = report.bots.find((bot) => bot.botId === 'good');
    expect(mismatch?.ready).toBe(false);
    expect(mismatch?.gaps).toHaveLength(1);
    expect(mismatch?.gaps[0]).toMatchObject({ kind: 'definition', reason: 'definition-unreadable', fix: '/doctor:bots' });
    expect(mismatch?.gaps[0]?.detail).toContain('id-mismatch');
    expect(mismatch?.gaps[0]?.detail).toContain('bots/foo/BOT.md');
    expect(good).toMatchObject({ botId: 'good', ready: true, gaps: [] });
    expect(readinessExit(report)).toBe(1);
  });

  it('channel gap: a linked ntfy reply path decides from secret index rows and reads no value', async () => {
    for (const backend of ['file', 'keychain'] as const) {
      const world = makeWorld();
      putBot(world, 'phone', { delivery: 'delivery: {targets: ["ntfy:skilled-alerts"]}' });
      approve(world, 'phone');
      writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { ntfy: { secret: 'ntfy', enabled: true } } });
      const secretsFolder = identityStatePaths(world.stateRoot, world.identity).secrets;
      const at = '2026-12-01T00:00:00.000Z';
      // Index rows exist without value files, so any attempt to resolve the values fails.
      writeFileSync(join(secretsFolder, 'index.json'), JSON.stringify({
        schemaVersion: 1,
        entries: {
          'ntfy-reply': { backend, createdAt: at, updatedAt: at, setBy: null },
          'ntfy-answer-key': { backend, createdAt: at, updatedAt: at, setBy: null },
        },
      }));
      writeStateFile(linksFile(world.stateRoot, world.identity), {
        schemaVersion: 1,
        links: {
          'ntfy:skilled-alerts': {
            channel: 'ntfy',
            chatId: 'skilled-alerts',
            senderId: 'skilled-alerts',
            actor: 'ada',
            linkedAt: at,
          },
        },
        codes: {},
        lockouts: {},
      });
      const report = await readiness(world, { secretOptions: { env: { PATH: '' }, platform: 'darwin' } });
      expect(report.bots[0]?.gaps.filter((gap) => gap.kind === 'channel'), backend).toEqual([]);
      expect(report.bots[0]?.ready, backend).toBe(true);
    }
  });

  it('channel gap: an unreadable links file reports channel-links-invalid for link-dependent targets', async () => {
    const world = makeWorld();
    putBot(world, 'phone', { delivery: 'delivery: {targets: ["ntfy:skilled-alerts"]}' });
    putBot(world, 'textme', { delivery: 'delivery: {targets: ["sms:+15550123"]}' });
    putBot(world, 'chat', { delivery: 'delivery: {targets: ["telegram:123"]}' });
    for (const id of ['phone', 'textme', 'chat']) approve(world, id);
    writeChannelConfig(world.stateRoot, world.identity, {
      schemaVersion: 1,
      channels: {
        ntfy: { secret: 'ntfy', enabled: true },
        sms: { secret: 'sms', enabled: true },
        telegram: { secret: 'telegram', enabled: true },
      },
    });
    writeStateFile(linksFile(world.stateRoot, world.identity), { schemaVersion: 1, links: 'broken' });
    const report = await readiness(world);
    const phone = report.bots.find((bot) => bot.botId === 'phone');
    const textme = report.bots.find((bot) => bot.botId === 'textme');
    const chat = report.bots.find((bot) => bot.botId === 'chat');
    for (const bot of [phone, textme]) {
      expect(bot?.gaps).toContainEqual(expect.objectContaining({ kind: 'channel', reason: 'channel-links-invalid' }));
      expect(bot?.ready).toBe(false);
    }
    expect(phone?.gaps.find((gap) => gap.kind === 'channel')?.detail).toContain('links');
    expect(textme?.gaps.find((gap) => gap.kind === 'channel')?.detail).toContain('links');
    expect(chat?.gaps.filter((gap) => gap.kind === 'channel')).toEqual([]);
    expect(chat?.ready).toBe(true);
    expect(readinessExit(report)).toBe(1);
  });

  it('channel gap: an empty channel address reports channel-conversation-missing', async () => {
    const world = makeWorld();
    putBot(world, 'empty', { delivery: 'delivery: {targets: ["telegram:"]}' });
    approve(world, 'empty');
    writeChannelConfig(world.stateRoot, world.identity, { schemaVersion: 1, channels: { telegram: { secret: 'telegram', enabled: true } } });
    const report = await readiness(world);
    expect(report.bots[0]?.gaps).toContainEqual(expect.objectContaining({
      kind: 'channel',
      reason: 'channel-conversation-missing',
      fix: 'edit bots/empty/BOT.md',
    }));
    expect(report.bots[0]?.ready).toBe(false);
    expect(readinessExit(report)).toBe(1);
  });

  it('definition gap: unreadable bots root or bot folder reports a typed gap, never an empty checkout', async () => {
    const rootWorld = makeWorld();
    putBot(rootWorld, 'hidden');
    approve(rootWorld, 'hidden');
    const botsDir = join(rootWorld.checkout, 'bots');
    chmodSync(botsDir, 0o111);
    try {
      const report = await readiness(rootWorld);
      expect(readinessExit(report)).toBe(1);
      const lines = formatReadiness(report);
      expect(lines.join('\n')).not.toContain('bots: no bots defined');
      expect(report.bots).toContainEqual(expect.objectContaining({
        ready: false,
        gaps: expect.arrayContaining([expect.objectContaining({ kind: 'definition', reason: 'definition-unreadable', fix: '/doctor:bots' })]),
      }));
      const plain = cli(rootWorld, ['status', '--ready']);
      expect(plain.status).toBe(1);
      expect(plain.stdout).not.toContain('bots: no bots defined');
      expect(plain.stdout).toContain('definition');
    } finally {
      chmodSync(botsDir, 0o700);
    }

    const folderWorld = makeWorld();
    putBot(folderWorld, 'good');
    approve(folderWorld, 'good');
    putBot(folderWorld, 'locked');
    approve(folderWorld, 'locked');
    const lockedFolder = join(folderWorld.checkout, 'bots', 'locked');
    chmodSync(lockedFolder, 0o000);
    try {
      const report = await readiness(folderWorld);
      const locked = report.bots.find((bot) => bot.botId === 'locked');
      const good = report.bots.find((bot) => bot.botId === 'good');
      expect(locked?.ready).toBe(false);
      expect(locked?.gaps).toContainEqual(expect.objectContaining({ kind: 'definition', reason: 'definition-unreadable', fix: '/doctor:bots' }));
      expect(good).toMatchObject({ botId: 'good', ready: true, gaps: [] });
      expect(readinessExit(report)).toBe(1);
    } finally {
      chmodSync(lockedFolder, 0o700);
    }
  });

  it('schedule gap: unreadable installs or agents folder becomes schedule-check-unreadable and never throws', async () => {
    const installsWorld = makeWorld();
    putBot(installsWorld, 'nightly', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(installsWorld, 'nightly');
    installBot(installsWorld, 'nightly');
    putBot(installsWorld, 'good');
    approve(installsWorld, 'good');
    const installsFolder = identityStatePaths(installsWorld.stateRoot, installsWorld.identity).installs;
    chmodSync(installsFolder, 0o000);
    try {
      const report = await readiness(installsWorld);
      const nightly = report.bots.find((bot) => bot.botId === 'nightly');
      const good = report.bots.find((bot) => bot.botId === 'good');
      expect(nightly?.gaps).toContainEqual(expect.objectContaining({ kind: 'schedule', reason: 'schedule-check-unreadable' }));
      expect(nightly?.ready).toBe(false);
      expect(good).toMatchObject({ botId: 'good', ready: true, gaps: [] });
      expect(readinessExit(report)).toBe(1);
    } finally {
      chmodSync(installsFolder, 0o700);
    }

    const agentsWorld = makeWorld();
    putBot(agentsWorld, 'nightly', { trigger: 'trigger: {kind: cron, expression: "0 9 * * *"}' });
    approve(agentsWorld, 'nightly');
    installBot(agentsWorld, 'nightly');
    const agentsDir = agentsWorld.status.agentsDir;
    chmodSync(agentsDir, 0o000);
    try {
      const report = await readiness(agentsWorld);
      expect(report.bots[0]?.gaps).toContainEqual(expect.objectContaining({ kind: 'schedule', reason: 'schedule-check-unreadable' }));
      expect(report.bots[0]?.ready).toBe(false);
      expect(readinessExit(report)).toBe(1);
    } finally {
      chmodSync(agentsDir, 0o700);
    }

    const idleWorld = makeWorld();
    putBot(idleWorld, 'byhand');
    approve(idleWorld, 'byhand');
    chmodSync(idleWorld.status.agentsDir, 0o000);
    try {
      const report = await readiness(idleWorld);
      expect(report.bots[0]).toMatchObject({ botId: 'byhand', ready: true, gaps: [] });
      expect(readinessExit(report)).toBe(0);
    } finally {
      chmodSync(idleWorld.status.agentsDir, 0o700);
    }
  });

  it('approval gap: unreadable bots/config.json becomes approval-check-unreadable and the other bots still report', async () => {
    const world = makeWorld();
    putBot(world, 'approved-bot');
    approve(world, 'approved-bot');
    putBot(world, 'unapproved-bot');
    const configPath = join(world.checkout, 'bots', 'config.json');
    writeFileSync(configPath, '{}\n');
    chmodSync(configPath, 0o000);
    try {
      const report = await readiness(world);
      const approved = report.bots.find((bot) => bot.botId === 'approved-bot');
      const unapproved = report.bots.find((bot) => bot.botId === 'unapproved-bot');
      expect(approved?.ready).toBe(false);
      expect(approved?.gaps.filter((gap) => gap.kind === 'approval')).toHaveLength(1);
      expect(approved?.gaps).toContainEqual(expect.objectContaining({
        kind: 'approval',
        reason: 'approval-check-unreadable',
      }));
      expect(approved?.gaps[0]?.detail).toContain('EACCES');
      expect(approved?.gaps[0]?.fix).toBe('make bots/config.json readable, then run bots enable approved-bot');
      expect(unapproved?.gaps).toContainEqual(expect.objectContaining({
        kind: 'approval',
        reason: 'definition-unapproved',
      }));
      expect(readinessExit(report)).toBe(1);
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('definition gap: --bot on an unreadable bots root names only the requested id and refuses an unknown id on a readable root', async () => {
    const world = makeWorld();
    putBot(world, 'hidden');
    approve(world, 'hidden');
    const botsDir = join(world.checkout, 'bots');
    chmodSync(botsDir, 0o111);
    try {
      const report = await readiness(world, { botId: 'wanted' });
      expect(report.bots.map((bot) => bot.botId)).toEqual(['wanted']);
      expect(report.bots[0]).toMatchObject({ botId: 'wanted', ready: false });
      expect(report.bots[0]?.gaps).toHaveLength(1);
      expect(report.bots[0]?.gaps[0]).toMatchObject({ kind: 'definition', reason: 'definition-unreadable', fix: '/doctor:bots' });
      expect(report.bots[0]?.gaps[0]?.detail).toContain('bots-unreadable');
      expect(report.bots[0]?.gaps[0]?.detail).toContain('EACCES');
      expect(readinessExit(report)).toBe(1);

      const plain = cli(world, ['status', '--ready', '--bot', 'wanted']);
      expect(plain.status).toBe(1);
      expect(plain.stdout).toContain('wanted\tdefinition\tdefinition-unreadable');
      expect(plain.stdout).not.toContain('bots\tdefinition');
      const json = cli(world, ['status', '--ready', '--json', '--bot', 'wanted']);
      expect(json.status).toBe(1);
      const document = JSON.parse(json.stdout) as { bots: Array<{ botId: string }> };
      expect(document.bots.map((bot) => bot.botId)).toEqual(['wanted']);
    } finally {
      chmodSync(botsDir, 0o700);
    }

    const readable = makeWorld();
    putBot(readable, 'known');
    approve(readable, 'known');
    const unknown = cli(readable, ['status', '--ready', '--bot', 'nosuch']);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toContain('no bot named nosuch');
  });
});

describe('bots status --ready cli', () => {
  it('cli prints one line per bot and gap, emits one json document and limits with --bot', () => {
    const world = makeWorld();
    putBot(world, 'ready-bot');
    putBot(world, 'gapped-bot', { secrets: 'deploy-key' });
    approve(world, 'ready-bot');
    approve(world, 'gapped-bot');

    const plain = cli(world, ['status', '--ready']);
    expect(plain.status).toBe(1);
    expect(plain.stdout).toContain('ready-bot\tready');
    expect(plain.stdout).toContain('gapped-bot\tsecret\tsecret-missing');
    expect(plain.stdout).toContain('fix bots secret set deploy-key');

    const json = cli(world, ['status', '--ready', '--json']);
    expect(json.status).toBe(1);
    const document = JSON.parse(json.stdout) as {
      version: number;
      host: unknown[];
      bots: Array<{ botId: string; ready: boolean; gaps: Array<{ kind: string; reason: string; detail: string; fix: string }> }>;
    };
    expect(Object.keys(document).sort()).toEqual(['bots', 'host', 'version']);
    expect(document.version).toBe(1);
    expect(document.host).toEqual([]);
    expect(document.bots.map((bot) => bot.botId)).toEqual(['gapped-bot', 'ready-bot']);
    const readyBot = document.bots.find((bot) => bot.botId === 'ready-bot');
    const gappedBot = document.bots.find((bot) => bot.botId === 'gapped-bot');
    expect(Object.keys(readyBot ?? {}).sort()).toEqual(['botId', 'gaps', 'ready']);
    expect(readyBot).toMatchObject({ ready: true, gaps: [] });
    expect(Object.keys(gappedBot?.gaps[0] ?? {}).sort()).toEqual(['detail', 'fix', 'kind', 'reason']);
    expect(gappedBot?.ready).toBe(false);
    expect(gappedBot?.gaps[0]).toMatchObject({
      kind: 'secret',
      reason: 'secret-missing',
      fix: 'bots secret set deploy-key',
    });

    const limited = cli(world, ['status', '--ready', '--bot', 'ready-bot']);
    expect(limited.status).toBe(0);
    expect(limited.stdout).toBe('ready-bot\tready\n');

    const limitedJson = cli(world, ['status', '--ready', '--json', '--bot', 'gapped-bot']);
    expect(limitedJson.status).toBe(1);
    const oneBot = JSON.parse(limitedJson.stdout) as { bots: Array<{ botId: string }> };
    expect(oneBot.bots.map((bot) => bot.botId)).toEqual(['gapped-bot']);
  });

  it('cli refuses an unknown bot, --ready with --rebuild or --unregister, and --bot without --ready', () => {
    const world = makeWorld();
    putBot(world, 'ready-bot');

    const unknown = cli(world, ['status', '--ready', '--bot', 'nosuch']);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toContain('no bot named nosuch');

    expect(cli(world, ['status', '--ready', '--rebuild']).status).toBe(2);
    expect(cli(world, ['status', '--ready', '--unregister', IDENTITY]).status).toBe(2);
    expect(cli(world, ['status', '--bot', 'ready-bot']).status).toBe(2);
  });

  it('cli exits 0 when every bot is ready and prints the empty message when no bots are defined', () => {
    const ready = makeWorld();
    putBot(ready, 'ready-bot');
    approve(ready, 'ready-bot');
    const plain = cli(ready, ['status', '--ready']);
    expect(plain.status).toBe(0);
    expect(plain.stdout).toBe('ready-bot\tready\n');
    const json = cli(ready, ['status', '--ready', '--json']);
    expect(json.status).toBe(0);
    expect(JSON.parse(json.stdout)).toEqual({
      version: 1,
      host: [],
      bots: [{ botId: 'ready-bot', ready: true, gaps: [] }],
    });

    const empty = makeWorld();
    const emptyPlain = cli(empty, ['status', '--ready']);
    expect(emptyPlain.status).toBe(0);
    expect(emptyPlain.stdout).toContain('bots: no bots defined');
    const emptyJson = cli(empty, ['status', '--ready', '--json']);
    expect(emptyJson.status).toBe(0);
    expect(JSON.parse(emptyJson.stdout)).toEqual({ version: 1, host: [], bots: [] });
  });

  it('cli reports unreadable bots/config.json as a config-unreadable host gap and exits 1 when identity cannot resolve', () => {
    const world = makeWorld();
    putBot(world, 'approved-bot');
    approve(world, 'approved-bot');
    putBot(world, 'unapproved-bot');
    const configPath = join(world.checkout, 'bots', 'config.json');
    chmodSync(configPath, 0o000);
    try {
      const plain = cli(world, ['status', '--ready']);
      expect(plain.status).toBe(1);
      expect(plain.stdout).toContain('host\tconfig-unreadable\t');
      expect(plain.stdout).toContain('EACCES');
      expect(plain.stdout).toContain('fix make bots/config.json readable');

      const json = cli(world, ['status', '--ready', '--json']);
      expect(json.status).toBe(1);
      const document = JSON.parse(json.stdout) as {
        version: number;
        host: Array<{ kind: string; reason: string; detail: string; fix: string }>;
        bots: unknown[];
      };
      expect(document.version).toBe(1);
      expect(document.bots).toEqual([]);
      expect(document.host).toEqual([
        {
          kind: 'host',
          reason: 'config-unreadable',
          detail: expect.stringContaining('EACCES'),
          fix: 'make bots/config.json readable',
        },
      ]);
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('cli refuses an unknown --bot on an unreadable config with unresolvable identity in plain output', () => {
    const world = makeWorld();
    putBot(world, 'known-bot');
    const configPath = join(world.checkout, 'bots', 'config.json');
    chmodSync(configPath, 0o000);
    try {
      const plain = cli(world, ['status', '--ready', '--bot', 'nosuch']);
      expect(plain.status).toBe(2);
      expect(plain.stdout).toBe('');
      expect(plain.stderr).toContain('bots: no bot named nosuch');
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('cli refuses an unknown --bot on an unreadable config with unresolvable identity as one json usage object', () => {
    const world = makeWorld();
    putBot(world, 'known-bot');
    const configPath = join(world.checkout, 'bots', 'config.json');
    chmodSync(configPath, 0o000);
    try {
      const json = cli(world, ['status', '--ready', '--json', '--bot', 'nosuch']);
      expect(json.status).toBe(2);
      expect(JSON.parse(json.stdout)).toEqual({ version: 1, ok: false, refusal: 'usage', detail: 'no bot named <value>' });
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('cli reports approval-check-unreadable per bot when bots/config.json is unreadable, state root is pinned and identity resolves', () => {
    const world = makeWorld();
    putBot(world, 'approved-bot');
    putBot(world, 'also-approved-bot');
    const remote = spawnSync('git', ['-C', world.checkout, 'remote', 'add', 'origin', 'https://github.com/acme/tool.git'], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '', HOME: world.home, GIT_CONFIG_NOSYSTEM: '1' },
    });
    expect(remote.status).toBe(0);
    for (const id of ['approved-bot', 'also-approved-bot']) {
      approve(world, id);
    }
    pinJob(world, 'approved-bot');
    const configPath = join(world.checkout, 'bots', 'config.json');
    chmodSync(configPath, 0o000);
    try {
      const plain = cli(world, ['status', '--ready']);
      expect(plain.status).toBe(1);
      for (const id of ['approved-bot', 'also-approved-bot']) {
        expect(plain.stdout).toContain(`${id}\tapproval\tapproval-check-unreadable\t`);
        expect(plain.stdout).toContain(`fix make bots/config.json readable, then run bots enable ${id}`);
      }
      expect(plain.stdout).not.toContain('definition-unapproved');

      const json = cli(world, ['status', '--ready', '--json']);
      expect(json.status).toBe(1);
      const document = JSON.parse(json.stdout) as {
        version: number;
        host: unknown[];
        bots: Array<{ botId: string; ready: boolean; gaps: Array<{ kind: string; reason: string; detail: string; fix: string }> }>;
      };
      expect(document.host).toEqual([]);
      expect(document.bots.map((bot) => bot.botId)).toEqual(['also-approved-bot', 'approved-bot']);
      for (const bot of document.bots) {
        expect(bot.ready).toBe(false);
        expect(bot.gaps).toEqual([
          {
            kind: 'approval',
            reason: 'approval-check-unreadable',
            detail: expect.stringContaining('EACCES'),
            fix: `make bots/config.json readable, then run bots enable ${bot.botId}`,
          },
        ]);
      }
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('cli with unreadable config and no pinned state root prints only the host gap and never reads the default root', () => {
    const world = makeWorld();
    putBot(world, 'approved-bot');
    const remote = spawnSync('git', ['-C', world.checkout, 'remote', 'add', 'origin', 'https://github.com/acme/tool.git'], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '', HOME: world.home, GIT_CONFIG_NOSYSTEM: '1' },
    });
    expect(remote.status).toBe(0);
    const defaultRoot = userStateRoot({ stateRoot: null }, { HOME: world.home });
    approveDefinition({
      stateRoot: defaultRoot,
      identity: world.identity,
      checkoutRoot: world.checkout,
      botId: 'approved-bot',
      skilledTree: world.status.skilledTree,
      definitionDigest: digestOf(readFileSync(definitionPath(world.checkout, 'approved-bot'))),
      by: 'enable',
    });
    const configPath = join(world.checkout, 'bots', 'config.json');
    chmodSync(configPath, 0o000);
    try {
      const plain = cli(world, ['status', '--ready']);
      expect(plain.status).toBe(1);
      expect(plain.stdout).toBe('host\tconfig-unreadable\tbots/config.json could not be read (EACCES)\tfix make bots/config.json readable\n');
      expect(plain.stdout).not.toContain('approved-bot');
      expect(plain.stdout).not.toContain('approval-check-unreadable');

      const json = cli(world, ['status', '--ready', '--json']);
      expect(json.status).toBe(1);
      const document = JSON.parse(json.stdout) as {
        version: number;
        host: Array<{ kind: string; reason: string; detail: string; fix: string }>;
        bots: unknown[];
      };
      expect(document.version).toBe(1);
      expect(document.bots).toEqual([]);
      expect(document.host).toEqual([
        {
          kind: 'host',
          reason: 'config-unreadable',
          detail: expect.stringContaining('EACCES'),
          fix: 'make bots/config.json readable',
        },
      ]);
    } finally {
      chmodSync(configPath, 0o600);
    }
  });

  it('status unchanged without --ready keeps the status header and the existing json keys', () => {
    const world = makeWorld();
    putBot(world, 'manual-ok');
    const plain = cli(world, ['status']);
    expect(plain.status).toBe(0);
    expect(plain.stdout).toContain('index built');
    expect(plain.stdout).not.toContain('\tready');
    const json = cli(world, ['status', '--json']);
    expect(json.status).toBe(0);
    const document = JSON.parse(json.stdout) as Record<string, unknown>;
    expect(Object.keys(document).sort()).toEqual([
      'builtAt',
      'checkout',
      'duplicateRoots',
      'indexPath',
      'listeners',
      'notes',
      'quarantined',
      'rows',
      'stale',
      'staleIdentities',
      'updatedAt',
      'version',
    ]);
  });
});
