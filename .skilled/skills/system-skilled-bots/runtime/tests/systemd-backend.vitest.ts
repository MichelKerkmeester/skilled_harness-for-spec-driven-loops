// ───────────────────────────────────────────────────────────────────
// MODULE: systemd User Timer Backend Tests
// ───────────────────────────────────────────────────────────────────
//
// On Linux the installer's one seam answers through systemd user units in
// place of launchd. These tests render the units into golden files and drive
// the whole install, enable, disable and uninstall transaction through a fake
// systemctl, so nothing here ever installs a unit on the host that runs it.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { translateCron } from '../lib/cron-translator.js';
import { defaultSeams, disableSchedule, enableSchedule, INTAKE_TUNNEL_ID, INTAKE_TUNNEL_NAME, installSchedule, uninstallSchedule } from '../lib/installer.js';
import { renderBotPlist, renderDrainPlist, renderGatewayPlist, renderListenPlist, renderTunnelPlist } from '../lib/plist-render.js';
import { parsePlistXml, renderSystemdUnits, systemdOnCalendar } from '../lib/systemd-render.js';
import { systemdSeams } from '../lib/systemd-seams.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

import type { CommandResult, InstallerSeams, InstallInput } from '../lib/installer.js';

afterEach(cleanupTemp);

const GOLDEN = resolve(import.meta.dirname, 'fixtures', 'systemd');
const IDENTITY = 'acme/tool';
const LABEL = 'com.skilled.bots.acme-tool.digest.0';

/** Fixed paths, so a golden file never holds a temp folder name. */
const FIXED = {
  interpreter: '/usr/bin/node',
  runnerPath: '/home/ada/skilled/.skilled/bin/bots.cjs',
  checkoutRoot: '/home/ada/repo',
  skilledTree: '/home/ada/skilled',
  logPath: '/home/ada/.local/state/skilled-bots/acme-tool/logs/job.log',
  stateHome: '/home/ada/.local/state',
  pinned: { stateRoot: '/home/ada/.local/state/skilled-bots', identity: IDENTITY, operator: 'ada', fullAccess: false },
};

