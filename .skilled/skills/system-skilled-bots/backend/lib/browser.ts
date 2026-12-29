// ───────────────────────────────────────────────────────────────────
// MODULE: Browser For Bots
// ───────────────────────────────────────────────────────────────────
//
// One run browser in a network space of its own. Bubblewrap gives the
// browser and its daemon a user space and a network space and a pid
// space of their own over a read-only root. The only road out of
// that space is a unix socket to a forwarder in the host space, and
// the forwarder connects onward to the loopback egress proxy that
// already holds the site list of the bot. The own machine and every
// way around the proxy are closed by construction, and the control
// port of Chromium listens inside the closed space only.
//
// A fresh proc mount inside a new pid space fails in the shipped
// container because the container proc carries masked overmounts.
// A short async probe at start picks the proc form this host accepts.
// With a fresh proc the pid numbers inside are the real ones. With
// the host proc bound in they are not. In the bind form a tmpfs mask
// covers the runtime pid. The supervisor then proves the mask and a
// closed witness process before it starts anything. When a proof
// fails the start is refused.
//
// The supervisor is the first process in the pid space. It starts
// the inner forwarder and the browser daemon and watches its stdin.
// The runtime holds the write end of that pipe, so a run that ends
// or is killed with SIGKILL closes it and the supervisor ends the
// daemon and the forwarder. Bubblewrap runs with die-with-parent
// as a second wall, and pid space teardown kills whatever is left
// when the supervisor exits.
//
// The proxy URL carries a run token. It travels in the environment
// of the bubblewrap child and in an environment variable inside the
// space, never in the argument list of any program.

