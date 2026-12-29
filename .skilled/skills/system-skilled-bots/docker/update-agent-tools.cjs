#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Agent Tools Update
// ───────────────────────────────────────────────────────────────────
//
// Brings the AI tools of a container to their newest release. The image
// is read-only and holds fixed versions, so a newer one lands in the home
// folder of the container that runs this. The tools of the image stay as
// they are and answer when there is no newer one. The agents container
// updates its own home. The tools service updates the volume that the bots
// container reads and names pi there, so Pi-Bolt lands in that volume as
// pi beside the fixed Pi-Bolt of the image.
//
// Each release stands in its own folder and one rename moves the link,
// so a session that runs keeps the files it started with. A download
// must match the checksum of its release and print its own version
// before the link moves. A tool that fails keeps its old version and
// does not stop the others.
//
// Usage: node update-agent-tools.cjs [tool ...]. Without a name it updates
// claude, codex, opencode and pi-bolt. The row pi, the release download of
// Pi-Bolt for the bots volume, runs only when pi is named.
// Exit 0 all are current, 1 one failed, 2 a name is unknown.

const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const GITHUB_API = 'https://api.github.com';
const VERSION_PATTERN = /[0-9]+\.[0-9]+\.[0-9]+/;
// Pi-Bolt prints the version of the Pi inside it too, and old builds print that one first.
const PI_BOLT_VERSION_PATTERN = /(?<=Pi-Bolt )[0-9]+\.[0-9]+\.[0-9]+/;
const PI_BOLT_REPO = 'opensec-git/Pi-Bolt';
// This repository also releases phone apps, so its newest release can be one of those.
const PI_BOLT_TAG = /^pi-bolt-v([0-9]+\.[0-9]+\.[0-9]+)$/;
const API_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 600_000;
const COMMAND_TIMEOUT_MS = 120_000;
// Another container can run a replaced release, and its processes are not in
// sight here. No bot run lasts longer than an hour.
const KEEP_REPLACED_MS = 2 * 86_400_000;
// Longer than one update can take, so the download of another updater stays.
const KEEP_STAGING_MS = 3_600_000;

// `binary` is the path of the program inside its archive, one path for
// every processor or one path per processor where the archive differs.
// `tag` is set where one repository releases more than the tool.
const TOOLS = [
  {
    name: 'claude',
    repo: 'anthropics/claude-code',
    asset: { x64: 'claude-linux-x64.tar.gz', arm64: 'claude-linux-arm64.tar.gz' },
    binary: 'claude',
  },
  {
    name: 'codex',
    repo: 'openai/codex',
    asset: { x64: 'codex-package-x86_64-unknown-linux-musl.tar.gz', arm64: 'codex-package-aarch64-unknown-linux-musl.tar.gz' },
    binary: 'bin/codex',
  },
  {
    name: 'opencode',
    repo: 'anomalyco/opencode',
    asset: { x64: 'opencode-linux-x64.tar.gz', arm64: 'opencode-linux-arm64.tar.gz' },
    binary: 'opencode',
  },
  {
    name: 'pi',
    repo: PI_BOLT_REPO,
    tag: PI_BOLT_TAG,
    asset: { x64: 'pi-bolt-linux-x64.tar.gz', arm64: 'pi-bolt-linux-arm64.tar.gz' },
    binary: { x64: 'pi-bolt-linux-x64/pi-start', arm64: 'pi-bolt-linux-arm64/pi-start' },
  },
];

function versionOf(command, env) {
  const run = spawnSync(command, ['--version'], { env, encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS });
  if (run.status !== 0) return null;
  const output = String(run.stdout);
  const match = output.match(PI_BOLT_VERSION_PATTERN) ?? output.match(VERSION_PATTERN);
  return match === null ? null : match[0];
}

function isNewer(candidate, current) {
  if (current === null) return true;
  const left = candidate.split('.').map(Number);
  const right = current.split('.').map(Number);
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] > right[index];
  }
  return false;
}

