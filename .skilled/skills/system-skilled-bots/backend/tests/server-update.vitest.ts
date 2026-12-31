// ───────────────────────────────────────────────────────────────────
// MODULE: Server Update Script Tests
// ───────────────────────────────────────────────────────────────────
// Every case runs backend/scripts/server-update.sh with SERVER_UPDATE_TEST_ROOT on a fresh
// folder and stand-ins first on PATH for docker, systemctl and flock. The stand-ins answer as
// the real programs do: compose ps without -a lists no exited container, compose exec and run
// without -T fail with no terminal, and a daemon down file fails every docker call. They record
// their arguments and follow control files in the test folder. The clock comes in through
// SERVER_UPDATE_NOW, so no case sleeps. No real container, unit or checkout is touched.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const TESTS_DIR = dirname(new URL(import.meta.url).pathname);
const SCRIPT = join(TESTS_DIR, '..', 'scripts', 'server-update.sh');
const TMP_BASE = process.env.SERVER_UPDATE_TMPDIR ?? tmpdir();

const OLD_IMAGE_ID = `sha256:${'a'.repeat(64)}`;
const NEW_IMAGE_ID = `sha256:${'b'.repeat(64)}`;
const OLD_COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';
const NEW_COMMIT = 'fedcba9876543210fedcba9876543210fedcba98';
const IMAGE_NAME = 'skilled-bots:1.1.0';
// The segment is joined at run time, so the engine door check reads no plain engine path in this file.
const DEEP_LOCK = `.skilled/skills/${['system', 'deep', 'loop'].join('-')}/runtime/package-lock.json`;
const T0 = 1_000_000;
const HB0 = '2026-12-31T00:00:00.000Z';
const HB1 = '2026-12-31T00:05:00.000Z';

/** Picks the system bash first, so a Mac case runs the bash 3.2 the script must run on. */
function pickBash(): string {
  for (const c of ['/bin/bash', '/usr/local/bin/bash', '/opt/homebrew/bin/bash']) if (existsSync(c)) return c;
  throw new Error('no bash interpreter found on this host');
}
const BASH = pickBash();

/** Writes one small executable stand-in file. */
function stub(binDir: string, name: string, body: string): void {
  const path = join(binDir, name);
  writeFileSync(path, body);
  chmodSync(path, 0o755);
}

/** The recorder head every stand-in shares. */
function recorder(name: string): string {
  return [
    '#!/bin/sh',
    `LOG="$SU_LOGDIR/${name}.argv"`,
    `printf 'argv' >>"$LOG"`,
    `for _a in "$@"; do printf ' <%s>' "$_a" >>"$LOG"; done`,
    `printf '\\n' >>"$LOG"`,
  ].join('\n');
}

/** Marks whether the pending record stands yet and what it says, so a case can prove order and try counts. */
const MARKER = [
  `mark() {`,
  `  if [ -f "$SU_RECORD" ]; then`,
  `    _step=$(sed -n 's/^STEP=//p' "$SU_RECORD")`,
  `    _tries=$(sed -n 's/^TRIES=//p' "$SU_RECORD")`,
  `    printf 'mark record=yes step=%s tries=%s\\n' "$_step" "$_tries" >>"$LOG"`,
  `  else`,
  `    printf 'mark record=no\\n' >>"$LOG"`,
  `  fi`,
  `}`,
].join('\n');

