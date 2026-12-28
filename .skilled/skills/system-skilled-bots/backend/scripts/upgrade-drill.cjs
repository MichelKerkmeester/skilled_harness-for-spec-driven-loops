#!/usr/bin/env node
// ---------------------------------------------------------------------------
// MODULE: Upgrade And Rollback Drill
// ---------------------------------------------------------------------------
//
// A host with open work has to survive an update and the way back. Only a
// drill over real stored data proves that. This script fills one temp state
// root with seven kinds of data through the old version's own operator
// commands, checks every kind through the new version, then walks the way
// back twice: once with old code on the new data and once with old code on
// the backup copy taken before the update. It judges and never repairs, so
// a fault it finds stays in the report for its own fix.
//
// The old code always comes from the objects of the named ref in a temp
// folder. The checkout itself never switches. Nothing outside the temp
// workspace is written. The new code comes from HEAD the same way, which is the
// tested commit in CI and in a clean checkout.
//
// Usage:
//   node upgrade-drill.cjs --from <ref> [--plant-fault <kind>]
//   node upgrade-drill.cjs --image <old-image> <new-image> [--plant-fault <kind>]
//
// Exit 0 when every upgrade row reads the same and every way-back row reads
// in full or refuses by name. Exit 1 when a row fails or a kind vanishes in
// silence. Exit 2 when the drill cannot run at all, such as a missing ref,
// missing installed packages or a missing docker CLI in image mode.

'use strict';

const { spawn, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const {
  copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, rmSync, symlinkSync, writeFileSync,
} = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join, resolve } = require('node:path');

// ---------------------------------------------------------------------------
// 1. CONSTANTS
// ---------------------------------------------------------------------------

/** The seven kinds of stored data the drill fills and checks. Order is report order. */
const KINDS = Object.freeze(['question', 'message', 'conversation', 'memory', 'secret', 'schedule', 'run']);

/** The repository root holding this script, five folders above the backend scripts folder. */
const REPO_ROOT = resolve(__dirname, '..', '..', '..', '..', '..');

/** Paths the bots CLI needs at run time that every layout holds. */
const SHARED_ARCHIVE_PATHS = Object.freeze([
  '.skilled/bin/bots.cjs',
  '.skilled/skills/sk-code/shared',
  '.skilled/skills/system-deep-loop/deep-loop/scripts',
  '.skilled/skills/system-deep-loop/runtime/lib',
  '.skilled/skills/system-deep-loop/runtime/package.json',
  '.skilled/skills/system-deep-loop/runtime/scripts',
  '.skilled/skills/system-deep-loop/runtime/tsconfig.json',
]);

/** The bots paths of the current layout, where the engine lives in backend. */
const BACKEND_ARCHIVE_PATHS = Object.freeze([
  '.skilled/skills/system-skilled-bots/backend/engine',
  '.skilled/skills/system-skilled-bots/backend/lib',
  '.skilled/skills/system-skilled-bots/backend/package.json',
  '.skilled/skills/system-skilled-bots/backend/state-service',
  '.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor',
  '.skilled/skills/system-skilled-bots/backend/tsconfig.json',
  '.skilled/skills/system-skilled-bots/backend/scripts/setup-bootstrap.cjs',
]);

/** The bots paths of the older layout, before the split into app and backend. */
const RUNTIME_ARCHIVE_PATHS = Object.freeze([
  '.skilled/skills/system-skilled-bots/runtime/lib',
  '.skilled/skills/system-skilled-bots/runtime/package.json',
  '.skilled/skills/system-skilled-bots/runtime/state-service',
  '.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor',
  '.skilled/skills/system-skilled-bots/runtime/tsconfig.json',
  '.skilled/skills/system-skilled-bots/scripts/setup-bootstrap.cjs',
]);

const IDENTITY = 'acme/tool';
const MEMORY_TEXT = 'Drill fact: the sales sheet is Q3';
const SECRET_NAME = 'drill-secret';
const SECRET_VALUE = 'drill-secret-value';
const CONVERSATION_ID = 'drillconvo';
const CHAT_TEXT = 'hello drill';
const QUESTION_TEXT = 'Merge the fix branch or open a PR?';
const ANSWER_TEXT = 'merge';
const MESSAGE_PROMPT = 'waiting message body';
const SCHEDULE_EXPRESSION = '0 9 * * *';

/** The bot definitions the temp checkout carries, written by the drill itself. */
const BOT_DEFINITIONS = Object.freeze({
  'drill-ok': [
    '---',
    'id: drill-ok',
    'trigger: {kind: manual}',
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    '---',
    'Tidy the notes folder.',
    '',
  ].join('\n'),
  'drill-decide': [
    '---',
    'id: drill-decide',
    'trigger: {kind: manual}',
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    '---',
    'Merge the fix branch when it is ready.',
    `STUB:decide=${QUESTION_TEXT}`,
    `STUB:option=${ANSWER_TEXT}`,
    'STUB:option=open a PR',
    '',
  ].join('\n'),
  'drill-queue': [
    '---',
    'id: drill-queue',
    'trigger: {kind: queue, name: check}',
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    '---',
    'Handle the one event you were given.',
    '',
  ].join('\n'),
  'drill-cron': [
    '---',
    'id: drill-cron',
    `trigger: {kind: cron, expression: "${SCHEDULE_EXPRESSION}"}`,
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    '---',
    'Morning notes.',
    '',
  ].join('\n'),
});

// ---------------------------------------------------------------------------
// 2. SMALL HELPERS
// ---------------------------------------------------------------------------

/** A setup failure that means the drill cannot run, reported with exit 2. */
class SetupError extends Error {}

/** Flatten a message to one line, because report rows stay one line each. */
function oneLine(text) {
  return String(text).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim();
}

/** The first useful line of a command output, or a blank string. */
function firstLine(text) {
  for (const line of String(text).split('\n')) {
    const trimmed = line.trim();
    if (trimmed !== '') return oneLine(trimmed);
  }
  return '';
}

