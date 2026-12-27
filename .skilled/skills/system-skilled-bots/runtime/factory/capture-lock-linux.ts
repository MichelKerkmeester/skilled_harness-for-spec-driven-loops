// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Capture Lock (Linux)
// ───────────────────────────────────────────────────────────────────
//
// The Linux side of the capture lock. One bubblewrap call puts a command in
// its own pid, ipc, uts and network spaces over a root that holds only the
// system folders to read and the one capture folder to write. Each network
// space holds nothing but its loopback. A normal user cannot enter the network
// space of another process, so the preview and the browser do not share one.
// Their wrappers forward bytes over a unix socket in one short bridge folder
// that both locks bind and nothing else can reach.
//
// Nothing here runs a command. The capture starts what this module builds,
// so the arguments can be judged on any host, also one where the tools of
// the lock are not installed.

import { accessSync, constants, existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What one confined run needs, in the words a lock builder takes. */
export interface LinuxLockSpec {
  /** The one folder that is read and written, bound at the path it has outside. */
  box: string;
  /** The folder the command starts in. It lies in the box. */
  cwd: string;
  command: string;
  args: readonly string[];
  /** The whole environment of the command. Nothing of ours crosses the lock but these. */
  env: Readonly<Record<string, string>>;
  /** Folders and files the command may read, bound read-only at the path they have outside. */
  readBinds: readonly string[];
  /** Top level links of the host into its system folder, as [target, link]. */
  links?: readonly (readonly [target: string, link: string])[];
  /** Extra read binds past the standard ones. Only a test that plants an opening sets these. */
  extraBinds?: readonly string[];
  /** Folders the command may write, bound writable at the path they have outside. The bridge folder stands here. */
  writeBinds?: readonly string[];
}

const FALLBACK_DIRS = ['/usr/bin', '/bin', '/usr/local/bin', '/usr/sbin', '/sbin'];
// A browser from a package outside snap stands first, because the snap build of chromium cannot run inside the lock.
const CHROME_NAMES = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome'];

/** Finders a test can stand in for the tools of the host, because the fallback folders cannot be emptied on a real host. */
export interface LinuxToolFinders {
  bubblewrap?: (env: NodeJS.ProcessEnv) => string | null;
  chrome?: (env: NodeJS.ProcessEnv) => string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. TOOLS OF THE HOST
// ───────────────────────────────────────────────────────────────────

/** The first executable of a name on a path, or null. The fallbacks stand because a service may run with a short path. */
export function findExecutable(name: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const dirs = [...(env.PATH ?? '').split(':'), ...FALLBACK_DIRS];
  for (const dir of [...new Set(dirs)]) {
    if (dir === '') continue;
    const path = join(dir, name);
    try {
      accessSync(path, constants.X_OK);
      if (existsSync(path)) return path;
    } catch {
      // Not here. The next folder may hold it.
    }
  }
  return null;
}

/** The bubblewrap program of this host, or null. */
export const findBubblewrap = (env: NodeJS.ProcessEnv = process.env): string | null => findExecutable('bwrap', env);

/** The first browser program of a name on a path, without judging it, or null. */
function firstChromeCandidate(env: NodeJS.ProcessEnv): string | null {
  for (const name of CHROME_NAMES) {
    const found = findExecutable(name, env);
    if (found !== null) return found;
  }
  return null;
}

/**
 * Whether a browser program is the snap build. The snap wrapper hands over to paths under snap, and those paths
 * stand outside the binds of the lock, so the browser it starts cannot run inside.
 */
export function isSnapChrome(path: string): boolean {
  if (path.split('/').includes('snap')) return true;
  try {
    if (realpathSync(path).split('/').includes('snap')) return true;
  } catch {
    // A path that does not stand here proves nothing either way.
  }
  try {
    const info = statSync(path);
    // Only a small script can be a wrapper. A binary of that size would be read for nothing.
    if (!info.isFile() || info.size > 262_144) return false;
    const head = readFileSync(path);
    if (head[0] === 0x7f) return false;
    return head.includes('/snap/');
  } catch {
    return false;
  }
}

/** The browser program of this host outside snap, as the real file behind any links, or null. */
export function findChrome(env: NodeJS.ProcessEnv = process.env): string | null {
  for (const name of CHROME_NAMES) {
    const found = findExecutable(name, env);
    if (found === null || isSnapChrome(found)) continue;
    // A package often links its command through /etc/alternatives. The lock does not bind that folder, so a
    // start by the link would end with no such file. The real file stands under a folder the lock does bind.
    try {
      return realpathSync(found);
    } catch {
      return found;
    }
  }
  return null;
}

/** What this host lacks for a capture under the Linux lock, with the package that carries it, or null. */
export function linuxUnavailable(env: NodeJS.ProcessEnv = process.env, finders: LinuxToolFinders = {}): string | null {
  const findBwrap = finders.bubblewrap ?? findBubblewrap;
  const findBrowser = finders.chrome ?? findChrome;
  if (findBwrap(env) === null) return 'bubblewrap is missing: install the bubblewrap package (apt install bubblewrap)';
  const snapMessage = 'chromium on this host is a snap wrapper that cannot run inside the lock: install google-chrome from its package or another chromium build outside snap';
  const chrome = findBrowser(env);
  if (chrome !== null) return isSnapChrome(chrome) ? snapMessage : null;
  // The finder that skips snap builds reports null for a snap only host, so the raw candidate is asked once more.
  const candidate = finders.chrome !== undefined ? null : firstChromeCandidate(env);
  if (candidate !== null && isSnapChrome(candidate)) return snapMessage;
  return 'chromium is missing: install a browser package outside snap (apt install chromium on Debian, or install google-chrome)';
}

/**
 * The folder that holds a browser build, so its libraries can be bound with it. A build under the system
 * folders needs none, because those folders stand as binds already. A snap build gets no bind at all.
 */
export function chromeInstallPrefix(path: string): string | null {
  if (isSnapChrome(path)) return null;
  let real: string;
  try {
    real = realpathSync(path);
  } catch {
    return null;
  }
  const prefix = dirname(real);
  // A browser file standing straight in a wide folder would bind that folder whole, which proves too much.
  if (prefix === '/' || prefix === '/home' || prefix === homedir()) return null;
  return prefix;
}

/** The system folders and files a confined command may read on this host. */
export function linuxReadBinds(nodePath: string, chromePath?: string | null): string[] {
  // The chromium.d folder stands because the browser program of Debian and Ubuntu is a small script that reads it first.
  const folders = ['/usr', '/etc/fonts', '/etc/hosts', '/etc/resolv.conf', '/etc/localtime', '/etc/passwd', '/etc/group', '/etc/chromium.d'];
  const binds = folders.filter((path) => existsSync(path));
  const covered = (path: string): boolean => binds.some((bound) => path === bound || path.startsWith(`${bound}/`));
  const add = (path: string): void => {
    if (existsSync(path) && !covered(path) && !binds.includes(path)) binds.push(path);
  };
  // This Node often stands outside the system folders, in a home folder. Its siblings in the same install
  // stand with it, because the tools beside node reach their modules through the folder above the bin folder.
  if (existsSync(nodePath)) {
    let real = nodePath;
    try {
      real = realpathSync(nodePath);
    } catch {
      // The path as given still names the file.
    }
    const binDir = dirname(real);
    const prefix = basename(binDir) === 'bin' ? dirname(binDir) : binDir;
    const home = homedir();
    if (prefix === '/' || prefix === '/home' || prefix === home) {
      add(real);
    } else if (prefix === join(home, '.local')) {
      // The install folder of the person holds the state folder as well, so only the bin folder and the
      // modules folder beside it are bound there.
      add(binDir);
      add(join(prefix, 'lib', 'node_modules'));
      add(real);
    } else {
      add(prefix);
    }
  }
  const chrome = chromePath === undefined ? findChrome() : chromePath;
  if (chrome !== null) {
    const prefix = chromeInstallPrefix(chrome);
    if (prefix !== null) add(prefix);
  }
  return binds;
}

/** The top level links of this host into its system folder, because a bound system folder alone leaves their targets unreachable. */
export function linuxSystemLinks(): Array<readonly [string, string]> {
  const links: Array<readonly [string, string]> = [];
  for (const [link, target] of [['/bin', 'usr/bin'], ['/sbin', 'usr/sbin'], ['/lib', 'usr/lib'], ['/lib64', 'usr/lib64']] as const) {
    try {
      if (!lstatSync(link).isSymbolicLink()) continue;
      const pointed = readlinkSync(link).replace(/^\//, '');
      if (pointed === target) links.push([target, link]);
    } catch {
      // A host without this link needs none inside the lock.
    }
  }
  return links;
}

/**
 * The first entry of a folder outside the lock that a listing inside would prove something about.
 * A name bound straight into the folder is skipped, and so is the name on the way to a bound folder below
 * it, because the lock creates that chain inside and the listing holds nothing but it there.
 */
export function outsideEntry(folder: string, entries: readonly string[], destinations: readonly string[]): string | undefined {
  const skipped = new Set<string>();
  for (const destination of destinations) {
    if (dirname(destination) === folder) skipped.add(basename(destination));
    if (destination.startsWith(`${folder}/`)) skipped.add(destination.slice(folder.length + 1).split('/')[0]);
  }
  return [...entries].sort().find((name) => !skipped.has(name));
}

/** The folder of the bridge socket, kept short because a socket path has a length limit on Linux. */
export function linuxBridgeDir(root: string = tmpdir()): string {
  const make = (base: string): string => realpathSync(mkdtempSync(join(base, 'fcb-')));
  let dir = make(root);
  if (Buffer.byteLength(join(dir, 's'), 'utf8') > 100) {
    rmSync(dir, { recursive: true, force: true });
    dir = make('/tmp');
  }
  return dir;
}

/** The refusal of a self-test that never answered, with the setting named when the words of bubblewrap name it. */
export function linuxStartRefusal(log: string): string {
  const words = log.trim();
  const plain = `the self-test did not finish: ${words}`;
  if (!/pivot_root|mount proc|set hostname|operation not permitted|permission denied|user namespace/i.test(words)) return `${plain}. Check the lock setup and run the capture again.`;
  return `${plain}. The lock could not start on this host. A container must let the lock mount a fresh proc, and a host must let normal users open user namespaces`;
}

/** The end of a browser under the lock, with the host setting named when its words say that its own sandbox could not start. */
export function linuxBrowserEnd(log: string): string {
  if (!/SUID sandbox helper|No usable sandbox/i.test(log)) return `${log.trimEnd()}\nCheck the browser setup and run the capture again.`;
  return `${log.trimEnd()}\nThe browser could not open its own sandbox inside the lock. Ubuntu 26.04 and later take that right away with the AppArmor profile bwrap-userns-restrict. Run design checks on a Mac or on a Linux host without that profile`;
}

// ───────────────────────────────────────────────────────────────────
// 3. THE LOCK
// ───────────────────────────────────────────────────────────────────

/**
 * The bubblewrap arguments of one confined run.
 *
 * The root starts empty: only the named system reads, the writable box and an empty tmp stand in it, so a
 * folder of the host that is not named is not missing by accident but absent by construction. Every run opens
 * a network of its own and shares no network with another run.
 */
export function linuxLockArgs(spec: LinuxLockSpec): string[] {
  const args: string[] = [
    '--unshare-net',
    '--unshare-pid', '--unshare-ipc', '--unshare-uts',
    '--die-with-parent',
    '--proc', '/proc',
    '--dev', '/dev',
    '--tmpfs', '/dev/shm',
    '--tmpfs', '/tmp',
  ];
  for (const [target, link] of spec.links ?? []) args.push('--symlink', target, link);
  for (const path of spec.readBinds) args.push('--ro-bind', path, path);
  for (const path of spec.extraBinds ?? []) args.push('--ro-bind', path, path);
  // After the tmpfs of /tmp, because the box and the bridge often stand in it and would be covered by that mount.
  args.push('--bind', spec.box, spec.box);
  for (const path of spec.writeBinds ?? []) args.push('--bind', path, path);
  args.push('--clearenv');
  for (const [name, value] of Object.entries(spec.env)) args.push('--setenv', name, value);
  args.push('--hostname', 'factory-capture', '--chdir', spec.cwd, '--', spec.command, ...spec.args);
  return args;
}

/** The command that starts one confined run under bubblewrap. */
export function linuxLockCommand(spec: LinuxLockSpec, bubblewrap: string): { command: string; args: string[] } {
  return { command: bubblewrap, args: linuxLockArgs(spec) };
}

// ───────────────────────────────────────────────────────────────────
// 4. PROCESSES
// ───────────────────────────────────────────────────────────────────

/** The processes of this user, other than this one, that stand in a folder under `box` or hold a file in it. */
export function linuxProcessesIn(box: string): number[] {
  const uid = process.getuid?.();
  const found = new Set<number>();
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    const pid = Number(name);
    if (pid === process.pid) continue;
    try {
      // A process of another user is none of this capture, and its folders may not be read anyway.
      const status = readFileSync(`/proc/${name}/status`, 'utf8');
      const owner = /^Uid:\s+(\d+)/m.exec(status)?.[1];
      if (uid !== undefined && owner !== undefined && Number(owner) !== uid) continue;
      const stands = readlinkSync(`/proc/${name}/cwd`);
      if (stands === box || stands.startsWith(`${box}/`)) {
        found.add(pid);
        continue;
      }
      for (const fd of readdirSync(`/proc/${name}/fd`)) {
        const target = readlinkSync(`/proc/${name}/fd/${fd}`);
        if (target === box || target.startsWith(`${box}/`)) {
          found.add(pid);
          break;
        }
      }
    } catch {
      // A process that ended while it was read, or one that hides its folders. The next sweep sees what stays.
    }
  }
  return [...found];
}
