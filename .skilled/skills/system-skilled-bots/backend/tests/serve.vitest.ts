// ───────────────────────────────────────────────────────────────────
// MODULE: Serve Scheduler Tests
// ───────────────────────────────────────────────────────────────────
//
// A host without systemd runs the installed jobs from one Node process
// instead of a user manager. These tests drive that process with a fixed
// clock and a fake spawner, and drive the installer through file-backed
// seams, so no real scheduler, listener or child of the test machine is
// touched except where a case spawns the bots CLI itself.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { defaultSeams, disableSchedule, enableSchedule, installSchedule, LAUNCHD_PATH, uninstallSchedule } from '../lib/installer.js';
import { parsePlistXml, systemdOnCalendar } from '../lib/systemd-render.js';
import { hostCheckSteps } from '../lib/setup-steps.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

import type { InstallerSeams, InstallInput } from '../lib/installer.js';
import type { CalendarEntry } from '../lib/cron-translator.js';
import type { HostProbes } from '../lib/setup-steps.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';
const FIXTURES = resolve(import.meta.dirname, 'fixtures', 'serve');
const BOTS_CJS = resolve(REAL_CHECKOUT, '.skilled', 'bin', 'bots.cjs');

interface CalendarFixture {
  id: string;
  zone: string;
  start: string;
  expressions: string[];
  entries: CalendarEntry[];
  times: string[];
}

const CALENDARS = JSON.parse(readFileSync(join(FIXTURES, 'calendars.json'), 'utf8')) as CalendarFixture[];
const PLIST_NAMES = readdirSync(FIXTURES).filter((name) => name.endsWith('.plist')).sort();

function must<T>(result: { ok: true; value: T } | { ok: false; reason: string; detail?: string }): T {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function plistValue(value: string | number | boolean | string[] | CalendarEntry[] | Record<string, string>): string[] {
  if (typeof value === 'string') return [`<string>${escapeXml(value)}</string>`];
  if (typeof value === 'number') return [`<integer>${value}</integer>`];
  if (typeof value === 'boolean') return [value ? '<true/>' : '<false/>'];
  return [];
}

interface JobDocInput {
  label: string;
  argv: string[];
  env?: Record<string, string>;
  interval?: number;
  calendar?: CalendarEntry[];
  queue?: string[];
  keepAlive?: boolean | { SuccessfulExit: false };
  runAtLoad?: boolean;
  throttle?: number;
  stdoutPath?: string;
  stderrPath?: string;
}

/** One job document in the shape the plist renderer writes. */
function jobPlist(input: JobDocInput): string {
  const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', '<plist version="1.0">', '<dict>'];
  const put = (key: string, values: string[]): void => {
    lines.push(`<key>${key}</key>`, ...values);
  };
  put('Label', plistValue(input.label));
  lines.push('<key>ProgramArguments</key>', '<array>', ...input.argv.map((arg) => `<string>${escapeXml(arg)}</string>`), '</array>');
  if (input.env !== undefined) {
    lines.push('<key>EnvironmentVariables</key>', '<dict>');
    for (const [name, value] of Object.entries(input.env)) put(name, plistValue(value));
    lines.push('</dict>');
  }
  if (input.interval !== undefined) put('StartInterval', plistValue(input.interval));
  if (input.calendar !== undefined) {
    lines.push('<key>StartCalendarInterval</key>', '<array>');
    for (const entry of input.calendar) {
      lines.push('<dict>');
      for (const [key, value] of Object.entries(entry)) put(key, plistValue(value as number));
      lines.push('</dict>');
    }
    lines.push('</array>');
  }
  if (input.queue !== undefined) {
    lines.push('<key>QueueDirectories</key>', '<array>', ...input.queue.map((folder) => `<string>${escapeXml(folder)}</string>`), '</array>');
  }
  if (input.keepAlive !== undefined) {
    if (input.keepAlive === true) put('KeepAlive', plistValue(true));
    else {
      lines.push('<key>KeepAlive</key>', '<dict>', '<key>SuccessfulExit</key>', '<false/>', '</dict>');
    }
  }
  if (input.runAtLoad !== undefined) put('RunAtLoad', plistValue(input.runAtLoad));
  if (input.throttle !== undefined) put('ThrottleInterval', plistValue(input.throttle));
  if (input.stdoutPath !== undefined) put('StandardOutPath', plistValue(input.stdoutPath));
  if (input.stderrPath !== undefined) put('StandardErrorPath', plistValue(input.stderrPath));
  put('WorkingDirectory', plistValue('/tmp'));
  lines.push('</dict>', '</plist>', '');
  return lines.join('\n');
}

/** A child that records the signals it was sent and ends only when a case ends it. */
class FakeChild extends EventEmitter {
  readonly signals: string[] = [];
  exited = false;
  exitOnTerm = true;

  constructor(readonly pid: number) {
    super();
  }

  kill(signal: string = 'SIGTERM'): boolean {
    this.signals.push(signal);
    if (signal === 'SIGTERM' && this.exitOnTerm) queueMicrotask(() => this.finish(0, null));
    if (signal === 'SIGKILL') queueMicrotask(() => this.finish(null, 'SIGKILL'));
    return true;
  }

  finish(code: number | null, signal: string | null): void {
    if (this.exited) return;
    this.exited = true;
    this.emit('exit', code, signal);
  }
}

interface SpawnCall {
  label: string;
  argv: string[];
  env: NodeJS.ProcessEnv;
  cwd?: string;
  child: FakeChild;
}

function fakeSpawner(calls: SpawnCall[]): (request: { label: string; argv: string[]; env: NodeJS.ProcessEnv; cwd?: string }) => FakeChild {
  let pid = 9100;
  return (request) => {
    const child = new FakeChild(pid);
    pid += 1;
    calls.push({ ...request, child });
    return child;
  };
}

/** How many handles this process holds open, on Linux and on macOS alike. */
function openFdCount(): number {
  for (const dir of ['/proc/self/fd', '/dev/fd']) {
    try {
      return readdirSync(dir).filter((name) => /^\d+$/.test(name)).length;
    } catch {
      // The next spelling may read on this host.
    }
  }
  return -1;
}

/** Write one job document and its loaded marker into a serve config home. */
function writeServeJob(configHome: string, text: string, loaded = true): string {
  const jobsDir = join(configHome, 'skilled-bots', 'jobs');
  mkdirSync(join(jobsDir, 'loaded'), { recursive: true });
  const parsed = must(parsePlistXml(text));
  const label = parsed.Label as string;
  writeFileSync(join(jobsDir, `${label}.plist`), text);
  if (loaded) writeFileSync(join(jobsDir, 'loaded', `${label}.json`), '{}\n');
  return label;
}

/** A serve process on a fixed clock with a recording spawner. */
async function serveWorld(options: { start?: string; zone?: string; hostEnvironment?: string; extra?: Record<string, unknown> } = {}) {
  const serve = await import('../lib/serve.js');
  const configHome = tempDir('bots-serve-home-');
  const out: string[] = [];
  const err: string[] = [];
  const calls: SpawnCall[] = [];
  let nowMs = Date.parse(options.start ?? '2027-01-04T10:00:00.000Z');
  let monoMs = nowMs;
  if (options.hostEnvironment !== undefined) {
    const file = join(configHome, 'skilled-bots', 'host-environment');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, options.hostEnvironment, { mode: 0o600 });
  }
  const handle = serve.createServe({
    configHome,
    timeZone: options.zone ?? 'UTC',
    now: () => nowMs,
    monotonicNow: () => monoMs,
    spawnJob: fakeSpawner(calls),
    out: (line: string) => out.push(line),
    err: (line: string) => err.push(line),
    pollIntervalMs: 1_000,
    stopGraceMs: 50,
    pid: process.pid,
    ...options.extra,
  });
  return {
    serve,
    configHome,
    handle,
    calls,
    out,
    err,
    setNow(iso: string): void {
      nowMs = Date.parse(iso);
      monoMs = nowMs;
    },
    advanceMono(ms: number): void {
      monoMs += ms;
    },
  };
}