function must<T>(result: { ok: true; value: T } | { ok: false; reason: string; detail?: string }): T {
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function golden(name: string): string {
  return readFileSync(join(GOLDEN, name), 'utf8');
}

describe('systemd unit rendering', () => {
  it('renders a calendar bot job as a oneshot service and a persistent timer, byte for byte', () => {
    const plist = must(renderBotPlist({
      ...FIXED,
      label: LABEL,
      botId: 'digest',
      scheduleIndex: 0,
      translation: { kind: 'calendar', entries: [{ Weekday: 1, Hour: 9, Minute: 0 }, { Weekday: 5, Hour: 9, Minute: 30 }] },
    }));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.service).toBe(golden('bot.service'));
    expect(units.timer).toBe(golden('bot.timer'));
    expect(units.path).toBeNull();
    expect(units.trigger).toBe(`${LABEL}.timer`);
    // A missed fire is caught up on the next boot, the property launchd lacks.
    expect(units.timer).toContain('Persistent=true');
  });

  it('renders an interval bot job with an active-time timer', () => {
    const plist = must(renderBotPlist({ ...FIXED, label: LABEL, botId: 'digest', scheduleIndex: 0, translation: { kind: 'interval', startInterval: 900 } }));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.timer).toBe(golden('interval.timer'));
  });

  it('renders the drain job as a path unit on the inbox with the throttle held by the service', () => {
    const plist = must(renderDrainPlist({ ...FIXED, label: 'com.skilled.bots.acme-tool.drain', inboxPath: '/home/ada/.local/state/skilled-bots/acme-tool/requests/inbox', throttleSeconds: 60 }));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.service).toBe(golden('drain.service'));
    expect(units.path).toBe(golden('drain.path'));
    expect(units.timer).toBeNull();
    expect(units.trigger).toBe('com.skilled.bots.acme-tool.drain.path');
  });

  it('renders a kept-alive listener as a service restarted on failure only, with no timer', () => {
    const plist = must(renderListenPlist({ ...FIXED, label: 'com.skilled.bots.acme-tool.listen-telegram', channel: 'telegram', throttleSeconds: 60 }));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.service).toBe(golden('listen.service'));
    expect(units.service).toContain('Restart=on-failure\n');
    expect(units.service).not.toContain('Restart=always');
    expect(units.timer).toBeNull();
    expect(units.trigger).toBe('com.skilled.bots.acme-tool.listen-telegram.service');
  });

  it('renders the credential gateway job as a launchd job and a service restarted after any exit, byte for byte', () => {
    const plist = must(renderGatewayPlist({ ...FIXED, label: 'com.skilled.bots.acme-tool.gateway', throttleSeconds: 60 }));
    expect(plist).toBe(golden('gateway.plist'));
    const units = must(renderSystemdUnits(must(parsePlistXml(plist))));
    expect(units.service).toBe(golden('gateway.service'));
    // A gateway that is down refuses every routed run, so systemd starts it again after any exit.
    expect(units.service).toContain('Restart=always\n');
    expect(units.timer).toBeNull();
    expect(units.path).toBeNull();
    expect(units.trigger).toBe('com.skilled.bots.acme-tool.gateway.service');
    // The job names the vault, never a key.
    expect(plist).not.toMatch(/api-key|API_KEY|AUTH_TOKEN/);
  });

  it('renders the intake tunnel as a service restarted after any exit that runs the named tunnel to the intake port, byte for byte', () => {
    const input = {
      label: 'com.skilled.bots.acme-tool.tunnel-intake',
      toolPath: '/usr/bin/cloudflared',
      checkoutRoot: FIXED.checkoutRoot,
      logPath: FIXED.logPath,
      throttleSeconds: 60,
      stateHome: FIXED.stateHome,
      pinned: FIXED.pinned,
      tunnel: { kind: 'named' as const, name: INTAKE_TUNNEL_NAME },
      originPort: 47800,
    };
    const units = must(renderSystemdUnits(must(parsePlistXml(must(renderTunnelPlist(input))))));
    expect(units.service).toBe(golden('tunnel-intake.service'));
    expect(units.service).toContain('ExecStart="/usr/bin/cloudflared" "tunnel" "--url" "http://127.0.0.1:47800" "run" "skilled-bots-intake"\n');
    expect(units.service).toContain('Restart=always\n');
    expect(units.service).not.toContain('--token');
    expect(units.timer).toBeNull();
    expect(units.trigger).toBe('com.skilled.bots.acme-tool.tunnel-intake.service');
    // The port reaches the argument vector, so a privileged or broken one is refused before any unit is written.
    expect(renderTunnelPlist({ ...input, originPort: 80 })).toEqual({ ok: false, reason: 'tunnel-origin-invalid' });
    expect(renderTunnelPlist({ ...input, originPort: 47800.5 })).toEqual({ ok: false, reason: 'tunnel-origin-invalid' });
  });

  it('keeps a job kept alive after any exit on Restart=always and refuses a KeepAlive shape it has no unit form for', () => {
    const job = must(parsePlistXml(must(renderListenPlist({ ...FIXED, label: 'com.skilled.bots.acme-tool.listen-telegram', channel: 'telegram', throttleSeconds: 60 }))));
    expect(must(renderSystemdUnits({ ...job, KeepAlive: true })).service).toContain('Restart=always\n');
    expect(renderSystemdUnits({ ...job, KeepAlive: { NetworkState: true } })).toEqual({ ok: false, reason: 'systemd-job-invalid', detail: 'KeepAlive' });
  });

  it('maps every launchd calendar key, with Sunday as 0 or 7 and an absent key as every value', () => {
    expect(systemdOnCalendar({ Minute: 5 })).toEqual(['*-*-* *:05:00']);
    expect(systemdOnCalendar({ Weekday: 0, Hour: 7, Minute: 0 })).toEqual(['Sun *-*-* 07:00:00']);
    expect(systemdOnCalendar({ Weekday: 7, Hour: 7, Minute: 0 })).toEqual(['Sun *-*-* 07:00:00']);
    expect(systemdOnCalendar({ Month: 12, Day: 24, Hour: 18, Minute: 30 })).toEqual(['*-12-24 18:30:00']);
  });

  // cron and launchd fire when either day field matches once both are restricted, and one
  // OnCalendar line with both would need both, so each such entry becomes two lines.
  it('fires on either day field when a cron schedule restricts both, as cron and launchd do', () => {
    const calendars = (expression: string): string[] => {
      const translated = must(translateCron(expression));
      if (translated.kind !== 'calendar') throw new Error(`not a calendar: ${expression}`);
      const plist = must(renderBotPlist({ ...FIXED, label: LABEL, botId: 'digest', scheduleIndex: 0, translation: translated }));
      const timer = must(renderSystemdUnits(must(parsePlistXml(plist)))).timer ?? '';
      return timer.split('\n').filter((line) => line.startsWith('OnCalendar=')).map((line) => line.slice('OnCalendar='.length));
    };
    expect(calendars('0 9 1 * 1')).toEqual(['Mon *-*-* 09:00:00', '*-*-01 09:00:00']);
    const both = must(translateCron('0 9 1 * 1'));
    if (both.kind !== 'calendar') throw new Error('not a calendar');
    const bothPlist = must(renderBotPlist({ ...FIXED, label: LABEL, botId: 'digest', scheduleIndex: 0, translation: both }));
    expect(must(renderSystemdUnits(must(parsePlistXml(bothPlist)))).timer).toBe(golden('both-days.timer'));
    expect(calendars('0 0 13 * 5')).toEqual(['Fri *-*-* 00:00:00', '*-*-13 00:00:00']);
    expect(calendars('30 6 1,15 * 1')).toEqual(['Mon *-*-* 06:30:00', '*-*-01 06:30:00', '*-*-15 06:30:00']);
    expect(calendars('0 9 1 6 1')).toEqual(['Mon *-06-* 09:00:00', '*-06-01 09:00:00']);
    expect(calendars('0 9 * * 1')).toEqual(['Mon *-*-* 09:00:00']);
    expect(calendars('0 9 1 * *')).toEqual(['*-*-01 09:00:00']);
  });

  it('keeps Persistent=true for a calendar timer only, since systemd ignores it on an interval timer', () => {
    const plist = must(renderBotPlist({ ...FIXED, label: LABEL, botId: 'digest', scheduleIndex: 0, translation: { kind: 'interval', startInterval: 900 } }));
    expect(must(renderSystemdUnits(must(parsePlistXml(plist)))).timer).not.toContain('Persistent=');
    expect(golden('bot.timer')).toContain('Persistent=true');
  });

  it('refuses a control character in any value it would write into a unit', () => {
    const base = { Label: LABEL, ProgramArguments: ['/usr/bin/node', 'run'], StartInterval: 60 };
    expect(renderSystemdUnits({ ...base, WorkingDirectory: '/home/ada/repo\n[Service]' })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'WorkingDirectory' });
    expect(renderSystemdUnits({ ...base, ProgramArguments: ['/usr/bin/node', 'x\nExecStartPre=/bin/evil'] })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'ProgramArguments' });
    expect(renderSystemdUnits({ ...base, EnvironmentVariables: { HOME: '/home/ada\r' } })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'EnvironmentVariables' });
    expect(renderSystemdUnits({ ...base, StandardOutPath: '/tmp/log\u0000' })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'StandardOutPath' });
    expect(renderSystemdUnits({ ...base, StandardErrorPath: '/tmp/log\u007f' })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'StandardErrorPath' });
    expect(renderSystemdUnits({ Label: LABEL, ProgramArguments: ['/bin/true'], QueueDirectories: ['/home/ada/inbox\tx'] })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'QueueDirectories' });
    expect(renderSystemdUnits({ ...base, WorkingDirectory: '/home/ada/plain repo' }).ok).toBe(true);
  });

  it('quotes an argument and a value systemd would otherwise split or expand', () => {
    const plist = must(renderBotPlist({ ...FIXED, checkoutRoot: '/home/ada/my repo/100%', label: LABEL, botId: 'digest', scheduleIndex: 0, translation: { kind: 'interval', startInterval: 60 } }));
    const service = must(renderSystemdUnits(must(parsePlistXml(plist)))).service;
    expect(service).toContain('WorkingDirectory=/home/ada/my repo/100%%');
    expect(service).toContain('"/home/ada/my repo/100%%"');
  });

  it('refuses a job document it cannot express', () => {
    expect(renderSystemdUnits({ Label: LABEL })).toMatchObject({ ok: false, reason: 'systemd-job-invalid' });
    expect(renderSystemdUnits({ Label: 'bad label/../x', ProgramArguments: ['/bin/true'] })).toMatchObject({ ok: false, reason: 'systemd-job-invalid', detail: 'Label' });
    expect(parsePlistXml('<plist><dict><key>x</key></dict></plist>')).toMatchObject({ ok: false, reason: 'plist-unreadable' });
  });

  it.skipIf(process.platform !== 'darwin')('reads a rendered job file exactly as plutil does', () => {
    const plist = must(renderDrainPlist({ ...FIXED, label: 'com.skilled.bots.acme-tool.drain', inboxPath: '/home/ada/inbox', throttleSeconds: 60 }));
    const file = join(tempDir('bots-plist-'), 'job.plist');
    writeFileSync(file, plist);
    const run = spawnSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' });
    expect(must(parsePlistXml(plist))).toEqual(JSON.parse(run.stdout));
  });
});