/** Run one process and collect its exit and output without throwing. */
function runProcess(file, args, options = {}) {
  const run = spawnSync(file, args, {
    cwd: options.cwd,
    env: options.env,
    input: options.input,
    encoding: 'utf8',
    timeout: options.timeout ?? 180_000,
    maxBuffer: options.maxBuffer ?? 64 * 1024 * 1024,
  });
  if (run.error !== undefined && run.status === null) {
    return { status: null, stdout: '', stderr: oneLine(run.error.message) };
  }
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

/**
 * Run one process without waiting, so check phases can run side by side.
 * Each CLI spawn loads the whole runtime, so a phase of seven checks in
 * sequence costs seven loads where four at a time cost little more than one.
 */
function runProcessAsync(file, args, options = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(file, args, { cwd: options.cwd, env: options.env });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolvePromise(result);
      }
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish({ status: null, stdout, stderr: `${stderr}\ncommand timed out`.trim() });
    }, options.timeout ?? 180_000);
    timer.unref();
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => finish({ status: null, stdout, stderr: oneLine(error.message) }));
    child.on('close', (status) => finish({ status, stdout, stderr }));
    if (options.input !== undefined) child.stdin.end(options.input);
    else child.stdin.end();
  });
}

/** Map over items with a fixed number of workers, keeping input order. */
async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

/** Parse JSON output, reporting failure as data instead of throwing. */
function parseJson(text) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, value: null };
  }
}

/** Every file under a folder, recursively, following no links. */
function filesUnder(root) {
  const found = [];
  const walk = (folder) => {
    let entries;
    try {
      entries = readdirSync(folder, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else found.push(path);
    }
  };
  walk(root);
  return found;
}

/** The files under a state root whose path carries one folder name, sorted. */
function filesInFolder(root, folderName) {
  return filesUnder(root)
    .filter((path) => path.split(/[\\/]/).includes(folderName))
    .sort();
}

/** Rewrite one JSON file through a mutator, preserving the two-space shape. */
function mutateJsonFile(path, mutate) {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  mutate(parsed);
  writeFileSync(path, `${JSON.stringify(parsed, null, 2)}\n`);
}

/** The SHA-256 hex digest of one file. */
function digestOfFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * Find one state file by its folder name and file name. A stored secret value
 * file carries a value suffix in the real store, so either basename matches.
 */
function findStateFile(stateRoot, folderName, fileName) {
  return filesInFolder(stateRoot, folderName).find((path) => {
    const base = path.split(/[\\/]/).pop();
    return base === fileName || base === `${fileName}.value`;
  }) ?? null;
}

// ---------------------------------------------------------------------------
// 3. ARGUMENTS
// ---------------------------------------------------------------------------

const USAGE = 'usage: node upgrade-drill.cjs (--from <ref> | --image <old-image> <new-image>) [--plant-fault <kind>]';

/**
 * Read the command line into options. Exactly one way there and back is
 * allowed: a git ref for the checkout run, or two image names for the image
 * run. A planted fault names one of the seven kinds.
 */
function parseArgs(argv) {
  const options = { from: null, images: null, plantFault: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = () => {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('-')) return null;
      index += 1;
      return next;
    };
    if (arg === '--from') {
      const ref = value();
      if (ref === null || options.from !== null) return { error: '--from takes one ref' };
      options.from = ref;
    } else if (arg === '--image') {
      const first = value();
      const second = first === null ? null : value();
      if (first === null || second === null || options.images !== null) return { error: '--image takes two image names' };
      options.images = [first, second];
    } else if (arg === '--plant-fault') {
      const kind = value();
      if (kind === null || options.plantFault !== null) return { error: '--plant-fault takes one kind' };
      if (!KINDS.includes(kind)) return { error: `--plant-fault names no kind: ${kind} (known: ${KINDS.join(', ')})` };
      options.plantFault = kind;
    } else {
      return { error: `unknown argument ${arg}` };
    }
  }
  if (options.from !== null && options.images !== null) return { error: 'give --from or --image, not both' };
  if (options.from === null && options.images === null) return { error: 'missing --from <ref> or --image <old> <new>' };
  return options;
}

// ---------------------------------------------------------------------------
// 4. WORKSPACE SETUP
// ---------------------------------------------------------------------------

/** The environment every bots child inherits: temp homes plus the stub first on PATH. */
function childEnv(workspace, stubDir) {
  const pathParts = [];
  for (const part of [stubDir, dirname(process.execPath), ...(process.env.PATH ?? '').split(':')]) {
    if (part !== '' && !pathParts.includes(part)) pathParts.push(part);
  }
  return {
    PATH: pathParts.join(':'),
    HOME: join(workspace, 'home'),
    XDG_STATE_HOME: join(workspace, 'statehome'),
    TMPDIR: join(workspace, 'tmp'),
    GIT_CONFIG_NOSYSTEM: '1',
    SKILLED_BOTS_TEST: '1',
    LANG: process.env.LANG ?? 'C.UTF-8',
  };
}

/** The layout folder of one ref: backend when the ref holds backend/package.json and the older folder when it does not. */
function layoutForRef(ref) {
  const ran = runProcess('git', ['-C', REPO_ROOT, 'cat-file', '-e', `${ref}:.skilled/skills/system-skilled-bots/backend/package.json`]);
  return ran.status === 0 ? 'backend' : 'runtime';
}

/** Every archive path of one layout: the shared paths plus the paths of that layout. */
function archivePathsForLayout(layout) {
  return [...SHARED_ARCHIVE_PATHS, ...(layout === 'backend' ? BACKEND_ARCHIVE_PATHS : RUNTIME_ARCHIVE_PATHS)];
}

/**
 * Write the needed paths of one version into a temp tree and link the installed packages.
 *
 * An index of its own holds these paths only. `git archive` reads the whole tree of the ref first, and
 * in a partial clone, such as a CI checkout, that downloads every missing file of the repository.
 */
