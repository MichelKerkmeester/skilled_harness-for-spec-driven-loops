// ───────────────────────────────────────────────────────────────────
// MODULE: Server Vault Script Tests
// ───────────────────────────────────────────────────────────────────
//
// The script under test is backend/scripts/server-vault.sh of this skill.
// Every case runs it with SERVER_VAULT_TEST_ROOT pointing at a fresh
// folder and with stand-ins first on PATH for each program that only
// exists on Linux. Each stand-in records its arguments and its
// environment and, where the script feeds it a key, its standard
// input. The cryptsetup stand-in keeps the two key slots of the
// test folder and opens the device only for a key that matches one
// of them. The mount stand-in does not mount. The docker stand-in
// follows control files in the test folder. One case at the end
// uses the real cryptsetup and runs only when BOTS_VAULT_REAL is 1
// as root on Linux.

import { createHash, randomBytes } from 'node:crypto';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const TESTS_DIR = dirname(new URL(import.meta.url).pathname);
const SCRIPT = join(TESTS_DIR, '..', 'scripts', 'server-vault.sh');
const STORE = resolve(TESTS_DIR, '..', '..', '..', '..', '..');

/** The folder under which every world folder is made. */
const TMP_BASE = process.env.SERVER_VAULT_TMPDIR ?? tmpdir();

/** Picks the newest bash on the host so a case never skips a script for the interpreter. */
function pickBash(): string {
  for (const candidate of ['/opt/homebrew/bin/bash', '/usr/local/bin/bash', '/bin/bash']) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('no bash interpreter found on this host');
}
const BASH = pickBash();

/** Writes one small executable stand-in file. */
function stub(binDir: string, name: string, body: string): void {
  const path = join(binDir, name);
  writeFileSync(path, body);
  chmodSync(path, 0o755);
}

/** The recorder head every stand-in shares. It needs the log and control folders. */
function recorder(name: string): string {
  return [
    '#!/bin/sh',
    `LOG="$VAULT_STUB_LOGDIR/${name}"`,
    `CTL="$VAULT_STUB_CTL"`,
    `printf 'argv' >> "$LOG.argv"`,
    `for _a in "$@"; do printf ' <%s>' "$_a" >> "$LOG.argv"; done`,
    `printf '\\n' >> "$LOG.argv"`,
    `env | sort >> "$LOG.env"`,
  ].join('\n');
}

/** Appends the standard input of a stand-in to its own log file. */
function recordStdin(name: string): string {
  return [
    `_in=$(cat)`,
    `printf '%s\\n@@@stdin-end@@@' "$_in" >> "$VAULT_STUB_LOGDIR/${name}.stdin"`,
  ].join('\n');
}

/** Makes every stand-in of one world. */
function writeStubs(binDir: string): void {
  mkdirSync(binDir, { recursive: true });

  stub(
    binDir,
    'cryptsetup',
    [
      recorder('cryptsetup'),
      recordStdin('cryptsetup'),
      `op=""`,
      `poslist=""`,
      `slot=""`,
      `skipnext=""`,
      `_test=""`,
      `for _a in "$@"; do`,
      `  if [ -n "$skipnext" ]; then`,
      `    if [ "$skipnext" = "--key-slot" ]; then slot="$_a"; fi`,
      `    skipnext=""`,
      `    continue`,
      `  fi`,
      `  case "$_a" in`,
      `    --key-file|--key-slot|--type) skipnext="$_a" ;;`,
      `    --test-passphrase) _test=1 ;;`,
      `    -*) ;;`,
      `    *) poslist="$poslist|$_a" ;;`,
      `  esac`,
      `done`,
      `op=$(printf '%s' "$poslist" | cut -d'|' -f2)`,
      `pos1=$(printf '%s' "$poslist" | cut -d'|' -f3)`,
      `pos2=$(printf '%s' "$poslist" | cut -d'|' -f4)`,
      `ROOT="\${SERVER_VAULT_TEST_ROOT:-}"`,
      `fits() { [ -f "$CTL/key$1" ] && [ "$_in" = "$(cat "$CTL/key$1")" ]; }`,
      `any() { if [ -n "$slot" ]; then fits "$slot"; else fits 0 || fits 1; fi; }`,
      `case "$op" in`,
      `  luksFormat) printf '%s' "$_in" > "$CTL/key0"; rm -f "$CTL/key1" ;;`,
      `  open)`,
      `    [ -f "$CTL/open-fault" ] && exit 4`,
      `    any || exit 2`,
      `    [ -n "$_test" ] && exit 0`,
      `    mkdir -p "$ROOT/dev/mapper"; : > "$ROOT/dev/mapper/$pos2" ;;`,
      `  luksAddKey)`,
      `    _new=$(cat "$pos2")`,
      `    fits 0 || exit 2`,
      `    [ -f "$CTL/key$slot" ] && exit 1`,
      `    printf '%s' "$_new" > "$CTL/key$slot" ;;`,
      `  luksKillSlot) [ -f "$CTL/key$pos2" ] || exit 1; rm "$CTL/key$pos2" ;;`,
      `  luksDump) for _s in 0 1; do [ -f "$CTL/key$_s" ] && printf '  %s: luks2\\n' "$_s"; done ;;`,
      `  close) rm -f "$ROOT/dev/mapper/$pos1" ;;`,
      `  *) exit 1 ;;`,
      `esac`,
      `exit 0`,
    ].join('\n'),
  );

  stub(
    binDir,
    'docker',
    [
      recorder('docker'),
      recordStdin('docker'),
      `if [ "\${1:-}" = "info" ] && [ -s "$CTL/docker-not-ready" ]; then`,
      `  tail -n +2 "$CTL/docker-not-ready" > "$CTL/docker-not-ready.new"; mv "$CTL/docker-not-ready.new" "$CTL/docker-not-ready"; exit 1`,
      `fi`,
      `mode=""`,
      `for _a in "$@"; do case "$_a" in up|down|config|inspect|exec) mode="$_a" ;; esac; done`,
      `case "$mode" in`,
      `  up)`,
      `    _delay=0; [ -f "$CTL/docker-up-delay" ] && _delay=$(cat "$CTL/docker-up-delay")`,
      `    [ "$_delay" != "0" ] && sleep "$_delay"`,
      `    _rc=0; [ -f "$CTL/docker-up-exit" ] && _rc=$(cat "$CTL/docker-up-exit")`,
      `    exit "$_rc" ;;`,
      `  down) exit 0 ;;`,
      `  exec) cat "$CTL/backup-stdout"; cat "$CTL/backup-stderr" >&2; exit "$(cat "$CTL/backup-exit")" ;;`,
      `  config) if [ -f "$CTL/compose-config-exit" ]; then exit "$(cat "$CTL/compose-config-exit")"; fi; if [ -f "$CTL/compose-images" ]; then cat "$CTL/compose-images"; else echo skilled-bots:1.1.0; fi ;;`,
      `  inspect) [ ! -f "$CTL/no-image" ]; exit $? ;;`,
      `esac`,
      `exit 0`,
    ].join('\n'),
  );

  stub(
    binDir,
    'lsblk',
    [
      recorder('lsblk'),
      recordStdin('lsblk'),
      `if [ -f "$CTL/lsblk.out" ]; then cat "$CTL/lsblk.out"; else printf 'part\n'; fi`,
      `exit 0`,
    ].join('\n'),
  );

  stub(
    binDir,
    'fallocate',
    [
      recorder('fallocate'),
      recordStdin('fallocate'),
      `size=""`,
      `target=""`,
      `prev=""`,
      `for _a in "$@"; do`,
      `  if [ "$prev" = "-l" ]; then size="$_a"; fi`,
      `  prev="$_a"`,
      `  target="$_a"`,
      `done`,
      `bytes=$(printf '%s' "$size" | awk '{`,
      `  s=$0; m=1`,
      `  if (s ~ /[Tt]$/) { sub(/[Tt]$/,"",s); m=1099511627776 }`,
      `  else if (s ~ /[Gg]$/) { sub(/[Gg]$/,"",s); m=1073741824 }`,
      `  else if (s ~ /[Mm]$/) { sub(/[Mm]$/,"",s); m=1048576 }`,
      `  else if (s ~ /[Kk]$/) { sub(/[Kk]$/,"",s); m=1024 }`,
      `  printf "%d", s*m }')`,
      `dd if=/dev/zero of="$target" bs=1 count=0 seek="$bytes" 2>/dev/null || : > "$target"`,
      `exit 0`,
    ].join('\n'),
  );

  for (const name of ['chattr', 'visudo', 'useradd', 'usermod', 'chown']) {
    stub(
      binDir,
      name,
      [recorder(name), recordStdin(name), `exit \${VAULT_STUB_EXIT_${name.replaceAll('.', '_').toUpperCase() }:-0}`].join(
        '\n',
      ),
    );
  }

  // The place of the vault is a sealed folder below a mount. The stand-ins open and seal it.
  stub(
    binDir,
    'mkfs.ext4',
    [recorder('mkfs.ext4'), `[ -e "$SERVER_VAULT_TEST_ROOT/dev/mapper/server-vault" ] && [ ! -f "$CTL/mounted" ] && : > "$CTL/formatted"`].join('\n'),
  );
  stub(
    binDir,
    'mount',
    [
      recorder('mount'),
      `for _a in "$@"; do :; done`,
      `if [ -f "$CTL/formatted" ] && [ ! -f "$CTL/mount-fault" ]; then`,
      `  chmod 755 "$_a"`,
      `  if [ -d "$CTL/vault-contents" ]; then cp -R "$CTL/vault-contents/." "$_a"/; fi`,
      `  : > "$CTL/mounted"`,
      `else`,
      `  exit 32`,
      `fi`,
    ].join('\n'),
  );
  stub(binDir, 'umount', [recorder('umount'), `rm -rf "$1"/* && chmod 0 "$1" && rm "$CTL/mounted"`].join('\n'));
  stub(binDir, 'mountpoint', [recorder('mountpoint'), `[ -f "$CTL/mounted" ]`].join('\n'));
  // macOS ships no flock, and a lock that never locks would hide a second run.
  stub(
    binDir,
    'flock',
    [
      '#!/usr/bin/perl',
      'my ($mode, $now, $fd) = (2, 0, 0);',
      'while (@ARGV) { my $a = shift; if ($a eq "-s") { $mode = 1 } elsif ($a eq "-n") { $now = 4 } elsif ($a eq "-w") { shift } else { $fd = $a } }',
      'open(my $lock, ">>&=", $fd) or exit 1;',
      'exit(flock($lock, $mode | $now) ? 0 : 1);',
    ].join('\n'),
  );

  stub(
    binDir,
    'sudo',
    [
      recorder('sudo'),
      `case "\${1:-}" in -n|--non-interactive) shift ;; esac`,
      `case "\${1:-}" in --) shift ;; esac`,
      `exec "$@"`,
    ].join('\n'),
  );
}