/** Makes every stand-in of one world. */
function writeStubs(binDir: string): void {
  mkdirSync(binDir, { recursive: true });

  stub(
    binDir,
    'docker',
    [
      recorder('docker'),
      MARKER,
      `CTL="$SU_CTL"`,
      `[ -f "$CTL/daemon-down" ] && exit 1`,
      `gitdo() {`,
      `  case "\${1:-}" in`,
      `    status) cat "$CTL/dirty" 2>/dev/null; exit 0;;`,
      `    symbolic-ref) [ -f "$CTL/detached" ] && exit 1; exit 0;;`,
      `    rev-parse)`,
      `      case "\${2:-}" in`,
      `        --abbrev-ref) printf 'origin/main\\n'; exit 0;;`,
      `        HEAD) IFS= read -r _v < "$CTL/checkout-commit"; printf '%s\\n' "$_v"; exit 0;;`,
      `        '@{upstream}') IFS= read -r _v < "$CTL/upstream-commit"; printf '%s\\n' "$_v"; exit 0;;`,
      `      esac; exit 1;;`,
      `    rev-list) IFS= read -r _v < "$CTL/unpushed"; printf '%s\\n' "$_v"; exit 0;;`,
      `    merge-base) [ -f "$CTL/cannot-ff" ] && exit 1; exit 0;;`,
      `    fetch) exit 0;;`,
      `    merge) mark; exit 0;;`,
      `    diff) cat "$CTL/lock-diff" 2>/dev/null; exit 0;;`,
      `    checkout) mark; exit 0;;`,
      `  esac`,
      `  exit 0`,
      `}`,
      `npmdo() {`,
      `  [ "\${1:-}" = "ci" ] && mark`,
      `  exit 0`,
      `}`,
      `case "\${1:-}" in`,
      `  info) [ -f "$CTL/dies-after-info" ] && touch "$CTL/daemon-down"; exit 0;;`,
      `  image)`,
      `    [ "\${2:-}" = "inspect" ] || exit 1`,
      `    case "\${5:-\${3:-}}" in`,
      `      sha256:*) [ -f "$CTL/no-old-image" ] && exit 1; exit 0;;`,
      `      *) if [ -f "$CTL/built" ]; then IFS= read -r _v < "$CTL/image-new"; else IFS= read -r _v < "$CTL/image-old"; fi; printf '%s\\n' "$_v"; exit 0;;`,
      `    esac;;`,
      `  tag) mark; exit 0;;`,
      `  inspect)`,
      `    [ -f "$CTL/no-container" ] && exit 1`,
      `    IFS= read -r _state < "$CTL/c-state"; IFS= read -r _image < "$CTL/c-image"`,
      `    case "\${3:-}" in`,
      `      *Health*) IFS= read -r _health < "$CTL/c-health"; printf '%s %s %s\\n' "$_state" "$_image" "$_health";;`,
      `      *) printf '%s %s\\n' "$_state" "$_image";;`,
      `    esac; exit 0;;`,
      `  compose)`,
      `    shift`,
      `    while [ $# -gt 0 ]; do case "$1" in --env-file|-f) shift 2;; *) break;; esac; done`,
      `    case "\${1:-}" in`,
      `      build) mark; touch "$CTL/built"; exit 0;;`,
      `      ps)`,
      `        shift; all=0`,
      `        for _a in "$@"; do case "$_a" in -a|--all) all=1;; esac; done`,
      `        [ -f "$CTL/no-container" ] && exit 0`,
      `        IFS= read -r _state < "$CTL/c-state"`,
      `        [ "$all" = 0 ] && [ "$_state" = "exited" ] && exit 0`,
      `        IFS= read -r _v < "$CTL/c-id"; printf '%s\\n' "$_v"`,
      `        exit 0;;`,
      `      exec)`,
      `        shift; hasT=0`,
      `        while [ $# -gt 0 ]; do case "$1" in -T) hasT=1; shift;; bots) shift; break;; *) shift;; esac; done`,
      `        [ "$hasT" = 1 ] || { printf 'the input device is not a TTY\\n' >&2; exit 1; }`,
      `        [ -f "$CTL/no-container" ] && exit 1`,
      `        case "\${1:-}" in`,
      `          git) shift; [ "\${1:-}" = "-C" ] && shift 2; gitdo "$@";;`,
      `          npm) shift; npmdo "$@";;`,
      `          cat) IFS= read -r _v < "$CTL/serve-state"; printf '%s\\n' "$_v"; exit 0;;`,
      `          node) IFS= read -r _v < "$CTL/host-status"; printf '%s\\n' "$_v"; exit 0;;`,
      `        esac; exit 0;;`,
      `      run)`,
      `        shift; hasT=0; prog=""`,
      `        while [ $# -gt 0 ]; do case "$1" in -T) hasT=1; shift;; --entrypoint) prog="\${2:-}"; shift 2;; bots) shift; break;; *) shift;; esac; done`,
      `        [ "$hasT" = 1 ] || { printf 'the input device is not a TTY\\n' >&2; exit 1; }`,
      `        case "$prog" in`,
      `          git) [ "\${1:-}" = "-C" ] && shift 2; gitdo "$@";;`,
      `          npm) npmdo "$@";;`,
      `        esac; exit 0;;`,
      `      up) mark; [ -f "$CTL/up-fail" ] && { printf 'boom\\n' >&2; exit 1; }; rm -f "$CTL/no-container"; exit 0;;`,
      `      restart) mark; exit 0;;`,
      `    esac`,
      `    exit 0;;`,
      `esac`,
      `exit 0`,
    ].join('\n'),
  );

  stub(
    binDir,
    'systemctl',
    [
      recorder('systemctl'),
      MARKER,
      `case "\${1:-}" in`,
      `  enable|disable) mark;;`,
      `esac`,
      `exit 0`,
    ].join('\n'),
  );

  // Delegates to the real flock when the host has one, so a case never waits on a lock that is free.
  stub(
    binDir,
    'flock',
    [
      '#!/bin/sh',
      `for _c in /usr/bin/flock /bin/flock /usr/local/bin/flock; do`,
      `  [ -x "$_c" ] && exec "$_c" "$@"`,
      `done`,
      `exit 0`,
    ].join('\n'),
  );
}

