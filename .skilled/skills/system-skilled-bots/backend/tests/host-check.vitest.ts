// ───────────────────────────────────────────────────────────────────
// MODULE: Host Check Tests
// ───────────────────────────────────────────────────────────────────
//
// An always-on Linux host needs linger, a state root on its own disk, bots
// ports on loopback only and no unchosen metered key in the unit
// environment. Every read here is a fake: no loginctl, mount table, socket
// table or user manager of the machine running the tests is touched.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { checkFirstRun, firstRunSteps } from '../lib/first-run-setup.js';
import { checkExit, checkSteps, filesystemOf, HOST_STEP_IDS, hostCheckSteps, lingerOf, listeningSockets, SERVE_HOST_STEP_IDS } from '../lib/setup-steps.js';
import { installFile } from '../lib/state-root.js';
import { cleanupTemp, tempDir, tempRepo } from './support.js';

import type { FirstRunOptions } from '../lib/first-run-setup.js';
import type { HostProbes } from '../lib/setup-steps.js';

afterEach(cleanupTemp);

const IDENTITY = 'acme/tool';

/** The socket table header the kernel prints before its rows. */
const TCP_HEADER = '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode';

/** One listening row of /proc/net/tcp or /proc/net/tcp6. */
function listenRow(address: string, port: number): string {
  return `   0: ${address}:${port.toString(16).toUpperCase().padStart(4, '0')} 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 12345 1`;
}

/** 127.0.0.1, 0.0.0.0 and ::1 as the kernel prints them on a little-endian host. */
const V4_LOOPBACK = '0100007F';
const V4_ANY = '00000000';
const V6_LOOPBACK = '00000000000000000000000001000000';

/** A host that passes every item: linger on, ext4 under the state root, loopback binds and a clean unit environment. */
function readyHost(overrides: Partial<HostProbes> = {}): { probes: HostProbes; loginctlCalls: string[][] } {
  const loginctlCalls: string[][] = [];
  const probes: HostProbes = {
    user: 'ada',
    stateRoot: '/home/ada/.local/state/system-skilled-bots',
    loginctl: (args) => {
      loginctlCalls.push(args);
      return { status: 0, stdout: 'Linger=yes\n', stderr: '' };
    },
    mounts: () => 'sysfs /sys sysfs rw 0 0\n/dev/sda1 / ext4 rw,relatime 0 0\ntmpfs /run tmpfs rw 0 0\n',
    realPath: (path) => path,
    isContainer: () => false,
    sockets: () => [TCP_HEADER, listenRow(V4_LOOPBACK, 47800), listenRow(V4_ANY, 22), TCP_HEADER, listenRow(V6_LOOPBACK, 8787)].join('\n'),
    ports: [[8787, 'the WhatsApp listener'], [47800, 'the event intake']],
    unitEnvironment: () => ({ HOME: '/home/ada', PATH: '/usr/bin:/bin' }),
    meteredKeys: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'],
    meteredChosen: () => false,
    ...overrides,
  };
  return { probes, loginctlCalls };
}

async function rowsOf(probes: HostProbes) {
  const checked = await checkSteps({ stateRoot: tempDir('bots-state-'), identity: IDENTITY, scope: 'host', steps: hostCheckSteps(probes) });
  if (!checked.ok) throw new Error(checked.reason);
  return checked.value;
}