/** A made-up age public key of the right shape. */
const BACKUP_PUBLIC_KEY = `age1${'q'.repeat(58)}`;

interface World {
  root: string;
  binDir: string;
  logDir: string;
  ctlDir: string;
  env: NodeJS.ProcessEnv;
  mountPoint: string;
  vaultFile: string;
  children: ChildProcess[];
}

/** Makes one world folder with stand-ins and the small files the host would hold. */
function makeWorld(): World {
  mkdirSync(TMP_BASE, { recursive: true });
  const root = mkdtempSync(join(TMP_BASE, 'vault-world-'));
  const binDir = join(root, 'bin');
  const logDir = join(root, 'logs');
  const ctlDir = join(root, 'ctl');
  mkdirSync(logDir, { recursive: true });
  mkdirSync(ctlDir, { recursive: true });
  writeStubs(binDir);

  // The host key the setup fingerprint reads and the compose folder the container calls use.
  mkdirSync(join(root, 'etc', 'ssh'), { recursive: true });
  spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', join(root, 'etc', 'ssh', 'ssh_host_ed25519_key')], {
    stdio: 'ignore',
  });
  mkdirSync(join(root, 'srv', 'bots'), { recursive: true });
  writeFileSync(join(root, 'srv', 'bots', 'versions.env'), '');
  writeFileSync(join(root, 'srv', 'bots', 'compose.yaml'), 'services: {}\n');
  writeFileSync(join(root, 'srv', 'bots', 'compose.vault.yaml'), 'services: {}\n');
  // No swap by default. A case that wants swap writes its own lines here.
  mkdirSync(join(root, 'proc', 'sys', 'kernel'), { recursive: true });
  writeFileSync(join(root, 'proc', 'swaps'), 'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n');
  writeFileSync(join(root, 'proc', 'sys', 'kernel', 'core_pattern'), '');

  const env: NodeJS.ProcessEnv = {
    PATH: `${binDir}:${process.env.PATH ?? '/usr/bin:/bin'}`,
    HOME: join(root, 'home'),
    SERVER_VAULT_TEST_ROOT: root,
    VAULT_STUB_LOGDIR: logDir,
    VAULT_STUB_CTL: ctlDir,
    SERVER_VAULT_PAIR_TIMEOUT_S: '30',
  };
  mkdirSync(join(root, 'home'), { recursive: true });

  return {
    root,
    binDir,
    logDir,
    ctlDir,
    env,
    mountPoint: join(root, 'srv', 'bots-vault'),
    vaultFile: join(root, 'var', 'lib', 'server-vault', 'vault.img'),
    children: [],
  };
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
}

/** Runs the script once with the world environment and a piped standard input. */
function runVault(world: World, args: string[], input: string): RunResult {
  const started = Date.now();
  const result = spawnSync(BASH, [SCRIPT, ...args], {
    env: world.env,
    encoding: 'utf8',
    input,
    timeout: 90_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    durationMs: Date.now() - started,
  };
}

/** Runs the installed door once with one SSH_ORIGINAL_COMMAND value. */
function runDoorCommand(world: World, command: string): RunResult {
  const door = join(world.root, 'usr', 'local', 'sbin', 'server-vault-door');
  const result = spawnSync('/bin/sh', [door], {
    env: { ...world.env, SERVER_SPACE_TEST_ROOT: world.root, SSH_ORIGINAL_COMMAND: command },
    encoding: 'utf8',
    input: '',
    timeout: 30_000,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '', durationMs: 0 };
}

/** Reads one recorded log file of a stand-in. An absent file reads as empty. */
function logOf(world: World, tool: string, kind: 'argv' | 'env' | 'stdin'): string {
  const path = join(world.logDir, `${tool}.${kind}`);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

/** Counts one text inside one recorded log file. */
function countIn(world: World, tool: string, kind: 'argv' | 'env' | 'stdin', needle: string): number {
  return logOf(world, tool, kind).split(needle).length - 1;
}

/** Sets one control file of the stand-ins. */
function ctl(world: World, name: string, content: string): void {
  writeFileSync(join(world.ctlDir, name), content);
}

/** Waits until a check holds or the wait runs out. */
async function waitFor(check: () => boolean, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check() && Date.now() < deadline) {
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 50));
  }
  if (!check()) throw new Error('the waited event did not happen in time');
}

