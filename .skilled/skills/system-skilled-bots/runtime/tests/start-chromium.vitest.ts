// ───────────────────────────────────────────────────────────────────
// MODULE: Chromium Start Script Tests
// ───────────────────────────────────────────────────────────────────
//
// The script under test sits one folder up from this file's parent in the
// browser folder of the runtime. Every case runs it with stand-in tools:
// a fake browser that records its arguments, fixture files for the policy
// and the network list and a stub for the sandbox probe. No real browser
// starts here. The one case that uses the real probe needs Linux and
// skips by name on other systems.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

const SCRIPT = join(dirname(new URL(import.meta.url).pathname), '..', 'browser', 'start-chromium.sh');

const LO_ONLY = [
  'Inter-|   Receive                                                |  Transmit',
  ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
  '    lo: 1000      10    0    0    0     0          0         0     1000      10    0    0    0     0       0          0',
  '',
].join('\n');

const LO_AND_ETH = [
  LO_ONLY.trimEnd(),
  '  eth0: 2000      20    0    0    0     0          0         0     2000      20    0    0    0     0       0          0',
  '',
].join('\n');

const LO_AND_DORMANT = [
  LO_ONLY.trimEnd(),
  '  tunl0:       0       0    0    0    0     0          0         0        0       0    0    0    0     0       0          0',
  '   sit0:       0       0    0    0    0     0          0         0        0       0    0    0    0     0       0          0',
  '',
].join('\n');

const LO_AND_BUSY_TUNNEL = [
  LO_ONLY.trimEnd(),
  '  tunl0:    5000      50    0    0    0     0          0         0     5000      50    0    0    0     0       0          0',
  '',
].join('\n');

const ROUTE_HEAD = 'Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT\n';

const POLICY = '{"URLBlocklist":["file://*","chrome://*"]}\n';

/** Writes a small executable stand-in and returns its path. */
function stub(dir: string, name: string, body: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
}

/**
 * Runs the start script with stand-ins for every check.
 * The options pick the fixture and stub outcome of one case.
 */
function runStart(options: {
  args?: string[];
  netDev?: string;
  routes?: Partial<Record<'route' | 'ipv6_route' | 'if_inet6', string>>;
  installedPolicy?: string | null;
  shippedPolicy?: string | null;
  browser?: string;
  probeBody?: string;
  browserOnPath?: boolean;
  /** Files of the network fixture to leave out. */
  withoutNet?: 'net-dev.txt' | 'route';
  /** Run a copy in a repository layout that holds the policy at its own place. */
  policyFromLayout?: boolean;
}): { status: number | null; stderr: string; browserArgs: string[] } {
  const dir = tempDir('start-chromium-');
  const recorder = join(dir, 'browser-args.txt');
  const browserBody = `printf '%s\\n' "$@" > ${JSON.stringify(recorder)}`;
  const fakeBrowser = stub(dir, 'fake-chromium', browserBody);
  const fakePathBrowser = stub(dir, 'chromium', browserBody);
  const probe = stub(dir, 'probe-stub', options.probeBody ?? 'exit 0');

  const netDev = join(dir, 'net-dev.txt');
  writeFileSync(netDev, options.netDev ?? LO_ONLY);

  for (const [name, text] of Object.entries({ route: ROUTE_HEAD, ...options.routes })) writeFileSync(join(dir, name), text);

  if (options.withoutNet !== undefined) rmSync(join(dir, options.withoutNet));

  let script = SCRIPT;
  if (options.policyFromLayout === true) {
    script = join(dir, 'skill', 'runtime', 'browser', 'start-chromium.sh');
    mkdirSync(dirname(script), { recursive: true });
    mkdirSync(join(dir, 'skill', 'docker'));
    copyFileSync(SCRIPT, script);
    writeFileSync(join(dir, 'skill', 'docker', 'chromium-policy.json'), options.shippedPolicy ?? POLICY);
  }

  const shipped = join(dir, 'shipped.json');
  if (options.shippedPolicy !== null) writeFileSync(shipped, options.shippedPolicy ?? POLICY);

  const installed = join(dir, 'installed.json');
  if (options.installedPolicy !== null) {
    writeFileSync(installed, options.installedPolicy ?? POLICY);
  }

  const env: NodeJS.ProcessEnv = {
    PATH: options.browserOnPath === true ? `${dir}:${process.env.PATH ?? ''}` : (process.env.PATH ?? ''),
    BOTS_CHROMIUM_NET_DEV: netDev,
    BOTS_CHROMIUM_NET_DIR: dir,
    BOTS_CHROMIUM_POLICY_INSTALLED: installed,
    BOTS_CHROMIUM_POLICY_SHIPPED: shipped,
    BOTS_CHROMIUM_SANDBOX_PROBE: probe,
  };
  if (options.policyFromLayout === true) delete env.BOTS_CHROMIUM_POLICY_SHIPPED;
  if (options.browserOnPath !== true) env.BOTS_CHROMIUM = options.browser ?? fakeBrowser;
  else if (options.browser !== undefined) env.BOTS_CHROMIUM = options.browser;

  const result = spawnSync('/bin/bash', [script, ...(options.args ?? [])], {
    env,
    encoding: 'utf8',
    timeout: 30_000,
  });

  const browserArgs = existsSync(recorder)
    ? readFileSync(recorder, 'utf8').split('\n').filter((line) => line !== '')
    : [];
  return { status: result.status, stderr: result.stderr ?? '', browserArgs };
}