describe('serve calendar parity', () => {
  it.each(CALENDARS)('systemd times: $id matches systemd-analyze for ten fires', async (fixture) => {
    const serve = await import('../lib/serve.js');
    // The fixture entries render to the same systemd lines systemd-analyze was asked about.
    expect(fixture.entries.flatMap((entry) => systemdOnCalendar(entry))).toEqual(fixture.expressions);
    const times: string[] = [];
    let after = Date.parse(fixture.start);
    for (let index = 0; index < 10; index += 1) {
      const next = serve.nextCalendarFire(fixture.entries, after, fixture.zone);
      if (next === null) throw new Error(`${fixture.id}: no fire after ${new Date(after).toISOString()}`);
      times.push(new Date(next).toISOString());
      after = next;
    }
    expect(times).toEqual(fixture.times);
  });

  it('clock change: a spring time that does not exist is skipped and a repeated fall time fires once', async () => {
    const serve = await import('../lib/serve.js');
    const byId = (id: string): CalendarFixture => {
      const found = CALENDARS.find((item) => item.id === id);
      if (found === undefined) throw new Error(`no calendar fixture ${id}`);
      return found;
    };
    const spring = byId('spring-forward');
    const fall = byId('fall-back');
    const springFirst = serve.nextCalendarFire(spring.entries, Date.parse(spring.start), spring.zone);
    expect(springFirst === null ? null : new Date(springFirst).toISOString()).toBe('2027-03-29T00:30:00.000Z');
    const fallFirst = serve.nextCalendarFire(fall.entries, Date.parse(fall.start), fall.zone);
    expect(fallFirst === null ? null : new Date(fallFirst).toISOString()).toBe(fall.times[0]);
    const afterFall = serve.nextCalendarFire(fall.entries, fallFirst as number, fall.zone);
    expect(afterFall === null ? null : new Date(afterFall).toISOString()).toBe(fall.times[1]);
  });

  it('time zone: a Berlin morning job fires in Berlin time in winter and in summer', async () => {
    const serve = await import('../lib/serve.js');
    const entries: CalendarEntry[] = [{ Weekday: 1, Hour: 9, Minute: 0 }];
    const winter = serve.nextCalendarFire(entries, Date.parse('2027-01-02T00:00:00.000Z'), 'Europe/Berlin');
    expect(winter === null ? null : new Date(winter).toISOString()).toBe('2027-01-04T08:00:00.000Z');
    const summer = serve.nextCalendarFire(entries, Date.parse('2027-07-03T00:00:00.000Z'), 'Europe/Berlin');
    expect(summer === null ? null : new Date(summer).toISOString()).toBe('2027-07-05T07:00:00.000Z');
    expect(serve.validateServeTimeZone('Europe/Berlin')).toMatchObject({ ok: true, value: 'Europe/Berlin' });
  });

  it('unknown zone: a zone that does not exist is refused at start', async () => {
    const world = await serveWorld({ zone: 'Nowhere/Nope' });
    expect(world.serve.validateServeTimeZone('Nowhere/Nope')).toMatchObject({ ok: false, reason: 'time-zone-invalid' });
    const started = await world.handle.start();
    expect(started).toMatchObject({ ok: false, reason: 'time-zone-invalid' });
  });
});