function extractTree(ref, label, workspace) {
  const layout = layoutForRef(ref);
  const archivePaths = archivePathsForLayout(layout);
  const dest = join(workspace, label);
  mkdirSync(dest, { recursive: true });
  const indexPath = join(workspace, `${label}.index`);
  const git = (args, input) => {
    const ran = runProcess('git', ['-C', REPO_ROOT, ...args], { input, env: { ...process.env, GIT_INDEX_FILE: indexPath } });
    if (ran.status !== 0) throw new SetupError(`git ${args[0]} of ${ref} failed: ${firstLine(ran.stderr) || firstLine(ran.stdout) || 'it was ended or ran out of time'}`);
    return ran.stdout;
  };
  git(['update-index', '-z', '--index-info'], git(['ls-tree', '-r', '-z', ref, '--', ...archivePaths]));
  // checkout-index asks a partial clone for one missing file at a time. A diff asks for all of them at once.
  git(['diff', '--cached', '--shortstat', git(['hash-object', '-t', 'tree', '--stdin'], '').trim()]);
  git(['checkout-index', '--all', `--prefix=${dest}/`]);
  rmSync(indexPath, { force: true });
  const absent = archivePaths.find((path) => !existsSync(join(dest, path)));
  if (absent !== undefined) throw new SetupError(`${ref} has no ${absent}`);
  const links = [
    [`.skilled/skills/system-skilled-bots/${layout}/node_modules`, join(REPO_ROOT, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'node_modules')],
    ['.skilled/skills/system-deep-loop/runtime/node_modules', join(REPO_ROOT, '.skilled', 'skills', 'system-deep-loop', 'runtime', 'node_modules')],
  ];
  for (const [relative, target] of links) {
    if (!existsSync(target)) {
      throw new SetupError(`${target} is missing. Install the runtime packages in this checkout first, then run the drill again.`);
    }
    symlinkSync(target, join(dest, relative), 'dir');
  }
  // Run folders only land here when the tree ignores its own state folder.
  // The ignore check needs a git repository, so the temp tree becomes one.
  writeFileSync(join(dest, '.gitignore'), '.skilled/skills/.state/*/*\n');
  const init = runProcess('git', ['-C', dest, 'init', '-q'], { env: childEnv(workspace, dirname(process.execPath)) });
  if (init.status !== 0) throw new SetupError(`git init in the temp tree failed: ${firstLine(init.stderr)}`);
  return dest;
}

/** Build the temp checkout that holds the bot definitions for every version. */
function makeTempRepo(workspace) {
  const repo = join(workspace, 'repo');
  mkdirSync(join(repo, 'bots'), { recursive: true });
  writeFileSync(join(repo, 'bots', 'config.json'), `${JSON.stringify({ identity: IDENTITY })}\n`);
  for (const [botId, text] of Object.entries(BOT_DEFINITIONS)) {
    mkdirSync(join(repo, 'bots', botId), { recursive: true });
    writeFileSync(join(repo, 'bots', botId, 'BOT.md'), text);
  }
  const env = childEnv(workspace, dirname(process.execPath));
  const steps = [
    ['init', '-q'],
    ['add', '-A'],
    ['-c', 'user.email=drill@example.invalid', '-c', 'user.name=upgrade drill', 'commit', '-q', '--no-verify', '-m', 'drill fixture'],
  ];
  for (const args of steps) {
    const run = runProcess('git', ['-C', repo, ...args], { env });
    if (run.status !== 0) throw new SetupError(`git ${args[0]} in the temp checkout failed: ${firstLine(run.stderr)}`);
  }
  return repo;
}

// ---------------------------------------------------------------------------
// 5. RUNNERS
// ---------------------------------------------------------------------------

/**
 * One way to run the bots CLI. A runner takes the verb arguments plus an
 * optional stdin text. It returns the collected exit and output. The fill
 * and check steps speak to whichever runner the phase names, so the checkout
 * run and the image run share every step.
 */
function checkoutRunner(tree, repo, workspace, layout) {
  const cli = join(tree, '.skilled', 'bin', 'bots.cjs');
  const stubDir = join(tree, '.skilled', 'skills', 'system-skilled-bots', layout, 'tests', 'fixtures', 'stub-executor');
  const env = childEnv(workspace, stubDir);
  const runner = (args, input) => runProcessAsync(
    process.execPath,
    [cli, ...args, '--repo', repo, '--skilled-tree', tree],
    { cwd: repo, env, input },
  );
  const stateRoot = join(workspace, 'statehome', 'system-skilled-bots');
  runner.stateFileDigest = async (folderName, fileName) => {
    const path = findStateFile(stateRoot, folderName, fileName);
    return path === null ? null : digestOfFile(path);
  };
  return runner;
}

/** Paths and user of the real image layout, where the CLI runs from the checkout volume. */
const IMAGE_STATE = '/srv/bots/state';
const IMAGE_CHECKOUT = '/srv/bots/checkout';
const IMAGE_HOME = '/home/bots';
const IMAGE_USER = '10001:10001';
const IMAGE_CLI = `${IMAGE_CHECKOUT}/.skilled/bin/bots.cjs`;

/**
 * The docker items one image run creates, removed again in the finally block.
 * Every container runs as the bots user of the image. Nothing runs as root.
 */