interface AsyncRun {
  child: ChildProcess;
  pid: number;
  stdoutText: () => string;
  stderrText: () => string;
  exited: Promise<RunResult>;
  write: (text: string) => void;
}

/** Starts the script with open pipes so a case can answer and watch it. */
function spawnVault(world: World, args: string[]): AsyncRun {
  const child = spawn(BASH, [SCRIPT, ...args], { env: world.env, stdio: ['pipe', 'pipe', 'pipe'] });
  world.children.push(child);
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', (chunk: Buffer) => {
    stdout += chunk.toString('utf8');
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    stderr += chunk.toString('utf8');
  });
  const started = Date.now();
  const exited = new Promise<RunResult>((resolvePromise) => {
    child.once('close', (code) => {
      resolvePromise({ status: code, stdout, stderr, durationMs: Date.now() - started });
    });
  });
  return {
    child,
    pid: child.pid ?? -1,
    stdoutText: () => stdout,
    stderrText: () => stderr,
    exited,
    write: (text: string) => child.stdin?.write(text),
  };
}

const RECOVERY_PATTERN = /Recovery key: ([A-Z0-9]{5}(?:-[A-Z0-9]{5}){7})/;

/** Starts a setup that waits for the key of the Mac and answers the recovery key once. */
async function spawnSetup(world: World, extraArgs: string[] = []): Promise<{ run: AsyncRun; recovery: string }> {
  const run = spawnVault(world, [
    'setup',
    '--size',
    '1',
    '--ssh-key',
    'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDummyKeyForTheVaultDoorTest00 test@mac',
    '--compose-dir',
    '/srv/bots',
    '--time-zone',
    'Europe/Amsterdam',
    ...extraArgs,
  ]);
  await waitFor(() => RECOVERY_PATTERN.test(run.stdoutText()), 30_000);
  const match = RECOVERY_PATTERN.exec(run.stdoutText());
  const recovery = match?.[1] ?? '';
  run.write(`${recovery}\n`);
  return { run, recovery };
}

/** Waits for the pairing flag the waiting setup writes. */
async function waitPairing(world: World): Promise<void> {
  await waitFor(() => existsSync(join(world.root, 'run', 'server-vault', 'pair.key')), 30_000);
}

interface PairedWorld {
  world: World;
  macKey: string;
  recovery: string;
}

/** Makes a world whose vault exists and whose key of the Mac is already in slot one. */
async function pairedWorld(lock = true): Promise<PairedWorld> {
  const world = makeWorld();
  const macKey = randomBytes(32).toString('hex');
  const { run, recovery } = await spawnSetup(world);
  await waitPairing(world);
  const pair = runVault(world, ['unlock'], macKey);
  expect(pair.status).toBe(0);
  expect(pair.stdout.trim()).toBe('paired');
  const done = await run.exited;
  expect(done.status, done.stderr).toBe(0);
  if (lock) {
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    for (const tool of ['cryptsetup', 'docker']) rmSync(join(world.logDir, `${tool}.argv`), { force: true });
  }
  return { world, macKey, recovery };
}

/** The words in the outputs and files of a world that hold a secret. */
function concreteSecrets(world: World, secrets: string[]): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        // The control folder holds the key slots of the stand-in by design.
        if (path === world.ctlDir) continue;
        walk(path);
      } else if (entry.isFile()) {
        try {
          const text = readFileSync(path, 'latin1');
          for (const secret of secrets) {
            if (secret !== '' && text.includes(secret)) found.push(path);
          }
        } catch {
          // A folder that opens no file holds no secret to find.
        }
      }
    }
  };
  walk(world.root);
  return found;
}

/** Opens the chmod 0000 mount folder again so the world folder can go away. */
function releaseWorld(world: World): void {
  if (existsSync('/usr/bin/chattr')) spawnSync('/usr/bin/chattr', ['-i', world.mountPoint], { stdio: 'ignore' });
  try {
    chmodSync(world.mountPoint, 0o755);
  } catch {
    // The folder may not exist in this world yet.
  }
  for (const child of world.children) {
    if (child.exitCode === null && child.pid !== undefined) {
      try {
        child.kill('SIGTERM');
      } catch {
        // The child is gone already.
      }
    }
  }
  rmSync(world.root, { recursive: true, force: true });
}

const worlds: World[] = [];

/** Makes a world and marks it for the cleanup of this file. */
function trackedWorld(): World {
  const world = makeWorld();
  worlds.push(world);
  return world;
}

afterEach(() => {
  for (const world of worlds.splice(0)) releaseWorld(world);
});