async function readReleasePage(url) {
  const answer = await fetch(url, {
    headers: { accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  if (!answer.ok) throw new Error(`the release page answered ${answer.status}`);
  return answer.json();
}

const assetsOf = (release) => (Array.isArray(release.assets) ? release.assets : []);

/** The newest release, or the highest version among the tags that match `tag`. */
async function latestRelease(repo, api, tag) {
  if (tag === undefined) {
    const release = await readReleasePage(`${api}/repos/${repo}/releases/latest`);
    const match = String(release.tag_name).match(VERSION_PATTERN);
    if (match === null) throw new Error('the newest release names no version');
    return { version: match[0], assets: assetsOf(release) };
  }
  const releases = await readReleasePage(`${api}/repos/${repo}/releases?per_page=100`);
  let newest = null;
  for (const release of Array.isArray(releases) ? releases : []) {
    const match = String(release.tag_name).match(tag);
    if (match === null || release.draft || release.prerelease) continue;
    if (newest === null || isNewer(match[1], newest.version)) newest = { version: match[1], assets: assetsOf(release) };
  }
  if (newest === null) throw new Error('the release page lists no release of this tool');
  return newest;
}

/** Downloads one asset and compares it with the checksum its release names. */
async function downloadChecked(asset, file) {
  const expected = String(asset.digest ?? '').replace(/^sha256:/, '');
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new Error(`${asset.name} has no checksum`);
  const answer = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!answer.ok || answer.body === null) throw new Error(`the download answered ${answer.status}`);
  await pipeline(Readable.fromWeb(answer.body), fs.createWriteStream(file, { mode: 0o600 }));
  const hash = createHash('sha256');
  await pipeline(fs.createReadStream(file), hash);
  if (hash.digest('hex') !== expected) throw new Error(`${asset.name} does not match its checksum`);
}

/** Whether a living process runs a program from this folder. */
function isInUse(folder) {
  let pids = [];
  try { pids = fs.readdirSync('/proc').filter((name) => /^[0-9]+$/.test(name)); } catch { return false; }
  return pids.some((pid) => {
    try { return fs.readlinkSync(`/proc/${pid}/exe`).startsWith(`${folder}/`); } catch { return false; }
  });
}

function pointLink(link, target) {
  fs.mkdirSync(path.dirname(link), { recursive: true });
  const fresh = `${link}.new-${process.pid}`;
  fs.rmSync(fresh, { force: true });
  fs.symlinkSync(target, fresh);
  fs.renameSync(fresh, link);
}

/** Removes releases that are neither the new one, the one before it, in use nor replaced a short time ago. */
function removeOldReleases(root, keep) {
  for (const name of fs.readdirSync(root)) {
    const folder = path.join(root, name);
    if (keep.includes(name) || isInUse(folder)) continue;
    // Another updater can remove its own download between the list and this look.
    const stat = fs.statSync(folder, { throwIfNoEntry: false });
    if (stat === undefined) continue;
    const age = Date.now() - stat.mtimeMs;
    if (age < (name.startsWith('.new-') ? KEEP_STAGING_MS : KEEP_REPLACED_MS)) continue;
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

async function updateTool(tool, options) {
  const { home, env, api, arch } = options;
  const current = versionOf(tool.name, env);
  const release = await latestRelease(tool.repo, api, tool.tag);
  if (!isNewer(release.version, current)) return `${tool.name} ${current} is the newest`;
  const asset = release.assets.find((entry) => entry.name === tool.asset[arch]);
  if (asset === undefined) throw new Error(`release ${release.version} has no file for ${arch}`);
  const binary = typeof tool.binary === 'string' ? tool.binary : tool.binary[arch];
  const root = path.join(home, '.local', 'share', 'agent-tools', tool.name);
  fs.mkdirSync(root, { recursive: true });
  // Beside its final place, because a rename cannot cross a volume.
  const staging = fs.mkdtempSync(path.join(root, '.new-'));
  try {
    const archive = path.join(staging, 'download.tar.gz');
    await downloadChecked(asset, archive);
    const unpacked = path.join(staging, 'release');
    fs.mkdirSync(unpacked);
    const tar = spawnSync('tar', ['-xzf', archive, '-C', unpacked], { encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS });
    if (tar.status !== 0) throw new Error('the download could not be unpacked');
    fs.chmodSync(path.join(unpacked, binary), 0o755);
    if (versionOf(path.join(unpacked, binary), env) !== release.version) {
      throw new Error(`the new program does not answer with version ${release.version}`);
    }
    const folder = path.join(root, release.version);
    // A release that already stands there and answers can be running, so it stays.
    if (versionOf(path.join(folder, binary), env) !== release.version) {
      // Moved away in one step, because a removal that is cut leaves half a release.
      if (fs.existsSync(folder)) fs.renameSync(folder, path.join(staging, 'replaced'));
      fs.renameSync(unpacked, folder);
    }
    // The time of the folder says when it was replaced. It is set before the link
    // moves, so an update that is cut in between never leaves an old time behind.
    const replaced = path.join(root, String(current));
    if (fs.existsSync(replaced)) fs.utimesSync(replaced, new Date(), new Date());
    pointLink(path.join(home, '.local', 'bin', tool.name), path.join(folder, binary));
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  removeOldReleases(root, [release.version, current]);
  return `${tool.name} moved from ${current ?? 'none'} to ${release.version}`;
}

/**
 * Makes pi the same program as the pi-bolt of this home. A real file named pi
 * would hide it, so that one moves aside and is never deleted.
 */
function linkPi(options) {
  const { home, env, log } = options;
  const command = path.join(home, '.local', 'bin', 'pi-bolt');
  const link = path.join(home, '.local', 'bin', 'pi');
  if (versionOf(command, env) === null) return;
  const stat = fs.lstatSync(link, { throwIfNoEntry: false });
  if (stat !== undefined) {
    // A dangling link has no real path and is replaced like any other wrong one.
    try { if (fs.realpathSync(link) === fs.realpathSync(command)) return; } catch { /* replaced below */ }
    if (!stat.isSymbolicLink()) {
      const aside = `${link}.before-pi-bolt-${Date.now()}`;
      fs.renameSync(link, aside);
      log(`agent-tools: the file ${link} was moved to ${aside}, because pi starts Pi-Bolt here`);
    }
  }
  pointLink(link, command);
}

/** The link is set after a failed update too, because the Pi-Bolt that stands there still works. */
async function updatePiBolt(options) {
  let result = '';
  let failure = null;
  try { result = await bringPiBolt(options); } catch (error) { failure = error; }
  try {
    linkPi(options);
  } catch (error) {
    const line = `pi could not be pointed at pi-bolt: ${error instanceof Error ? error.message : String(error)}`;
    if (failure === null) throw new Error(line);
    options.log(`agent-tools: ${line}`);
  }
  if (failure !== null) throw failure;
  return result;
}

/** Pi-Bolt checks the signature of its own releases, so its own installer and update do the work. */
async function bringPiBolt(options) {
  const { home, env, api } = options;
  const command = path.join(home, '.local', 'bin', 'pi-bolt');
  const before = fs.existsSync(command) ? versionOf(command, env) : null;
  let run;
  if (before === null) {
    const release = await latestRelease(PI_BOLT_REPO, api, PI_BOLT_TAG);
    const asset = release.assets.find((entry) => entry.name === 'install.sh');
    if (asset === undefined) throw new Error('the newest release has no installer');
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pi-bolt-'));
    try {
      const script = path.join(folder, 'install.sh');
      await downloadChecked(asset, script);
      run = spawnSync('sh', [script], {
        // Without a version the installer looks for the newest release on its own.
        env: { ...env, PIBOLT_YES: '1', PIBOLT_EXTENSIONS: 'no', PIBOLT_VERSION: `pi-bolt-v${release.version}` },
        encoding: 'utf8',
        timeout: DOWNLOAD_TIMEOUT_MS,
      });
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  } else {
    run = spawnSync(command, ['update', '--self'], { env, encoding: 'utf8', timeout: DOWNLOAD_TIMEOUT_MS, input: '' });
  }
  const after = versionOf(command, env);
  if (before !== null && (after === null || isNewer(before, after))) {
    // Pi-Bolt keeps the build before an update. When even that one does not
    // answer, the next round finds no version and installs it fresh.
    spawnSync(command, ['update', '--rollback'], { env, encoding: 'utf8', timeout: DOWNLOAD_TIMEOUT_MS, input: '' });
    throw new Error(`its update left ${after === null ? 'no working program' : `the older version ${after}`}. The build before it was put back`);
  }
  if (run.status !== 0 || after === null) {
    const line = `${run.stderr ?? ''}`.split('\n').map((part) => part.trim()).filter(Boolean).pop();
    throw new Error(line ?? 'its update failed');
  }
  return after === before ? `pi-bolt ${after} is the newest` : `pi-bolt moved from ${before ?? 'none'} to ${after}`;
}

/** Updates the named tools, or every tool, and returns the exit code. */
async function updateAll(options = {}) {
  const home = options.home ?? os.homedir();
  const env = options.env ?? process.env;
  const log = options.log ?? ((line) => process.stdout.write(`${line}\n`));
  const settings = { home, env, log, api: options.api ?? GITHUB_API, arch: options.arch ?? process.arch };
  const jobs = [
    ...TOOLS.map((tool) => ({ name: tool.name, run: () => updateTool(tool, settings) })),
    { name: 'pi-bolt', run: () => updatePiBolt(settings) },
  ];
  const names = options.names ?? [];
  const unknown = names.filter((name) => !jobs.some((job) => job.name === name));
  if (unknown.length > 0) {
    log(`agent-tools: no tool is named ${unknown.join(', ')}. The names are ${jobs.map((job) => job.name).join(', ')}`);
    return 2;
  }
  let code = 0;
  // The row pi runs only when it is named. Without names this run is for
  // agents, which has Pi-Bolt from its own update, and a second copy of
  // it would only take space. The tools service names pi for the bots.
  const selected = jobs.filter(
    (entry) => entry.name === 'pi' ? names.includes('pi') : names.length === 0 || names.includes(entry.name),
  );
  for (const job of selected) {
    try {
      log(`agent-tools: ${await job.run()}`);
    } catch (error) {
      code = 1;
      log(`agent-tools: ${job.name} was not updated. ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return code;
}

module.exports = { updateAll };

if (require.main === module) {
  updateAll({ names: process.argv.slice(2) }).then((code) => { process.exitCode = code; });
}