describe('the host check group', () => {
  it('passes every item on a ready host and exits 0', async () => {
    const { probes, loginctlCalls } = readyHost();
    const started = Date.now();
    const rows = await rowsOf(probes);
    expect(rows.map((row) => row.id)).toEqual([...HOST_STEP_IDS]);
    expect(rows.map((row) => row.state)).toEqual(['done', 'done', 'done', 'done']);
    expect(rows.map((row) => row.detail)).toEqual([
      'Linger=yes',
      'ext4 at /',
      'no bots port listens outside loopback (8787, 47800)',
      'no metered key',
    ]);
    expect(rows.every((row) => row.commands.length === 0)).toBe(true);
    expect(checkExit(rows)).toBe(0);
    expect(loginctlCalls[0]).toEqual(['show-user', 'ada', '--property=Linger']);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it('fails each item on its own with the command that fixes it, and any failure exits 1', async () => {
    const cases: Array<{ id: string; overrides: Partial<HostProbes>; detail: string; fix: string; commands?: string[] }> = [
      {
        id: 'host:linger',
        overrides: { loginctl: () => ({ status: 0, stdout: 'Linger=no\n', stderr: '' }) },
        detail: "Linger=no; fix: sudo loginctl enable-linger 'ada'",
        fix: "sudo loginctl enable-linger 'ada'",
      },
      {
        id: 'host:state-root',
        overrides: { mounts: () => '/dev/sda1 / ext4 rw 0 0\nnas:/export /home/ada/.local/state nfs4 rw 0 0\n' },
        detail: '/home/ada/.local/state/system-skilled-bots is on nfs4 at /home/ada/.local/state',
        fix: 'set "stateRoot" in bots/config.json to a folder on the host\'s own disk, which no verb writes for you',
        // No verb writes the setting, so the plan must offer no line for this row.
        commands: [],
      },
      {
        id: 'host:loopback',
        overrides: { sockets: () => [TCP_HEADER, listenRow(V4_ANY, 47800)].join('\n') },
        detail: 'listening outside loopback: 47800 (the event intake) on 0.0.0.0',
        fix: "bind port 47800 to 127.0.0.1, or stop the process that holds it (ss -ltnp 'sport = :47800')",
      },
      {
        id: 'host:unit-env',
        overrides: { unitEnvironment: () => ({ HOME: '/home/ada', OPENAI_API_KEY: 'fake key never read' }) },
        detail: 'the user manager hands every unit OPENAI_API_KEY, which no bot chose; remove it from ~/.config/environment.d',
        fix: 'systemctl --user unset-environment OPENAI_API_KEY',
      },
    ];
    for (const item of cases) {
      const rows = await rowsOf(readyHost(item.overrides).probes);
      const failed = rows.filter((row) => row.state !== 'done');
      expect(failed.map((row) => row.id), item.id).toEqual([item.id]);
      expect(failed[0]?.state, item.id).toBe('failed');
      expect(failed[0]?.detail, item.id).toContain(item.detail);
      expect(failed[0]?.detail, item.id).toContain(`fix: ${item.fix}`);
      expect(failed[0]?.commands, item.id).toEqual(item.commands ?? [item.fix]);
      expect(checkExit(rows), item.id).toBe(1);
    }
  });

  it('never prints a metered key value, and passes a key a bot chose with metered: true', async () => {
    const environment = () => ({ OPENAI_API_KEY: 'fake key never read' });
    const refused = await rowsOf(readyHost({ unitEnvironment: environment }).probes);
    expect(JSON.stringify(refused)).not.toContain('fake key never read');
    const chosen = await rowsOf(readyHost({ unitEnvironment: environment, meteredChosen: () => true }).probes);
    expect(chosen.find((row) => row.id === 'host:unit-env')).toMatchObject({ state: 'done', detail: 'OPENAI_API_KEY chosen by a bot with metered: true' });
  });

  it('fails closed on a read that does not answer, rather than reading it as a pass', async () => {
    const rows = await rowsOf(readyHost({
      loginctl: () => ({ status: 1, stdout: '', stderr: 'Failed to get user: User ada is not logged in or lingering\n' }),
      mounts: () => null,
      sockets: () => null,
      unitEnvironment: () => null,
    }).probes);
    expect(rows.map((row) => row.state)).toEqual(['failed', 'failed', 'failed', 'failed']);
    expect(rows[0]?.detail).toBe("loginctl show-user did not answer (Failed to get user: User ada is not logged in or lingering); fix: sudo loginctl enable-linger 'ada'");
  });

  it('asks whether serve lives instead of linger on a host without systemd', async () => {
    const { probes, loginctlCalls } = readyHost({
      scheduler: 'serve',
      serveCheck: () => ({ ok: true, detail: 'bots host serve is running (pid 42, zone UTC)' }),
      unitEnvironment: () => null,
    });
    const rows = await rowsOf(probes);
    expect(rows.map((row) => row.id)).toEqual([...SERVE_HOST_STEP_IDS]);
    expect(rows.map((row) => row.state)).toEqual(['done', 'done', 'done']);
    expect(rows[0]?.detail).toBe('bots host serve is running (pid 42, zone UTC)');
    expect(loginctlCalls).toEqual([]);
    expect(JSON.stringify(rows)).not.toContain('loginctl');

    const down = await rowsOf(readyHost({
      scheduler: 'serve',
      serveCheck: () => ({ ok: false, detail: 'process: serve pid 42 is not running' }),
    }).probes);
    expect(down.find((row) => row.id === 'host:serve')).toMatchObject({ state: 'failed' });
    expect(down.find((row) => row.id === 'host:serve')?.detail).toContain('fix: start it with bots host serve');
    expect(checkExit(down)).toBe(1);
  });

  it('applies nothing on the host: a failing item waits on the operator and a passing one is done', async () => {
    const [linger] = hostCheckSteps(readyHost({ loginctl: () => ({ status: 0, stdout: 'Linger=no\n', stderr: '' }) }).probes);
    expect(await linger?.apply()).toEqual({ state: 'manual', detail: "Linger=no; fix: sudo loginctl enable-linger 'ada'" });
    const [ready] = hostCheckSteps(readyHost().probes);
    expect(await ready?.apply()).toMatchObject({ state: 'done', detail: 'Linger=yes' });
  });
});

describe('container disks in the host check', () => {
  async function stateRootRow(overrides: Partial<HostProbes>) {
    const rows = await rowsOf(readyHost(overrides).probes);
    return rows.find((row) => row.id === 'host:state-root');
  }

  it('fails a state root on overlay', async () => {
    const row = await stateRootRow({ isContainer: () => false, mounts: () => 'overlay / overlay rw,relatime 0 0\n' });
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('/home/ada/.local/state/system-skilled-bots is on overlay at /');
    expect(row?.commands).toEqual([]);
  });

  it('fails a state root on fuse.fuse-overlayfs', async () => {
    const row = await stateRootRow({ isContainer: () => false, mounts: () => 'fuse.fuse-overlayfs / fuse.fuse-overlayfs rw,nosuid,nodev 0 0\n' });
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('/home/ada/.local/state/system-skilled-bots is on fuse.fuse-overlayfs at /');
    expect(row?.commands).toEqual([]);
  });

  it('fails a state root on fakeowner in a container', async () => {
    const row = await stateRootRow({
      stateRoot: '/data/system-skilled-bots-state',
      isContainer: () => true,
      mounts: () => 'overlay / overlay rw,relatime 0 0\n/run/host_mark/private /data fakeowner rw,relatime 0 0\n',
    });
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('/data/system-skilled-bots-state is on fakeowner at /data');
    expect(row?.commands).toEqual([]);
  });

  it('fails a state root on btrfs at / in a container', async () => {
    const row = await stateRootRow({ isContainer: () => true, mounts: () => '/dev/vda1 / btrfs rw,relatime 0 0\n' });
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('/home/ada/.local/state/system-skilled-bots is on btrfs at /');
    expect(row?.commands).toEqual([]);
  });

  it('names a mounted volume as the fix in a container', async () => {
    const row = await stateRootRow({ isContainer: () => true, mounts: () => 'overlay / overlay rw,relatime 0 0\n' });
    expect(row?.state).toBe('failed');
    expect(row?.detail).toContain('fix: set "stateRoot" in bots/config.json to a folder on a mounted volume, which no verb writes for you');
    expect(row?.commands).toEqual([]);
  });

  it('passes a state root on a named volume in a container', async () => {
    const row = await stateRootRow({
      stateRoot: '/data/state/system-skilled-bots',
      isContainer: () => true,
      mounts: () => 'overlay / overlay rw,relatime 0 0\n/dev/vda1 /data ext4 rw,relatime 0 0\n',
    });
    expect(row).toMatchObject({ state: 'done', detail: 'ext4 at /data' });
    expect(row?.commands).toEqual([]);
  });

  it('passes a server disk with ext4 at / outside a container', async () => {
    const row = await stateRootRow({ isContainer: () => false, mounts: () => '/dev/sda1 / ext4 rw,relatime 0 0\n' });
    expect(row).toMatchObject({ state: 'done', detail: 'ext4 at /' });
    expect(row?.commands).toEqual([]);
  });
});

describe('the host reads', () => {
  it('reads the Linger line and nothing else', () => {
    expect(lingerOf('Linger=yes\n')).toBe(true);
    expect(lingerOf('Linger=no')).toBe(false);
    expect(lingerOf('Name=ada\n')).toBeNull();
  });

  it('finds the deepest mount that holds a path, with an escaped space in its mount point', () => {
    const mounts = '/dev/sda1 / ext4 rw 0 0\n/dev/sdb1 /srv/my\\040data xfs rw 0 0\nnas:/x /srv/my\\040data/remote nfs rw 0 0\n';
    expect(filesystemOf('/srv/my data/bots', mounts)).toEqual({ mountPoint: '/srv/my data', type: 'xfs' });
    expect(filesystemOf('/srv/my data/remote/bots', mounts)).toEqual({ mountPoint: '/srv/my data/remote', type: 'nfs' });
    // A sibling whose name only starts with the mount point is not under it.
    expect(filesystemOf('/srv/my database', mounts)).toEqual({ mountPoint: '/', type: 'ext4' });
  });

  it('decodes listening IPv4 and IPv6 rows and skips rows that are not listening', () => {
    const established = '   1: 0100007F:BAB0 0100007F:1F90 01 00000000:00000000 00:00000000 00000000  1000        0 1 1';
    const mappedLoopback = '0000000000000000FFFF00000100007F';
    const sockets = listeningSockets([TCP_HEADER, listenRow(V4_LOOPBACK, 47800), established, listenRow('00000000000000000000000000000000', 8787), listenRow(mappedLoopback, 8788)].join('\n'));
    expect(sockets).toEqual([
      { address: '127.0.0.1', port: 47800, loopback: true },
      { address: '0:0:0:0:0:0:0:0', port: 8787, loopback: false },
      { address: '::ffff:127.0.0.1', port: 8788, loopback: true },
    ]);
  });

  it('decodes the same addresses on a host that prints its address words big-endian', () => {
    // The kernel prints a word in host byte order, so a big-endian host swaps the four bytes of each word.
    const v4Loopback = '7F000001';
    const v6Any = '00000000000000000000000000000000';
    const v6Loopback = '00000000000000000000000000000001';
    const sockets = listeningSockets([TCP_HEADER, listenRow(v4Loopback, 47800), listenRow(v6Any, 8788), listenRow(v6Loopback, 8789)].join('\n'), 'BE');
    expect(sockets).toEqual([
      { address: '127.0.0.1', port: 47800, loopback: true },
      { address: '0:0:0:0:0:0:0:0', port: 8788, loopback: false },
      { address: '0:0:0:0:0:0:0:1', port: 8789, loopback: true },
    ]);
  });
});

describe('the host group in the setup walk', () => {
  /** First-run options with no tty, no network and fake host reads. */
  function options(platform: NodeJS.Platform, probes: Partial<HostProbes>): FirstRunOptions {
    const fail = () => {
      throw new Error('a check must not change anything');
    };
    return {
      stateRoot: tempDir('bots-state-'),
      identity: IDENTITY,
      writeIdentity: false,
      checkoutRoot: tempRepo(),
      skilledTree: tempDir('bots-tree-'),
      configTree: null,
      actor: 'ada',
      io: { out: () => {}, err: () => {}, confirm: fail, prompt: fail, ask: fail } as unknown as FirstRunOptions['io'],
      host: {
        env: { PATH: '', HOME: tempDir('bots-home-') },
        run: fail,
        now: () => new Date('2026-12-13T10:00:00Z'),
        sleep: async () => {},
        randomHex: (bytes) => '0'.repeat(bytes * 2),
        fetch: async () => {
          throw new Error('no network in tests');
        },
      },
      jobs: { installed: () => false, install: fail, enable: fail, uninstall: fail } as unknown as FirstRunOptions['jobs'],
      checker: () => ({ exitCode: 0, lines: [] }),
      schedulerEnv: () => ({}),
      // The font row reads the host's own font folders on macOS, so it is pinned off macOS here.
      fonts: { platform: 'linux', folders: [] },
      hostCheck: { platform, probes },
    };
  }

  it('walks the host group just before the login proof on Linux, and keeps the macOS walk as it was', () => {
    const linux = firstRunSteps(options('linux', readyHost().probes)).map((step) => step.id);
    expect(linux.slice(-5)).toEqual([...HOST_STEP_IDS, 'executor-login']);
    const mac = firstRunSteps(options('darwin', readyHost().probes)).map((step) => step.id);
    expect(mac.filter((id) => id.startsWith('host:'))).toEqual([]);
    expect(mac.at(-1)).toBe('executor-login');
  });

  it('carries a failing host row into bots setup --check, which then exits 1', async () => {
    const checked = await checkFirstRun(options('linux', readyHost({ loginctl: () => ({ status: 0, stdout: 'Linger=no\n', stderr: '' }) }).probes));
    if (!checked.ok) throw new Error(checked.reason);
    expect(checked.value.rows.find((row) => row.id === 'host:linger')).toMatchObject({ state: 'failed', detail: "Linger=no; fix: sudo loginctl enable-linger 'ada'" });
    expect(checked.value.document.steps.find((step) => step.id === 'host:linger')?.state).toBe('failed');
    expect(checked.value.exit).toBe(1);
  });

  it('hands the loopback row every port a bots listener binds, and an installed intake port replaces the default', async () => {
    // Every read here is a fake and the ports are the one read under test, so the walk's own list is
    // the only source: a service port or an intake port that went missing fails the case.
    const fakeReads = (): Partial<HostProbes> => {
      const full = readyHost().probes;
      return {
        user: full.user,
        stateRoot: full.stateRoot,
        loginctl: full.loginctl,
        mounts: full.mounts,
        realPath: full.realPath,
        isContainer: full.isContainer,
        sockets: full.sockets,
        unitEnvironment: full.unitEnvironment,
        meteredKeys: full.meteredKeys,
        meteredChosen: full.meteredChosen,
      };
    };
    const plain = options('linux', fakeReads());
    const plainChecked = await checkFirstRun(plain);
    if (!plainChecked.ok) throw new Error(plainChecked.reason);
    expect(plainChecked.value.rows.find((row) => row.id === 'host:loopback')?.detail).toBe('no bots port listens outside loopback (8080, 8787, 8788, 8789, 8790, 47810, 47800)');

    const recorded = options('linux', fakeReads());
    const file = installFile(recorded.stateRoot, recorded.identity, 'intake.github');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ schemaVersion: 1, agent: 'intake', botId: 'intake:github', identity: recorded.identity, labels: [], port: 48123 }));
    const recordedChecked = await checkFirstRun(recorded);
    if (!recordedChecked.ok) throw new Error(recordedChecked.reason);
    expect(recordedChecked.value.rows.find((row) => row.id === 'host:loopback')?.detail).toBe('no bots port listens outside loopback (8080, 8787, 8788, 8789, 8790, 47810, 48123)');
  });
});