describe('server-vault.sh', () => {
  it('refuses an empty key before cryptsetup starts', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    const before = countIn(world, 'cryptsetup', 'argv', '<open>');
    const run = runVault(world, ['unlock'], '');
    expect(run.status).toBe(4);
    expect(run.stderr).not.toContain(macKey);
    expect(countIn(world, 'cryptsetup', 'argv', '<open>')).toBe(before);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('refuses a short key before cryptsetup starts', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const before = countIn(world, 'cryptsetup', 'argv', '<open>');
    const run = runVault(world, ['unlock'], 'abc123');
    expect(run.status).toBe(4);
    expect(run.stderr).not.toContain('abc123');
    expect(countIn(world, 'cryptsetup', 'argv', '<open>')).toBe(before);
  });

  it('refuses a wrong key and keeps the folder locked', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const wrongKey = randomBytes(32).toString('hex');
    const run = runVault(world, ['unlock'], wrongKey);
    expect(run.status).toBe(2);
    expect(run.durationMs).toBeGreaterThanOrEqual(1_500);
    expect(run.stdout).not.toContain('unlocked');
    expect(run.stderr).not.toContain(wrongKey);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('refuses readable swap at setup and names the step that helps', () => {
    const world = trackedWorld();
    writeFileSync(
      join(world.root, 'proc', 'swaps'),
      'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/dev/sda2\t\t\t\tpartition\t1048576\t\t0\t\t-2\n',
    );
    ctl(world, 'lsblk.out', 'part\ndisk\n');
    const run = runVault(
      world,
      [
        'setup',
        '--size',
        '1',
        '--ssh-key',
        'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDummyKeyForTheVaultDoorTest00 test@mac',
        '--compose-dir',
        '/srv/bots',
      ],
      '',
    );
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('swapoff -a');
    expect(run.stderr).toContain('/etc/fstab');
    expect(existsSync(world.vaultFile)).toBe(false);
    expect(countIn(world, 'cryptsetup', 'argv', '<luksFormat>')).toBe(0);
  });

  it('refuses readable swap at unlock and keeps the folder locked', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    writeFileSync(
      join(world.root, 'proc', 'swaps'),
      'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/dev/sda2\t\t\t\tpartition\t1048576\t\t0\t\t-2\n',
    );
    ctl(world, 'lsblk.out', 'part\ndisk\n');
    const before = countIn(world, 'cryptsetup', 'argv', '<open>');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('swapoff -a');
    expect(countIn(world, 'cryptsetup', 'argv', '<open>')).toBe(before);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('accepts encrypted swap at setup and at unlock', async () => {
    const world = trackedWorld();
    writeFileSync(
      join(world.root, 'proc', 'swaps'),
      'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/dev/sda2\t\t\t\tpartition\t1048576\t\t0\t\t-2\n',
    );
    ctl(world, 'lsblk.out', 'lvm\ncrypt\npart\ndisk\n');
    const macKey = randomBytes(32).toString('hex');
    const { run } = await spawnSetup(world);
    await waitPairing(world);
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('paired');
    expect((await run.exited).status).toBe(0);
    expect(runVault(world, ['lock'], '').status).toBe(0);
    const open = runVault(world, ['unlock'], macKey);
    expect(open.status).toBe(0);
    expect(open.stdout.trim()).toBe('unlocked');
    expect(countIn(world, 'lsblk', 'argv', '<TYPE>')).toBeGreaterThan(0);
  });

  it('opens the vault once when two unlocks run at the same moment', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'docker-up-delay', '1');
    const first = spawnVault(world, ['unlock']);
    const second = spawnVault(world, ['unlock']);
    first.write(macKey);
    second.write(macKey);
    first.child.stdin?.end();
    second.child.stdin?.end();
    const [one, two] = await Promise.all([first.exited, second.exited]);
    expect(one.status).toBe(0);
    expect(two.status).toBe(0);
    expect(one.stdout.trim()).toBe('unlocked');
    expect(two.stdout.trim()).toBe('unlocked');
    expect(countIn(world, 'cryptsetup', 'argv', '<open>')).toBe(1);
  });

  it('prints unlocked again when unlock runs on an open vault', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('unlocked');
    const opensBefore = countIn(world, 'cryptsetup', 'argv', '<open>');
    const upsBefore = countIn(world, 'docker', 'argv', '<up>');
    const again = runVault(world, ['unlock'], macKey);
    expect(again.status).toBe(0);
    expect(again.stdout.trim()).toBe('unlocked');
    expect(countIn(world, 'cryptsetup', 'argv', '<open>')).toBe(opensBefore);
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(upsBefore + 1);
  });

  it('hands the key over in pair and replaces an older key of the Mac', async () => {
    const { world, macKey, recovery } = await pairedWorld();
    worlds.push(world);
    expect(runVault(world, ['unlock'], recovery.replaceAll('-', '')).stdout.trim()).toBe('unlocked');
    const newMacKey = randomBytes(32).toString('hex');
    const pairRun = spawnVault(world, ['pair']);
    world.children.push(pairRun.child);
    pairRun.write(`${recovery}\n`);
    await waitPairing(world);
    const hand = runVault(world, ['unlock'], newMacKey);
    expect(hand.status).toBe(0);
    expect(hand.stdout.trim()).toBe('paired');
    expect((await pairRun.exited).status).toBe(0);
    expect(readFileSync(join(world.ctlDir, 'key0'), 'utf8')).toBe(recovery.replaceAll('-', ''));
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    expect(runVault(world, ['unlock'], macKey).status).toBe(2);
    expect(runVault(world, ['unlock'], newMacKey).stdout.trim()).toBe('unlocked');
  });

  it('leaves nothing behind when the recovery key comes back wrong', async () => {
    const world = trackedWorld();
    const run = spawnVault(world, [
      'setup',
      '--size',
      '1',
      '--ssh-key',
      'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDummyKeyForTheVaultDoorTest00 test@mac',
      '--compose-dir',
      '/srv/bots',
    ]);
    await waitFor(() => RECOVERY_PATTERN.test(run.stdoutText()));
    run.write('AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA\n'.repeat(3));
    const done = await run.exited;
    expect(done.status).toBe(2);
    expect(existsSync(world.vaultFile)).toBe(false);
    expect(existsSync(`${world.vaultFile}.new`)).toBe(false);
    expect(existsSync(join(world.root, 'etc', 'server-vault.conf'))).toBe(false);
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-vault-door'))).toBe(false);
    expect(existsSync(join(world.root, 'etc', 'sudoers.d', 'server-vault'))).toBe(false);
    const sshDir = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh');
    const keysLeft = existsSync(sshDir) ? readdirSync(sshDir) : [];
    expect(keysLeft).toEqual([]);
  });

  it('takes the key of the Mac away with remove-mac-key', async () => {
    const { world, macKey, recovery } = await pairedWorld();
    worlds.push(world);
    const doorKeys = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    expect(readFileSync(doorKeys, 'utf8')).toContain('restrict');
    const run = runVault(world, ['remove-mac-key'], '');
    expect(run.status).toBe(0);
    expect(existsSync(join(world.ctlDir, 'key1'))).toBe(false);
    expect(readFileSync(join(world.ctlDir, 'key0'), 'utf8')).toBe(recovery.replaceAll('-', ''));
    expect(readFileSync(doorKeys, 'utf8')).toBe('');
    expect(runVault(world, ['unlock'], macKey).status).toBe(2);
    expect(runVault(world, ['unlock'], recovery.replaceAll('-', '')).stdout.trim()).toBe('unlocked');
  });

  it('exits with 3 when the vault is open and the container does not start', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'docker-up-exit', '1');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(3);
    expect(run.stdout).not.toContain('unlocked');
    expect(run.stderr).not.toContain(macKey);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
  });

  it('waits for a Docker that is slow after a restart and builds nothing', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'docker-not-ready', 'x\nx\n');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status, run.stderr).toBe(0);
    expect(countIn(world, 'docker', 'argv', '<info>')).toBe(3);
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(1);
    expect(logOf(world, 'docker', 'argv')).toContain('<up> <-d> <--no-build>');
  });

  it('still opens when no image exists yet and says the image must be built', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'no-image', '');
    const run = runVault(world, ['unlock'], macKey);
    // The Mac tries again after a 3, so the bots start once the image is there.
    expect(run.status).toBe(3);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
    expect(run.stderr).toContain('image');
    expect(run.stderr).toContain('not built yet');
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(0);
  });

  it('checks one image once when two services share it', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'compose-images', 'skilled-bots:1.1.0\nskilled-bots:1.1.0\n');
    const inspectsBefore = countIn(world, 'docker', 'argv', '<inspect>');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toBe('unlocked');
    expect(countIn(world, 'docker', 'argv', '<inspect>')).toBe(inspectsBefore + 1);
    expect(countIn(world, 'docker', 'argv', '<skilled-bots:1.1.0>')).toBe(1);
    expect(logOf(world, 'docker', 'argv')).toContain('<image> <inspect> <skilled-bots:1.1.0>');
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(1);
  });

  it('checks each of two different images once', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'compose-images', 'skilled-bots:1.1.0\nskilled-bots-agents:2.0.0\n');
    const inspectsBefore = countIn(world, 'docker', 'argv', '<inspect>');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toBe('unlocked');
    expect(countIn(world, 'docker', 'argv', '<inspect>')).toBe(inspectsBefore + 2);
    expect(countIn(world, 'docker', 'argv', '<skilled-bots:1.1.0>')).toBe(1);
    expect(countIn(world, 'docker', 'argv', '<skilled-bots-agents:2.0.0>')).toBe(1);
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(1);
  });

  it('refuses to start when the compose image list is empty', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'compose-images', '');
    const upsBefore = countIn(world, 'docker', 'argv', '<up>');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(3);
    expect(run.stderr).toContain('cannot be read');
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(upsBefore);
    expect(run.stdout.trim()).not.toContain('unlocked');
  });

  it('refuses to start when the compose config fails', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, 'compose-config-exit', '7');
    const upsBefore = countIn(world, 'docker', 'argv', '<up>');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(3);
    expect(run.stderr).toContain('cannot be read');
    expect(countIn(world, 'docker', 'argv', '<up>')).toBe(upsBefore);
  });

  it('locks the vault and seals the mount folder', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('unlocked');
    const run = runVault(world, ['lock'], '');
    expect(run.status).toBe(0);
    expect(run.stdout.trim()).toBe('locked');
    expect(countIn(world, 'docker', 'argv', '<down>')).toBeGreaterThan(0);
    expect(countIn(world, 'umount', 'argv', '<')).toBeGreaterThan(0);
    expect(countIn(world, 'cryptsetup', 'argv', '<close>')).toBeGreaterThan(0);
    expect(countIn(world, 'chattr', 'argv', '<+i>')).toBeGreaterThan(0);
    expect(statSync(world.mountPoint).mode & 0o777).toBe(0);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('sends the key of the Mac only on standard input to cryptsetup', async () => {
    const { world, macKey, recovery } = await pairedWorld();
    worlds.push(world);
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(0);
    expect(run.stdout).not.toContain(macKey);
    expect(run.stderr).not.toContain(macKey);
    expect(logOf(world, 'cryptsetup', 'argv')).not.toContain(macKey);
    expect(logOf(world, 'cryptsetup', 'env')).not.toContain(macKey);
    expect(logOf(world, 'docker', 'argv')).not.toContain(macKey);
    expect(logOf(world, 'docker', 'env')).not.toContain(macKey);
    expect(logOf(world, 'cryptsetup', 'stdin')).toContain(macKey);
    const normalisedRecovery = recovery.replaceAll('-', '');
    expect(run.stdout).not.toContain(normalisedRecovery);
    expect(run.stderr).not.toContain(normalisedRecovery);
    // The record of what cryptsetup read on standard input is the one place it may stand in.
    expect(concreteSecrets(world, [macKey])).toEqual([join(world.logDir, 'cryptsetup.stdin')]);
    // The container call carries the time zone from the settings and no key.
    expect(logOf(world, 'docker', 'env')).toContain('TZ=Europe/Amsterdam');
    expect(readFileSync(join(world.root, 'proc', 'sys', 'kernel', 'core_pattern'), 'utf8')).toBe('|/bin/false');
  });

  it('reports none pairing locked and unlocked in turn', async () => {
    const fresh = trackedWorld();
    expect(runVault(fresh, ['status'], '').stdout.trim()).toBe('none');

    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('unlocked');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');

    const pairing = trackedWorld();
    const { run } = await spawnSetup(pairing);
    await waitPairing(pairing);
    expect(runVault(pairing, ['status'], '').stdout.trim()).toBe('pairing');
    pairing.children.push(run.child);
    run.child.kill('SIGTERM');
    await run.exited;
  });

  it('refuses an existing vault at setup', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const run = runVault(
      world,
      [
        'setup',
        '--size',
        '1',
        '--ssh-key',
        'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDummyKeyForTheVaultDoorTest00 test@mac',
        '--compose-dir',
        '/srv/bots',
      ],
      '',
    );
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('already stands');
  });

  it('refuses door commands that are not whole words', async () => {
    const world = trackedWorld();
    const macKey = randomBytes(32).toString('hex');
    const { run } = await spawnSetup(world);
    await waitPairing(world);
    const door = join(world.root, 'usr', 'local', 'sbin', 'server-vault-door');
    expect(existsSync(door)).toBe(true);

    const runDoor = (command: string, input: string): RunResult => {
      const result = spawnSync('/bin/sh', [door], {
        env: { ...world.env, SSH_ORIGINAL_COMMAND: command },
        encoding: 'utf8',
        input,
        timeout: 30_000,
      });
      return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '', durationMs: 0 };
    };

    const sudoBefore = logOf(world, 'sudo', 'argv');
    for (const bad of ['status; id', ' status', '']) {
      const refused = runDoor(bad, macKey);
      expect(refused.status).toBe(1);
      expect(refused.stdout).not.toContain('paired');
      expect(refused.stdout).not.toContain('pairing');
      expect(refused.stderr).not.toContain(macKey);
    }
    expect(logOf(world, 'sudo', 'argv')).toBe(sudoBefore);

    expect(runDoor('status', '').stdout.trim()).toBe('pairing');
    const hand = runDoor('unlock', macKey);
    expect(hand.status).toBe(0);
    expect(hand.stdout.trim()).toBe('paired');
    expect((await run.exited).status).toBe(0);
  });

  it('ends the pairing wait when no key arrives in time', async () => {
    const world = trackedWorld();
    world.env.SERVER_VAULT_PAIR_TIMEOUT_S = '1';
    const { run } = await spawnSetup(world);
    const done = await run.exited;
    expect(done.status).toBe(4);
    expect(done.stderr).toContain('sudo server-vault pair');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
  });

  it('leaves the vault open after setup, formatted before the mount and sealed below it', async () => {
    const { world } = await pairedWorld(false);
    worlds.push(world);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
    expect(readdirSync(world.mountPoint).sort()).toEqual([
      'agents-home',
      'agents-logs',
      'agents-tmp',
      'agents-var-tmp',
      'agents-work',
      'checkout',
      'home',
      'logs',
      'state',
      'tmp',
      'var-tmp',
    ]);
    expect(logOf(world, 'chattr', 'argv').trim().split('\n').pop()).toContain('<+i>');
    expect(logOf(world, 'usermod', 'argv')).toContain('<--shell> </bin/sh>');
  });

  it('adds the agents folders to a vault that was made before they existed', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    const oldContents = join(world.ctlDir, 'vault-contents');
    for (const folder of ['checkout', 'state', 'home', 'tmp', 'var-tmp', 'logs']) {
      mkdirSync(join(oldContents, folder), { recursive: true });
    }
    writeFileSync(join(oldContents, 'home', 'old-marker.txt'), 'kept\n');
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toBe('unlocked');
    expect(readdirSync(world.mountPoint).sort()).toEqual([
      'agents-home',
      'agents-logs',
      'agents-tmp',
      'agents-var-tmp',
      'agents-work',
      'checkout',
      'home',
      'logs',
      'state',
      'tmp',
      'var-tmp',
    ]);
    expect(readFileSync(join(world.mountPoint, 'home', 'old-marker.txt'), 'utf8')).toBe('kept\n');
  });

  it('repairs the owner and mode of a folder that already stands in the vault', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    const oldContents = join(world.ctlDir, 'vault-contents');
    for (const folder of ['checkout', 'state', 'home', 'tmp', 'var-tmp', 'logs', 'agents-work']) {
      mkdirSync(join(oldContents, folder), { recursive: true });
    }
    const existing = join(oldContents, 'agents-home');
    mkdirSync(existing, { recursive: true });
    chmodSync(existing, 0o500);
    const target = join(world.mountPoint, 'agents-home');
    const chownsBefore = countIn(world, 'chown', 'argv', `<${target}>`);
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toBe('unlocked');
    expect(statSync(target).mode & 0o777).toBe(0o700);
    expect(countIn(world, 'chown', 'argv', `<${target}>`)).toBe(chownsBefore + 1);
    expect(logOf(world, 'chown', 'argv')).toContain('<10001:10001>');
  });

  it('refuses a symlink at a vault folder without changing its target', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    const outside = join(world.root, 'outside');
    mkdirSync(outside, { recursive: true });
    chmodSync(outside, 0o755);
    const contents = join(world.ctlDir, 'vault-contents');
    for (const folder of ['checkout', 'state', 'home', 'tmp', 'var-tmp', 'logs', 'agents-work', 'agents-tmp', 'agents-var-tmp', 'agents-logs']) {
      mkdirSync(join(contents, folder), { recursive: true });
    }
    symlinkSync(outside, join(contents, 'agents-home'));
    const target = join(world.mountPoint, 'agents-home');
    const chownsBefore = countIn(world, 'chown', 'argv', `<${target}>`);
    const run = runVault(world, ['unlock'], macKey);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('cannot be mounted');
    expect(statSync(outside).mode & 0o777).toBe(0o755);
    expect(countIn(world, 'chown', 'argv', `<${target}>`)).toBe(chownsBefore);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('cleans up after a setup that is stopped or lost its power', async () => {
    const world = trackedWorld();
    const { run } = await (async () => {
      const started = spawnVault(world, ['setup', '--size', '1', '--ssh-key', 'ssh-ed25519 AAAA test', '--compose-dir', '/srv/bots']);
      await waitFor(() => RECOVERY_PATTERN.test(started.stdoutText()));
      return { run: started };
    })();
    run.child.kill('SIGTERM');
    run.child.stdin?.end();
    await run.exited;
    expect(existsSync(`${world.vaultFile}.new`)).toBe(false);
    // Power loss leaves an open unfinished file behind.
    writeFileSync(`${world.vaultFile}.new`, 'rest');
    mkdirSync(join(world.root, 'dev', 'mapper'), { recursive: true });
    writeFileSync(join(world.root, 'dev', 'mapper', 'server-vault'), '');
    const again = await spawnSetup(world);
    await waitPairing(world);
    expect(runVault(world, ['unlock'], 'a1'.repeat(32)).stdout.trim()).toBe('paired');
    expect((await again.run.exited).status).toBe(0);
  });

  it('opens a vault again that was decrypted but never mounted', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    writeFileSync(join(world.root, 'dev', 'mapper', 'server-vault'), '');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('unlocked');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
  });

  it.each(['open-fault', 'mount-fault'])('does not blame the key for a fault of the disk (%s)', async (fault) => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    ctl(world, fault, '');
    expect(runVault(world, ['unlock'], macKey).status).toBe(4);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
  });

  it('keeps the old key of the Mac when the recovery key is wrong or no new Mac comes', async () => {
    const { world, macKey, recovery } = await pairedWorld(false);
    worlds.push(world);
    expect(runVault(world, ['pair'], `${'B'.repeat(40)}\n`).status).toBe(2);
    world.env.SERVER_VAULT_PAIR_TIMEOUT_S = '1';
    expect(runVault(world, ['pair'], `${recovery}\n`).status).toBe(4);
    expect(readFileSync(join(world.ctlDir, 'key1'), 'utf8')).toBe(macKey);
  });

  it('changes the door only for the right recovery key', async () => {
    const { world, recovery } = await pairedWorld(false);
    worlds.push(world);
    const doorKeys = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    const before = readFileSync(doorKeys, 'utf8');
    const line = 'ssh-ed25519 AAAANEWMAC new@mac';
    expect(runVault(world, ['pair', '--ssh-key', line], `${'B'.repeat(40)}\n`).status).toBe(2);
    expect(readFileSync(doorKeys, 'utf8')).toBe(before);
    const newKey = randomBytes(32).toString('hex');
    const pairRun = spawnVault(world, ['pair', '--ssh-key', line]);
    pairRun.write(`${recovery}\n`);
    await waitPairing(world);
    expect(runVault(world, ['unlock'], newKey).stdout.trim()).toBe('paired');
    expect((await pairRun.exited).status).toBe(0);
    expect(readFileSync(doorKeys, 'utf8')).toMatch(/^restrict,.* ssh-ed25519 AAAANEWMAC\n$/);
  });

  it('pairs nothing when the vault closes while the recovery key is typed', async () => {
    const { world, macKey, recovery } = await pairedWorld(false);
    worlds.push(world);
    const pairRun = spawnVault(world, ['pair']);
    await new Promise((settle) => setTimeout(settle, 500));
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    pairRun.write(`${recovery}\n`);
    const done = await pairRun.exited;
    expect(done.status).toBe(4);
    expect(done.stderr).toContain('open the vault first');
    expect(readFileSync(join(world.ctlDir, 'key1'), 'utf8')).toBe(macKey);
  });

  it('leaves the door alone when the recovery key is missing', async () => {
    const { world, macKey } = await pairedWorld();
    worlds.push(world);
    rmSync(join(world.ctlDir, 'key0'));
    expect(runVault(world, ['remove-mac-key'], '').status).toBe(4);
    expect(readFileSync(join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys'), 'utf8')).toContain('restrict');
    expect(runVault(world, ['unlock'], macKey).stdout.trim()).toBe('unlocked');
  });

  it('stores no short key even when one stands in the pipe', async () => {
    const { world, macKey, recovery } = await pairedWorld(false);
    worlds.push(world);
    const pairRun = spawnVault(world, ['pair']);
    pairRun.write(`${recovery}\n`);
    await waitPairing(world);
    writeFileSync(join(world.root, 'run', 'server-vault', 'pair.key'), 'x\n');
    const done = await pairRun.exited;
    expect(done.status).toBe(4);
    expect(done.stderr).toContain('wrong length');
    expect(readFileSync(join(world.ctlDir, 'key1'), 'utf8')).toBe(macKey);
  });

  it('keeps a compose folder given as a relative path', () => {
    const world = trackedWorld();
    const result = spawnSync(BASH, [SCRIPT, 'setup', '--size', '1', '--ssh-key', 'ssh-ed25519 AAAA x', '--compose-dir', 'no/such'], {
      env: world.env, cwd: '/', encoding: 'utf8', input: '', timeout: 30_000,
    });
    expect(result.status).toBe(4);
    expect(result.stderr).toMatch(/stands in \/.*no\/such/);
  });

  it('takes no SSH line that could add a second key to the door', () => {
    const world = trackedWorld();
    for (const line of ['ssh-ed25519 AAAA x\nssh-ed25519 BBBB', 'command="sh" ssh-ed25519 AAAA', 'ssh-rsa AAAA']) {
      expect(runVault(world, ['setup', '--size', '1', '--ssh-key', line, '--compose-dir', '/srv/bots'], '').status).toBe(1);
    }
    expect(existsSync(join(world.root, 'var'))).toBe(false);
  });

  it('answers the space word through the installed server-space', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    writeFileSync(join(world.root, 'etc', 'server-space.conf'), 'SERVER_FREE_GB=1\n');
    const run = runDoorCommand(world, 'space');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toMatch(/^(ok|low) server [0-9]+ [0-9]+$/);
    expect(logOf(world, 'sudo', 'argv')).toContain('server-space');
    expect(logOf(world, 'sudo', 'argv')).toContain('<check>');
    expect(logOf(world, 'sudo', 'argv')).toContain('<--short>');
  });

  it('refuses door words that are not the four whole words', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const sudoBefore = logOf(world, 'sudo', 'argv');
    for (const bad of ['space x', 'space;id', 'check', 'backup x', 'backup;id', 'backup --give-role-back', ' backup', 'backup-key', 'BACKUP']) {
      const refused = runDoorCommand(world, bad);
      expect(refused.status, bad).toBe(1);
      expect(refused.stderr).toContain('status');
      expect(refused.stderr).toContain('unlock');
      expect(refused.stderr).toContain('space');
      expect(refused.stderr).toContain('backup');
      expect(refused.stdout).not.toMatch(/^(ok|low) server /);
    }
    expect(logOf(world, 'sudo', 'argv')).toBe(sudoBefore);
  });

  /** Steers what the bots command in the container answers. */
  function answerBackup(world: World, body: string, words: string, code = 0): void {
    writeFileSync(join(world.ctlDir, 'backup-stdout'), body);
    writeFileSync(join(world.ctlDir, 'backup-stderr'), words);
    writeFileSync(join(world.ctlDir, 'backup-exit'), String(code));
  }

  it('sends one backup through the door with its length and checksum behind it', async () => {
    const { world } = await pairedWorld(false);
    worlds.push(world);
    const body = 'made-up encrypted bytes\nwith two lines';
    const sum = createHash('sha256').update(body).digest('hex');
    answerBackup(world, body, `a word of docker\nbots: backup streamed, ${body.length} bytes, sha256 ${sum}\n`);

    const early = runDoorCommand(world, 'backup');
    expect(early.status).toBe(4);
    expect(early.stderr).toContain('backup-key');
    expect(early.stdout).toBe('');

    expect(runVault(world, ['backup-key', BACKUP_PUBLIC_KEY], '').stdout).toBe('backup key stored\n');
    const run = runDoorCommand(world, 'backup');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toBe(`${body}\nbots-backup 1 ${String(body.length).padStart(15, '0')} ${sum}\n`);
    expect(run.stdout.length - body.length).toBe(96);
    expect(logOf(world, 'docker', 'argv')).toContain(`<exec> <-T> <bots> <node> </srv/bots/checkout/.skilled/bin/bots.cjs> <host> <backup> <-> <--give-role-back> <--recipient> <${BACKUP_PUBLIC_KEY}>`);
    expect(readFileSync(join(world.root, 'etc', 'sudoers.d', 'server-vault'), 'utf8')).toContain('/usr/local/sbin/server-vault backup,');
    expect(readdirSync(join(world.root, 'run', 'server-vault')).filter((name) => name.startsWith('backup.'))).toEqual([]);
  });

  it('sends no proof for a backup that failed or named no checksum, and its own code for a busy host', async () => {
    const { world } = await pairedWorld(false);
    worlds.push(world);
    expect(runVault(world, ['backup-key', BACKUP_PUBLIC_KEY], '').status).toBe(0);
    answerBackup(world, 'half', 'bots: backup-stream-broken: made up\n', 4);
    const failed = runDoorCommand(world, 'backup');
    expect(failed.status).toBe(4);
    expect(failed.stdout).toBe('half');
    expect(failed.stderr).toContain('backup-stream-broken');
    answerBackup(world, 'whole', 'no checksum here\n');
    expect(runDoorCommand(world, 'backup')).toMatchObject({ status: 4, stdout: 'whole' });
    answerBackup(world, '', 'bots: backup-busy: made up\n', 7);
    expect(runDoorCommand(world, 'backup')).toMatchObject({ status: 5, stdout: '' });
  });

  it('starts no backup while the vault is locked', async () => {
    const { world } = await pairedWorld(false);
    worlds.push(world);
    expect(runVault(world, ['backup-key', BACKUP_PUBLIC_KEY], '').status).toBe(0);
    expect(runVault(world, ['lock'], '').status).toBe(0);
    const dockerBefore = logOf(world, 'docker', 'argv');
    expect(runDoorCommand(world, 'backup')).toMatchObject({ status: 4, stdout: '' });
    expect(logOf(world, 'docker', 'argv')).toBe(dockerBefore);
  });

  it('stores only a public key and never repeats what it refused', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const conf = join(world.root, 'etc', 'server-vault.conf');
    const before = readFileSync(conf, 'utf8');
    const madeUpPrivate = `AGE-SECRET-KEY-1${'X'.repeat(58)}`;
    for (const bad of [madeUpPrivate, 'age1short', `${BACKUP_PUBLIC_KEY}\nCOMPOSE_DIR=/tmp`, `${BACKUP_PUBLIC_KEY} x`, '']) {
      const refused = runVault(world, ['backup-key', bad], '');
      expect(refused.status, bad).toBe(1);
      expect(refused.stderr).not.toContain('AGE-SECRET-KEY');
      expect(readFileSync(conf, 'utf8')).toBe(before);
    }
    expect(runVault(world, ['backup-key'], '').status).toBe(1);
    expect(runVault(world, ['backup-key', BACKUP_PUBLIC_KEY], '').status).toBe(0);
    expect(readFileSync(conf, 'utf8')).toBe(before.replace('BACKUP_KEY=\n', `BACKUP_KEY=${BACKUP_PUBLIC_KEY}\n`));
  });

  it('takes a long public key and refuses one past the limit', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    expect(runVault(world, ['backup-key', `age1${'q'.repeat(4000)}`], '').status).toBe(0);
    expect(runVault(world, ['backup-key', `age1${'q'.repeat(4001)}`], '').status).toBe(1);
  });

  it('uses no repeat count above the 255 that macOS allows', () => {
    for (const name of ['server-vault.sh', 'mac-unlock.sh', 'mac-backup.sh']) {
      const code = readFileSync(join(dirname(SCRIPT), name), 'utf8');
      const counts = [...code.matchAll(/[\])]\{(\d*)(?:,(\d*))?\}/g)].flatMap((match) => [Number(match[1] ?? 0), Number(match[2] ?? 0)]);
      expect(counts.length, name).toBeGreaterThan(0);
      expect(Math.max(...counts), name).toBeLessThanOrEqual(255);
    }
  });

  it('answers none at the door when server-space is not installed', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    rmSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'), { force: true });
    const sudoBefore = logOf(world, 'sudo', 'argv');
    const run = runDoorCommand(world, 'space');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout.trim()).toBe('none');
    expect(logOf(world, 'sudo', 'argv')).toBe(sudoBefore);
  });

  it('update-door renews the programs, door and rule and keeps the key file byte for byte', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const keysPath = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    const keysBefore = readFileSync(keysPath, 'utf8');
    const cryptBefore = logOf(world, 'cryptsetup', 'argv');
    const dockerBefore = logOf(world, 'docker', 'argv');
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
    const run = runVault(world, ['update-door'], '');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('door updated');
    expect(readFileSync(keysPath, 'utf8')).toBe(keysBefore);
    const rule = readFileSync(join(world.root, 'etc', 'sudoers.d', 'server-vault'), 'utf8');
    expect(rule).toContain('/usr/local/sbin/server-vault status');
    expect(rule).toContain('/usr/local/sbin/server-vault unlock');
    expect(rule).toContain('/usr/local/sbin/server-space check --short');
    const door = readFileSync(join(world.root, 'usr', 'local', 'sbin', 'server-vault-door'), 'utf8');
    expect(door).toContain('space)');
    expect(door).toContain('server-space');
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'))).toBe(true);
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-vault'))).toBe(true);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');
    expect(logOf(world, 'cryptsetup', 'argv')).toBe(cryptBefore);
    expect(logOf(world, 'docker', 'argv')).toBe(dockerBefore);
  });

  it('update-door leaves the old programs whole when the disk is full', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const sbin = join(world.root, 'usr', 'local', 'sbin');
    const names = readdirSync(sbin);
    const before = names.map((name) => readFileSync(join(sbin, name), 'utf8'));
    const bin = join(world.root, 'fullbin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'install'), '#!/bin/sh\nfor last in "$@"; do :; done\nprintf part > "$last"\nexit 1\n');
    chmodSync(join(bin, 'install'), 0o755);
    const run = spawnSync(BASH, [SCRIPT, 'update-door'], {
      env: { ...world.env, PATH: `${bin}:${world.env.PATH ?? ''}` },
      encoding: 'utf8',
      input: '',
      timeout: 30_000,
    });
    expect(run.status).not.toBe(0);
    expect(readdirSync(sbin)).toEqual(names);
    expect(names.map((name) => readFileSync(join(sbin, name), 'utf8'))).toEqual(before);
  });

  it('update-door leaves the old programs in place when the new rule cannot take its place', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const sbin = join(world.root, 'usr', 'local', 'sbin');
    const door = join(sbin, 'server-vault-door');
    writeFileSync(door, '#!/bin/sh\necho old door\n');
    const bin = join(world.root, 'nomove');
    mkdirSync(bin);
    writeFileSync(join(bin, 'mv'), '#!/bin/sh\nfor last in "$@"; do :; done\ncase "$last" in */sudoers.d/server-vault) exit 1 ;; esac\nexec /bin/mv "$@"\n');
    chmodSync(join(bin, 'mv'), 0o755);
    const run = spawnSync(BASH, [SCRIPT, 'update-door'], {
      env: { ...world.env, PATH: `${bin}:${world.env.PATH ?? ''}` },
      encoding: 'utf8',
      input: '',
      timeout: 30_000,
    });
    expect(run.status).not.toBe(0);
    expect(readFileSync(door, 'utf8')).toBe('#!/bin/sh\necho old door\n');
    expect(readdirSync(sbin).filter((name) => name.endsWith('.new'))).toEqual([]);
  });

  it('update-door refuses without a key of the Mac and changes nothing', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const keysPath = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    writeFileSync(keysPath, '');
    const rulePath = join(world.root, 'etc', 'sudoers.d', 'server-vault');
    const doorPath = join(world.root, 'usr', 'local', 'sbin', 'server-vault-door');
    const ruleBefore = readFileSync(rulePath, 'utf8');
    const doorBefore = readFileSync(doorPath, 'utf8');
    const run = runVault(world, ['update-door'], '');
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('key of the Mac');
    expect(readFileSync(rulePath, 'utf8')).toBe(ruleBefore);
    expect(readFileSync(doorPath, 'utf8')).toBe(doorBefore);
  });

  it('update-door refuses from the installed program and says to run it from the checkout', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    const keysPath = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    const rulePath = join(world.root, 'etc', 'sudoers.d', 'server-vault');
    const keysBefore = readFileSync(keysPath, 'utf8');
    const ruleBefore = readFileSync(rulePath, 'utf8');
    const installed = join(world.root, 'usr', 'local', 'sbin', 'server-vault');
    writeFileSync(installed, readFileSync(SCRIPT, 'utf8'));
    chmodSync(installed, 0o755);
    const result = spawnSync(BASH, [installed, 'update-door'], {
      env: world.env,
      encoding: 'utf8',
      input: '',
      timeout: 30_000,
    });
    expect(result.status).toBe(4);
    expect(result.stderr).toContain('from the checkout');
    expect(readFileSync(keysPath, 'utf8')).toBe(keysBefore);
    expect(readFileSync(rulePath, 'utf8')).toBe(ruleBefore);
  });

  it('update-door never fails when server-space.sh does not stand beside it', async () => {
    const { world } = await pairedWorld();
    worlds.push(world);
    rmSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'), { force: true });
    const keysPath = join(world.root, 'var', 'lib', 'bots-unlock', '.ssh', 'authorized_keys');
    const keysBefore = readFileSync(keysPath, 'utf8');
    const onlyDir = join(world.root, 'only');
    mkdirSync(onlyDir, { recursive: true });
    const copy = join(onlyDir, 'server-vault.sh');
    writeFileSync(copy, readFileSync(SCRIPT, 'utf8'));
    chmodSync(copy, 0o755);
    const result = spawnSync(BASH, [copy, 'update-door'], {
      env: world.env,
      encoding: 'utf8',
      input: '',
      timeout: 30_000,
    });
    expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(world.root, 'usr', 'local', 'sbin', 'server-space'))).toBe(false);
    expect(readFileSync(join(world.root, 'usr', 'local', 'sbin', 'server-vault-door'), 'utf8')).toContain('space)');
    expect(readFileSync(keysPath, 'utf8')).toBe(keysBefore);
  });
});