/** A systemctl that records each call and keeps the enabled triggers in memory. It never reaches a real systemd. */
class FakeSystemctl {
  calls: string[][] = [];
  enabled = new Set<string>();
  /** What the user manager's environment holds, one NAME=value per line, or null when the read fails. */
  environment: string | null = 'HOME=/home/bots\nPATH=/usr/bin:/bin\n';
  run = (args: string[]): CommandResult => {
    this.calls.push(args);
    const [verb = '', ...rest] = args;
    const unit = rest.filter((arg) => !arg.startsWith('-')).at(-1) ?? '';
    switch (verb) {
      case 'daemon-reload':
        return { status: 0, stdout: '', stderr: '' };
      case 'enable':
        this.enabled.add(unit);
        return { status: 0, stdout: '', stderr: '' };
      case 'disable':
        this.enabled.delete(unit);
        return { status: 0, stdout: '', stderr: '' };
      case 'is-enabled':
        return this.enabled.has(unit) ? { status: 0, stdout: 'enabled\n', stderr: '' } : { status: 1, stdout: 'disabled\n', stderr: '' };
      case 'show':
        return { status: 0, stdout: 'ActiveState=inactive\nExecMainStartTimestampMonotonic=0\nExecMainStatus=0\n', stderr: '' };
      case 'show-environment':
        return this.environment === null ? { status: 1, stdout: '', stderr: 'Failed to connect to bus' } : { status: 0, stdout: this.environment, stderr: '' };
      default:
        return { status: 64, stdout: '', stderr: `unknown verb ${verb}` };
    }
  };
}