function makeImageRunner(images, workspace) {
  const suffix = `${process.pid}-${Date.now().toString(36)}`;
  const volumes = {
    state: `sw-drill-${suffix}-state`,
    checkout: `sw-drill-${suffix}-checkout`,
    home: `sw-drill-${suffix}-home`,
  };
  const stubHost = join(REPO_ROOT, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'tests', 'fixtures', 'stub-executor');
  const standinCliHost = join(REPO_ROOT, '.skilled', 'skills', 'system-skilled-bots', 'backend', 'tests', 'fixtures', 'upgrade-drill', 'bots-standin.cjs');
  const mounts = () => [
    '-v', `${volumes.state}:${IMAGE_STATE}`,
    '-v', `${volumes.checkout}:${IMAGE_CHECKOUT}`,
    '-v', `${volumes.home}:${IMAGE_HOME}`,
    '-v', `${stubHost}:/drill-stub:ro`,
  ];
  const imageEnv = () => [
    '-e', `SKILLED_BOTS_STATE_ROOT=${IMAGE_STATE}`,
    '-e', `HOME=${IMAGE_HOME}`,
    '-e', 'TZ=UTC',
    '-e', 'PATH=/drill-stub:/usr/local/bin:/usr/bin:/bin',
    '-e', 'SKILLED_BOTS_TEST=1',
  ];
  const docker = (args, input) => runProcess('docker', args, { input, timeout: 300_000 });
  for (const name of Object.values(volumes)) {
    const created = docker(['volume', 'create', name]);
    if (created.status !== 0) {
      for (const made of Object.values(volumes)) docker(['volume', 'rm', '-f', made]);
      throw new SetupError(`docker volume create ${name} failed: ${firstLine(created.stderr)}`);
    }
  }
  const cleanup = () => {
    for (const name of Object.values(volumes)) docker(['volume', 'rm', '-f', name]);
  };
  const runInImage = (image, entrypoint, args, input) => docker([
    'run', '--rm', '--memory', '512m', '--cpus', '1', '-i',
    '--user', IMAGE_USER,
    ...mounts(),
    ...imageEnv(),
    '--entrypoint', entrypoint,
    image, ...args,
  ], input);
  const populateRepo = (repo) => {
    if (!existsSync(standinCliHost)) throw new SetupError(`the stand-in CLI fixture is missing: ${standinCliHost}`);
    const staging = join(workspace, 'image-checkout');
    cpSync(repo, staging, { recursive: true });
    // The checkout volume covers the image path, so the CLI under test lands
    // in the volume at the real CLI path beside the bot definitions.
    mkdirSync(join(staging, '.skilled', 'bin'), { recursive: true });
    copyFileSync(standinCliHost, join(staging, '.skilled', 'bin', 'bots.cjs'));
    // The tar stream stays a buffer end to end, because text decoding corrupts it.
    const packed = spawnSync('tar', ['-cf', '-', '-C', staging, '.'], { timeout: 120_000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, COPYFILE_DISABLE: '1' } });
    if (packed.status !== 0) throw new SetupError(`packing the temp checkout failed: ${firstLine(String(packed.stderr))}`);
    const unpacked = spawnSync('docker', [
      'run', '--rm', '--memory', '512m', '--cpus', '1', '-i',
      '--user', IMAGE_USER,
      '-v', `${volumes.checkout}:${IMAGE_CHECKOUT}`,
      '--entrypoint', 'sh', images[0], '-c', `tar -x -C ${IMAGE_CHECKOUT}`,
    ], { input: packed.stdout, timeout: 300_000 });
    if (unpacked.status !== 0) throw new SetupError(`filling the checkout volume failed: ${firstLine(String(unpacked.stderr))}`);
  };
  return {
    volumes,
    cleanup,
    populateRepo,
    runnerFor: (side) => {
      const runner = (args, input) => runProcessAsync('docker', [
        'run', '--rm', '--memory', '512m', '--cpus', '1', '-i',
        '--user', IMAGE_USER,
        ...mounts(),
        ...imageEnv(),
        '--entrypoint', 'node',
        images[side], IMAGE_CLI, ...args, '--repo', IMAGE_CHECKOUT, '--skilled-tree', IMAGE_CHECKOUT,
      ], { input, timeout: 300_000 });
      runner.stateFileDigest = async (folderName, fileName) => {
        const run = await runProcessAsync('docker', [
          'run', '--rm', '--memory', '512m', '--cpus', '1',
          '--user', IMAGE_USER,
          '-v', `${volumes.state}:${IMAGE_STATE}`,
          '--entrypoint', 'node',
          images[side], '-e', STATE_DIGEST_SCRIPT, folderName, fileName,
        ], { timeout: 300_000 });
        const digest = run.stdout.trim();
        return run.status === 0 && /^[0-9a-f]{64}$/.test(digest) ? digest : null;
      };
      return runner;
    },
    backupState: () => {
      const run = runInImage(images[0], 'sh', ['-c', `mkdir -p ${IMAGE_HOME}/drill-backup && cp -a ${IMAGE_STATE}/. ${IMAGE_HOME}/drill-backup/`]);
      if (run.status !== 0) throw new SetupError(`copying the state volume failed: ${firstLine(run.stderr)}`);
    },
    restoreBackup: () => {
      const clear = runInImage(images[0], 'sh', ['-c', `rm -rf ${IMAGE_STATE}/* ${IMAGE_STATE}/.[!.]*`]);
      if (clear.status !== 0) throw new SetupError(`clearing the state volume failed: ${firstLine(clear.stderr)}`);
      const run = runInImage(images[0], 'sh', ['-c', `cp -a ${IMAGE_HOME}/drill-backup/. ${IMAGE_STATE}/`]);
      if (run.status !== 0) throw new SetupError(`restoring the state volume failed: ${firstLine(run.stderr)}`);
    },
    plantFaultInVolumes: (script, args) => {
      const run = runInImage(images[0], 'node', ['-e', script, ...args]);
      if (run.status !== 0) throw new SetupError(`the planted fault failed in the volumes: ${firstLine(run.stderr)}`);
    },
  };
}

// ---------------------------------------------------------------------------
// 6. FILL AND CAPTURE
// ---------------------------------------------------------------------------