// The real cases run only as root on Linux with BOTS_VAULT_REAL=1.
// They use the real cryptsetup and mount with a small vault file.
// Docker stays a stand-in so no bot image has to exist for the trial.
const realEnabled =
  process.env.BOTS_VAULT_REAL === '1' && process.platform === 'linux' && process.geteuid?.() === 0;

describe.skipIf(!realEnabled)('server-vault.sh with the real cryptsetup', () => {
  it('sets up and locks and hides the marker and opens with both keys', async () => {
    const world = trackedWorld();
    for (const tool of ['cryptsetup', 'lsblk', 'fallocate', 'mount', 'umount', 'mountpoint', 'mkfs.ext4', 'chattr', 'chown', 'flock', 'visudo']) {
      rmSync(join(world.binDir, tool));
    }
    world.env.SERVER_VAULT_MAPPER_REAL = '1';
    world.env.SERVER_VAULT_PAIR_TIMEOUT_S = '120';
    const macKey = randomBytes(32).toString('hex');
    const marker = 'SECRET-MARKER-REAL-9173';

    const { run, recovery } = await spawnSetup(world, ['--size', '128M']);
    await waitPairing(world);

    const paired = runVault(world, ['unlock'], macKey);
    expect(paired.status).toBe(0);
    expect(paired.stdout.trim()).toBe('paired');
    expect((await run.exited).status).toBe(0);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('unlocked');
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    // The seal holds against root.
    expect(spawnSync('/bin/sh', ['-c', `echo x > '${world.mountPoint}/x'`]).status).not.toBe(0);

    const wrong = runVault(world, ['unlock'], randomBytes(32).toString('hex'));
    expect(wrong.status).toBe(2);
    expect(runVault(world, ['status'], '').stdout.trim()).toBe('locked');

    const opened = runVault(world, ['unlock'], macKey);
    expect(opened.status).toBe(0);
    expect(opened.stdout.trim()).toBe('unlocked');
    const markerFile = join(world.mountPoint, 'home', 'marker.txt');
    writeFileSync(markerFile, `${marker}\n`);
    spawnSync('sync', [], { stdio: 'ignore' });

    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    expect(existsSync(markerFile)).toBe(false);
    const vaultBytes = readFileSync(world.vaultFile, 'latin1');
    expect(vaultBytes.includes(marker)).toBe(false);

    const byRecovery = runVault(world, ['unlock'], recovery.toLowerCase());
    expect(byRecovery.status).toBe(0);
    expect(byRecovery.stdout.trim()).toBe('unlocked');
    expect(readFileSync(markerFile, 'utf8')).toContain(marker);

    const removed = runVault(world, ['remove-mac-key'], '');
    expect(removed.status, removed.stderr).toBe(0);
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
    expect(runVault(world, ['unlock'], macKey).status).toBe(2);
    const reopened = runVault(world, ['unlock'], recovery.replaceAll('-', ''));
    expect(reopened.status).toBe(0);
    expect(reopened.stdout.trim()).toBe('unlocked');
    expect(runVault(world, ['lock'], '').stdout.trim()).toBe('locked');
  }, 300_000);
});