describe('the serve process', () => {
  it('catch up: missed fires after downtime lead to one run per job', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    const label = 'com.skilled.bots.acme-tool.digest.0';
    writeServeJob(world.configHome, jobPlist({
      label, argv: ['/bin/echo', 'digest'], env: { MARKER: '1' }, calendar: [{ Hour: 9, Minute: 0 }],
    }));
    const stateFile = join(world.configHome, 'skilled-bots', 'serve-state.json');
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, JSON.stringify({
      schemaVersion: 1, pid: process.pid, zone: 'UTC', startedAt: '2027-01-01T08:00:00.000Z', updatedAt: '2027-01-01T09:05:00.000Z',
      jobs: { [label]: { lastFireAt: '2027-01-01T09:00:00.000Z', lastStartAt: '2027-01-01T09:00:00.000Z' } },
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    await world.handle.tick();
    expect(world.calls.map((call) => call.label)).toEqual([label]);
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    world.calls[0]?.child.finish(0, null);
    world.setNow('2027-01-05T09:00:00.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(2);
    await world.handle.stop();
  });

  /** A second serve process on the files another one left, as after a restart of the host. */
  async function restarted(world: Awaited<ReturnType<typeof serveWorld>>, now: string) {
    // A killed process leaves its lock behind and its pid is dead.
    rmSync(join(world.configHome, 'skilled-bots', 'serve.lock'), { force: true });
    return serveWorld({ start: now, extra: { configHome: world.configHome } });
  }

  it.each([
    ['a power loss', false],
    ['a clean stop', true],
  ])('catch up: a job that never ran is started once when its first fire was missed after %s', async (_name, clean) => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const first = await serveWorld({ start: '2027-01-04T08:00:00.000Z' });
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    expect(await first.handle.start()).toMatchObject({ ok: true });
    expect(first.calls).toHaveLength(0);
    if (clean) await first.handle.stop();

    const second = await restarted(first, '2027-01-04T10:00:00.000Z');
    expect(await second.handle.start()).toMatchObject({ ok: true });
    expect(second.calls.map((call) => call.label)).toEqual([label]);
    second.calls[0]?.child.finish(0, null);

    const third = await restarted(first, '2027-01-04T11:00:00.000Z');
    expect(await third.handle.start()).toMatchObject({ ok: true });
    expect(third.calls).toHaveLength(0);
    await third.handle.stop();
  });

  it('catch up: one run stands for three missed days, also after the next restart', async () => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const first = await serveWorld({ start: '2027-01-01T08:00:00.000Z' });
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    expect(await first.handle.start()).toMatchObject({ ok: true });

    const second = await restarted(first, '2027-01-04T10:00:00.000Z');
    expect(await second.handle.start()).toMatchObject({ ok: true });
    expect(second.calls).toHaveLength(1);

    const third = await restarted(first, '2027-01-04T10:05:00.000Z');
    expect(await third.handle.start()).toMatchObject({ ok: true });
    expect(third.calls).toHaveLength(0);
    await third.handle.stop();
  });

  it.each([
    ['paused and enabled', 9, ['disable', 'bootout', 'enable', 'bootstrap']],
    ['paused half way and enabled', 9, ['disable', 'enable']],
    ['given an earlier time', 8, ['bootout', 'bootstrap']],
  ])('catch up: a job that was %s while the process is down owes nothing from before', async (_name, hour, verbs) => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const first = await serveWorld({ start: '2027-01-01T08:00:00.000Z' });
    const marker = join(first.configHome, 'skilled-bots', 'jobs', 'loaded', `${label}.json`);
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    expect(await first.handle.start()).toMatchObject({ ok: true });
    await first.handle.stop();
    const seams = (await import('../lib/serve-seams.js')).serveSeams({ accountHome: first.configHome, configHome: first.configHome });
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: hour, Minute: 0 }] }), false);
    const plist = join(first.configHome, 'skilled-bots', 'jobs', `${label}.plist`);
    const before = Date.now();
    for (const verb of verbs) {
      const args = verb === 'bootstrap' ? [verb, 'serve', plist] : [verb, `serve/${label}`];
      expect(seams.launchctl(args).status, verb).toBe(0);
    }
    const loaded = JSON.parse(readFileSync(marker, 'utf8')) as { loadedAt: string };
    expect(Date.parse(loaded.loadedAt)).toBeGreaterThanOrEqual(before);
    // The seam stamps the real clock, so the marker is moved onto the clock of this case.
    writeFileSync(marker, JSON.stringify({ loadedAt: '2027-01-04T10:00:00.000Z' }));

    const second = await restarted(first, '2027-01-04T10:05:00.000Z');
    expect(await second.handle.start()).toMatchObject({ ok: true });
    expect(second.calls).toHaveLength(0);
    expect(second.handle.snapshot().jobs).toMatchObject([{ label, nextFireAt: `2027-01-05T0${hour}:00:00.000Z` }]);
    await second.handle.stop();
  });

  it('catch up: enabling a job that was never paused keeps the fire it is owed', async () => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const first = await serveWorld({ start: '2027-01-04T08:00:00.000Z' });
    const marker = join(first.configHome, 'skilled-bots', 'jobs', 'loaded', `${label}.json`);
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    expect(await first.handle.start()).toMatchObject({ ok: true });
    await first.handle.stop();
    const loaded = readFileSync(marker, 'utf8');
    const seams = (await import('../lib/serve-seams.js')).serveSeams({ accountHome: first.configHome, configHome: first.configHome });
    expect(seams.launchctl(['enable', `serve/${label}`]).status).toBe(0);
    expect(readFileSync(marker, 'utf8')).toBe(loaded);

    const second = await restarted(first, '2027-01-04T10:00:00.000Z');
    expect(await second.handle.start()).toMatchObject({ ok: true });
    expect(second.calls).toHaveLength(1);
    await second.handle.stop();
  });

  it('catch up: a state of an older version still owes the first fire of a job that never ran', async () => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    writeServeJob(world.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    writeFileSync(join(world.configHome, 'skilled-bots', 'serve-state.json'), JSON.stringify({
      schemaVersion: 1, pid: 1, zone: 'UTC', updatedAt: '2027-01-04T08:30:00.000Z',
      jobs: { [label]: { lastFireAt: null, lastStartAt: null, nextFireAt: '2027-01-04T09:00:00.000Z' } },
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    expect(world.calls).toHaveLength(1);
    await world.handle.stop();
  });

  it('catch up: a clock set back before a restart does not run a job a second time', async () => {
    const label = 'com.skilled.bots.acme-tool.digest.0';
    const first = await serveWorld({ start: '2027-01-04T08:59:00.000Z' });
    writeServeJob(first.configHome, jobPlist({ label, argv: ['/bin/echo', 'digest'], calendar: [{ Hour: 9, Minute: 0 }] }));
    expect(await first.handle.start()).toMatchObject({ ok: true });
    first.setNow('2027-01-04T09:00:00.000Z');
    await first.handle.tick();
    expect(first.calls).toHaveLength(1);

    const second = await restarted(first, '2027-01-04T08:30:00.000Z');
    expect(await second.handle.start()).toMatchObject({ ok: true });
    second.setNow('2027-01-04T09:00:00.000Z');
    await second.handle.tick();
    expect(second.calls).toHaveLength(0);
    await second.handle.stop();
  });

  it('only the document environment, the host settings file and the time zone reach a job', async () => {
    const previous = process.env.SERVE_PROCESS_SECRET;
    process.env.SERVE_PROCESS_SECRET = 'from-the-process';
    try {
      const world = await serveWorld({
        start: '2027-01-04T10:00:00.000Z', zone: 'Europe/Berlin',
        hostEnvironment: 'HOST_ONLY=from-host\nSHARED=host-value\n',
      });
      writeServeJob(world.configHome, jobPlist({
        label: 'com.skilled.bots.acme-tool.digest.0', argv: ['/bin/echo', 'digest'],
        env: { CUSTOM_DOC: 'doc-value', SHARED: 'doc-value' }, interval: 60,
      }));
      expect(await world.handle.start()).toMatchObject({ ok: true });
      expect(world.out.join('\n')).toContain('Europe/Berlin');
      world.setNow('2027-01-04T10:01:00.000Z');
      await world.handle.tick();
      expect(world.calls).toHaveLength(1);
      const env = world.calls[0]?.env ?? {};
      expect(env.CUSTOM_DOC).toBe('doc-value');
      expect(env.HOST_ONLY).toBe('from-host');
      expect(env.SHARED).toBe('doc-value');
      expect(env.TZ).toBe('Europe/Berlin');
      expect(env.SERVE_PROCESS_SECRET).toBeUndefined();
      // The home and the fixed search path of a systemd job are there too, and the path is never the one of this process.
      expect(env.HOME).toBe(homedir());
      expect(env.PATH).toBe('/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin');
      expect(Object.keys(env).sort()).toEqual(['CUSTOM_DOC', 'HOME', 'HOST_ONLY', 'PATH', 'SHARED', 'TZ']);
      await world.handle.stop();
    } finally {
      if (previous === undefined) delete process.env.SERVE_PROCESS_SECRET;
      else process.env.SERVE_PROCESS_SECRET = previous;
    }
  });

  it('two processes: a second serve on one account is refused while the first lives', async () => {
    const first = await serveWorld();
    // A rival handle on the same config home stands for the second process.
    const rival = first.serve.createServe({
      configHome: first.configHome, timeZone: 'UTC', now: Date.now, monotonicNow: Date.now,
      spawnJob: fakeSpawner([]), pid: process.pid + 1, pidAlive: (pid: number) => pid === process.pid,
    });
    expect(await first.handle.start()).toMatchObject({ ok: true });
    expect(await rival.start()).toMatchObject({ ok: false, reason: 'serve-already-running' });
    await first.handle.stop();
  });

  it('same job twice: a due job that is still running is not started again', async () => {
    const world = await serveWorld({ start: '2027-01-04T08:59:00.000Z' });
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.digest.0', argv: ['/bin/sleep', '30'], calendar: [{ Hour: 9, Minute: 0 }],
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    // The first tick starts nothing, the 09:00 tick starts the job once.
    world.setNow('2027-01-04T09:00:00.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    world.setNow('2027-01-05T09:00:00.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    await world.handle.stop();
  });

  it('same minute: many jobs due in one minute all start', async () => {
    const world = await serveWorld({ start: '2027-01-04T08:59:00.000Z' });
    for (const name of ['one', 'two', 'three']) {
      writeServeJob(world.configHome, jobPlist({
        label: `com.skilled.bots.acme-tool.${name}.0`, argv: ['/bin/echo', name], calendar: [{ Hour: 9, Minute: 0 }],
      }));
    }
    expect(await world.handle.start()).toMatchObject({ ok: true });
    world.setNow('2027-01-04T09:00:00.000Z');
    await world.handle.tick();
    expect(world.calls.map((call) => call.label).sort()).toEqual([
      'com.skilled.bots.acme-tool.one.0', 'com.skilled.bots.acme-tool.three.0', 'com.skilled.bots.acme-tool.two.0',
    ]);
    await world.handle.stop();
  });

  it('SIGTERM: every running job is asked to stop and ends before the process ends', async () => {
    const signal = new EventEmitter();
    const world = await serveWorld({ extra: { signal, pollIntervalMs: 5 } });
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/listen'],
      keepAlive: { SuccessfulExit: false }, runAtLoad: true, throttle: 60,
    }));
    const order: string[] = [];
    const running = world.handle.run();
    for (let tries = 0; tries < 200 && world.calls.length === 0; tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
    expect(world.calls).toHaveLength(1);
    const child = world.calls[0]?.child as FakeChild;
    child.on('exit', () => order.push('job-ended'));
    signal.emit('SIGTERM');
    const code = await running;
    order.push('process-ended');
    expect(code).toBe(0);
    expect(child.signals).toEqual(['SIGTERM']);
    expect(order).toEqual(['job-ended', 'process-ended']);
  });

  it('SIGTERM: the wait for the jobs holds no timer that keeps the process open after they ended', async () => {
    const signal = new EventEmitter();
    const world = await serveWorld({ extra: { signal, pollIntervalMs: 5, stopGraceMs: 9_876 } });
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/listen'],
      keepAlive: { SuccessfulExit: false }, runAtLoad: true, throttle: 60,
    }));
    const timers = vi.spyOn(globalThis, 'setTimeout');
    try {
      const running = world.handle.run();
      for (let tries = 0; tries < 200 && world.calls.length === 0; tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
      signal.emit('SIGTERM');
      expect(await running).toBe(0);
      const grace = timers.mock.results.filter((_result, index) => timers.mock.calls[index]?.[1] === 9_876);
      expect(grace).toHaveLength(1);
      expect((grace[0]?.value as NodeJS.Timeout).hasRef()).toBe(false);
    } finally {
      timers.mockRestore();
    }
  });

  it('a job that cannot be spawned leaves every other job running', async () => {
    const serve = await import('../lib/serve.js');
    const configHome = tempDir('bots-serve-spawn-error-');
    const writtenErr: string[] = [];
    writeServeJob(configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.bad.0', argv: ['/definitely/not/here-xyz'],
      keepAlive: true, runAtLoad: true, throttle: 60,
    }));
    writeServeJob(configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.good.0', argv: ['/bin/sleep', '30'],
      keepAlive: true, runAtLoad: true, throttle: 60,
    }));
    const handle = serve.createServe({
      configHome, timeZone: 'UTC', now: () => Date.parse('2027-01-04T10:00:00.000Z'),
      monotonicNow: () => Date.parse('2027-01-04T10:00:00.000Z'), pid: process.pid,
      pollIntervalMs: 1_000, stopGraceMs: 200, err: (line: string) => writtenErr.push(line),
    });
    expect(await handle.start()).toMatchObject({ ok: true });
    let snapshot = handle.snapshot();
    for (let tries = 0; tries < 250; tries += 1) {
      snapshot = handle.snapshot();
      const bad = snapshot.jobs.find((job) => job.label === 'com.skilled.bots.acme-tool.bad.0');
      if (bad?.detail !== undefined) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const bad = snapshot.jobs.find((job) => job.label === 'com.skilled.bots.acme-tool.bad.0');
    const good = snapshot.jobs.find((job) => job.label === 'com.skilled.bots.acme-tool.good.0');
    expect(bad?.detail).toContain('cannot start');
    expect(good?.running).toBe(true);
    expect(good?.childPid).toBeGreaterThan(0);
    await handle.stop();
    expect(handle.snapshot().jobs.find((job) => job.label === 'com.skilled.bots.acme-tool.good.0')?.running).toBe(false);
  }, 30_000);

  it('a removed job that ignores SIGTERM is not forgotten or duplicated', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    const label = 'com.skilled.bots.acme-tool.listen-telegram';
    const text = jobPlist({
      label, argv: ['/bin/listen'], keepAlive: { SuccessfulExit: false }, runAtLoad: true, throttle: 60,
    });
    writeServeJob(world.configHome, text);
    expect(await world.handle.start()).toMatchObject({ ok: true });
    expect(world.calls).toHaveLength(1);
    const child = world.calls[0]?.child as FakeChild;
    child.exitOnTerm = false;
    rmSync(join(world.configHome, 'skilled-bots', 'jobs', `${label}.plist`));
    rmSync(join(world.configHome, 'skilled-bots', 'jobs', 'loaded', `${label}.json`));
    await world.handle.tick();
    expect(world.handle.snapshot().jobs).toContainEqual(expect.objectContaining({ label, running: true }));
    writeServeJob(world.configHome, text);
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    await world.handle.stop();
    expect(child.exited).toBe(true);
    expect(child.signals).toContain('SIGKILL');
  });

  it('a serve lock left by a reused pid is taken over', async () => {
    const world = await serveWorld({
      extra: {
        pidAlive: (pid: number) => pid === 424242 || pid === process.pid,
        processStartToken: (pid: number) => (pid === 424242 ? 'boot-x:999' : 'boot-x:111'),
      },
    });
    const lockFile = join(world.configHome, 'skilled-bots', 'serve.lock');
    mkdirSync(dirname(lockFile), { recursive: true });
    writeFileSync(lockFile, `${JSON.stringify({ pid: 424242, token: 'old-token', startedAt: '2027-01-01T09:00:00.000Z', processStartToken: 'boot-x:123' })}\n`);
    expect(await world.handle.start()).toMatchObject({ ok: true });
    const lock = JSON.parse(readFileSync(lockFile, 'utf8')) as { pid: number; processStartToken?: string };
    expect(lock.pid).toBe(process.pid);
    expect(lock.processStartToken).toBe('boot-x:111');
    await world.handle.stop();
  });

  it('a refused start does not retry or log on every poll', async () => {
    const world = await serveWorld({
      start: '2027-01-04T10:00:00.000Z',
      hostEnvironment: 'HOST_ONLY=from-host\n',
    });
    const hostFile = join(world.configHome, 'skilled-bots', 'host-environment');
    chmodSync(hostFile, 0o644);
    const keepLabel = 'com.skilled.bots.acme-tool.listen-telegram';
    const queueLabel = 'com.skilled.bots.acme-tool.drain';
    const queueDir = tempDir('bots-serve-queue-');
    writeFileSync(join(queueDir, 'request.json'), '{}\n');
    writeServeJob(world.configHome, jobPlist({
      label: keepLabel, argv: ['/bin/listen'], keepAlive: true, runAtLoad: true, throttle: 60,
    }));
    writeServeJob(world.configHome, jobPlist({
      label: queueLabel, argv: ['/bin/drain'], queue: [queueDir], throttle: 60,
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    world.setNow('2027-01-04T10:00:01.000Z');
    await world.handle.tick();
    world.setNow('2027-01-04T10:00:02.000Z');
    await world.handle.tick();
    expect(world.calls).toEqual([]);
    expect(world.err.filter((line) => line.includes(keepLabel))).toHaveLength(1);
    expect(world.err.filter((line) => line.includes(queueLabel))).toHaveLength(1);
    world.setNow('2027-01-04T10:01:01.000Z');
    await world.handle.tick();
    expect(world.calls).toEqual([]);
    expect(world.err.filter((line) => line.includes(keepLabel))).toHaveLength(1);
    expect(world.err.filter((line) => line.includes(queueLabel))).toHaveLength(1);
    await world.handle.stop();
  });

  it('ten fixture documents parse and run through createServe', async () => {
    const world = await serveWorld({ start: '2026-12-28T08:00:00.000Z' });
    const labelByName = new Map<string, string>();
    for (const name of PLIST_NAMES) {
      const text = readFileSync(join(FIXTURES, name), 'utf8');
      labelByName.set(name, writeServeJob(world.configHome, text));
    }
    expect(await world.handle.start()).toMatchObject({ ok: true });
    const snapshot = world.handle.snapshot();
    expect(snapshot.jobs.map((job) => job.label).sort()).toEqual([...labelByName.values()].sort());
    expect(snapshot.jobs.map((job) => job.status)).not.toContain('unreadable');
    const atLoad = new Set([...labelByName.entries()].filter(([name]) => name !== 'bot.plist' && name !== 'drain.plist').map(([, label]) => label));
    expect(new Set(world.calls.map((call) => call.label))).toEqual(atLoad);
    world.setNow('2026-12-28T09:00:00.000Z');
    await world.handle.tick();
    expect(world.calls.map((call) => call.label)).toContain(labelByName.get('bot.plist'));
    await world.handle.stop();
  });

  it('the serve print answer leaves the run count unknown', async () => {
    const world = await serveWorld();
    const label = 'com.skilled.bots.acme-tool.digest.0';
    writeServeJob(world.configHome, jobPlist({
      label, argv: ['/bin/echo', 'digest'], interval: 60,
    }));
    const seamsMod = await import('../lib/serve-seams.js');
    const seams = seamsMod.serveSeams({ accountHome: world.configHome, configHome: world.configHome });
    const printed = seams.launchctl(['print', `serve/${label}`]);
    expect(printed.status).toBe(0);
    expect(printed.stdout).toContain('state =');
    expect(printed.stdout).not.toContain('\truns =');
  });

  it('serve written state files are owner only', async () => {
    const world = await serveWorld();
    const label = 'com.skilled.bots.acme-tool.digest.0';
    writeServeJob(world.configHome, jobPlist({
      label, argv: ['/bin/echo', 'digest'], interval: 60,
    }));
    const seamsMod = await import('../lib/serve-seams.js');
    const seams = seamsMod.serveSeams({ accountHome: world.configHome, configHome: world.configHome });
    const jobsDir = join(world.configHome, 'skilled-bots', 'jobs');
    expect(seams.launchctl(['bootstrap', `serve/${label}`, join(jobsDir, `${label}.plist`)]).status).toBe(0);
    seams.launchctl(['disable', `serve/${label}`]);
    expect(await world.handle.start()).toMatchObject({ ok: true });
    const modeOf = (path: string): number => statSync(path).mode & 0o777;
    expect(modeOf(join(world.configHome, 'skilled-bots', 'serve-state.json'))).toBe(0o600);
    expect(modeOf(join(jobsDir, 'held-labels.json'))).toBe(0o600);
    expect(modeOf(join(jobsDir, 'loaded', `${label}.json`))).toBe(0o600);
    await world.handle.stop();
  });

  it('kept-alive jobs restart after their throttle and not before', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/listen'],
      keepAlive: { SuccessfulExit: false }, runAtLoad: true, throttle: 60,
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    expect(world.calls).toHaveLength(1);
    world.calls[0]?.child.finish(1, null);
    world.setNow('2027-01-04T10:00:30.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    world.setNow('2027-01-04T10:01:01.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(2);
    await world.handle.stop();
  });

  it('a kept-alive job that exits cleanly on its failure-only rule stays stopped', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/listen'],
      keepAlive: { SuccessfulExit: false }, runAtLoad: true, throttle: 60,
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    world.calls[0]?.child.finish(0, null);
    world.setNow('2027-01-04T12:00:00.000Z');
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    await world.handle.stop();
  });

  it('does not read: a broken job document is named and skipped while others run', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    const jobsDir = join(world.configHome, 'skilled-bots', 'jobs');
    mkdirSync(jobsDir, { recursive: true });
    writeFileSync(join(jobsDir, 'broken.plist'), 'this is not a job document\n');
    writeServeJob(world.configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/listen'],
      keepAlive: true, runAtLoad: true, throttle: 60,
    }));
    expect(await world.handle.start()).toMatchObject({ ok: true });
    await world.handle.tick();
    expect(world.calls).toHaveLength(1);
    const snapshot = world.handle.snapshot();
    expect(snapshot.jobs).toContainEqual(expect.objectContaining({ label: 'broken', status: 'unreadable', detail: expect.stringContaining('install this job again with bots schedule install <bot-id>') }));
    await world.handle.stop();
  });

  it('no job installed: the process waits and stays healthy', async () => {
    const world = await serveWorld();
    expect(await world.handle.start()).toMatchObject({ ok: true });
    await world.handle.tick();
    expect(world.calls).toEqual([]);
    expect(world.handle.snapshot().jobs).toEqual([]);
    const checked = world.serve.checkServe({ configHome: world.configHome });
    expect(checked.ok).toBe(true);
    await world.handle.stop();
  });

  it('stopped clock: when the wall clock stops advancing the process ends with an error', async () => {
    const world = await serveWorld({ start: '2027-01-04T10:00:00.000Z' });
    expect(await world.handle.start()).toMatchObject({ ok: true });
    world.advanceMono(120_000);
    await expect(world.handle.tick()).rejects.toThrow('clock-stopped');
    expect(world.handle.snapshot().clockStopped).toBe(true);
    await world.handle.stop();
  });

  it('--check: names a missing process, a stopped clock and an unwritable state separately', async () => {
    const serve = await import('../lib/serve.js');
    const configHome = tempDir('bots-serve-check-');
    const missing = serve.checkServe({ configHome });
    expect(missing.ok).toBe(false);
    expect(missing.failures.map((failure: { kind: string }) => failure.kind)).toContain('process');

    const world = await serveWorld();
    expect(await world.handle.start()).toMatchObject({ ok: true });
    expect(serve.checkServe({ configHome: world.configHome }).ok).toBe(true);

    const stateDir = join(world.configHome, 'skilled-bots');
    const stateFile = join(stateDir, 'serve-state.json');
    const state = JSON.parse(readFileSync(stateFile, 'utf8')) as Record<string, unknown>;
    writeFileSync(stateFile, JSON.stringify({ ...state, updatedAt: '2020-01-01T00:00:00.000Z' }));
    const stale = serve.checkServe({ configHome: world.configHome });
    expect(stale.ok).toBe(false);
    expect(stale.failures.map((failure: { kind: string }) => failure.kind)).toContain('clock');

    if (typeof process.getuid !== 'function' || process.getuid() !== 0) {
      writeFileSync(stateFile, JSON.stringify(state));
      chmodSync(stateDir, 0o500);
      try {
        const unwritable = serve.checkServe({ configHome: world.configHome });
        expect(unwritable.ok).toBe(false);
        expect(unwritable.failures.map((failure: { kind: string }) => failure.kind)).toContain('state-write');
      } finally {
        chmodSync(stateDir, 0o700);
      }
    }
    await world.handle.stop();
  });

  it('bots host serve --check exits 1 with no process and 0 with one', async () => {
    const configHome = tempDir('bots-serve-cli-');
    const { AI_SESSION_CHILD: _workerMarker, SKILLED_BOT_RUN_ID: _runMarker, ...operatorEnv } = process.env;
    const env = {
      ...operatorEnv, SKILLED_BOTS_SCHEDULER: 'serve', SKILLED_BOTS_SERVE_CONFIG_HOME: configHome, TZ: 'UTC',
    };
    const runCheck = () => spawnSync(process.execPath, [BOTS_CJS, 'host', 'serve', '--check'], { env, cwd: REAL_CHECKOUT, encoding: 'utf8', timeout: 60_000 });
    const absent = runCheck();
    expect(absent.status, absent.stderr).toBe(1);
    expect(`${absent.stdout}\n${absent.stderr}`).toMatch(/process/);

    const child = spawn(process.execPath, [BOTS_CJS, 'host', 'serve'], { env, cwd: REAL_CHECKOUT, stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      const stateFile = join(configHome, 'skilled-bots', 'serve-state.json');
      let ready = false;
      for (let tries = 0; tries < 300 && !ready; tries += 1) {
        ready = existsSync(stateFile);
        if (!ready) await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect(ready, 'serve wrote its state').toBe(true);
      const present = runCheck();
      expect(present.status, present.stderr).toBe(0);
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        if (child.pid !== undefined) child.kill('SIGTERM');
        await new Promise((resolve) => child.once('exit', resolve));
      }
    }
    expect(child.exitCode).toBe(0);
  }, 120_000);

  it('bots host serve inside a bot run is refused child-write-refused', () => {
    const configHome = tempDir('bots-serve-cli-child-');
    const env = { ...process.env, SKILLED_BOT_RUN_ID: 'run-child', SKILLED_BOTS_SCHEDULER: 'serve', SKILLED_BOTS_SERVE_CONFIG_HOME: configHome, TZ: 'UTC' };
    const refused = spawnSync(process.execPath, [BOTS_CJS, 'host', 'serve'], { env, cwd: REAL_CHECKOUT, encoding: 'utf8', timeout: 60_000 });
    expect(refused.status, refused.stderr).toBe(2);
    expect(refused.stdout).toBe('');
    expect(refused.stderr).toBe('bots: child-write-refused\n');
  }, 120_000);

  it('a reused pid fails the health verdict even with fresh state', async () => {
    const world = await serveWorld({
      extra: { processStartToken: (pid: number) => (pid === process.pid ? 'boot:111' : null) },
    });
    expect(await world.handle.start()).toMatchObject({ ok: true });
    const stateFile = join(world.configHome, 'skilled-bots', 'serve-state.json');
    const state = JSON.parse(readFileSync(stateFile, 'utf8')) as { processStartToken?: unknown };
    expect(state.processStartToken).toBe('boot:111');
    const at = Date.parse('2027-01-04T10:00:00.000Z');
    const matching = world.serve.checkServe({
      configHome: world.configHome, now: at, pidAlive: () => true, processStartToken: () => 'boot:111',
    });
    expect(matching.ok).toBe(true);
    const reused = world.serve.checkServe({
      configHome: world.configHome, now: at, pidAlive: () => true, processStartToken: () => 'boot:999',
    });
    expect(reused.ok).toBe(false);
    expect(reused.failures.map((failure: { kind: string }) => failure.kind)).toContain('process');
    const unreadable = world.serve.checkServe({
      configHome: world.configHome, now: at, pidAlive: () => true, processStartToken: () => null,
    });
    expect(unreadable.ok).toBe(false);
    expect(unreadable.failures.map((failure: { kind: string }) => failure.kind)).toContain('process');
    writeFileSync(stateFile, `${JSON.stringify({ pid: process.pid, zone: 'UTC', updatedAt: '2027-01-04T10:00:00.000Z' })}\n`);
    const tokenless = world.serve.checkServe({
      configHome: world.configHome, lockFile: join(world.configHome, 'no-such.lock'), now: at, pidAlive: () => true, processStartToken: () => 'boot:111',
    });
    expect(tokenless.ok).toBe(false);
    expect(tokenless.failures.map((failure: { kind: string }) => failure.kind)).toContain('process');
    await world.handle.stop();
  });

  it('a lock with no usable start token refuses and tells the operator to verify the pid', async () => {
    const tokenless = await serveWorld({
      extra: {
        pidAlive: (pid: number) => pid === 424242 || pid === process.pid,
        processStartToken: (pid: number) => (pid === 424242 ? 'boot:999' : 'boot:111'),
      },
    });
    const tokenlessLock = join(tokenless.configHome, 'skilled-bots', 'serve.lock');
    mkdirSync(dirname(tokenlessLock), { recursive: true });
    writeFileSync(tokenlessLock, `${JSON.stringify({ pid: 424242, token: 'old-token' })}\n`);
    const refusedTokenless = await tokenless.handle.start();
    expect(refusedTokenless).toMatchObject({ ok: false, reason: 'serve-already-running' });
    if (!refusedTokenless.ok) {
      expect(refusedTokenless.detail).toContain('verify');
      expect(refusedTokenless.detail).toContain('really a serve process');
      expect(refusedTokenless.detail).toContain('before stopping anything');
    }

    const unreadable = await serveWorld({
      extra: {
        pidAlive: (pid: number) => pid === 424242 || pid === process.pid,
        processStartToken: (pid: number) => (pid === 424242 ? null : 'boot:111'),
      },
    });
    const unreadableLock = join(unreadable.configHome, 'skilled-bots', 'serve.lock');
    mkdirSync(dirname(unreadableLock), { recursive: true });
    writeFileSync(unreadableLock, `${JSON.stringify({ pid: 424242, token: 'old-token', processStartToken: 'boot:123' })}\n`);
    const refusedUnreadable = await unreadable.handle.start();
    expect(refusedUnreadable).toMatchObject({ ok: false, reason: 'serve-already-running' });
    if (!refusedUnreadable.ok) {
      expect(refusedUnreadable.detail).toContain('before stopping anything');
    }
  });

  it('the host probe fields read the scheduler setting from the given env', async () => {
    const serve = await import('../lib/serve.js');
    const world = await serveWorld();
    const serveEnv = { ...process.env, SKILLED_BOTS_SCHEDULER: 'serve', SKILLED_BOTS_SERVE_CONFIG_HOME: world.configHome };
    const fields = serve.serveHostProbeFields(serveEnv);
    expect(fields.scheduler).toBe('serve');
    expect(fields.serveCheck().ok).toBe(false);
    expect(await world.handle.start()).toMatchObject({ ok: true });
    expect(fields.serveCheck().ok).toBe(true);
    const plainEnv: NodeJS.ProcessEnv = { ...process.env, SKILLED_BOTS_SERVE_CONFIG_HOME: world.configHome };
    delete plainEnv.SKILLED_BOTS_SCHEDULER;
    expect(serve.serveHostProbeFields(plainEnv).scheduler).toBe('systemd');
    await world.handle.stop();
  });

  it('a refused log open releases the stdout handle on every retry', async () => {
    const serve = await import('../lib/serve.js');
    const configHome = tempDir('bots-serve-fd-');
    const blocker = join(configHome, 'blocker');
    writeFileSync(blocker, 'a regular file\n');
    writeServeJob(configHome, jobPlist({
      label: 'com.skilled.bots.acme-tool.listen-telegram', argv: ['/bin/sleep', '30'],
      keepAlive: true, runAtLoad: true, throttle: 1,
      stdoutPath: join(configHome, 'out.log'), stderrPath: join(blocker, 'err.log'),
    }));
    let nowMs = Date.parse('2027-01-04T10:00:00.000Z');
    const handle = serve.createServe({
      configHome, timeZone: 'UTC', now: () => nowMs, monotonicNow: () => nowMs,
      pid: process.pid, pollIntervalMs: 1_000, stopGraceMs: 50,
    });
    expect(await handle.start()).toMatchObject({ ok: true });
    const before = openFdCount();
    expect(before).toBeGreaterThan(0);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      nowMs += 2_000;
      await handle.tick();
    }
    const after = openFdCount();
    expect(after, `open handles before=${before} after=${after}`).toBeLessThanOrEqual(before + 1);
    await handle.stop();
  });

  it('in-flight writes never show a group-readable temp file', async () => {
    const configHome = tempDir('bots-serve-temp-mode-');
    const jobsDir = join(configHome, 'skilled-bots', 'jobs');
    mkdirSync(jobsDir, { recursive: true });
    const labels = Array.from({ length: 20_000 }, (_, index) => `com.skilled.bots.label-${index}.0`);
    writeFileSync(join(jobsDir, 'held-labels.json'), `${JSON.stringify(labels)}\n`, { mode: 0o600 });
    const seamsPath = resolve(import.meta.dirname, '..', 'lib', 'serve-seams.ts');
    const scriptDir = tempDir('bots-serve-hammer-');
    const script = join(scriptDir, 'hammer.mts');
    writeFileSync(script, [
      `import { serveSeams } from ${JSON.stringify(seamsPath)};`,
      'const configHome = process.argv[2] as string;',
      'const seams = serveSeams({ accountHome: configHome, configHome });',
      'for (let index = 0; index < 160; index += 1) {',
      "  seams.launchctl(['disable', 'serve/com.skilled.bots.toggle.0']);",
      "  seams.launchctl(['enable', 'serve/com.skilled.bots.toggle.0']);",
      '}',
      '',
    ].join('\n'));
    const tsxCli = resolve(import.meta.dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const child = spawn(process.execPath, [tsxCli, script, configHome], { stdio: ['ignore', 'pipe', 'pipe'] });
    expect(child.pid).toBeGreaterThan(0);
    let childStderr = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      childStderr += chunk.toString();
    });
    let exited = false;
    const exitPromise = new Promise<number | null>((resolvePromise) => {
      child.once('exit', (code) => {
        exited = true;
        resolvePromise(code);
      });
    });
    let observed = 0;
    let sawGroupReadable = false;
    const deadline = Date.now() + 90_000;
    while (!exited && Date.now() < deadline) {
      let names: string[] = [];
      try {
        names = readdirSync(jobsDir);
      } catch {
        names = [];
      }
      for (const name of names) {
        if (!name.startsWith('held-labels.json.')) continue;
        observed += 1;
        try {
          if ((statSync(join(jobsDir, name)).mode & 0o777) !== 0o600) sawGroupReadable = true;
        } catch {
          // A temp file renamed between the listing and the stat is already gone.
        }
      }
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 1));
    }
    if (!exited && child.pid !== undefined) child.kill('SIGKILL');
    const code = await exitPromise;
    expect(code, childStderr).toBe(0);
    expect(observed).toBeGreaterThan(0);
    expect(sawGroupReadable).toBe(false);
  }, 120_000);

  it('three starters racing for a stale lock leave exactly one holder', async () => {
    const configHome = tempDir('bots-serve-race-');
    const lockFile = join(configHome, 'skilled-bots', 'serve.lock');
    mkdirSync(dirname(lockFile), { recursive: true });
    writeFileSync(lockFile, `${JSON.stringify({ pid: 424242, token: 'old-token', processStartToken: 'boot:old' })}\n`);
    const { AI_SESSION_CHILD: _workerMarker, SKILLED_BOT_RUN_ID: _runMarker, ...operatorEnv } = process.env;
    const env = {
      ...operatorEnv, SKILLED_BOTS_SCHEDULER: 'serve', SKILLED_BOTS_SERVE_CONFIG_HOME: configHome, TZ: 'UTC',
    };
    const children = [0, 1, 2].map(() => spawn(process.execPath, [BOTS_CJS, 'host', 'serve'], { env, cwd: REAL_CHECKOUT, stdio: ['ignore', 'pipe', 'pipe'] }));
    const exits = children.map((child) => new Promise<number | null>((resolvePromise) => child.once('exit', (code) => resolvePromise(code))));
    try {
      const deadline = Date.now() + 90_000;
      // The holder writes its state a moment after it took the lock, so the losers can be gone before that.
      const stateFile = join(configHome, 'skilled-bots', 'serve-state.json');
      while (Date.now() < deadline
        && (children.filter((child) => child.exitCode !== null).length < 2 || !existsSync(stateFile))) {
        await new Promise((resolvePromise) => setTimeout(resolvePromise, 50));
      }
      const running = children.filter((child) => child.exitCode === null && child.signalCode === null);
      expect(running).toHaveLength(1);
      const loserCodes = children.filter((child) => child !== running[0]).map((child) => child.exitCode);
      expect(loserCodes).toEqual([1, 1]);
      const lock = JSON.parse(readFileSync(lockFile, 'utf8')) as { pid: number };
      expect(lock.pid).toBe(running[0]?.pid);
      const state = JSON.parse(readFileSync(stateFile, 'utf8')) as { pid: number };
      expect(state.pid).toBe(running[0]?.pid);
      if (running[0] !== undefined) running[0].kill('SIGTERM');
      const codes = await Promise.all(exits);
      expect(codes.filter((code) => code === 0)).toHaveLength(1);
      expect(codes.filter((code) => code === 1)).toHaveLength(2);
    } finally {
      for (const child of children) {
        if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) child.kill('SIGKILL');
      }
      await Promise.allSettled(exits);
    }
  }, 120_000);
});