/** The expected facts of the filled state, captured on the old version. */
async function captureExpected(runner) {
  const expected = {};
  const [inbox, shown, transcript, memory, secrets, preview, runs] = await Promise.all([
    runner(['inbox', '--json']),
    runner(['show', 'drill-queue', '--json']),
    runner(['chat', 'drill-ok', '--transcript', '--conversation', CONVERSATION_ID, '--json']),
    runner(['remember', '--list', '--json']),
    runner(['secret', 'list']),
    runner(['schedule', 'preview', 'drill-cron', '--json']),
    runner(['runs', '--json']),
  ]);
  const item = parseJson(inbox.stdout);
  const foundItem = item.ok ? item.value.items?.find((each) => each.botId === 'drill-decide') : undefined;
  if (foundItem !== undefined) expected.question = { id: foundItem.id, question: foundItem.question, options: foundItem.options };
  const queuedDoc = parseJson(shown.stdout);
  const queued = queuedDoc.ok ? queuedDoc.value.entries?.find((each) => each.state === 'queued') : undefined;
  if (queued !== undefined) expected.message = { botId: 'drill-queue', at: queued.at };
  const transcriptDoc = parseJson(transcript.stdout);
  if (transcriptDoc.ok && Array.isArray(transcriptDoc.value.messages)) {
    expected.conversation = transcriptDoc.value.messages.map((message) => ({ id: message.id, role: message.role, text: message.text }));
  }
  const memoryDoc = parseJson(memory.stdout);
  const entry = memoryDoc.ok ? memoryDoc.value.entries?.find((each) => each.text === MEMORY_TEXT) : undefined;
  if (entry !== undefined) expected.memory = { id: entry.id, text: entry.text };
  const secretLine = secrets.stdout.split('\n').map((line) => line.trim()).find((line) => line.startsWith(SECRET_NAME));
  if (secretLine !== undefined) {
    const parts = secretLine.split(/\s+/);
    expected.secret = { name: parts[0], store: parts[1], setAt: parts[2], updatedAt: parts[3] };
  }
  const previewDoc = parseJson(preview.stdout);
  if (previewDoc.ok && previewDoc.value.expression !== undefined) {
    expected.schedule = { botId: 'drill-cron', expression: previewDoc.value.expression, starts: previewDoc.value.starts };
  }
  // The list views never show a stored secret value or the routine state
  // record, so their fill-time digests travel with the facts. A check then
  // proves the stored bytes survived, not only the index row beside them.
  if (typeof runner.stateFileDigest === 'function') {
    if (expected.secret !== undefined) {
      expected.secret.valueDigest = await runner.stateFileDigest('secrets', expected.secret.name);
    }
    if (expected.schedule !== undefined) {
      expected.schedule.stateDigest = await runner.stateFileDigest('routines', 'drill-cron.json');
    }
  }
  const runsDoc = parseJson(runs.stdout);
  if (runsDoc.ok && Array.isArray(runsDoc.value.runs)) {
    const wanted = [];
    for (const botId of ['drill-ok', 'drill-decide']) {
      const found = runsDoc.value.runs.find((each) => each.botId === botId);
      if (found !== undefined) wanted.push({ runId: found.runId, botId: found.botId, exitReason: found.exitReason });
    }
    if (wanted.length === 2) expected.run = wanted;
  }
  return expected;
}

/** Fill the state root on the old version and capture what should survive. */
async function fillState(runner) {
  const fills = {};
  const note = (kind, ok, detail) => { fills[kind] = { ok, detail }; };
  const enables = await Promise.all(['drill-ok', 'drill-decide', 'drill-queue', 'drill-cron'].map((botId) => runner(['enable', botId])));
  const cronEnabled = enables[3];
  note('schedule', cronEnabled.status === 0, cronEnabled.status === 0 ? 'approved and enabled' : firstLine(cronEnabled.stderr));

  const remembered = await runner(['remember', MEMORY_TEXT]);
  note('memory', remembered.status === 0, remembered.status === 0 ? 'one fact appended' : firstLine(remembered.stderr));

  const stored = await runner(['secret', 'set', SECRET_NAME, '--store', 'file'], `${SECRET_VALUE}\n`);
  note('secret', stored.status === 0, stored.status === 0 ? 'one value stored by file' : firstLine(stored.stderr));

  const chatted = await runner(['chat', 'drill-ok', '--message', CHAT_TEXT, '--conversation', CONVERSATION_ID]);
  note('conversation', chatted.status === 0, chatted.status === 0 ? 'one human line and one reply' : firstLine(chatted.stderr));

  const parked = await runner(['run', 'drill-decide']);
  note('question', parked.status === 5, parked.status === 5 ? 'one open question parked' : firstLine(parked.stderr));

  const enqueued = await runner(['enqueue', 'drill-queue', '--source', 'manual', '--key', 'drill-waiting', '--prompt', MESSAGE_PROMPT]);
  const requestId = /rq-[0-9a-f]+/.exec(enqueued.stdout)?.[0] ?? null;
  note('message', enqueued.status === 0 && requestId !== null, enqueued.status === 0 ? `queued as ${requestId}` : firstLine(enqueued.stderr));

  note('run', chatted.status === 0 && parked.status === 5, 'chat run plus parked run recorded');

  const expected = await captureExpected(runner);
  for (const kind of KINDS) {
    if (expected[kind] === undefined && fills[kind]?.ok === true) {
      fills[kind] = { ok: false, detail: 'the filled data did not read back on the old version' };
    }
  }
  if (requestId !== null && expected.message !== undefined) expected.message.requestId = requestId;
  return { fills, expected };
}

// ---------------------------------------------------------------------------
// 7. CHECKS
// ---------------------------------------------------------------------------

/** Full refusal reason codes the readers emit, each hyphenated in this repository. */
const REFUSAL_CODES = Object.freeze([
  'secret-store-unreadable',
  'index-invalid',
  'item-invalid',
  'item-field-invalid',
  'item-unreadable',
  'request-unreadable',
  'cron-empty',
  'cron-percent-stdin',
  'cron-reboot',
  'cron-apple-not-on-battery',
  'cron-macro-unknown',
  'cron-field-count',
  'cron-field-invalid',
  'cron-value-out-of-range',
  'cron-day-fields-and',
  'cron-single-day-field-unverified',
  'cron-over-cap',
]);

/** Every id and name a captured kind carries, for refusal matching. */
function expectedNames(expected, kind) {
  const names = [kind];
  if (Array.isArray(expected)) {
    for (const row of expected) names.push(row?.runId, row?.botId);
  } else if (expected !== null && typeof expected === 'object') {
    names.push(expected.id, expected.name, expected.botId, expected.requestId, expected.text);
  }
  return names.filter((name) => typeof name === 'string' && name !== '');
}

/**
 * True when an output names the kind as a whole word, one of the expected
 * ids or names, or a full refusal reason code from the readers. A common
 * word alone never counts. A crash that names nothing is not a refusal,
 * so a silent skip can never pass as one.
 */
function refusalNamed(text, names) {
  const haystack = String(text);
  const named = names.some((name) => {
    if (typeof name !== 'string' || name === '') return false;
    if (/^[a-z]+$/.test(name)) return new RegExp(`\\b${name}\\b`).test(haystack);
    return haystack.includes(name);
  });
  return named || REFUSAL_CODES.some((code) => haystack.includes(code));
}

/**
 * Check one kind against the captured facts. The verdict is pass, refused or
 * fail. A refusal means the reader named the kind or the item in its output.
 * A fail means the output read cleanly and the kind was simply not there,
 * which is the silent skip the way-back rows exist to catch.
 */