function linuxWorld() {
  const checkoutRoot = tempRepo();
  writeConfig(checkoutRoot, { identity: IDENTITY });
  mkdirSync(join(checkoutRoot, 'bots', 'digest'), { recursive: true });
  writeFileSync(join(checkoutRoot, 'bots', 'digest', 'BOT.md'), ['---', 'id: digest', 'trigger: {kind: cron, expression: "0 9 * * 1"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Count the open notes.', ''].join('\n'));
  mkdirSync(join(checkoutRoot, '.skilled', 'bin'), { recursive: true });
  writeFileSync(join(checkoutRoot, '.skilled', 'bin', 'bots.cjs'), '// stand-in runner\n');
  const tsx = join(checkoutRoot, '.skilled', 'skills', 'system-skilled-bots', 'runtime', 'node_modules', 'tsx');
  mkdirSync(tsx, { recursive: true });
  writeFileSync(join(tsx, 'package.json'), '{}');
  const home = tempDir('bots-linux-home-');
  const systemctl = new FakeSystemctl();
  const seams: InstallerSeams = {
    ...systemdSeams({ accountHome: home, configHome: join(home, '.config'), systemctl: systemctl.run }),
    checker: () => ({ exitCode: 0, lines: ['PASS: stub: checker stubbed'] }),
  };
  const env = isolatedEnv(tempDir('bots-state-'));
  const input = (extra: Partial<InstallInput> = {}): InstallInput => ({ checkoutRoot, skilledTree: tempSkilledTree(true), botId: 'digest', env, seams, ...extra });
  return { home, systemctl, seams, input, unitDir: join(home, '.config', 'systemd', 'user') };
}