/** A checkout, a fake tool folder and serve seams over a temp config home. */
async function serveInstallWorld() {
  const seamsMod = await import('../lib/serve-seams.js');
  const checkoutRoot = tempRepo();
  writeConfig(checkoutRoot, { identity: IDENTITY });
  mkdirSync(join(checkoutRoot, 'bots', 'digest'), { recursive: true });
  writeFileSync(join(checkoutRoot, 'bots', 'digest', 'BOT.md'), ['---', 'id: digest', 'trigger: {kind: cron, expression: "0 9 * * 1"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Count the open notes.', ''].join('\n'));
  mkdirSync(join(checkoutRoot, '.skilled', 'bin'), { recursive: true });
  writeFileSync(join(checkoutRoot, '.skilled', 'bin', 'bots.cjs'), '// stand-in runner\n');
  const tsx = join(checkoutRoot, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'node_modules', 'tsx');
  mkdirSync(tsx, { recursive: true });
  writeFileSync(join(tsx, 'package.json'), '{}');

  const home = tempDir('bots-serve-install-home-');
  const configHome = join(home, '.config');
  const hostEnvironmentFile = join(configHome, 'skilled-bots', 'host-environment');
  const seams: InstallerSeams = {
    ...seamsMod.serveSeams({ accountHome: home, configHome, hostEnvironmentFile }),
    checker: () => ({ exitCode: 0, lines: ['PASS: stub: checker stubbed'] }),
  };

  const skilledTree = tempSkilledTree(true);
  const tool = (name: string): string => {
    const file = join(tempDir('bots-serve-tool-'), name);
    writeFileSync(file, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    return file;
  };
  const cloudflared = tool('cloudflared');
  const signalCli = tool('signal-cli');

  // A stand-in factory program, so the factory kind installs through the same transaction.
  const factoryState = join(tempDir('bots-serve-factory-'), 'factory');
  const scripts = join(skilledTree, '.skilled', 'skills', 'system-skilled-bots', 'scripts');
  mkdirSync(scripts, { recursive: true });
  const factoryAnswer = {
    ok: true, stateFolder: factoryState,
    profile: { clone: join(factoryState, 'clone'), commands: { setup: 'CI=1 pnpm install && pnpm run prepare', test: 'vitest run', lint: './scripts/lint.sh', build: null } },
  };
  const factoryProgram = join(scripts, 'factory.cjs');
  writeFileSync(factoryProgram, `process.stdout.write(${JSON.stringify(JSON.stringify(factoryAnswer))});\n`);
  const toolFolder = (...names: string[]): string => {
    const folder = tempDir('bots-serve-tools-');
    for (const name of names) writeFileSync(join(folder, name), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    return folder;
  };
  const executors = toolFolder('codex', 'claude');
  const extraTools = toolFolder('pnpm', 'vitest');

  const stateHome = tempDir('bots-serve-state-');
  const env = isolatedEnv(stateHome);
  const factoryEnv = { ...env, PATH: [executors, extraTools, LAUNCHD_PATH].join(':') };
  const input = (botId: string, extra: Partial<InstallInput> = {}): InstallInput => ({
    checkoutRoot, skilledTree, botId, env: botId === 'factory' ? factoryEnv : env, seams, ...extra,
  });
  return { checkoutRoot, skilledTree, home, configHome, hostEnvironmentFile, seams, seamsMod, env, input, cloudflared, signalCli };
}

describe('the installer through serve seams', () => {
  it('ten job kinds: install, enable, run, disable and remove all ten through files', async () => {
    expect(PLIST_NAMES).toEqual([
      'bot.plist', 'bridge.plist', 'daemon.plist', 'drain.plist', 'factory.plist',
      'gateway.plist', 'intake.plist', 'listen.plist', 'tunnel-intake.plist', 'tunnel-whatsapp.plist',
    ]);
    const world = await serveInstallWorld();
    const cases: Array<{ botId: string; extra?: Partial<InstallInput> }> = [
      { botId: 'digest' },
      { botId: 'drain' },
      { botId: 'gateway' },
      { botId: 'bridge' },
      { botId: 'listen:telegram' },
      { botId: 'daemon:signal', extra: { toolPath: world.signalCli } },
      { botId: 'tunnel:whatsapp', extra: { toolPath: world.cloudflared, tunnel: { kind: 'named', name: 'skilled-bots' } } },
      { botId: 'tunnel:intake', extra: { toolPath: world.cloudflared } },
      { botId: 'intake:github' },
      { botId: 'factory' },
    ];
    const labels = new Map<string, string>();
    for (const item of cases) {
      const installed = must(installSchedule(world.input(item.botId, item.extra)));
      expect(installed.hold, item.botId).toBe('first-install');
      expect(installed.loaded, item.botId).toBe(false);
      labels.set(item.botId, installed.labels[0] as string);
      const plist = installed.plistPaths[0] as string;
      expect(existsSync(plist), item.botId).toBe(true);
      expect(world.seams.launchctl(['print', `${world.seams.domain}/${installed.labels[0]}`]).status, item.botId).not.toBe(0);
      const enabled = must(enableSchedule(world.input(item.botId, item.extra)));
      expect(enabled.installed, item.botId).toBe(true);
      expect(world.seams.launchctl(['print', `${world.seams.domain}/${installed.labels[0]}`]).status, item.botId).toBe(0);
    }
    expect(labels.size).toBe(10);

    // The drain job wakes on a file in the folder its document watches.
    const drainPlist = must(parsePlistXml(readFileSync(join(world.configHome, 'skilled-bots', 'jobs', `${labels.get('drain') as string}.plist`), 'utf8')));
    const inbox = (drainPlist.QueueDirectories as string[])[0] as string;
    mkdirSync(inbox, { recursive: true });
    writeFileSync(join(inbox, 'request.json'), '{}\n');

    // The loaded marker carries the real clock, so a run after the fake Monday nine has already passed that fire. Backdate it so the calendar job is owed the fake morning.
    writeFileSync(world.seamsMod.serveLoadedMarkerFile(world.configHome, labels.get('digest') as string), JSON.stringify({ loadedAt: '2026-12-28T07:00:00.000Z' }));

    const serve = await import('../lib/serve.js');
    const calls: SpawnCall[] = [];
    let serveNowMs = Date.parse('2026-12-28T08:00:00.000Z');
    const handle = serve.createServe({
      configHome: world.configHome, timeZone: 'UTC',
      now: () => serveNowMs, monotonicNow: () => serveNowMs,
      spawnJob: fakeSpawner(calls), pid: process.pid, pollIntervalMs: 1_000, stopGraceMs: 50,
    });
    expect(await handle.start()).toMatchObject({ ok: true });
    serveNowMs = Date.parse('2026-12-28T09:00:00.000Z');
    await handle.tick();
    expect(new Set(calls.map((call) => call.label))).toEqual(new Set(labels.values()));
    await handle.stop();

    for (const item of [...cases].reverse()) {
      expect(must(disableSchedule(world.input(item.botId, item.extra))).installed, item.botId).toBe(true);
    }
    for (const item of [...cases].reverse()) {
      const removed = must(uninstallSchedule(world.input(item.botId, item.extra)));
      expect(removed.removed, item.botId).toContain(labels.get(item.botId));
      expect(existsSync(join(world.configHome, 'skilled-bots', 'jobs', `${labels.get(item.botId) as string}.plist`)), item.botId).toBe(false);
    }
  }, 60_000);

  it('metered key: a key in the host settings file refuses the install without consent', async () => {
    const world = await serveInstallWorld();
    mkdirSync(dirname(world.hostEnvironmentFile), { recursive: true });
    writeFileSync(world.hostEnvironmentFile, 'OPENAI_API_KEY=value-never-read\n', { mode: 0o600 });
    const refused = installSchedule(world.input('digest'));
    expect(refused).toMatchObject({ ok: false, reason: 'metered-key-in-unit' });
    expect(!refused.ok && refused.detail).toContain('OPENAI_API_KEY');
    expect(!refused.ok && refused.detail).not.toContain('value-never-read');
    const jobsDir = join(world.configHome, 'skilled-bots', 'jobs');
    expect(existsSync(jobsDir) ? readdirSync(jobsDir).filter((name) => name.endsWith('.plist')) : []).toEqual([]);
    expect(must(installSchedule(world.input('digest', { metered: true }))).loaded).toBe(false);
  }, 60_000);

  it('without the setting nothing changes: Linux picks systemd and macOS picks launchd', () => {
    const previous = process.env.SKILLED_BOTS_SCHEDULER;
    try {
      delete process.env.SKILLED_BOTS_SCHEDULER;
      expect(defaultSeams('linux').domain).toBe('systemd-user');
      expect(defaultSeams('darwin').domain).toMatch(/^gui\//);
      process.env.SKILLED_BOTS_SCHEDULER = 'serve';
      expect(defaultSeams('linux').domain).toBe('serve');
      expect(defaultSeams('darwin').domain).toMatch(/^gui\//);
    } finally {
      if (previous === undefined) delete process.env.SKILLED_BOTS_SCHEDULER;
      else process.env.SKILLED_BOTS_SCHEDULER = previous;
    }
  });

  it('host check without systemd names no loginctl row and asks whether serve lives', async () => {
    let loginctlCalls = 0;
    const probes: HostProbes = {
      user: 'ada',
      stateRoot: '/home/ada/.local/state/skilled-bots',
      scheduler: 'serve',
      serveCheck: () => ({ ok: true, detail: 'bots host serve is running (pid 42, zone UTC)' }),
      loginctl: () => {
        loginctlCalls += 1;
        return { status: null, stdout: '', stderr: 'no loginctl in a container' };
      },
      mounts: () => '/dev/sda1 / ext4 rw 0 0\n',
      realPath: (path) => path,
      isContainer: () => false,
      sockets: () => '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n',
      ports: [[47800, 'the event intake']],
      unitEnvironment: () => null,
      meteredKeys: ['OPENAI_API_KEY'],
      meteredChosen: () => false,
    };
    const steps = hostCheckSteps(probes);
    expect(steps.map((step) => step.id)).toEqual(['host:serve', 'host:state-root', 'host:loopback']);
    const rows = [];
    for (const step of steps) rows.push(await step.check());
    expect(rows.map((row) => row.state)).toEqual(['done', 'done', 'done']);
    expect(JSON.stringify(rows)).not.toContain('loginctl');
    expect(loginctlCalls).toBe(0);
  });
});