import { spawn, spawnSync } from 'node:child_process';
import { accessSync, chmodSync, constants, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The refusal of a browser start on a host that is not Linux. Nothing starts. */
export const BROWSER_NEEDS_LINUX = 'browser-needs-linux';

/** The refusal of a proxy URL that is not http on loopback with a port. */
export const BROWSER_PROXY_INVALID = 'browser-proxy-invalid';

/** The refusal of a socket path at or past the unix socket length limit. */
export const BROWSER_SOCKET_PATH_TOO_LONG = 'browser-socket-path-too-long';

/** The refusal of a bubblewrap program that this host does not have. */
export const BROWSER_BWRAP_MISSING = 'browser-bwrap-missing';

/** The refusal of a browser that did not come up. Started helpers are ended. */
export const BROWSER_START_FAILED = 'browser-start-failed';

/** The refusal of a bound host proc that would open the process of the runtime. */
export const BROWSER_PROC_OPEN = 'browser-proc-open';

/** The refusal of a checkout root or a state root that is not an existing folder. */
export const BROWSER_FOLDS_MISSING = 'browser-folds-missing';

/** The Chromium start script at the path the shipped image installs it. */
export const DEFAULT_OPT_BROWSER_START_SCRIPT = '/opt/bots/start-chromium.sh';

/** The refusal of an initial URL that is neither a web page nor a blank page. */
export const BROWSER_INITIAL_URL_INVALID = 'browser-initial-url-invalid';

/** The agent-browser program of the shipped image. */
export const DEFAULT_BROWSER_AGENT = '/usr/local/bin/agent-browser';

/** The Chromium start script of the shipped image beside this library. */
export const DEFAULT_BROWSER_START_SCRIPT = resolve(import.meta.dirname, '..', 'browser', 'start-chromium.sh');

/** The forwarder and supervisor script beside this library. */
export const DEFAULT_BROWSER_FORWARD_SCRIPT = resolve(import.meta.dirname, '..', 'browser', 'forward.mjs');

/** Socket paths stay below this many bytes. The kernel limit sits a little above it. */
export const BROWSER_SOCKET_MAX_BYTES = 103;

/** How the proc of the closed space is mounted. */
export type BrowserProcMode = 'fresh' | 'bind';

/** What building the bubblewrap arguments needs. Nothing here runs a command. */
export interface BwrapSpec {
  /** The Chromium profile folder, bound back writable at its own path. A client space names none. */
  profileDir?: string;
  /** The folder of the daemon socket and the proxy socket, bound back writable. */
  socketDir: string;
  /** The folder screenshots land in, bound back writable at its own path. */
  picturesDir: string;
  /** The home folder of the child, covered by a tmpfs. */
  homeDir: string;
  /** The state root, covered by a tmpfs when the caller names one. */
  stateRoot?: string;
  /** The checkout root, covered by a tmpfs when the caller names one. */
  checkoutRoot?: string;
  /** Fresh proc mount or a bind of the host proc. */
  procMode: BrowserProcMode;
  /** The pid of the runtime process. The bind form masks it under a tmpfs. */
  runtimePid?: number;
  /**
   * What ends the space: the thread that started it, or the exit of the
   * command, which then runs as the first process. The default is the thread.
   */
  endsWith?: 'parent' | 'command';
  /** The command after the separator. */
  command: readonly string[];
  /** The working folder inside the space. The socket folder when the caller sets it. */
  chdir?: string;
  /** The uid inside the user space. Absent keeps the bubblewrap default. */
  uid?: number;
  /** The gid inside the user space. Absent keeps the bubblewrap default. */
  gid?: number;
  /** Executable files that stand under a tmpfs fold and must stay readable. */
  extraReadBinds?: readonly string[];
}

/**
 * The start of a browser client in a network space of its own. A client that
 * is asked for another session starts a helper of its own, and that helper
 * fetches pages without the proxy of the run. In here it has no network, sees
 * no state and ends with the client, so only the browser of the run is left.
 */
export interface BrowserClientSpace {
  /** The bubblewrap program. */
  program: string;
  /** Its arguments up to and with the agent-browser program. */
  args: string[];
  /** The whole environment of the client beside the browser variables. */
  env: Record<string, string>;
}

/** One running browser of a run. */
export interface BrowserRun {
  /** The environment a client of this browser carries. It holds no proxy credential. */
  env: Record<string, string>;
  /** The closed space every client of an AI tool starts in. */
  client: BrowserClientSpace;
  /** The agent-browser session name of this run. */
  session: string;
  /** The folder that holds the daemon socket and the proxy socket. */
  socketDir: string;
  /** End the browser, its daemon and both forwarders. Safe to call more than once. */
  stop: () => Promise<void>;
}

/** Everything one run browser needs. */
export interface StartRunBrowserInput {
  /** The run id. It seeds the session name. */
  runId: string;
  /** The durable Chromium profile folder of the bot. */
  profileDir: string;
  /** The folder of this run. The pictures folder sits in it. */
  runDir: string;
  /**
   * The folder of the daemon socket and the proxy socket. A short
   * folder under the temp root is made when absent, because a deep
   * run folder would push the socket path past the kernel limit.
   */
  socketDir?: string;
  /** The loopback proxy URL with this run browser token as credentials. */
  proxyUrl: string;
  /** The environment of the runtime. Only a small allowlist crosses into the space. */
  env: NodeJS.ProcessEnv;
  /** The host platform. Tests that stand in for Linux set this. */
  platform?: string;
  /** The bubblewrap program. Found on the path when absent. */
  bwrapPath?: string | null;
  /** The agent-browser program. The shipped image path when absent. */
  agentBrowser?: string;
  /** The Chromium start script the daemon launches through. */
  startScript?: string;
  /**
   * The first page the supervisor opens. Wiring passes a page on the
   * site list of the bot, so the browser starts on a page the bot may
   * use. The default is a blank page.
   */
  initialUrl?: string;
  /** The node program that runs the forwarder script. */
  nodePath?: string;
  /** The forwarder script. The copy beside this library when absent. */
  forwardScript?: string;
  /** The home folder covered by a tmpfs. The env home when absent. */
  homeDir?: string;
  /**
   * The state root covered by a tmpfs. The env value
   * SKILLED_BOTS_STATE_ROOT is used when this field is absent.
   */
  stateRoot?: string;
  /**
   * The checkout root covered by a tmpfs. Required so a caller cannot
   * forget the fold and leave the checkout readable inside the space.
   */
  checkoutRoot: string;
  /** How long the browser may take to come up. */
  timeoutMs?: number;
  /** How long stop waits for a graceful end before it forces one. */
  stopTimeoutMs?: number;
}

const FALLBACK_DIRS = ['/usr/local/bin', '/usr/bin', '/bin'];
const ENV_PASSTHROUGH = ['LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'TERM', 'USER', 'LOGNAME'] as const;
const START_TIMEOUT_MS = 30_000;
const STOP_TIMEOUT_MS = 10_000;
const MAX_LOG_CHARS = 8_000;

/**
 * The supervisor body. Bash runs it as the first process of the closed
 * space, so the daemon is reparented to a shell that reaps the
 * orphaned helpers a browser leaves behind. The launch output goes
 * to a file in the socket folder. The script reads only environment
 * variables, so no credential stands in its text.
 */
export const BROWSER_SUPERVISOR_SCRIPT = String.raw`
set -u
fwd=""
is_daemon() {
  case "$1" in
    ''|*[!0-9]*) return 1 ;;
  esac
  kill -0 "$1" 2>/dev/null || return 1
  if [ "$BOTS_BROWSER_PROC_MODE" = "fresh" ] && [ -r "/proc/$1/cmdline" ]; then
    agent_name=$(basename "$BOTS_BROWSER_AGENT_BROWSER")
    cmd=$(tr '\0' ' ' < "/proc/$1/cmdline" 2>/dev/null || true)
    case "$cmd" in
      *"$BOTS_BROWSER_SESSION"*|*"$agent_name"*) : ;;
      *) return 1 ;;
    esac
  fi
  return 0
}
cleanup() {
  trap - EXIT TERM INT HUP
  "$BOTS_BROWSER_AGENT_BROWSER" --session "$BOTS_BROWSER_SESSION" close >/dev/null 2>&1 || true
  pidfile="$BOTS_BROWSER_SOCKET_DIR/$BOTS_BROWSER_SESSION.pid"
  if [ -f "$pidfile" ]; then
    dpid=$(cat "$pidfile" 2>/dev/null || true)
    rm -f "$pidfile"
    if is_daemon "$dpid"; then kill -TERM "$dpid" 2>/dev/null || true; fi
  fi
  if [ -n "$fwd" ]; then kill -TERM "$fwd" 2>/dev/null || true; fi
}
if [ -n "$BOTS_BROWSER_RUNTIME_PID" ]; then
  proc_dir="$BOTS_BROWSER_PROC_DIR"
  mask_target="/proc/$BOTS_BROWSER_RUNTIME_PID"
  if ! awk -v target="$mask_target" '{ is_tmpfs=0; for (i=1; i<=NF; i++) if ($i == "-" && $(i+1) == "tmpfs") is_tmpfs=1; if ($5 == target && is_tmpfs) found=1 } END { exit(found ? 0 : 1) }' "$proc_dir/self/mountinfo" 2>/dev/null; then
    printf 'BOTS_BROWSER_FAIL browser-proc-open the bound host proc has no tmpfs mask over the runtime process\n'
    exit 1
  fi
  witness_dir="$proc_dir/$BOTS_BROWSER_WITNESS_PID"
  if [ -z "$BOTS_BROWSER_WITNESS_PID" ] || [ ! -d "$witness_dir" ] || [ ! -r "$witness_dir/cmdline" ]; then
    printf 'BOTS_BROWSER_FAIL browser-proc-open the bound host proc has no readable witness process\n'
    exit 1
  fi
  if ( : < "$witness_dir/environ" ) 2>/dev/null || ls "$witness_dir/root" >/dev/null 2>&1; then
    printf 'BOTS_BROWSER_FAIL browser-proc-open the bound host proc opens the witness process\n'
    exit 1
  fi
fi
trap cleanup EXIT
trap 'exit 0' TERM INT HUP
# After a hard kill Chromium leaves marks in the profile that name the computer it ran on. A new
# container counts as another computer, so Chromium would refuse that profile for good. The kernel
# drops this lock with its last holder, so whoever gets it knows that no browser uses the profile.
# Without the flock program nothing is proven and the marks stay.
if command -v flock >/dev/null 2>&1; then
  # The folder itself carries the lock. A lock file inside it could be a pipe or a link that an
  # earlier run left, and replacing one could take the lock away from a run that just got it.
  if ! { exec 9<"$BOTS_BROWSER_PROFILE_DIR"; } 2>/dev/null; then
    printf 'BOTS_BROWSER_FAIL browser-start-failed the browser profile folder cannot be opened\n'
    exit 1
  fi
  if ! flock -w 5 9; then
    printf 'BOTS_BROWSER_FAIL browser-start-failed another run still uses the browser profile, start this run again when it has ended\n'
    exit 1
  fi
  rm -rf "$BOTS_BROWSER_PROFILE_DIR/SingletonLock" "$BOTS_BROWSER_PROFILE_DIR/SingletonSocket" "$BOTS_BROWSER_PROFILE_DIR/SingletonCookie"
fi
"$BOTS_BROWSER_NODE" "$BOTS_BROWSER_FORWARD_SCRIPT" in "$BOTS_BROWSER_PROXY_SOCKET" "$BOTS_BROWSER_INNER_PORT" &
fwd=$!
"$BOTS_BROWSER_AGENT_BROWSER" --session "$BOTS_BROWSER_SESSION" open "$BOTS_BROWSER_INITIAL_URL" --profile "$BOTS_BROWSER_PROFILE_DIR" >"$BOTS_BROWSER_SOCKET_DIR/supervisor-open.log" 2>&1
code=$?
if [ "$code" -ne 0 ]; then
  printf 'BOTS_BROWSER_FAIL browser-start-failed %s\n' "$(tail -n 1 "$BOTS_BROWSER_SOCKET_DIR/supervisor-open.log" | cut -c1-300)"
  exit 1
fi
sock="$BOTS_BROWSER_SOCKET_DIR/$BOTS_BROWSER_SESSION.sock"
n=0
while [ ! -S "$sock" ] && [ "$n" -lt 150 ]; do sleep 0.1; n=$((n + 1)); done
if [ ! -S "$sock" ]; then
  printf 'BOTS_BROWSER_FAIL browser-start-failed the browser socket never appeared\n'
  exit 1
fi
seen_pidfile=0
browser_lives() {
  if [ -n "$fwd" ] && ! kill -0 "$fwd" 2>/dev/null; then return 1; fi
  pidfile="$BOTS_BROWSER_SOCKET_DIR/$BOTS_BROWSER_SESSION.pid"
  if [ -f "$pidfile" ]; then
    seen_pidfile=1
    dpid=$(cat "$pidfile" 2>/dev/null || true)
    is_daemon "$dpid" || return 1
  elif [ "$seen_pidfile" -eq 1 ]; then
    return 1
  fi
  return 0
}
# The pid file is looked at before the ready line, so a daemon that ends and removes it right after is noticed.
if ! browser_lives; then
  printf 'BOTS_BROWSER_FAIL browser-start-failed the browser ended while it started\n'
  exit 1
fi
printf 'BOTS_BROWSER_READY\n'
while browser_lives; do
  IFS= read -r -t 5 _line
  rc=$?
  if [ "$rc" -eq 1 ]; then break; fi
done
exit 0
`;

// ───────────────────────────────────────────────────────────────────
// 2. ARGUMENTS
// ───────────────────────────────────────────────────────────────────

function isUnder(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`);
}

function isExistingFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Whether a folder is the root of the file system, also when a link names it. */
function isFileSystemRoot(path: string): boolean {
  try {
    const real = realpathSync(path);
    return dirname(real) === real;
  } catch {
    return false;
  }
}

/** The bubblewrap arguments of one closed browser space. */
export function buildBwrapArgs(spec: BwrapSpec): string[] {
  const args: string[] = [
    '--unshare-user',
    '--unshare-pid',
    '--unshare-net',
  ];
  args.push(spec.endsWith === 'command' ? '--as-pid-1' : '--die-with-parent');
  if (spec.uid !== undefined) args.push('--uid', String(spec.uid));
  if (spec.gid !== undefined) args.push('--gid', String(spec.gid));
  args.push('--ro-bind', '/', '/');

  const tmpfsTargets: string[] = [];
  for (const target of [spec.homeDir, spec.stateRoot, spec.checkoutRoot, '/tmp']) {
    if (target !== undefined && target !== '' && target !== '/' && !tmpfsTargets.includes(target)) {
      tmpfsTargets.push(target);
    }
  }
  for (const target of tmpfsTargets) args.push('--tmpfs', target);

  if (spec.procMode === 'fresh') args.push('--proc', '/proc');
  else {
    // The bind stays writable because the Chromium sandbox writes uid_map
    // to make a user space of its own. The tmpfs mask over the runtime pid
    // hides that process. Other processes of the same user stay reachable
    // through the writable bind.
    args.push('--bind', '/proc', '/proc');
    if (spec.runtimePid !== undefined) args.push('--tmpfs', `/proc/${spec.runtimePid}`);
  }
  args.push('--dev', '/dev', '--tmpfs', '/dev/shm');

  const bound = new Set<string>();
  for (const path of spec.extraReadBinds ?? []) {
    if (bound.has(path)) continue;
    if (tmpfsTargets.some((target) => isUnder(path, target))) {
      bound.add(path);
      args.push('--ro-bind', path, path);
    }
  }
  if (spec.profileDir !== undefined) args.push('--bind', spec.profileDir, spec.profileDir);
  args.push('--bind', spec.socketDir, spec.socketDir);
  args.push('--bind', spec.picturesDir, spec.picturesDir);
  if (spec.chdir !== undefined && spec.chdir !== '') args.push('--chdir', spec.chdir);
  args.push('--', ...spec.command);
  return args;
}

function findExecutable(name: string, env: NodeJS.ProcessEnv): string | null {
  const dirs = [...(env.PATH ?? '').split(':'), ...FALLBACK_DIRS];
  for (const dir of [...new Set(dirs)]) {
    if (dir === '') continue;
    const path = join(dir, name);
    if (isExecutableFile(path)) return path;
  }
  return null;
}

/** Whether a path runs as a program. */
function isExecutableFile(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** The program paths one closed browser start resolves from an environment. */
export interface ResolvedBrowserPrograms {
  /** The bubblewrap program, or null when the path search finds none. */
  bwrapPath: string | null;
  /** The agent-browser program path a start checks for presence. */
  agentBrowserPath: string;
  /** The Chromium start script path a start checks for presence. */
  startScriptPath: string;
  /** The flock program inside the closed space, or null when the path search finds none. */
  flockPath: string | null;
  /** The Chromium program the start script runs, or null when no lookup finds one. */
  chromiumPath: string | null;
}

/** What the local lookup finds for the programs a browser bot needs. */
export interface BrowserProgramFacts {
  /** Whether bubblewrap is on the path search of the environment. */
  bubblewrap: boolean;
  /** Whether a normal user namespace opens through bubblewrap here. */
  userNamespace: boolean;
  /** Whether a Chromium program runs here. */
  chromium: boolean;
  /** Whether the agent-browser program of a run start is present. */
  agentBrowser: boolean;
  /** Whether flock is on the path search of the environment. */
  flock: boolean;
  /** Whether the Chromium start script of a run start is present. */
  startScript: boolean;
  /** Whether the forwarder that joins the closed browser to the egress proxy is present. */
  forwardScript: boolean;
  /** The folder that hides Chromium from a run, or null when a run can start it. */
  chromiumHiddenBy: string | null;
}

/**
 * Resolve the programs of a closed browser from one environment.
 * A run start and the host browser row both read this one lookup.
 * The overrides carry the values a caller names beside the environment.
 *
 * @param env - The environment the run start reads its programs from.
 * @param overrides - The program values a caller names ahead of the environment.
 * @returns The resolved program paths.
 */
export function resolveBrowserPrograms(
  env: NodeJS.ProcessEnv,
  overrides: { bwrapPath?: string | null; agentBrowser?: string; startScript?: string } = {},
): ResolvedBrowserPrograms {
  const startScriptInput = overrides.startScript
    ?? (env.AGENT_BROWSER_EXECUTABLE_PATH !== undefined && env.AGENT_BROWSER_EXECUTABLE_PATH !== ''
      ? env.AGENT_BROWSER_EXECUTABLE_PATH
      : undefined)
    ?? (existsSync(DEFAULT_OPT_BROWSER_START_SCRIPT) ? DEFAULT_OPT_BROWSER_START_SCRIPT : undefined)
    ?? DEFAULT_BROWSER_START_SCRIPT;
  const agentBrowser = overrides.agentBrowser ?? findExecutable('agent-browser', env) ?? DEFAULT_BROWSER_AGENT;
  const agentBrowserPath = isAbsolute(agentBrowser) ? agentBrowser : (findExecutable(agentBrowser, env) ?? agentBrowser);
  const chromiumName = env.BOTS_CHROMIUM;
  const chromiumPath = chromiumName === undefined || chromiumName === ''
    ? findExecutable('chromium', env)
    : isAbsolute(chromiumName)
      ? chromiumName
      : findExecutable(chromiumName, env);
  return {
    bwrapPath: overrides.bwrapPath ?? findExecutable('bwrap', env),
    agentBrowserPath,
    startScriptPath: resolve(startScriptInput),
    flockPath: findExecutable('flock', env),
    chromiumPath,
  };
}

/** Whether a normal user can open a user namespace through bubblewrap here. The probe starts only that space and runs true in it. */
function userNamespaceWorks(bwrapPath: string): boolean {
  try {
    const run = spawnSync(
      bwrapPath,
      ['--unshare-user', '--unshare-pid', '--unshare-net', '--ro-bind', '/', '/', '--', 'true'],
      { stdio: 'ignore', timeout: 10_000, killSignal: 'SIGKILL' },
    );
    return run.status === 0;
  } catch {
    return false;
  }
}

/** The first of some folders that holds a program, by its own path or by the file it links to. A run covers these folders. */
function hidingFolder(program: string, folders: readonly string[]): string | null {
  const paths = [program];
  try {
    paths.push(realpathSync(program));
  } catch {
    // A program that is not there is reported as missing.
  }
  return folders.find((folder) => folder !== '' && folder !== '/' && paths.some((path) => isUnder(path, folder))) ?? null;
}

/**
 * The local program facts the host browser row judges.
 * The paths come from the same lookup a run start uses.
 * The user namespace fact probes bubblewrap when a start would find it.
 *
 * @param env - The environment the lookup reads.
 * @param checkoutRoot - The checkout of the bots, which a run covers like the home folder, the state root and `/tmp`.
 * @returns One fact per program the row names.
 */
export function browserProgramFacts(env: NodeJS.ProcessEnv, checkoutRoot = ''): BrowserProgramFacts {
  const programs = resolveBrowserPrograms(env);
  const bwrap = programs.bwrapPath;
  const hasBwrap = bwrap !== null && bwrap !== '';
  return {
    bubblewrap: hasBwrap,
    userNamespace: hasBwrap && userNamespaceWorks(bwrap),
    chromium: programs.chromiumPath !== null && isExecutableFile(programs.chromiumPath),
    agentBrowser: isExecutableFile(programs.agentBrowserPath),
    flock: programs.flockPath !== null,
    startScript: isExecutableFile(programs.startScriptPath),
    forwardScript: existsSync(DEFAULT_BROWSER_FORWARD_SCRIPT),
    chromiumHiddenBy: programs.chromiumPath === null
      ? null
      : hidingFolder(programs.chromiumPath, [env.HOME ?? '', env.SKILLED_BOTS_STATE_ROOT ?? '', checkoutRoot, '/tmp']),
  };
}

function sessionName(runId: string): string {
  const cleaned = runId.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return cleaned === '' ? 'bot-run' : cleaned;
}

function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== '') out = out.split(secret).join('[redacted]');
  }
  return out;
}

function lastLine(text: string): string {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line !== '');
  return (lines[lines.length - 1] ?? '').trim();
}

function freeInnerPort(): Promise<number> {
  return new Promise((settle) => {
    const server = createServer();
    server.once('error', () => settle(0));
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => settle(port));
    });
  });
}

/**
 * Whether this host accepts a fresh proc mount in a new pid space over a
 * read-only root. The shipped container refuses it, and the bound host
 * proc is the fallback the probe selects.
 */
function probeProcMode(bwrap: string, pathValue: string): Promise<BrowserProcMode> {
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(
      bwrap,
      ['--unshare-user', '--unshare-pid', '--ro-bind', '/', '/', '--proc', '/proc', '--', 'true'],
      { env: { PATH: pathValue }, stdio: 'ignore' },
    );
  } catch {
    return Promise.resolve('bind');
  }
  return new Promise((settle) => {
    let done = false;
    const finish = (mode: BrowserProcMode): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      settle(mode);
    };
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {
        // The probe already ended.
      }
      finish('bind');
    }, 10_000);
    child.once('error', () => finish('bind'));
    child.once('exit', (code) => finish(code === 0 ? 'fresh' : 'bind'));
  });
}

function agentBindCandidate(agentPath: string): string {
  let real = agentPath;
  try {
    real = realpathSync(agentPath);
  } catch {
    return agentPath;
  }
  let dir = dirname(real);
  for (;;) {
    if (basename(dir) === 'agent-browser') return dir;
    const parent = dirname(dir);
    if (parent === dir) {
      // A plain-host layout without an agent-browser folder binds only the real file.
      // Sibling files a wrapper needs can stay hidden under a fold.
      return real;
    }
    dir = parent;
  }
}

function waitForExit(child: ReturnType<typeof spawn>, timeoutMs: number): Promise<boolean> {
  return new Promise((settle) => {
    if (child.exitCode !== null || child.signalCode !== null) { settle(true); return; }
    const timer = setTimeout(() => settle(false), timeoutMs);
    child.once('exit', () => { clearTimeout(timer); settle(true); });
  });
}

async function signalAndWait(
  child: ReturnType<typeof spawn> | null,
  signal: NodeJS.Signals,
  timeoutMs: number,
): Promise<void> {
  if (child === null || child.pid === undefined) return;
  if (await waitForExit(child, 0)) return;
  try { child.kill(signal); } catch {
    // The process already ended.
  }
  await waitForExit(child, timeoutMs);
}

// ───────────────────────────────────────────────────────────────────
// 3. START AND STOP
// ───────────────────────────────────────────────────────────────────

/**
 * Start the browser of one run in its closed network space.
 *
 * The daemon and Chromium run inside bubblewrap. The client that
 * drives them stays outside and reaches the daemon over the socket
 * folder this call binds back. The returned environment carries the
 * session name and the socket and screenshot folders and no proxy
 * credential. Ending the returned stop ends the supervisor by
 * closing its stdin pipe and then the bubblewrap child and the
 * outer forwarder by their stored pids.
 *
 * @returns The running browser, or a named refusal. A failed start
 *   ends every helper it started and removes its socket files.
 */
export async function startRunBrowser(input: StartRunBrowserInput): Promise<Result<BrowserRun>> {
  const platform = input.platform ?? process.platform;
  if (platform !== 'linux') {
    return { ok: false, reason: BROWSER_NEEDS_LINUX, detail: `this host is ${platform}` };
  }

  let proxyUrl: URL;
  try {
    proxyUrl = new URL(input.proxyUrl);
  } catch {
    return { ok: false, reason: BROWSER_PROXY_INVALID, detail: 'the proxy URL does not parse' };
  }
  if (
    proxyUrl.protocol !== 'http:'
    || proxyUrl.hostname !== '127.0.0.1'
    || proxyUrl.port === ''
    || proxyUrl.pathname !== '/'
    || proxyUrl.search !== ''
    || proxyUrl.hash !== ''
  ) {
    return { ok: false, reason: BROWSER_PROXY_INVALID, detail: 'the proxy must be http on 127.0.0.1 with a port' };
  }
  const proxyPort = Number(proxyUrl.port);
  let proxyUser = '';
  let proxyPassword = '';
  try {
    proxyUser = decodeURIComponent(proxyUrl.username);
    proxyPassword = decodeURIComponent(proxyUrl.password);
  } catch {
    return { ok: false, reason: BROWSER_PROXY_INVALID, detail: 'the proxy credentials do not decode' };
  }
  const secrets = [input.proxyUrl, proxyUrl.username, proxyUrl.password, proxyUser, proxyPassword].filter((secret) => secret !== '');

  const initialUrl = input.initialUrl ?? 'about:blank';
  if (initialUrl !== 'about:blank' && !/^https?:\/\/\S+$/.test(initialUrl)) {
    return { ok: false, reason: BROWSER_INITIAL_URL_INVALID, detail: initialUrl };
  }

  // The folds cover the state root and the checkout root inside the space.
  // A missing fold would leave those roots readable. Nothing starts.
  const checkoutRootInput = input.checkoutRoot ?? '';
  if (checkoutRootInput === '' || !isExistingFolder(resolve(checkoutRootInput))) {
    return { ok: false, reason: BROWSER_FOLDS_MISSING, detail: 'the checkout root is missing or is not an existing folder' };
  }
  const checkoutRoot = resolve(checkoutRootInput);
  // The whole file system cannot be folded away, so a root of / would stay readable.
  if (isFileSystemRoot(checkoutRoot)) {
    return { ok: false, reason: BROWSER_FOLDS_MISSING, detail: 'the checkout root is the root of the file system' };
  }
  const stateRootInput = input.stateRoot !== undefined && input.stateRoot !== ''
    ? input.stateRoot
    : input.env.SKILLED_BOTS_STATE_ROOT;
  if (stateRootInput === undefined || stateRootInput === '' || !isExistingFolder(resolve(stateRootInput))) {
    return { ok: false, reason: BROWSER_FOLDS_MISSING, detail: 'the state root is not named or is not an existing folder' };
  }
  const stateRoot = resolve(stateRootInput);
  if (isFileSystemRoot(stateRoot)) {
    return { ok: false, reason: BROWSER_FOLDS_MISSING, detail: 'the state root is the root of the file system' };
  }

  const profileDir = resolve(input.profileDir);
  const runDir = resolve(input.runDir);
  const picturesDir = join(runDir, 'pictures');
  const session = sessionName(input.runId);

  const socketTooLong = (dir: string): string | null => {
    for (const path of [join(dir, `${session}.sock`), join(dir, 'proxy.sock')]) {
      const bytes = Buffer.byteLength(path, 'utf8');
      if (bytes >= BROWSER_SOCKET_MAX_BYTES) {
        return `${path} is ${bytes} bytes and must stay below ${BROWSER_SOCKET_MAX_BYTES}`;
      }
    }
    return null;
  };

  const nodePath = input.nodePath ?? process.execPath;
  const forwardScript = resolve(input.forwardScript ?? DEFAULT_BROWSER_FORWARD_SCRIPT);
  const programs = resolveBrowserPrograms(input.env, {
    bwrapPath: input.bwrapPath,
    agentBrowser: input.agentBrowser,
    startScript: input.startScript,
  });
  const startScript = programs.startScriptPath;
  const bwrap = programs.bwrapPath;
  if (bwrap === null || bwrap === undefined || bwrap === '') {
    return { ok: false, reason: BROWSER_BWRAP_MISSING, detail: 'bubblewrap is not on the path' };
  }
  const agentPath = programs.agentBrowserPath;
  if (!existsSync(agentPath)) {
    return { ok: false, reason: BROWSER_START_FAILED, detail: `agent-browser is missing at ${agentPath}` };
  }
  if (!existsSync(startScript)) {
    return { ok: false, reason: BROWSER_START_FAILED, detail: `the Chromium start script is missing at ${startScript}` };
  }
  if (!existsSync(forwardScript)) {
    return { ok: false, reason: BROWSER_START_FAILED, detail: `the forwarder script is missing at ${forwardScript}` };
  }

  let socketDir: string;
  let socketDirOwned = false;
  if (input.socketDir !== undefined && input.socketDir !== '') {
    socketDir = resolve(input.socketDir);
    const tooLong = socketTooLong(socketDir);
    if (tooLong !== null) {
      return { ok: false, reason: BROWSER_SOCKET_PATH_TOO_LONG, detail: tooLong };
    }
  } else {
    let made = '';
    let refusal = '';
    for (const base of [...new Set([tmpdir(), '/tmp'])]) {
      let candidate = '';
      try {
        candidate = realpathSync(mkdtempSync(join(base, 'bb-')));
      } catch {
        continue;
      }
      const tooLong = socketTooLong(candidate);
      if (tooLong === null) {
        made = candidate;
        break;
      }
      refusal = tooLong;
      rmSync(candidate, { recursive: true, force: true });
    }
    if (made === '') {
      return {
        ok: false,
        reason: BROWSER_SOCKET_PATH_TOO_LONG,
        detail: refusal === '' ? `no short socket folder under ${tmpdir()} stayed below ${BROWSER_SOCKET_MAX_BYTES} bytes` : refusal,
      };
    }
    socketDir = made;
    socketDirOwned = true;
  }
  const sessionSocket = join(socketDir, `${session}.sock`);
  const proxySocket = join(socketDir, 'proxy.sock');

  try {
    for (const dir of [profileDir, socketDir, picturesDir]) {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    chmodSync(socketDir, 0o700);
  } catch (error: unknown) {
    if (socketDirOwned) rmSync(socketDir, { recursive: true, force: true });
    return { ok: false, reason: BROWSER_START_FAILED, detail: redact(error instanceof Error ? error.message : String(error), secrets) };
  }
  for (const stale of [proxySocket, sessionSocket, join(socketDir, 'supervisor-open.log'), join(socketDir, `${session}.pid`)]) {
    try { rmSync(stale, { force: true }); } catch {
      // A stale file that is already gone needs no removal.
    }
  }

  const homeDir = resolve(input.homeDir ?? input.env.HOME ?? tmpdir());
  try { mkdirSync(homeDir, { recursive: true, mode: 0o700 }); } catch {
    // A home that cannot be made also cannot be covered. The tmpfs list skips it below.
  }
  const pathParts = [dirname(nodePath), ...FALLBACK_DIRS, ...(input.env.PATH ?? '').split(':')].filter((part) => part !== '');
  const spaceEnv: Record<string, string> = {};
  for (const key of ENV_PASSTHROUGH) {
    const value = input.env[key];
    if (typeof value === 'string') spaceEnv[key] = value;
  }
  spaceEnv.PATH = [...new Set(pathParts)].join(':');
  spaceEnv.HOME = homeDir;
  spaceEnv.TMPDIR = '/tmp';
  // The start script looks for Chromium under this name first, and the setup row judges the same value.
  if (input.env.BOTS_CHROMIUM !== undefined && input.env.BOTS_CHROMIUM !== '') spaceEnv.BOTS_CHROMIUM = input.env.BOTS_CHROMIUM;

  const innerPort = await freeInnerPort();
  if (innerPort === 0) {
    if (socketDirOwned) rmSync(socketDir, { recursive: true, force: true });
    return { ok: false, reason: BROWSER_START_FAILED, detail: 'no free loopback port for the inner forwarder' };
  }
  const innerBase = `http://127.0.0.1:${innerPort}`;
  const innerProxyUrl = proxyUser === '' && proxyPassword === ''
    ? innerBase
    : (() => {
        const url = new URL(innerBase);
        url.username = proxyUser;
        url.password = proxyPassword;
        return url.toString().replace(/\/$/, '');
      })();
  secrets.push(innerProxyUrl);
  if (proxyUser !== '' || proxyPassword !== '') {
    secrets.push(Buffer.from(`${proxyUser}:${proxyPassword}`, 'utf8').toString('base64'));
  }
  if (proxyPassword !== '') secrets.push(Buffer.from(proxyPassword, 'utf8').toString('base64'));
  spaceEnv.AGENT_BROWSER_EXECUTABLE_PATH = startScript;
  spaceEnv.AGENT_BROWSER_SOCKET_DIR = socketDir;
  spaceEnv.AGENT_BROWSER_SCREENSHOT_DIR = picturesDir;
  spaceEnv.AGENT_BROWSER_IDLE_TIMEOUT_MS = '0';
  spaceEnv.AGENT_BROWSER_ARGS = '--disable-background-networking --disable-component-update --disable-domain-reliability --disable-sync --no-default-browser-check --disable-features=Translate,OptimizationHints,DnsOverHttps,MediaRouter';
  spaceEnv.AGENT_BROWSER_SESSION = session;
  spaceEnv.AGENT_BROWSER_PROXY = innerBase;
  spaceEnv.AGENT_BROWSER_PROXY_BYPASS = '<-loopback>';
  if (proxyUser !== '') spaceEnv.AGENT_BROWSER_PROXY_USERNAME = proxyUser;
  if (proxyPassword !== '') spaceEnv.AGENT_BROWSER_PROXY_PASSWORD = proxyPassword;
  if (proxyUser !== '') spaceEnv.BOTS_BROWSER_PROXY_USERNAME = proxyUser;
  if (proxyPassword !== '') spaceEnv.BOTS_BROWSER_PROXY_PASSWORD = proxyPassword;
  spaceEnv.HTTPS_PROXY = innerProxyUrl;
  spaceEnv.HTTP_PROXY = innerProxyUrl;
  spaceEnv.NO_PROXY = '';
  spaceEnv.BOTS_BROWSER_PROXY_SOCKET = proxySocket;
  spaceEnv.BOTS_BROWSER_INNER_PORT = String(innerPort);
  spaceEnv.BOTS_BROWSER_AGENT_BROWSER = agentPath;
  spaceEnv.BOTS_BROWSER_SESSION = session;
  spaceEnv.BOTS_BROWSER_PROFILE_DIR = profileDir;
  spaceEnv.BOTS_BROWSER_SOCKET_DIR = socketDir;
  spaceEnv.BOTS_BROWSER_INITIAL_URL = initialUrl;
  spaceEnv.BOTS_BROWSER_NODE = nodePath;
  spaceEnv.BOTS_BROWSER_FORWARD_SCRIPT = forwardScript;

  const procMode = await probeProcMode(bwrap, spaceEnv.PATH);
  spaceEnv.BOTS_BROWSER_PROC_MODE = procMode;
  spaceEnv.BOTS_BROWSER_PROC_DIR = '/proc';
  spaceEnv.BOTS_BROWSER_RUNTIME_PID = procMode === 'bind' ? String(process.pid) : '';
  spaceEnv.BOTS_BROWSER_WITNESS_PID = '';
  const uid = typeof process.getuid === 'function' ? process.getuid() : undefined;
  const gid = typeof process.getgid === 'function' ? process.getgid() : undefined;
  const policySibling = resolve(dirname(startScript), '..', '..', 'docker', 'chromium-policy.json');
  const clientEnv: Record<string, string> = { PATH: spaceEnv.PATH, HOME: homeDir, TMPDIR: '/tmp' };
  for (const key of ENV_PASSTHROUGH) {
    const value = spaceEnv[key];
    if (value !== undefined) clientEnv[key] = value;
  }
  // A second session of the client starts its own Chromium, so the client needs the same programs as the main space.
  if (spaceEnv.BOTS_CHROMIUM !== undefined) clientEnv.BOTS_CHROMIUM = spaceEnv.BOTS_CHROMIUM;
  const space = {
    socketDir,
    picturesDir,
    homeDir: existsSync(homeDir) ? homeDir : '/',
    stateRoot,
    checkoutRoot,
    procMode,
    runtimePid: process.pid,
    chdir: socketDir,
    ...(uid !== undefined ? { uid } : {}),
    ...(gid !== undefined ? { gid } : {}),
  };
  const args = buildBwrapArgs({
    ...space,
    profileDir,
    command: ['/bin/bash', '-c', BROWSER_SUPERVISOR_SCRIPT],
    extraReadBinds: [
      nodePath,
      forwardScript,
      agentBindCandidate(agentPath),
      agentPath,
      startScript,
      ...(existsSync(policySibling) ? [policySibling] : []),
    ],
  });

  const forwarder = spawn(nodePath, [forwardScript, 'out', proxySocket, String(proxyPort)], {
    env: { PATH: spaceEnv.PATH },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let forwarderLog = '';
  let forwarderError = '';
  forwarder.once('error', (error) => { forwarderError = error.message; });
  forwarder.stderr?.setEncoding('utf8');
  forwarder.stderr?.on('data', (chunk: string) => { forwarderLog = (forwarderLog + chunk).slice(-MAX_LOG_CHARS); });

  const removeSockets = (): void => {
    for (const path of [proxySocket, sessionSocket, join(socketDir, 'supervisor-open.log'), join(socketDir, `${session}.pid`)]) {
      try { rmSync(path, { force: true }); } catch {
        // A socket file already gone needs no removal.
      }
    }
    if (socketDirOwned) {
      try { rmSync(socketDir, { recursive: true, force: true }); } catch {
        // A folder already gone needs no removal.
      }
    }
  };

  const waitSocket = async (timeoutMs: number): Promise<boolean> => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (forwarderError !== '' || forwarder.exitCode !== null || forwarder.signalCode !== null) return false;
      if (existsSync(proxySocket)) return true;
      await new Promise((done) => setTimeout(done, 25));
    }
    if (forwarderError !== '' || forwarder.exitCode !== null || forwarder.signalCode !== null) return false;
    return existsSync(proxySocket);
  };

  let child: ReturnType<typeof spawn> | null = null;
  let stopPromise: Promise<void> | null = null;
  const stopTimeoutMs = input.stopTimeoutMs ?? STOP_TIMEOUT_MS;

  const teardown = async (graceMs: number): Promise<void> => {
    if (child !== null && child.stdin !== null && !child.stdin.destroyed) {
      try { child.stdin.end(); } catch {
        // The pipe already closed.
      }
    }
    if (forwarder.stdin !== null && !forwarder.stdin.destroyed) {
      try { forwarder.stdin.end(); } catch {
        // The pipe already closed.
      }
    }
    if (child !== null) {
      if (!(await waitForExit(child, graceMs))) {
        await signalAndWait(child, 'SIGTERM', 2_000);
      }
      if (!(await waitForExit(child, 0))) {
        await signalAndWait(child, 'SIGKILL', 2_000);
      }
    }
    await signalAndWait(forwarder, 'SIGTERM', 2_000);
    if (!(await waitForExit(forwarder, 0))) {
      await signalAndWait(forwarder, 'SIGKILL', 2_000);
    }
    removeSockets();
  };

  const stop = (): Promise<void> => {
    if (stopPromise === null) stopPromise = teardown(stopTimeoutMs);
    return stopPromise;
  };

  if (!(await waitSocket(5_000))) {
    const detail = redact(lastLine(forwarderLog) || forwarderError || 'the outer forwarder never listened', secrets);
    await teardown(0).catch(() => undefined);
    return { ok: false, reason: BROWSER_START_FAILED, detail };
  }

  spaceEnv.BOTS_BROWSER_WITNESS_PID = forwarder.pid !== undefined ? String(forwarder.pid) : '';
  child = spawn(bwrap, args, { env: spaceEnv, stdio: ['pipe', 'pipe', 'pipe'] });
  const started = child;
  let childLog = '';
  started.stderr?.setEncoding('utf8');
  started.stderr?.on('data', (chunk: string) => { childLog = (childLog + chunk).slice(-MAX_LOG_CHARS); });
  started.stdout?.resume();

  const timeoutMs = input.timeoutMs ?? START_TIMEOUT_MS;
  const ready = await new Promise<{ ok: boolean; detail: string }>((settle) => {
    let buffer = '';
    let settled = false;
    const finish = (ok: boolean, detail: string): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      settle({ ok, detail });
    };
    const timer = setTimeout(() => finish(false, 'the browser did not come up in time'), timeoutMs);
    started.stdout?.setEncoding('utf8');
    started.stdout?.on('data', (chunk: string) => {
      buffer += chunk;
      let at = buffer.indexOf('\n');
      while (at !== -1) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        if (line.startsWith('BOTS_BROWSER_READY')) { finish(true, ''); return; }
        if (line.startsWith('BOTS_BROWSER_FAIL')) {
          finish(false, redact(line.slice('BOTS_BROWSER_FAIL'.length).trim(), secrets));
          return;
        }
        at = buffer.indexOf('\n');
      }
    });
    started.once('exit', (code) => {
      finish(false, redact(lastLine(childLog) || `bubblewrap exited with ${String(code)}`, secrets));
    });
    started.once('error', (error) => {
      finish(false, redact(error.message, secrets));
    });
  });

  if (!ready.ok) {
    await teardown(1_000).catch(() => undefined);
    const detail = redact([ready.detail, lastLine(childLog)].filter((part) => part !== '').join(' '), secrets);
    const reason = ready.detail.startsWith(BROWSER_PROC_OPEN) ? BROWSER_PROC_OPEN : BROWSER_START_FAILED;
    return { ok: false, reason, detail: detail === '' ? 'no output' : detail };
  }

  return {
    ok: true,
    value: {
      env: {
        AGENT_BROWSER_SESSION: session,
        AGENT_BROWSER_SOCKET_DIR: socketDir,
        AGENT_BROWSER_SCREENSHOT_DIR: picturesDir,
        AGENT_BROWSER_IDLE_TIMEOUT_MS: '0',
        // A client in the shell of a bot does not start in the closed client space. When it names another
        // session it starts a browser of its own, outside the closed network. The cap refuses that session,
        // and the start script ends such a browser, because it accepts no network but the closed one.
        AGENT_BROWSER_MAX_SESSIONS: '1',
        AGENT_BROWSER_EXECUTABLE_PATH: startScript,
      },
      client: {
        program: bwrap,
        args: buildBwrapArgs({
          ...space,
          // The kernel ties that end to the thread that starts the client, and an AI tool may end such
          // a thread while it still uses the client. The client ends when its input closes, and as the
          // first process of its space it takes every helper it started along.
          endsWith: 'command',
          extraReadBinds: [nodePath, agentBindCandidate(agentPath), agentPath, startScript],
          command: [agentPath],
        }),
        env: clientEnv,
      },
      session,
      socketDir,
      stop,
    },
  };
}