async function checkKind(kind, runner, expected, phase) {
  const pass = (detail) => ({ verdict: 'pass', detail });
  const fail = (detail) => ({ verdict: 'fail', detail });
  const refused = (detail) => ({ verdict: 'refused', detail });
  if (expected === undefined) return fail('no captured facts from the fill step');
  try {
    if (kind === 'question') {
      const args = phase === 'answered' ? ['inbox', '--all', '--json'] : ['inbox', '--json'];
      const read = await runner(args);
      const doc = parseJson(read.stdout);
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'inbox did not answer with JSON';
        return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const item = doc.value.items?.find((each) => each.id === expected.id);
      if (item === undefined) {
        if (read.stderr.includes(expected.id)) return refused(`item ${expected.id} refused by name`);
        return fail(`item ${expected.id} missing from the inbox`);
      }
      if (phase === 'answered') {
        if (item.state !== 'answered' || item.answer?.text !== ANSWER_TEXT) return fail('the item reads open still');
        return pass(`item answered with ${ANSWER_TEXT}`);
      }
      if (item.question !== expected.question || JSON.stringify(item.options) !== JSON.stringify(expected.options)) {
        return fail('the question or its options changed');
      }
      return pass(`item ${expected.id} reads open`);
    }
    if (kind === 'message') {
      const read = await runner(['show', 'drill-queue', '--json']);
      const doc = parseJson(read.stdout);
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'show did not answer with JSON';
        return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const queued = doc.value.entries?.find((each) => each.state === 'queued' && each.at === expected.at);
      if (queued === undefined) return fail('the queued entry is missing');
      return pass(`queued entry at ${expected.at}`);
    }
    if (kind === 'conversation') {
      const read = await runner(['chat', 'drill-ok', '--transcript', '--conversation', CONVERSATION_ID, '--json']);
      const doc = parseJson(read.stdout);
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'the transcript did not answer with JSON';
        const names = [...expectedNames({ id: CONVERSATION_ID }, kind), CONVERSATION_ID];
        return refusalNamed(detail, names) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const messages = (doc.value.messages ?? []).map((message) => ({ id: message.id, role: message.role, text: message.text }));
      if (JSON.stringify(messages) !== JSON.stringify(expected)) return fail('the messages differ from the fill');
      return pass(`${messages.length} messages read the same`);
    }
    if (kind === 'memory') {
      const read = await runner(['remember', '--list', '--json']);
      const doc = parseJson(read.stdout);
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'the memory list did not answer with JSON';
        return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const entry = doc.value.entries?.find((each) => each.id === expected.id);
      if (entry === undefined) {
        if ((doc.value.skippedLines ?? 0) > 0) return refused(`${doc.value.skippedLines} memory line(s) skipped by name`);
        return fail('the memory entry is missing');
      }
      if (entry.text !== expected.text) return fail('the memory text changed');
      return pass(`entry ${expected.id} reads the same`);
    }
    if (kind === 'secret') {
      const read = await runner(['secret', 'list']);
      if (read.status !== 0) {
        const detail = firstLine(read.stderr) || 'secret list failed';
        const text = `${read.stderr}\n${read.stdout}`;
        return refusalNamed(text, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const line = read.stdout.split('\n').map((each) => each.trim()).find((each) => each.startsWith(expected.name));
      if (line === undefined) return fail('the secret name is missing from the list');
      const parts = line.split(/\s+/);
      if (parts[1] !== expected.store || parts[2] !== expected.setAt || parts[3] !== expected.updatedAt) {
        return fail('the secret row changed');
      }
      if (typeof runner.stateFileDigest === 'function') {
        if (typeof expected.valueDigest !== 'string') return fail('no captured digest for the stored value from the fill step');
        const digest = await runner.stateFileDigest('secrets', expected.name);
        if (digest !== expected.valueDigest) return fail('the stored value changed or vanished');
      }
      return pass(`stored as ${expected.store} at ${expected.setAt}`);
    }
    if (kind === 'schedule') {
      const read = await runner(['schedule', 'preview', 'drill-cron', '--json']);
      const doc = parseJson(read.stdout);
      if (doc.ok && typeof doc.value.reason === 'string') {
        const detail = `${doc.value.reason} (${doc.value.detail ?? 'schedule refused'})`;
        return refusalNamed(detail, expectedNames(expected, 'drill-cron')) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'the preview did not answer with JSON';
        return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      if (doc.value.expression !== expected.expression || doc.value.starts !== expected.starts) {
        return fail(`the schedule reads ${doc.value.expression} instead`);
      }
      if (typeof runner.stateFileDigest === 'function') {
        if (typeof expected.stateDigest !== 'string') return fail('no captured digest for the routine state record from the fill step');
        const digest = await runner.stateFileDigest('routines', 'drill-cron.json');
        if (digest !== expected.stateDigest) return fail('the routine state record changed or vanished');
      }
      return pass(`${expected.expression} reads as ${expected.starts}`);
    }
    if (kind === 'run') {
      const read = await runner(['runs', '--json']);
      const doc = parseJson(read.stdout);
      if (!doc.ok) {
        const detail = firstLine(read.stderr) || 'the runs list did not answer with JSON';
        return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
      }
      const skippedText = JSON.stringify(doc.value.skipped ?? '');
      for (const want of expected) {
        const found = doc.value.runs?.find((each) => each.runId === want.runId);
        if (found === undefined) {
          if (skippedText.includes(want.runId) || read.stderr.includes(want.runId)) {
            return refused(`run ${want.runId} left out by name`);
          }
          return fail(`run ${want.runId} is missing`);
        }
        if (found.botId !== want.botId || found.exitReason !== want.exitReason) return fail(`run ${want.runId} reads a different outcome`);
      }
      const stamp = typeof doc.value.standinVersion === 'string' ? ` via stand-in ${doc.value.standinVersion}` : '';
      return pass(`${expected.length} run records read the same${stamp}`);
    }
  } catch (error) {
    const detail = oneLine(error instanceof Error ? error.message : String(error));
    return refusalNamed(detail, expectedNames(expected, kind)) ? refused(detail) : fail(`no named refusal: ${detail}`);
  }
  return fail('unknown kind');
}

/** Check every kind in report order and collect the rows, four at a time. */
async function checkAll(runner, expected, phase) {
  return mapPool(KINDS, 4, async (kind) => ({ kind, ...(await checkKind(kind, runner, expected[kind], phase)) }));
}

// ---------------------------------------------------------------------------
// 8. PLANTED FAULTS
// ---------------------------------------------------------------------------

/** Bump the schema number of one JSON file under a named folder of the state root. */
function bumpSchemaIn(stateRoot, folderName, fileName) {
  const candidates = filesInFolder(stateRoot, folderName).filter((path) => path.endsWith(fileName));
  if (candidates.length === 0) throw new SetupError(`planted fault: no ${fileName} under ${folderName} in the scratch state`);
  mutateJsonFile(candidates[0], (doc) => { doc.schemaVersion = 2; });
  return candidates[0];
}

/**
 * Plant one fault in the scratch state. Most kinds carry a schema number the
 * reader refuses at the next version, so the fault raises it by one. The
 * question item carries no schema number, so its options field takes the
 * wrong shape instead. Memory lines carry a type field that the parser
 * skips when it stops naming a known type. The schedule lives in its
 * definition, so its expression takes an out-of-range minute.
 */
function plantFaultCheckout(kind, context) {
  const { stateRoot, repo, expected } = context;
  if (kind === 'question') {
    const path = bumpSchemaIn(stateRoot, 'needs-you', `${expected.question.id}.json`);
    mutateJsonFile(path, (doc) => { doc.options = doc.question; doc.schemaVersion = 1; });
    return 'question options took the wrong shape';
  }
  if (kind === 'message') {
    bumpSchemaIn(stateRoot, 'inbox', `${expected.message.requestId}.json`);
    return 'the waiting request schema number rose by one';
  }
  if (kind === 'conversation') {
    const path = filesInFolder(stateRoot, 'conversations').find((each) => each.endsWith(`${CONVERSATION_ID}.jsonl`));
    if (path === undefined) throw new SetupError('planted fault: no conversation file in the scratch state');
    const lines = readFileSync(path, 'utf8').split('\n').filter((line) => line.trim() !== '').map((line) => {
      const doc = JSON.parse(line);
      doc.schemaVersion = 2;
      return JSON.stringify(doc);
    });
    writeFileSync(path, `${lines.join('\n')}\n`);
    return 'every conversation line schema number rose by one';
  }
  if (kind === 'memory') {
    const path = filesInFolder(stateRoot, 'memory').find((each) => each.endsWith('shared.md'));
    if (path === undefined) throw new SetupError('planted fault: no memory file in the scratch state');
    const lines = readFileSync(path, 'utf8').split('\n');
    const index = lines.findIndex((line) => line.startsWith('- general |'));
    if (index < 0) throw new SetupError('planted fault: no typed memory line in the scratch state');
    lines[index] = lines[index].replace('- general |', '- bogus |');
    writeFileSync(path, lines.join('\n'));
    return 'the memory line type stopped naming a known type';
  }
  if (kind === 'secret') {
    bumpSchemaIn(stateRoot, 'secrets', 'index.json');
    return 'the secret index schema number rose by one';
  }
  if (kind === 'schedule') {
    const path = join(repo, 'bots', 'drill-cron', 'BOT.md');
    writeFileSync(path, readFileSync(path, 'utf8').replace(SCHEDULE_EXPRESSION, '99 9 * * *'));
    return 'the cron minute went out of range';
  }
  bumpSchemaIn(stateRoot, 'records', `${expected.run[0].runId}.json`);
  return 'one run record schema number rose by one';
}

/**
 * Print the SHA-256 digest of one state file inside the volumes, or exit 3
 * when no file carries the folder and file name. A stored secret value file
 * carries a value suffix in the real store, so either basename matches.
 */
const STATE_DIGEST_SCRIPT = `
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [folderName, fileName] = process.argv.slice(1);
const walk = (folder, found) => {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else found.push(full);
  }
  return found;
};
const found = walk('/srv/bots/state', []).find((file) => {
  const parts = file.split('/');
  const base = parts[parts.length - 1];
  return parts.includes(folderName) && (base === fileName || base === fileName + '.value');
});
if (found === undefined) process.exit(3);
process.stdout.write(crypto.createHash('sha256').update(fs.readFileSync(found)).digest('hex'));
`;

/**
 * The same fault inside the image volumes, run by the old image's node. The
 * script walks the mounted state the way the checkout fault walks its temp
 * folder. It receives the kind plus the captured ids as arguments.
 */
const IMAGE_FAULT_SCRIPT = `
const fs = require('node:fs');
const path = require('node:path');
const [kind, questionId, requestId, runId] = process.argv.slice(1);
const walk = (folder, found) => {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else found.push(full);
  }
  return found;
};
const inFolder = (folderName) => walk('/srv/bots/state', []).filter((file) => file.split('/').includes(folderName));
const bump = (file) => {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  doc.schemaVersion = 2;
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\\n');
};
if (kind === 'question') {
  const file = inFolder('needs-you').find((each) => each.endsWith(questionId + '.json'));
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  doc.options = doc.question;
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\\n');
} else if (kind === 'message') {
  bump(inFolder('inbox').find((each) => each.endsWith(requestId + '.json')));
} else if (kind === 'conversation') {
  const file = inFolder('conversations').find((each) => each.endsWith('drillconvo.jsonl'));
  const lines = fs.readFileSync(file, 'utf8').split('\\n').filter((line) => line.trim() !== '').map((line) => {
    const doc = JSON.parse(line); doc.schemaVersion = 2; return JSON.stringify(doc);
  });
  fs.writeFileSync(file, lines.join('\\n') + '\\n');
} else if (kind === 'memory') {
  const file = inFolder('memory').find((each) => each.endsWith('shared.md'));
  const lines = fs.readFileSync(file, 'utf8').split('\\n');
  const index = lines.findIndex((line) => line.startsWith('- general |'));
  lines[index] = lines[index].replace('- general |', '- bogus |');
  fs.writeFileSync(file, lines.join('\\n'));
} else if (kind === 'secret') {
  bump(inFolder('secrets').find((each) => each.endsWith('index.json')));
} else if (kind === 'schedule') {
  const file = '/srv/bots/checkout/bots/drill-cron/BOT.md';
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('0 9 * * *', '99 9 * * *'));
} else {
  bump(inFolder('records').find((each) => each.endsWith(runId + '.json')));
}
`;

// ---------------------------------------------------------------------------
// 9. THE DRILL
// ---------------------------------------------------------------------------

/** Print the rows of one phase and say whether the phase passed outright. */
function printRows(title, rows) {
  for (const row of rows) {
    const verdict = row.verdict === 'pass' ? 'PASS' : row.verdict === 'refused' ? 'REFUSED' : 'FAIL';
    console.log(`${title}: ${verdict} ${row.kind} (${row.detail})`);
  }
}

/**
 * Run the shared arc over two runners. Fill on the old side, back up, plant
 * the optional fault, check on the new side, answer the question there, walk
 * back without the backup, restore, then walk back with it. The backup and
 * restore steps are functions because the checkout run copies a folder while
 * the image run copies a volume.
 */
async function runArc({ oldRunner, newRunner, plantFault, faultLabel, backup, restore }) {
  const { fills, expected } = await fillState(oldRunner);
  const fillRows = KINDS.map((kind) => ({
    kind,
    verdict: fills[kind]?.ok === true && expected[kind] !== undefined ? 'pass' : 'fail',
    detail: fills[kind]?.detail ?? 'fill step missing',
  }));
  printRows('fill', fillRows);
  let failed = fillRows.some((row) => row.verdict !== 'pass');

  backup();

  let faultDetail = null;
  if (plantFault !== null) {
    faultDetail = plantFault(expected);
    console.log(`planted fault: ${faultLabel} (${faultDetail})`);
  }

  const upgradeRows = await checkAll(newRunner, expected, 'open');
  // The open question must also be answerable on the new version, so the
  // upgrade phase answers it there and keeps the verdict on the same row.
  const questionRow = upgradeRows.find((row) => row.kind === 'question');
  if (questionRow.verdict === 'pass' && expected.question !== undefined) {
    const answered = await newRunner(['answer', expected.question.id, ANSWER_TEXT]);
    if (answered.status === 0) questionRow.detail = `${questionRow.detail}; answered on the new version`;
    else {
      questionRow.verdict = 'fail';
      questionRow.detail = `the open question refused its answer: ${firstLine(answered.stderr) || firstLine(answered.stdout)}${faultLabel === 'secret' ? ' (the planted secret fault also blocks the answer scan)' : ''}`;
    }
  }
  printRows('upgrade', upgradeRows);
  if (upgradeRows.some((row) => row.verdict !== 'pass')) failed = true;

  const withoutRows = await checkAll(oldRunner, expected, 'answered');
  printRows('rollback-without-backup', withoutRows);
  if (withoutRows.some((row) => row.verdict === 'fail')) failed = true;

  restore();
  const withRows = await checkAll(oldRunner, expected, 'open');
  printRows('rollback-with-backup', withRows);
  if (withRows.some((row) => row.verdict !== 'pass')) failed = true;

  return { failed, faultDetail, expected };
}

/** The checkout arc: two extracted trees, one temp repo and one temp state root. */
async function drillCheckout(options, workspace) {
  console.log(`mode: checkout from=${options.from} new=HEAD`);
  const oldTree = extractTree(options.from, 'old', workspace);
  const newTree = extractTree('HEAD', 'new', workspace);
  const repo = makeTempRepo(workspace);
  const stateRoot = join(workspace, 'statehome', 'system-skilled-bots');
  const backupRoot = join(workspace, 'backup-state');
  const result = await runArc({
    oldRunner: checkoutRunner(oldTree, repo, workspace, layoutForRef(options.from)),
    newRunner: checkoutRunner(newTree, repo, workspace, layoutForRef('HEAD')),
    plantFault: options.plantFault === null ? null : (expected) => plantFaultCheckout(options.plantFault, { stateRoot, repo, expected }),
    faultLabel: options.plantFault,
    backup: () => cpSync(stateRoot, backupRoot, { recursive: true }),
    restore: () => {
      rmSync(stateRoot, { recursive: true, force: true });
      cpSync(backupRoot, stateRoot, { recursive: true });
    },
  });
  return result.failed ? 1 : 0;
}

/** The image arc: two images over the same volumes, one after the other. */
async function drillImages(options, workspace) {
  const [oldImage, newImage] = options.images;
  console.log(`mode: image old=${oldImage} new=${newImage}`);
  const images = makeImageRunner(options.images, workspace);
  try {
    const repo = makeTempRepo(workspace);
    images.populateRepo(repo);
    const result = await runArc({
      oldRunner: images.runnerFor(0),
      newRunner: images.runnerFor(1),
      plantFault: options.plantFault === null ? null : (expected) => {
        images.plantFaultInVolumes(IMAGE_FAULT_SCRIPT, [
          options.plantFault,
          expected.question?.id ?? '',
          expected.message?.requestId ?? '',
          expected.run?.[0]?.runId ?? '',
        ]);
        return 'the fault landed inside the volumes';
      },
      faultLabel: options.plantFault,
      backup: () => images.backupState(),
      restore: () => images.restoreBackup(),
      });
    return result.failed ? 1 : 0;
  } finally {
    images.cleanup();
  }
}

/** Create the workspace, run the chosen arc and remove the workspace after. */
async function main(argv) {
  const options = parseArgs(argv);
  if (options.error !== undefined) {
    console.log(`${USAGE} (${options.error})`);
    return 2;
  }
  let workspace = null;
  try {
    workspace = realpathSync(mkdtempSync(join(tmpdir(), 'sw-drill-')));
    mkdirSync(join(workspace, 'home'), { recursive: true });
    mkdirSync(join(workspace, 'tmp'), { recursive: true });
    console.log(`workspace: ${workspace}`);
    const code = options.images !== null ? await drillImages(options, workspace) : await drillCheckout(options, workspace);
    console.log(code === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');
    return code;
  } catch (error) {
    const message = oneLine(error instanceof Error ? error.message : String(error));
    if (error instanceof SetupError) {
      console.log(`setup: FAIL (${message})`);
      console.log('RESULT: FAIL');
      return 2;
    }
    console.log(`error: FAIL (${message})`);
    console.log('RESULT: FAIL');
    return 1;
  } finally {
    if (workspace !== null && process.env.UPGRADE_DRILL_KEEP !== '1') {
      rmSync(workspace, { recursive: true, force: true });
    }
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}

module.exports = { KINDS, parseArgs, checkKind };