describe('the installer through systemd seams', () => {
  it('holds a first install, enables it with one typed verb, disables it and removes it, all through systemctl --user', () => {
    const world = linuxWorld();
    const installed = must(installSchedule(world.input()));
    expect(installed.hold).toBe('first-install');
    expect(installed.loaded).toBe(false);
    expect(installed.steps.map((step) => step.step)).toEqual(['render', 'lint', 'disable', 'bootout', 'move', 'bootstrap', 'print', 'read-back']);
    const label = installed.labels[0] as string;
    // A held label reaches systemd not at all, as launchd loads nothing for a disabled label.
    expect(existsSync(world.unitDir) ? readdirSync(world.unitDir) : []).toEqual([]);
    expect(world.systemctl.calls.filter((call) => call[0] === 'enable')).toEqual([]);
    // The job document stays beside the units, never under a macOS folder.
    expect(installed.plistPaths[0]).toBe(join(world.home, '.config', 'skilled-bots', 'jobs', `${label}.plist`));

    const enabled = must(enableSchedule(world.input()));
    expect(enabled.installed).toBe(true);
    expect(enabled.steps.map((step) => step.step)).toContain('bootstrap');
    expect(readdirSync(world.unitDir).sort()).toEqual([`${label}.service`, `${label}.timer`]);
    expect(readFileSync(join(world.unitDir, `${label}.timer`), 'utf8')).toContain('OnCalendar=Mon *-*-* 09:00:00');
    expect([...world.systemctl.enabled]).toEqual([`${label}.timer`]);
    expect(world.systemctl.calls).toContainEqual(['enable', '--now', `${label}.timer`]);

    must(disableSchedule(world.input()));
    expect(world.systemctl.enabled.size).toBe(0);
    expect(readdirSync(world.unitDir)).toEqual([]);

    must(uninstallSchedule(world.input()));
    expect(existsSync(join(world.unitDir, `${label}.timer`))).toBe(false);
    expect(existsSync(installed.plistPaths[0] as string)).toBe(false);
    // Every systemctl call is a user-manager call, so no step ever needs root.
    expect(world.systemctl.calls.every((call) => ['daemon-reload', 'enable', 'disable', 'is-enabled', 'show', 'show-environment'].includes(call[0] as string))).toBe(true);
  });

  it('refuses a job the user manager would start with a metered key, and installs it under --metered', () => {
    const world = linuxWorld();
    world.systemctl.environment = 'HOME=/home/bots\nOPENAI_API_KEY=value-never-read\n';
    const refused = installSchedule(world.input());
    expect(refused).toMatchObject({ ok: false, reason: 'metered-key-in-unit' });
    expect(!refused.ok && refused.detail).toContain('OPENAI_API_KEY');
    expect(!refused.ok && refused.detail).not.toContain('value-never-read');
    // Refused before the move, so neither a job document nor a unit was written.
    expect(existsSync(world.unitDir) ? readdirSync(world.unitDir) : []).toEqual([]);
    const jobs = join(world.home, '.config', 'skilled-bots', 'jobs');
    expect(existsSync(jobs) ? readdirSync(jobs).filter((name) => name.endsWith('.plist')) : []).toEqual([]);

    const installed = must(installSchedule(world.input({ metered: true })));
    expect(existsSync(installed.plistPaths[0] as string)).toBe(true);
  });

  it('installs the gateway job as a kept-alive user service, even where the user manager holds a metered key', () => {
    const world = linuxWorld();
    // The gateway runs no executor and reads its keys from the vault, so a key in the manager's environment refuses nothing.
    world.systemctl.environment = 'HOME=/home/bots\nOPENAI_API_KEY=value-never-read\n';
    const installed = must(installSchedule(world.input({ botId: 'gateway' })));
    const label = installed.labels[0] as string;
    expect(label).toBe('com.skilled.bots.acme_2ftool.gateway');
    must(enableSchedule(world.input({ botId: 'gateway' })));
    expect(readdirSync(world.unitDir)).toEqual([`${label}.service`]);
    const unit = readFileSync(join(world.unitDir, `${label}.service`), 'utf8');
    expect(unit).toContain('"gateway" "serve" "--repo"');
    expect(unit).toContain('Restart=always');
    expect(unit).not.toContain('value-never-read');
    expect([...world.systemctl.enabled]).toEqual([`${label}.service`]);
  });

  it('installs tunnel:intake through systemctl --user, sending to the port its install names', () => {
    const world = linuxWorld();
    const tool = join(tempDir('bots-tool-'), 'cloudflared');
    writeFileSync(tool, '#!/bin/sh\nexit 0\n');
    chmodSync(tool, 0o755);
    const installed = must(installSchedule(world.input({ botId: INTAKE_TUNNEL_ID, toolPath: tool, port: 48123 })));
    const label = installed.labels[0] as string;
    expect(label.endsWith('.tunnel-intake')).toBe(true);
    must(enableSchedule(world.input({ botId: INTAKE_TUNNEL_ID })));
    expect(readdirSync(world.unitDir)).toEqual([`${label}.service`]);
    const unit = readFileSync(join(world.unitDir, `${label}.service`), 'utf8');
    expect(unit).toContain(`ExecStart="${tool}" "tunnel" "--url" "http://127.0.0.1:48123" "run" "skilled-bots-intake"\n`);
    expect([...world.systemctl.enabled]).toEqual([`${label}.service`]);
  });

  it('refuses scheduler-env-unreadable when the user manager environment cannot be read', () => {
    const world = linuxWorld();
    world.systemctl.environment = null;
    expect(installSchedule(world.input())).toMatchObject({ ok: false, reason: 'scheduler-env-unreadable' });
    expect(existsSync(world.unitDir) ? readdirSync(world.unitDir) : []).toEqual([]);
  });

  it('picks systemd on Linux and launchd on macOS, and builds the Linux seams without calling systemctl', () => {
    const linux = defaultSeams('linux');
    expect(linux.agentsDir.endsWith(join('.config', 'skilled-bots', 'jobs'))).toBe(true);
    expect(linux.domain).toBe('systemd-user');
    const mac = defaultSeams('darwin');
    expect(mac.agentsDir.endsWith(join('Library', 'LaunchAgents'))).toBe(true);
  });
});