afterEach(() => {
  cleanupTemp();
});

describe('start-chromium.sh', () => {
  it('drops the sandbox switches by name and keeps every other argument in order', () => {
    const run = runStart({
      args: [
        '--no-sandbox',
        '--remote-debugging-port=0',
        '--disable-setuid-sandbox',
        '--proxy-server=http://127.0.0.1:3128',
        '--no-sandbox=1',
        '--user-data-dir=/tmp/profile',
        '--headed',
        'https://example.com/',
      ],
    });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual([
      '--headless=new',
      '--remote-debugging-port=0',
      '--proxy-server=http://127.0.0.1:3128',
      '--user-data-dir=/tmp/profile',
      'https://example.com/',
    ]);
  });

  it('drops every switch that weakens the sandbox, with one dash too', () => {
    const run = runStart({
      args: [
        '-no-sandbox',
        '--disable-namespace-sandbox',
        '--disable-seccomp-filter-sandbox',
        '--disable-gpu-sandbox',
        '--no-zygote',
        '--single-process',
        '-in-process-gpu',
        '--no-sandbox-and-elevated-is-another-switch',
      ],
    });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual(['--headless=new', '--no-sandbox-and-elevated-is-another-switch']);
  });

  it('replaces the headless switch of the caller', () => {
    const run = runStart({ args: ['--headless=old', '--no-sandbox'] });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual(['--headless=new']);
  });

  it('uses the chromium found on PATH when BOTS_CHROMIUM is not set', () => {
    const run = runStart({ args: ['--no-sandbox'], browserOnPath: true });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual(['--headless=new']);
  });

  it('exits 4 when the network list holds an interface besides lo', () => {
    const run = runStart({ netDev: LO_AND_ETH });
    expect(run.status).toBe(4);
    expect(run.stderr).toMatch(/^start-chromium: /);
    expect(run.browserArgs).toEqual([]);
  });

  it('ignores dormant tunnel devices at zero counters in a fresh network space', () => {
    const run = runStart({ netDev: LO_AND_DORMANT });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual(['--headless=new']);
  });

  it('exits 4 when a dormant tunnel device carries traffic', () => {
    const run = runStart({ netDev: LO_AND_BUSY_TUNNEL });
    expect(run.status).toBe(4);
    expect(run.stderr).toMatch(/^start-chromium: .*tunl0/);
    expect(run.browserArgs).toEqual([]);
  });

  it.each([
    ['an IPv4 route', { route: `${ROUTE_HEAD}tunl0\t00000000\t00000000\t0001\t0\t0\t0\t00000000\t0\t0\t0\n` }],
    ['an IPv6 route', { ipv6_route: `${'0'.repeat(32)} 00 ${'0'.repeat(32)} 00 ${'0'.repeat(32)} 00000400 00000001 00000000 00000001     sit0\n` }],
    ['an address', { if_inet6: 'fe800000000000000000000000000001 05 40 20 80     sit0\n' }],
  ])('exits 4 when a tunnel device without traffic has %s', (_name, routes) => {
    const run = runStart({ netDev: LO_AND_DORMANT, routes });
    expect(run.status).toBe(4);
    expect(run.stderr).toMatch(/^start-chromium: network interface (tunl0|sit0) /);
    expect(run.browserArgs).toEqual([]);
  });

  it.each(['net-dev.txt', 'route'] as const)('exits 4 when the network file %s cannot be read', (withoutNet) => {
    const run = runStart({ withoutNet });
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('cannot read');
    expect(run.browserArgs).toEqual([]);
  });

  it('finds a browser that is named without a path', () => {
    const run = runStart({ browserOnPath: true, browser: 'fake-chromium' });
    expect(run.status).toBe(0);
    expect(run.browserArgs).toEqual(['--headless=new']);
  });

  it('compares with the policy of its own checkout when no other one is named', () => {
    expect(runStart({ policyFromLayout: true }).status).toBe(0);
    expect(runStart({ policyFromLayout: true, shippedPolicy: '{}\n' }).status).toBe(5);
  });

  it('exits 4 when lo is missing from the network list', () => {
    const run = runStart({ netDev: LO_ONLY.split('\n').slice(0, 2).join('\n') });
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('lo is missing');
  });

  it('exits 5 when the shipped policy is missing', () => {
    const run = runStart({ shippedPolicy: null });
    expect(run.status).toBe(5);
    expect(run.stderr).toContain('shipped policy missing');
  });

  it('exits 1 when the named browser does not exist', () => {
    const run = runStart({ browser: 'no-such-browser-here' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('not executable');
  });

  it('exits 5 when the installed policy is missing', () => {
    const run = runStart({ installedPolicy: null });
    expect(run.status).toBe(5);
    expect(run.stderr).toMatch(/^start-chromium: /);
    expect(run.browserArgs).toEqual([]);
  });

  it('exits 5 when the installed policy differs from the shipped one', () => {
    const run = runStart({ installedPolicy: '{"URLBlocklist":[]}\n' });
    expect(run.status).toBe(5);
    expect(run.stderr).toMatch(/^start-chromium: /);
    expect(run.browserArgs).toEqual([]);
  });

  it('exits 3 when the sandbox probe fails', () => {
    const run = runStart({ probeBody: 'printf "probe broke\\n" >&2\nexit 1' });
    expect(run.status).toBe(3);
    expect(run.stderr).toMatch(/^start-chromium: /);
    expect(run.stderr).toContain('probe broke');
    expect(run.browserArgs).toEqual([]);
  });

  // Ubuntu forbids user spaces to a normal user by default, and there the script rightly refuses. The case
  // needs a host that allows them, and the job of the design pictures is one that lets no case skip.
  const allowsUserSpace = process.platform === 'linux' && spawnSync('unshare', ['-Ur', 'true']).status === 0;
  it.skipIf(!allowsUserSpace)(
    'on Linux with user spaces the real sandbox probe runs in a user space and lets the browser start',
    () => {
      const dir = tempDir('start-chromium-real-');
      const recorder = join(dir, 'browser-args.txt');
      const fakeBrowser = stub(dir, 'fake-chromium', `printf '%s\\n' "$@" > ${JSON.stringify(recorder)}`);
      const shipped = join(dir, 'shipped.json');
      writeFileSync(shipped, POLICY);
      const installed = join(dir, 'installed.json');
      writeFileSync(installed, POLICY);
      const netDev = join(dir, 'net-dev.txt');
      writeFileSync(netDev, LO_ONLY);
      const env: NodeJS.ProcessEnv = {
        // The path of a normal user on Debian, which leaves out the folder of chroot.
        PATH: '/usr/local/bin:/usr/bin:/bin',
        BOTS_CHROMIUM: fakeBrowser,
        BOTS_CHROMIUM_NET_DEV: netDev,
        BOTS_CHROMIUM_POLICY_INSTALLED: installed,
        BOTS_CHROMIUM_POLICY_SHIPPED: shipped,
      };
      delete env.BOTS_CHROMIUM_SANDBOX_PROBE;
      const result = spawnSync('/bin/bash', [SCRIPT, '--no-sandbox'], {
        env,
        encoding: 'utf8',
        timeout: 60_000,
      });
      expect(result.status).toBe(0);
      expect(readFileSync(recorder, 'utf8').trim()).toBe('--headless=new');
    },
  );
});