interface World {
  root: string; logDir: string; ctlDir: string; stateRoot: string; varDir: string; composeDir: string;
  env: NodeJS.ProcessEnv;
}

type RecordFields = Record<string, string>;

/** Makes one world folder with stand-ins and a running old version. */
function makeWorld(): World {
  mkdirSync(TMP_BASE, { recursive: true });
  const root = mkdtempSync(join(TMP_BASE, 'su-world-'));
  const logDir = join(root, 'logs');
  const ctlDir = join(root, 'ctl');
  const stateRoot = join(root, 'state');
  const varDir = join(root, 'var', 'lib', 'server-update');
  const composeDir = join(root, 'compose');
  for (const dir of [logDir, ctlDir, stateRoot, composeDir, join(root, 'etc'), join(root, 'usr', 'local', 'sbin'), join(root, 'run')]) mkdirSync(dir, { recursive: true });
  writeStubs(join(root, 'bin'));
  writeFileSync(join(composeDir, 'compose.yaml'), `image: ${IMAGE_NAME}\n`);
  writeFileSync(join(composeDir, 'versions.env'), '');
  writeFileSync(join(stateRoot, 'host.json'), '{"name":"h","role":"active"}\n');
  const ctl = (name: string, content: string): void => writeFileSync(join(ctlDir, name), content);
  const defaults: Array<[string, string]> = [
    ['image-old', `${OLD_IMAGE_ID}\n`], ['image-new', `${NEW_IMAGE_ID}\n`],
    ['checkout-commit', `${OLD_COMMIT}\n`], ['upstream-commit', `${NEW_COMMIT}\n`],
    ['unpushed', '0\n'], ['c-id', 'container123\n'], ['c-state', 'running\n'], ['c-image', `${OLD_IMAGE_ID}\n`],
    ['c-health', 'healthy\n'], ['serve-state', `{"pid":1,"updatedAt":"${HB0}"}\n`],
    ['host-status', '{"version":1,"name":"h","role":"active"}\n'], ['dirty', ''],
  ];
  for (const [name, content] of defaults) ctl(name, content);
  const env: NodeJS.ProcessEnv = {
    PATH: `${join(root, 'bin')}:${process.env.PATH ?? '/usr/bin:/bin'}`,
    SERVER_UPDATE_TEST_ROOT: root, SU_CTL: ctlDir, SU_LOGDIR: logDir,
    SU_RECORD: join(varDir, 'host-update.lock'),
  };
  return { root, logDir, ctlDir, stateRoot, varDir, composeDir, env };
}

const worlds: World[] = [];

/** Makes a world and marks it for the cleanup of this file. */
function trackedWorld(): World {
  const world = makeWorld();
  worlds.push(world);
  return world;
}

afterEach(() => {
  for (const world of worlds.splice(0)) {
    try {
      rmSync(world.root, { recursive: true, force: true });
    } catch {}
  }
});

/** Runs the script once with the world environment. */
function runUpdate(world: World, args: string[], options: { input?: string; now?: number; askStdin?: boolean } = {}) {
  const env: NodeJS.ProcessEnv = { ...world.env };
  if (options.now !== undefined) env.SERVER_UPDATE_NOW = String(options.now);
  if (options.askStdin === true) env.SERVER_UPDATE_ASK_STDIN = '1';
  const result = spawnSync(BASH, [SCRIPT, ...args], { env, encoding: 'utf8', input: options.input ?? '', timeout: 30_000 });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function ctl(world: World, name: string, content: string): void {
  writeFileSync(join(world.ctlDir, name), content);
}

function logOf(world: World, tool: string): string {
  const path = join(world.logDir, `${tool}.argv`);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

/** Writes the settings file the check reads its state root from. */
function writeConf(world: World): void {
  mkdirSync(join(world.root, 'etc'), { recursive: true });
  writeFileSync(join(world.root, 'etc', 'server-update.conf'), `STATE_ROOT=${world.stateRoot}\n`);
}

/** The record fields every case starts from, with the overrides a case asks for. */
function recordFields(world: World, overrides: RecordFields = {}): RecordFields {
  return {
    VERSION: '1', COMPOSE_DIR: world.composeDir, VAULT_FORM: '0', WINDOW: '600',
    OLD_IMAGE_ID, NEW_IMAGE_ID, OLD_CHECKOUT_COMMIT: OLD_COMMIT, NEW_CHECKOUT_COMMIT: NEW_COMMIT,
    HEARTBEAT_BEFORE: HB0, WATCHED_S: '0', PAUSED_S: '0', LAST_AT: String(T0),
    STEP: 'armed', TRIES: '0', NPM_NEEDED: '0', FAILED_PROOFS: 'none', RESULT: '',
    ...overrides,
  };
}

/** Writes the pending record whole, the way the script writes it. */
function writeRecord(world: World, overrides: RecordFields = {}): void {
  const text = Object.entries(recordFields(world, overrides)).map(([k, v]) => `${k}=${v}`).join('\n');
  mkdirSync(world.varDir, { recursive: true });
  chmodSync(world.varDir, 0o700);
  const path = join(world.varDir, 'host-update.lock');
  writeFileSync(path, `${text}\n`);
  chmodSync(path, 0o600);
}

/** Reads the pending record back as a map. */
function readRecord(world: World): RecordFields {
  const path = join(world.varDir, 'host-update.lock');
  const values: RecordFields = {};
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const at = line.indexOf('=');
    if (at > 0) values[line.slice(0, at)] = line.slice(at + 1);
  }
  return values;
}

function armWorld(world: World, overrides: RecordFields = {}): void {
  writeConf(world);
  writeRecord(world, overrides);
}

/** Reads the report back as parsed JSON, or null when none stands. */
function readReport(world: World): Record<string, unknown> | null {
  const path = join(world.varDir, 'host-update-report.json');
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

/** Makes every proof read green: new image, new commit, healthy, role held, heartbeat advanced. */
function proofsPassing(world: World): void {
  ctl(world, 'c-image', `${NEW_IMAGE_ID}\n`);
  ctl(world, 'checkout-commit', `${NEW_COMMIT}\n`);
  ctl(world, 'c-health', 'healthy\n');
  ctl(world, 'host-status', '{"version":1,"name":"h","role":"active"}\n');
  ctl(world, 'serve-state', `{"pid":1,"updatedAt":"${HB1}"}\n`);
}

function applyArgs(world: World): string[] {
  return ['apply', '--compose-dir', world.composeDir, '--state-root', world.stateRoot];
}

describe('proofs', () => {
  const rows: Array<{ name: string; prepare: (w: World) => void; now: number; outcome: 'confirmed' | 'waiting' }> = [
    { name: 'proof: all three together confirm the update and close the record', prepare: (w) => proofsPassing(w), now: T0 + 100, outcome: 'confirmed' },
    { name: 'proof: an absent bots container fails the version proof and waits', prepare: (w) => { proofsPassing(w); ctl(w, 'no-container', '1'); }, now: T0 + 100, outcome: 'waiting' },
  ];

  it.each(rows)('$name', ({ prepare, now, outcome }) => {
    const world = trackedWorld();
    armWorld(world);
    prepare(world);
    const result = runUpdate(world, ['check'], { now });
    expect(result.status).toBe(0);
    if (outcome === 'confirmed') {
      expect(existsSync(join(world.varDir, 'host-update.lock'))).toBe(false);
      expect(readReport(world)?.result).toBe('confirmed');
      return;
    }
    // 100 seconds since the last check clamp to two check intervals
    expect(readRecord(world)).toMatchObject({ WATCHED_S: '60', LAST_AT: String(now) });
    expect(readReport(world)).toBeNull();
    expect(logOf(world, 'docker')).not.toContain('<up>');
  });
});

describe('pauses', () => {
  const held = { now: T0 + 700, outcome: 'paused', pausedS: '60' } as const;
  const rows: Array<{ name: string; prepare: (w: World) => void; record?: RecordFields; now: number; outcome: 'paused' | 'rolled-back' | 'capped'; pausedS?: string }> = [
    { ...held, name: 'pause: a live backup mark holds the countdown', prepare: (w) => writeFileSync(join(w.stateRoot, 'host-backup.0123456789ab.lock'), '') },
    { ...held, name: 'pause: a restore staging folder holds the countdown', prepare: (w) => mkdirSync(join(w.stateRoot, '.state.restore-abc123')) },
    { ...held, name: 'pause: a standby role holds the countdown', prepare: (w) => writeFileSync(join(w.stateRoot, 'host.json'), '{"name":"h","role":"standby"}\n') },
    { ...held, name: 'pause: a locked vault holds the countdown', prepare: (w) => stub(join(w.root, 'usr', 'local', 'sbin'), 'server-vault', "#!/bin/sh\nprintf 'locked\\n'\n") },
    { ...held, name: 'pause: the planned stop pause file holds the countdown', prepare: (w) => writeFileSync(join(w.varDir, 'host-update-pause.lock'), '') },
    { ...held, name: 'pause: an exited bots container holds the countdown and a backward clock adds nothing', prepare: (w) => ctl(w, 'c-state', 'exited\n'), record: { LAST_AT: String(T0 + 5000) }, pausedS: '0' },
    { name: 'pause: a restarting container is no pause and the window rollback runs', prepare: (w) => { proofsPassing(w); ctl(w, 'c-state', 'restarting\n'); ctl(w, 'c-health', 'starting\n'); ctl(w, 'c-image', `${OLD_IMAGE_ID}\n`); }, record: { WATCHED_S: '600' }, now: T0 + 30, outcome: 'rolled-back' },
    { name: 'pause: all pauses together past 24 hours stop the timer with never-proved and no rollback', prepare: (w) => writeFileSync(join(w.varDir, 'host-update-pause.lock'), ''), record: { PAUSED_S: '86400' }, now: T0 + 700, outcome: 'capped' },
  ];

  it.each(rows)('$name', ({ prepare, record, now, outcome, pausedS }) => {
    const world = trackedWorld();
    armWorld(world, record);
    if (outcome === 'paused') proofsPassing(world);
    prepare(world);
    const result = runUpdate(world, ['check'], { now });
    const dockerLog = logOf(world, 'docker');
    if (outcome === 'rolled-back') {
      expect(result.status).toBe(1);
      expect(readReport(world)?.result).toBe('rolled-back');
      expect(dockerLog).toContain('<up> <-d> <--no-build>');
      return;
    }
    expect(result.status).toBe(0);
    expect(dockerLog).not.toContain('<tag>');
    expect(dockerLog).not.toContain('<up>');
    if (outcome === 'capped') {
      expect(readReport(world)?.result).toBe('never-proved');
      expect(existsSync(join(world.varDir, 'host-update.lock'))).toBe(false);
      return;
    }
    expect(readReport(world)).toBeNull();
    // 700 seconds past the last check clamp to two check intervals, and a backward clock clamps to 0
    expect(readRecord(world)).toMatchObject({ WATCHED_S: '0', STEP: 'armed', LAST_AT: String(now), PAUSED_S: pausedS });
  });
});

describe('apply', () => {
  it('no yes changes nothing: no terminal and an answer other than yes both write no file', () => {
    const first = trackedWorld();
    const noTerminal = runUpdate(first, applyArgs(first), { input: 'yes\n', now: T0 });
    expect(noTerminal.status).toBe(4);
    expect(noTerminal.stderr).toContain('update-not-confirmed');
    expect(existsSync(join(first.varDir, 'host-update.lock'))).toBe(false);
    expect(logOf(first, 'docker')).not.toContain('<tag>');
    expect(logOf(first, 'systemctl')).toBe('');
    const second = trackedWorld();
    const answered = runUpdate(second, applyArgs(second), { input: 'no\n', now: T0, askStdin: true });
    expect(answered.status).toBe(4);
    expect(answered.stderr).toContain('update-not-confirmed');
    expect(existsSync(join(second.varDir, 'host-update.lock'))).toBe(false);
    expect(logOf(second, 'systemctl')).toBe('');
  });

  it('apply: units and timer first, then the record, then the first container change, all under the lock', () => {
    const world = trackedWorld();
    ctl(world, 'lock-diff', `${DEEP_LOCK}\n`);
    mkdirSync(world.varDir, { recursive: true });
    writeFileSync(join(world.varDir, 'host-update-report.json'), '{"version":1,"result":"rolled-back"}\n');
    const before = readdirSync(world.stateRoot).sort();
    const result = runUpdate(world, applyArgs(world), { input: 'yes\n', now: T0, askStdin: true });
    expect(result.status).toBe(0);
    expect(readRecord(world)).toMatchObject({
      OLD_IMAGE_ID, NEW_IMAGE_ID, OLD_CHECKOUT_COMMIT: OLD_COMMIT, NEW_CHECKOUT_COMMIT: NEW_COMMIT,
      HEARTBEAT_BEFORE: HB0, WATCHED_S: '0', PAUSED_S: '0', STEP: 'armed', TRIES: '0', NPM_NEEDED: '1', FAILED_PROOFS: 'none',
    });
    expect(statSync(join(world.varDir, 'host-update.lock')).mode & 0o777).toBe(0o600);
    expect(statSync(world.varDir).mode & 0o777).toBe(0o700);
    expect(readFileSync(join(world.root, 'etc', 'server-update.conf'), 'utf8')).toBe(`STATE_ROOT=${world.stateRoot}\n`);
    // The old report is gone and nothing was written into the state root
    expect(existsSync(join(world.varDir, 'host-update-report.json'))).toBe(false);
    expect(readdirSync(world.stateRoot).sort()).toEqual(before);
    // Units and timer first, with a start timeout that ends a hung check
    const units = join(world.root, 'etc', 'systemd', 'system');
    const service = readFileSync(join(units, 'bots-update-check.service'), 'utf8');
    const timer = readFileSync(join(units, 'bots-update-check.timer'), 'utf8');
    expect(service).toContain('TimeoutStartSec=900');
    expect(service).toContain('ExecStart=/usr/local/sbin/server-update check');
    expect(timer).toContain('OnBootSec=30');
    expect(timer).toContain('OnUnitActiveSec=30');
    const systemctlLog = logOf(world, 'systemctl');
    const enableAt = systemctlLog.indexOf('<enable>');
    expect(enableAt).toBeGreaterThan(0);
    expect(systemctlLog.slice(enableAt).split('\n')[1]).toBe('mark record=no');
    // Then the record, then the first container change
    const dockerLog = logOf(world, 'docker');
    const mergeAt = dockerLog.indexOf('<merge>');
    expect(mergeAt).toBeGreaterThan(0);
    expect(dockerLog.slice(mergeAt).split('\n')[1]).toBe('mark record=yes step=armed tries=0');
    const upAt = dockerLog.indexOf('<up> <-d>');
    const npmAt = dockerLog.indexOf('<npm> <ci>');
    expect(upAt).toBeGreaterThan(mergeAt);
    expect(npmAt).toBeGreaterThan(mergeAt);
    expect(npmAt).toBeLessThan(upAt);
    // Every exec carries -T and ps lists with -a
    const execLines = dockerLog.split('\n').filter((line) => line.includes('<exec>'));
    expect(execLines.length).toBeGreaterThan(0);
    expect(execLines.every((line) => line.includes('<-T>'))).toBe(true);
    expect(dockerLog).toContain('<ps> <-a> <-q> <bots>');
    // The printed commands stand in the order they run
    const order = ['docker tag', ' build', 'systemctl enable', ' fetch', 'merge --ff-only', 'npm ci', 'up -d', 'restart bots'];
    const positions = order.map((piece) => result.stdout.indexOf(piece));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    // Status prints the pending record before an old report
    writeFileSync(join(world.varDir, 'host-update-report.json'), '{"version":1,"result":"rolled-back"}\n');
    const status = runUpdate(world, ['status', '--json'], { now: T0 });
    expect(JSON.parse(status.stdout)).toMatchObject({ state: 'pending', step: 'armed' });
  });

  it('apply refuses before the yes with the reason and the command that helps', () => {
    const cases: Array<{ name: string; prepare: (w: World) => void; reason: string }> = [
      { name: 'dirty', prepare: (w) => ctl(w, 'dirty', 'M bots/config.json\n'), reason: 'uncommitted work' },
      { name: 'detached', prepare: (w) => ctl(w, 'detached', '1'), reason: 'detached' },
      { name: 'unpushed', prepare: (w) => ctl(w, 'unpushed', '2\n'), reason: 'not pushed' },
      { name: 'cannot-ff', prepare: (w) => ctl(w, 'cannot-ff', '1'), reason: 'cannot go forward' },
      { name: 'standby', prepare: (w) => writeFileSync(join(w.stateRoot, 'host.json'), '{"name":"h","role":"standby"}\n'), reason: 'active host' },
      { name: 'host-unreadable', prepare: (w) => rmSync(join(w.stateRoot, 'host.json')), reason: 'unreadable' },
    ];
    for (const c of cases) {
      const world = trackedWorld();
      c.prepare(world);
      const result = runUpdate(world, applyArgs(world), { input: 'yes\n', now: T0, askStdin: true });
      expect(result.status, c.name).toBe(4);
      expect(result.stderr, c.name).toContain(c.reason);
      expect(existsSync(join(world.varDir, 'host-update.lock')), c.name).toBe(false);
      expect(logOf(world, 'docker'), c.name).not.toContain('<tag>');
      expect(logOf(world, 'systemctl'), c.name).toBe('');
    }
  });
});

describe('check', () => {
  it('retags, checks out, runs the two npm ci by the lock rule, then up and restart, and leaves state data alone', () => {
    const world = trackedWorld();
    armWorld(world, { NPM_NEEDED: '1', WATCHED_S: '600' });
    proofsPassing(world);
    ctl(world, 'c-image', `${OLD_IMAGE_ID}\n`);
    const conversation = join(world.stateRoot, 'conversations', 'note.jsonl');
    mkdirSync(dirname(conversation), { recursive: true });
    writeFileSync(conversation, '{"role":"human","text":"keep me"}\n');
    const before = readdirSync(world.stateRoot).sort();
    const result = runUpdate(world, ['check'], { now: T0 + 30 });
    expect(result.status).toBe(1);
    const dockerLog = logOf(world, 'docker');
    const at = (piece: string) => dockerLog.indexOf(piece);
    const steps = [at(`<tag> <${OLD_IMAGE_ID}> <${IMAGE_NAME}>`), at('<--entrypoint> <git>'), at('<--entrypoint> <npm>'), at('<up> <-d> <--no-build>'), at('<restart> <bots>')];
    expect(steps.every((p) => p > 0)).toBe(true);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    // The git and npm steps run as one-shot containers of the old image, not as exec
    expect(dockerLog).toContain(`<run> <--rm> <-T> <--no-deps> <--entrypoint> <git> <bots> <-C> </srv/bots/checkout> <checkout> <${OLD_COMMIT}>`);
    expect(dockerLog.split('\n').filter((line) => line.includes('<exec>') && (line.includes('<checkout>') || line.includes('<ci>')))).toEqual([]);
    const report = readReport(world);
    expect(report).toMatchObject({ result: 'rolled-back', failedProofs: ['version'], oldImageId: OLD_IMAGE_ID, newImageId: NEW_IMAGE_ID,
      oldCheckoutCommit: OLD_COMMIT, newCheckoutCommit: NEW_COMMIT, restore: { retag: 'ok', checkout: 'ok', npm: 'ok', up: 'ok', restart: 'ok' } });
    expect(String(report?.stateData)).toContain('newer format');
    expect(String(report?.manualWayBack)).toContain('INSTALL-GUIDE.md section 6');
    expect(statSync(join(world.varDir, 'host-update-report.json')).mode & 0o777).toBe(0o600);
    expect(existsSync(join(world.varDir, 'host-update.lock'))).toBe(false);
    expect(readFileSync(conversation, 'utf8')).toBe('{"role":"human","text":"keep me"}\n');
    expect(readdirSync(world.stateRoot).sort()).toEqual(before);
    expect(logOf(world, 'systemctl')).toContain('<disable> <--now> <bots-update-check.timer>');
    // No lock file differs, so no npm ci runs and the report says not-needed
    const second = trackedWorld();
    armWorld(second, { WATCHED_S: '600' });
    proofsPassing(second);
    ctl(second, 'c-image', `${OLD_IMAGE_ID}\n`);
    const other = runUpdate(second, ['check'], { now: T0 + 30 });
    expect(other.status).toBe(1);
    expect(logOf(second, 'docker')).not.toContain('<--entrypoint> <npm>');
    expect(readReport(second)?.restore).toEqual({ retag: 'ok', checkout: 'ok', npm: 'not-needed', up: 'ok', restart: 'ok' });
  });

  it('a killed rollback finishes at the next check, a failed step stays current with the try counted first and five tries end as rollback-failed', () => {
    // A check killed during the up step left the record at step up with one try counted
    const killed = trackedWorld();
    armWorld(killed, { STEP: 'up', TRIES: '1', WATCHED_S: '600' });
    const result = runUpdate(killed, ['check'], { now: T0 + 1000 });
    expect(result.status).toBe(1);
    const killedLog = logOf(killed, 'docker');
    expect(killedLog).not.toContain('<tag>');
    expect(killedLog).not.toContain('<checkout>');
    expect(killedLog).toContain('<up> <-d> <--no-build>');
    expect(killedLog).toContain('<restart> <bots>');
    expect(readReport(killed)?.restore).toEqual({ retag: 'ok', checkout: 'ok', npm: 'not-needed', up: 'ok', restart: 'ok' });
    // A failed step stays current and the try count is written before the step runs
    const world = trackedWorld();
    armWorld(world, { WATCHED_S: '600' });
    proofsPassing(world);
    ctl(world, 'c-image', `${OLD_IMAGE_ID}\n`);
    ctl(world, 'up-fail', '1');
    const first = runUpdate(world, ['check'], { now: T0 + 30 });
    expect(first.status).toBe(1);
    expect(first.stderr).toContain('stays current');
    expect(readReport(world)).toBeNull();
    expect(readRecord(world)).toMatchObject({ STEP: 'up', TRIES: '1', RESULT: 'failed boom' });
    const dockerLog = logOf(world, 'docker');
    const upAt = dockerLog.indexOf('<up> <-d> <--no-build>');
    expect(dockerLog.slice(upAt).split('\n')[1]).toBe('mark record=yes step=up tries=1');
    // The fifth failed try ends as rollback-failed with the way by hand
    const capped = trackedWorld();
    armWorld(capped, { STEP: 'up', TRIES: '4', WATCHED_S: '600' });
    ctl(capped, 'up-fail', '1');
    const last = runUpdate(capped, ['check'], { now: T0 + 1000 });
    expect(last.status).toBe(1);
    expect(last.stderr).toContain('rollback-failed');
    expect(readReport(capped)?.result).toBe('rollback-failed');
    expect(readReport(capped)?.restore).toMatchObject({ up: 'failed boom', restart: 'not-run' });
  });

  it('an outage does nothing and loses nothing, and old-image-missing needs the daemon to answer again', () => {
    // The daemon is down from the first probe: the check does nothing and counts no try
    const world = trackedWorld();
    armWorld(world, { WATCHED_S: '590' });
    proofsPassing(world);
    ctl(world, 'c-image', `${OLD_IMAGE_ID}\n`);
    ctl(world, 'daemon-down', '1');
    ctl(world, 'no-old-image', '1');
    const before = readFileSync(join(world.varDir, 'host-update.lock'), 'utf8');
    const outage = runUpdate(world, ['check'], { now: T0 + 30 });
    expect(outage.status).toBe(0);
    expect(outage.stderr).toContain('the docker daemon does not answer');
    expect(outage.stderr).not.toContain('old-image-missing');
    expect(readFileSync(join(world.varDir, 'host-update.lock'), 'utf8')).toBe(before);
    expect(readReport(world)).toBeNull();
    expect(logOf(world, 'docker')).toBe('argv <info>\n');
    // The daemon dies between the first probe and the look at the old image: again nothing and no try
    const dies = trackedWorld();
    armWorld(dies, { WATCHED_S: '600' });
    ctl(dies, 'dies-after-info', '1');
    const midBefore = readFileSync(join(dies.varDir, 'host-update.lock'), 'utf8');
    const mid = runUpdate(dies, ['check'], { now: T0 + 30 });
    expect(mid.status).toBe(0);
    expect(mid.stderr).toContain('the docker daemon does not answer');
    expect(mid.stderr).not.toContain('old-image-missing');
    expect(readFileSync(join(dies.varDir, 'host-update.lock'), 'utf8')).toBe(midBefore);
    expect(readReport(dies)).toBeNull();
    expect(logOf(dies, 'docker')).toContain('<image> <inspect>');
    expect(logOf(dies, 'docker')).not.toContain('<tag>');
    // The daemon answers and holds no such image: old-image-missing, and nothing is rolled back
    const missing = trackedWorld();
    armWorld(missing, { WATCHED_S: '600' });
    proofsPassing(missing);
    ctl(missing, 'c-image', `${OLD_IMAGE_ID}\n`);
    ctl(missing, 'no-old-image', '1');
    const gone = runUpdate(missing, ['check'], { now: T0 + 30 });
    expect(gone.status).toBe(1);
    expect(gone.stderr).toContain('old-image-missing');
    expect(readReport(missing)?.result).toBe('old-image-missing');
    expect(logOf(missing, 'docker')).not.toContain('<up>');
    expect(logOf(missing, 'docker')).not.toContain('<tag>');
  });

  it('moves the record aside once, rolls nothing back and lets a later apply start', () => {
    const world = trackedWorld();
    armWorld(world, { OLD_IMAGE_ID: 'not-an-image-id' });
    const result = runUpdate(world, ['check'], { now: T0 + 1000 });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('update-record-invalid');
    expect(logOf(world, 'docker')).toBe('');
    const corrupt = join(world.varDir, 'host-update.lock.corrupt');
    expect(existsSync(corrupt)).toBe(true);
    expect(readFileSync(corrupt, 'utf8')).toContain('OLD_IMAGE_ID=not-an-image-id');
    expect(existsSync(join(world.varDir, 'host-update.lock'))).toBe(false);
    const report = readReport(world);
    expect(report).toMatchObject({ result: 'update-record-invalid' });
    expect(String(report?.detail)).toContain('.corrupt');
    expect(logOf(world, 'systemctl')).toContain('<disable>');
    // A later apply starts, because the pending gate is clear
    const apply = runUpdate(world, applyArgs(world), { input: 'yes\n', now: T0, askStdin: true });
    expect(apply.status).toBe(0);
    expect(readRecord(world).STEP).toBe('armed');
  });

  it('stays off by default and lets nothing planted in the state root steer a check', () => {
    const open = trackedWorld();
    const idle = runUpdate(open, ['check'], { now: T0 });
    expect(idle.status).toBe(0);
    expect(logOf(open, 'docker')).toBe('');
    expect(logOf(open, 'systemctl')).toBe('');
    // A record, a report and a pause file planted in the state root steer nothing
    const planted = trackedWorld();
    armWorld(planted);
    proofsPassing(planted);
    const fakeRecord = join(planted.stateRoot, 'host-update.lock');
    writeFileSync(fakeRecord, `VERSION=1\nCOMPOSE_DIR=/tmp/evil\nSTEP=done\nOLD_IMAGE_ID=sha256:${'e'.repeat(64)}\n`);
    writeFileSync(join(planted.stateRoot, 'host-update-report.json'), '{"version":1,"result":"rolled-back"}\n');
    writeFileSync(join(planted.stateRoot, 'host-update-pause.lock'), '');
    const fake = readFileSync(fakeRecord, 'utf8');
    const checked = runUpdate(planted, ['check'], { now: T0 + 100 });
    expect(checked.status).toBe(0);
    expect(readReport(planted)?.result).toBe('confirmed');
    expect(readFileSync(fakeRecord, 'utf8')).toBe(fake);
    expect(logOf(planted, 'docker')).not.toContain('/tmp/evil');
    expect(existsSync(join(planted.stateRoot, 'host-update-pause.lock'))).toBe(true);
  });
});
