// ───────────────────────────────────────────────────────────────────
// MODULE: Recipe Smoke Tests
// ───────────────────────────────────────────────────────────────────
//
// The recipe gate fills every shipped recipe and runs the definition
// checker on the result, so it proves a recipe parses. This file goes one
// step further: each recipe is filled into its own temp checkout and then
// run once, as an operator's manual run, through the stub executor, inside
// a child whose network is denied. A recipe that parses but is refused at
// dispatch, by a missing secret, an unresolvable skill reference, a failing
// precheck or a worktree that will not start, fails here instead of on the
// operator's first fire.
//
// The recipe folders are read from disk, never from a hard-coded list, so a
// recipe added to the gallery is smoked with no edit here. Every case builds
// its own checkout, state root and HOME, so the cases are order independent.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { listNeedsYouItems } from '../lib/needs-you.js';
import { readRunRecord } from '../lib/run-record.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
import { readTicketState } from '../lib/ticket-proposals.js';
import { BOTS_CLI, botWorld, filesUnder, IDENTITY, runCli, stubReceipt } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

const SCRIPTS = resolve(import.meta.dirname, '..', '..', 'scripts');
const HELPER = join(SCRIPTS, 'recipe-instantiate.cjs');
const RECIPES = resolve(import.meta.dirname, '..', '..', 'assets', 'recipes');
const RUNTIME = resolve(import.meta.dirname, '..');
const CHILD = join(import.meta.dirname, 'fixtures', 'run-bot-child.ts');
const DENY_NET = join(import.meta.dirname, 'fixtures', 'network-off', 'deny-net.cjs');

// The recipes ship the definition as plain text, because its placeholders are
// not valid YAML until they are filled. The fill writes BOT.md.
const RECIPE_DEFINITION = 'bot.txt';
const RECIPE_FILE = 'recipe.json';
const FILLED_DEFINITION = 'BOT.md';
// The one address family a guarded child may still reach, so the smoke's own
// listener answers while nothing off this host does.
const LOOPBACK = '127.0.0.1';
// A documentation address: never routed anywhere, so a connect to it can only
// ever be refused, never sent. This is what proves a mode is really denying.
const NOWHERE = '192.0.2.1';
const NOWHERE_PORT = 81;
const PROBE_TIMEOUT_MS = 8_000;
const CHILD_TIMEOUT_MS = 90_000;
// A labelled fake. The smoke stores it under this bot's secret name so the
// dispatch path that hands a secret to a child runs, and then scans every run
// record and every run folder for it.
const FAKE_SECRET_VALUE = 'fake-github-token-for-the-recipe-smoke';
const SKILL_REFERENCE = /\{ref:\s*([a-z0-9-]+(?:\/[a-z0-9-]+)?)\}/g;
const DECLARED_RUNTIME = /^runtime:\s*\{kind:\s*([a-z0-9-]+)\}\s*$/m;
const DECLARED_SECRET = /^secrets:\s*([a-z0-9][a-z0-9-]*)\s*$/m;
const PRECHECK_FILE = /^precheck:\s*test -f "([^"]+)"\s*$/m;
const WATCH_PRECHECK = /^precheck:\s*"node \.skilled\/bin\/bots\.cjs watch check ([^"]+)"\s*$/m;
const WATCH_RULE = /<!-- WATCH-RULE\n([\s\S]*?)\n-->/;
// meeting-tickets runs `bots tickets check` as its precheck and `bots tickets collect` as its
// postcheck, so its world needs the same wrapper, a notes folder with one pending note, the
// ticket state the operator commands write and the one proposal the run itself writes.
const TICKETS_PRECHECK = /^precheck:\s*"node \.skilled\/bin\/bots\.cjs tickets check ([^" ]+)[^"]*"\s*$/m;
const TICKETS_POSTCHECK = /^postcheck:\s*"node \.skilled\/bin\/bots\.cjs tickets collect ([^"]+) (\S+)"\s*$/m;
// The same definition of a workflow-starting recipe the gate uses, so a recipe
// that starts a deep-loop workflow is admitted here under the rule it was
// authored for.
const DEEP_LOOP_WORKFLOW = /\.skilled\/commands\/deep\/|\/deep:(review|research|loop)\b/;
const WORKFLOW_TOKEN = /\.skilled\/commands\/deep\/[a-z-]+\.md|\/deep:(?:review|research|loop)\b/;

const SANDBOX_PROFILE = '(version 1)(allow default)(deny network-outbound (remote ip))';

// A listener the probe owns, so the loopback connect it measures has something
// to reach when the mode is not denying it.
const LISTENER = `
const net = require('node:net');
const server = net.createServer((socket) => {
  socket.on('error', () => {});
  socket.end('ping');
});
server.on('error', (error) => process.stderr.write(String(error) + '\\n'));
server.listen(0, '${LOOPBACK}', () => {
  process.stdout.write('PORT ' + server.address().port + '\\n');
});
`;

// One connect under whatever wraps it, reporting the outcome as one line so a
// refused socket and a refused preload are told apart rather than guessed at.
const CONNECT = `
const net = require('node:net');
const host = process.env.PROBE_HOST;
const port = Number(process.env.PROBE_PORT);
const timeoutMs = Number(process.env.PROBE_TIMEOUT_MS || '1500');
let finished = false;
let socket = null;
function report(line) {
  if (finished) return;
  finished = true;
  if (socket) { try { socket.destroy(); } catch {} }
  process.stdout.write(line + '\\n');
  process.exit(0);
}
try {
  socket = net.connect({ host, port });
} catch (error) {
  report('refused ' + (error.code || error.message));
}
if (socket) {
  socket.on('connect', () => report('connected'));
  socket.on('error', (error) => report('refused ' + (error.code || error.message)));
  setTimeout(() => report('timeout'), timeoutMs);
}
`;

/** One way to deny a run child's network, strongest first. */
interface NetworkMode {
  name: string;
  /** What the smoke prints, and what a reader sees when a run fails. */
  label: string;
  command: string;
  /** The arguments that wrap a child command line. */
  args: string[];
  /** Whether the mode covers every process the child starts, or only the one process it wraps. */
  wholeTree: boolean;
  /**
   * Whether the arguments come before the program to exec. The two OS sandboxes
   * are told which program to start, so they need it named. The Node guard's
   * command is already the interpreter, so a program repeated after its flags
   * would be read as a script to parse.
   */
  wrapsProgram: boolean;
}

const SANDBOX_EXEC: NetworkMode = {
  name: 'sandbox-exec',
  label: 'sandbox-exec',
  command: 'sandbox-exec',
  args: ['-p', SANDBOX_PROFILE],
  wholeTree: true,
  wrapsProgram: true,
};
const UNSHARE: NetworkMode = { name: 'unshare', label: 'unshare -rn', command: 'unshare', args: ['-rn'], wholeTree: true, wrapsProgram: true };
const NODE_GUARD: NetworkMode = {
  name: 'node-guard',
  label: 'node-guard (the process it wraps only)',
  command: process.execPath,
  args: ['--require', DENY_NET],
  wholeTree: false,
  wrapsProgram: false,
};
const MODES: readonly NetworkMode[] = Object.freeze([SANDBOX_EXEC, UNSHARE, NODE_GUARD]);

/** What one mode did to the two probe connects. */
interface Measured {
  mode: NetworkMode;
  loopback: string;
  remote: string;
}

/** The network-off decision this file made, measured once and then reused. */
interface NetworkOff {
  control: string;
  measured: Measured[];
  chosen: NetworkMode;
}

/** The outcome a run child prints, narrowed to the fields this file reads. */
interface ChildOutcome {
  kind: string;
  runId: string | null;
  recordPath: string | null;
  reason?: string;
  cause?: string;
}

let measured: Promise<NetworkOff> | null = null;

/** Every recipe folder that ships a definition and its recipe, read from disk. */
function recipeFolders(): string[] {
  return readdirSync(RECIPES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(join(RECIPES, name, RECIPE_DEFINITION)) && existsSync(join(RECIPES, name, RECIPE_FILE)))
    .sort();
}

/** Run one command and report its last line of output, or why it never ran. */
function lastLine(command: string, args: string[], env: NodeJS.ProcessEnv, timeoutMs: number): string {
  const run = spawnSync(command, args, { env, encoding: 'utf8', timeout: timeoutMs });
  if (run.error !== undefined) return `unavailable (${(run.error as NodeJS.ErrnoException).code ?? run.error.message})`;
  const line = (run.stdout ?? '').split('\n').filter((entry) => entry.trim() !== '').pop();
  if (line !== undefined) return line.trim();
  const stderr = (run.stderr ?? '').split('\n').filter((entry) => entry.trim() !== '').pop();
  return `error (${stderr ?? `exit ${run.status}`})`;
}

/**
 * The command line one mode runs for a Node program, so no caller has to know
 * which shapes need the program named and which already are it.
 */
function wrapped(mode: NetworkMode, argv: string[]): string[] {
  return mode.wrapsProgram ? [...mode.args, process.execPath, ...argv] : [...mode.args, ...argv];
}

/** A connect to one address, under one mode or under none at all. */
function connectUnder(mode: NetworkMode | null, host: string, port: number, env: NodeJS.ProcessEnv): string {
  const probeEnv = { ...env, PROBE_HOST: host, PROBE_PORT: String(port), PROBE_TIMEOUT_MS: '1500' };
  // The control runs the bare command, so the only difference from a measured
  // mode is the wrapper: nothing else can explain a refused connect.
  const args = mode === null ? ['-e', CONNECT] : wrapped(mode, ['-e', CONNECT]);
  return lastLine(mode === null ? process.execPath : mode.command, args, probeEnv, PROBE_TIMEOUT_MS);
}

/** A listener on a loopback port the probe owns, with the port it was given. */
async function startListener(env: NodeJS.ProcessEnv): Promise<{ port: number; stop: () => void }> {
  const child = spawn(process.execPath, ['-e', LISTENER], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const port = await new Promise<number>((done, fail) => {
    let buffered = '';
    const timer = setTimeout(() => fail(new Error('the probe listener reported no port')), 10_000);
    child.stdout.on('data', (chunk: Buffer) => {
      buffered += chunk.toString('utf8');
      const found = /PORT (\d+)/.exec(buffered);
      if (found === null) return;
      clearTimeout(timer);
      done(Number(found[1]));
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      fail(error);
    });
  });
  return { port, stop: () => child.kill('SIGKILL') };
}

/**
 * Pick the network-off mode this host really offers, by measuring it: the same
 * loopback connect that succeeds without a mode must fail under it, and a
 * connect to a documentation address must fail under it too. The strongest
 * mode that passes both is used. When no mode covers the whole process tree,
 * the Node guard is used and its label says how far it reaches, so the smoke
 * skips nothing and claims no more than it measured.
 */
async function networkOff(): Promise<NetworkOff> {
  if (measured !== null) return measured;
  measured = (async () => {
    const env = isolatedEnv();
    const listener = await startListener(env);
    try {
      const control = connectUnder(null, LOOPBACK, listener.port, env);
      const results: Measured[] = [];
      for (const mode of MODES) {
        results.push({
          mode,
          loopback: connectUnder(mode, LOOPBACK, listener.port, env),
          remote: connectUnder(mode, NOWHERE, NOWHERE_PORT, env),
        });
      }
      const strong = results.find((entry) => entry.mode.wholeTree && entry.loopback.startsWith('refused') && entry.remote.startsWith('refused'));
      return { control, measured: results, chosen: strong?.mode ?? NODE_GUARD };
    } finally {
      listener.stop();
    }
  })();
  return measured;
}

/** The chosen mode, printing which one ran the first time it is asked for. */
async function chosenMode(): Promise<NetworkMode> {
  const decision = await networkOff();
  if (printed === null) {
    printed = decision.chosen.label;
    process.stdout.write(`network-off: ${printed}\n`);
  }
  return decision.chosen;
}

let printed: string | null = null;

/** Every recipe name read from disk, filled once at collection time. */
const RECIPE_NAMES = recipeFolders();

/** The samples a recipe fills from, as the gallery ships them. */
function samplesOf(name: string): Record<string, string> {
  const parsed = JSON.parse(readFileSync(join(RECIPES, name, RECIPE_FILE), 'utf8')) as { samples?: Record<string, string> };
  if (parsed.samples === undefined) throw new Error(`${name} ships no samples`);
  return parsed.samples;
}

/**
 * Put the world in the state a recipe's first run expects: the spec folder it
 * binds, the file its precheck tests for, a small stand-in for every skill it
 * references, and the secret it declares. Each is read from the filled
 * definition, so a recipe that grows one needs no edit here.
 */
function prepareWorld(world: BotWorld, definition: string, samples: Record<string, string>): void {
  const precheck = PRECHECK_FILE.exec(definition);
  if (precheck !== null) {
    const path = join(world.checkoutRoot, precheck[1] as string);
    mkdirSync(resolve(path, '..'), { recursive: true });
    writeFileSync(path, '# The artifact the earlier step wrote\n');
  }
  const watch = WATCH_PRECHECK.exec(definition);
  if (watch !== null) {
    const rule = WATCH_RULE.exec(definition);
    if (rule === null) throw new Error('the watch recipe names no rule block');
    const path = join(world.checkoutRoot, watch[1] as string);
    mkdirSync(resolve(path, '..'), { recursive: true });
    writeFileSync(path, `${rule[1] as string}\n`);
    const wrapper = join(world.checkoutRoot, '.skilled', 'bin', 'bots.cjs');
    mkdirSync(resolve(wrapper, '..'), { recursive: true });
    writeFileSync(wrapper, `const { spawnSync } = require('node:child_process');\nconst run = spawnSync(process.execPath, [${JSON.stringify(BOTS_CLI)}, ...process.argv.slice(2), '--repo', ${JSON.stringify(world.checkoutRoot)}, '--skilled-tree', ${JSON.stringify(world.skilledTree)}], { stdio: 'inherit', env: process.env });\nprocess.exit(run.status ?? 1);\n`);
  }
  const tickets = TICKETS_PRECHECK.exec(definition);
  if (tickets !== null) {
    const postcheck = TICKETS_POSTCHECK.exec(definition);
    if (postcheck === null) throw new Error('the tickets recipe names no collect postcheck');
    const botId = tickets[1] as string;
    const wrapper = join(world.checkoutRoot, '.skilled', 'bin', 'bots.cjs');
    mkdirSync(resolve(wrapper, '..'), { recursive: true });
    writeFileSync(wrapper, `const { spawnSync } = require('node:child_process');\nconst run = spawnSync(process.execPath, [${JSON.stringify(BOTS_CLI)}, ...process.argv.slice(2), '--repo', ${JSON.stringify(world.checkoutRoot)}, '--skilled-tree', ${JSON.stringify(world.skilledTree)}], { stdio: 'inherit', env: process.env });\nprocess.exit(run.status ?? 1);\n`);
    const notesFolder = join(world.checkoutRoot, samples.notes_folder as string);
    mkdirSync(notesFolder, { recursive: true });
    writeFileSync(join(notesFolder, 'standup.md'), '# Standup\n\nMara will send the final column list by Friday.\n');
    // The setup step the recipe prints, run once here so the state file is the one an operator wrote.
    const folder = runCli(world, ['tickets', 'folder', botId, notesFolder, '--list', samples.list_id as string]);
    if (folder.status !== 0) throw new Error(`the tickets folder setup failed: ${folder.stderr}`);
    // The precheck removes a proposal file an earlier run left behind, so the one proposal the
    // postcheck collects is written by the run itself, through a stub directive in the filled body.
    appendFileSync(join(world.checkoutRoot, 'bots', botId, FILLED_DEFINITION), `STUB:write=${postcheck[2] as string}|[{"title":"Send the column list","sentence":"Mara will send the final column list by Friday.","source":"standup.md"}]\n`);
  }
  for (const found of definition.matchAll(SKILL_REFERENCE)) {
    const path = join(world.skilledTree, '.skilled', 'skills', ...(found[1] as string).split('/'), 'SKILL.md');
    mkdirSync(resolve(path, '..'), { recursive: true });
    writeFileSync(path, `---\nname: ${(found[1] as string).split('/').at(-1)}\ndescription: A stand-in a recipe smoke run resolves, so no real skill body is read.\n---\nReview what you were given.\n`);
  }
  const secret = DECLARED_SECRET.exec(definition);
  if (secret !== null) {
    const stored = setSecret({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      name: secret[1] as string,
      value: FAKE_SECRET_VALUE,
      store: 'file',
      setBy: 'recipe-smoke',
    });
    if (!stored.ok) throw new Error(`the smoke could not store ${secret[1]}: ${stored.reason}`);
  }
}

/** Whether a filled definition is a watch whose shipped rule must stay silent. */
function recordOnlyWatch(definition: string): boolean {
  if (WATCH_PRECHECK.exec(definition) === null) return false;
  const block = WATCH_RULE.exec(definition);
  if (block === null) return false;
  try {
    return (JSON.parse(block[1] as string) as { record?: unknown }).record === true;
  } catch {
    return false;
  }
}

/** The executor a filled definition asks for, so a bot on any runtime is held to its own. */
function declaredRuntime(definition: string): string {
  const kind = DECLARED_RUNTIME.exec(definition)?.[1];
  if (kind === undefined) throw new Error('the filled definition names no runtime kind');
  return kind;
}

/** Read the one outcome line a run child prints, or refuse to guess. */
function outcomeOf(stdout: string): ChildOutcome {
  for (const line of stdout.split('\n').reverse()) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(trimmed) as ChildOutcome;
      if (typeof parsed.kind === 'string') return parsed;
    } catch {
      // A line that is not the outcome document is skipped, not reported.
    }
  }
  throw new Error(`the run child printed no outcome: ${stdout}`);
}

/** One smoke run: the world it ran in, the bot it started and what came back. */
interface SmokeRun {
  name: string;
  world: BotWorld;
  botId: string;
  definition: string;
  outcome: ChildOutcome;
  record: RunRecord;
  stdout: string;
  stderr: string;
}

/**
 * Fill one recipe into a temp world and run it once through the stub executor,
 * inside a child whose network is denied. A caller may name the mode, which is
 * how the fallback is proven on a host whose first choice already works.
 */
async function smoke(name: string, forced?: NetworkMode): Promise<SmokeRun> {
  // The chosen mode is read even when one is forced, so every run reports which
  // mode this host offers before it reports which mode this run used.
  const chosen = await chosenMode();
  const mode = forced ?? chosen;
  const samples = samplesOf(name);
  const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
  // A recipe that binds a spec folder is filled by a helper that checks the
  // result, and the check needs the folder to be there, as it would be for an
  // operator who fills into a real repository.
  const specFolder = samples.spec_folder;
  if (specFolder !== undefined) {
    mkdirSync(join(world.checkoutRoot, specFolder), { recursive: true });
    writeFileSync(join(world.checkoutRoot, specFolder, 'spec.md'), '# The folder the recipe binds\n');
  }

  const filled = spawnSync(process.execPath, [HELPER, name, world.checkoutRoot, '--samples'], {
    encoding: 'utf8',
    env: isolatedEnv(),
    timeout: 60_000,
  });
  if (filled.status !== 0) {
    throw new Error(`the fill of ${name} failed: ${filled.stdout ?? ''}${filled.stderr ?? ''}`);
  }

  const botId = samples.bot_id as string;
  const path = join(world.checkoutRoot, 'bots', botId, FILLED_DEFINITION);
  if (!existsSync(path)) throw new Error(`the fill of ${name} wrote no ${path}`);
  const definition = readFileSync(path, 'utf8');
  prepareWorld(world, definition, samples);

  const input = { checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, botId, env: world.env };
  const argv = wrapped(mode, ['--import', 'tsx', CHILD, JSON.stringify(input)]);
  const run = spawnSync(mode.command, argv, {
    cwd: RUNTIME,
    env: world.env,
    encoding: 'utf8',
    timeout: CHILD_TIMEOUT_MS,
  });
  if (run.error !== undefined) throw new Error(`${name} could not start under ${mode.label}: ${run.error.message}`);
  const outcome = outcomeOf(run.stdout ?? '');
  // A record-only watch passes by refusing the run before the stub starts.
  const quietWatch = recordOnlyWatch(definition) && outcome.kind === 'refused' && outcome.cause === 'precheck-silent';
  if (outcome.kind !== 'completed' && !quietWatch) {
    throw new Error(`${name} ended ${outcome.kind} under ${mode.label}: ${run.stderr ?? ''}`);
  }
  const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
  if (!read.ok) throw new Error(`${name} wrote no readable run record: ${read.reason}`);
  return {
    name,
    world,
    botId,
    definition,
    outcome,
    record: read.value.record,
    stdout: run.stdout ?? '',
    stderr: run.stderr ?? '',
  };
}

/** The recipes, read from disk, whose shipped definition matches one rule. */
function recipesMatching(rule: RegExp): string[] {
  return recipeFolders().filter((name) => rule.test(readFileSync(join(RECIPES, name, RECIPE_DEFINITION), 'utf8')));
}

/** Every file under a folder whose bytes hold a value, skipping a folder that is allowed to hold it. */
function filesHolding(root: string, value: string, allowed: string[] = []): string[] {
  const hits: string[] = [];
  for (const path of filesUnder(root)) {
    if (allowed.some((prefix) => path.startsWith(prefix))) continue;
    let text: string;
    try {
      text = readFileSync(path, 'utf8');
    } catch {
      // A file this run cannot read holds nothing this check can attribute to it.
      continue;
    }
    if (text.includes(value)) hits.push(path);
  }
  return hits;
}

afterEach(() => cleanupTemp());

describe('network-off probe', () => {
  it('refuses a connect the same command makes without the mode, and never skips', async () => {
    const decision = await networkOff();
    const mode = await chosenMode();

    // The control is what makes the refusal mean something: the same command
    // line reaches the listener when nothing wraps it.
    expect(decision.control).toBe('connected');

    const chosenResult = decision.measured.find((entry) => entry.mode.name === mode.name) as Measured;
    expect(chosenResult.remote.startsWith('refused'), chosenResult.remote).toBe(true);
    if (mode.wholeTree) {
      // Only a mode that wraps the whole process tree can also refuse loopback,
      // because the listener it would reach is on this host.
      expect(chosenResult.loopback.startsWith('refused'), chosenResult.loopback).toBe(true);
    } else {
      // The guard's reach stops at the one process it wraps, and loopback stays
      // open so a child's own local ports keep working. The label says so.
      expect(mode.label).toBe('node-guard (the process it wraps only)');
      expect(chosenResult.loopback).toBe('connected');
    }
    expect(printed).toBe(mode.label);
  }, 120_000);
});

/**
 * The admission-only claim a deep-loop recipe carries. It is selected from the
 * recipe's own filled definition, so the recipe runs once however many
 * conditions it carries.
 */
function admissionClaim(run: SmokeRun): void {
  const receipt = stubReceipt(run.world, run.outcome.runId as string);
  if (receipt === null) throw new Error(`${run.name}: the stub left no receipt`);
  const line = WORKFLOW_TOKEN.exec(run.definition)?.[0];
  if (line === undefined) throw new Error(`${run.name}: the filled definition lost its workflow line`);

  // Admission is the claim: the record was written, the posture was admitted,
  // and the child was handed the workflow line. The answer is deliberately not
  // compared with anything, because a deep-loop run is not reproducible and its
  // output is no pass condition.
  expect(existsSync(run.outcome.recordPath as string), run.name).toBe(true);
  expect(run.record.posture.executorKind, run.name).toBe('cli-codex');
  expect(run.record.posture.sandbox, run.name).toBeTruthy();
  expect(receipt.prompt, run.name).toContain(line);
}

/** The conditions one definition text carries, named so two texts can be compared. */
function claimsOf(definition: string): string[] {
  const found: string[] = [];
  if (DEEP_LOOP_WORKFLOW.test(definition)) found.push('deep-loop');
  if (DECLARED_SECRET.test(definition)) found.push('secret');
  return found;
}

/** The scan a recipe that declares a secret must survive. */
function noLeakClaim(run: SmokeRun): void {
  const secret = DECLARED_SECRET.exec(run.definition)?.[1] as string;
  // The run was really handed the value, so the scan below can pass only
  // because nothing wrote it, never because nothing read it.
  expect(run.record.posture.secretsUsed, run.name).toEqual([secret]);

  // The vault is where the value belongs, so it is the one folder the scan
  // leaves out. Everything else the run leaves behind is checked.
  const allowed = [identityStatePaths(run.world.stateRoot, IDENTITY).secrets];
  const leaks = [
    ...filesHolding(run.record.evidence.runFolder, FAKE_SECRET_VALUE),
    ...filesHolding(run.world.stateRoot, FAKE_SECRET_VALUE, allowed),
  ];
  expect(leaks, run.name).toEqual([]);
  expect(JSON.stringify(run.record), run.name).not.toContain(FAKE_SECRET_VALUE);
  expect(`${run.stdout}${run.stderr}`, run.name).not.toContain(FAKE_SECRET_VALUE);
}

describe('the Node guard, which is the mode a host without an OS sandbox falls back to', () => {
  it('wraps a program only for a mode that is told which program to exec', () => {
    const program = ['-e', 'noop'];
    // An OS sandbox is told which program to start; the guard's command is
    // already the interpreter, so naming it again makes node parse a binary.
    expect(wrapped(SANDBOX_EXEC, program)).toEqual([...SANDBOX_EXEC.args, process.execPath, ...program]);
    expect(wrapped(NODE_GUARD, program)).toEqual([...NODE_GUARD.args, ...program]);
  });

  it('refuses a remote connect and still reaches loopback, so the fallback really runs', async () => {
    const env = isolatedEnv();
    const listener = await startListener(env);
    try {
      const remote = connectUnder(NODE_GUARD, NOWHERE, NOWHERE_PORT, env);
      const loopback = connectUnder(NODE_GUARD, LOOPBACK, listener.port, env);
      // A guard that could not start reports a syntax error here, which is what
      // a repeated program in the argv turns into, and neither assertion below
      // would hold.
      expect(remote.startsWith('refused'), remote).toBe(true);
      expect(loopback).toBe('connected');
    } finally {
      listener.stop();
    }
  }, 120_000);

  it('runs a recipe to completion under the guard, so the fallback path is not only shaped', async () => {
    const first = RECIPE_NAMES[0] as string;
    const run = await smoke(first, NODE_GUARD);

    expect(run.outcome.kind).toBe('completed');
    expect(existsSync(run.outcome.recordPath as string)).toBe(true);
    expect(run.record.posture.executorKind).toBe(declaredRuntime(run.definition));
    expect(stubReceipt(run.world, run.outcome.runId as string)).not.toBeNull();
  }, 120_000);
});

describe('every shipped recipe survives one run through the stub', () => {
  it.each(RECIPE_NAMES)('runs every recipe once as a manual run with the network off: %s', async (name) => {
    const run = await smoke(name);

    if (recordOnlyWatch(run.definition)) {
      expect(run.outcome, name).toMatchObject({ kind: 'refused', cause: 'precheck-silent' });
      expect(existsSync(run.outcome.recordPath as string), name).toBe(true);
      expect(run.record.exit.refusal?.cause, name).toBe('precheck-silent');
      expect(stubReceipt(run.world, run.outcome.runId as string), name).toBeNull();
      return;
    }
    expect(run.outcome.kind, name).toBe('completed');
    expect(existsSync(run.outcome.recordPath as string), `${name}: ${run.outcome.recordPath}`).toBe(true);
    expect(run.record.posture.executorKind, name).toBe(declaredRuntime(run.definition));
    expect(stubReceipt(run.world, run.outcome.runId as string), name).not.toBeNull();

    // A recipe without the tickets commands keeps no ticket state file, so an old bot pays nothing for the verb.
    if (TICKETS_PRECHECK.exec(run.definition) === null) {
      expect(existsSync(join(identityStatePaths(run.world.stateRoot, IDENTITY).tickets, `${run.botId}.json`)), name).toBe(false);
    } else {
      // This world stores no ClickUp secret, so the proposal waits in the state file and raises no review item.
      const state = readTicketState(run.world.stateRoot, IDENTITY, run.botId);
      expect(state.ok && state.value?.proposals.map((proposal) => [proposal.status, proposal.itemId]), name).toEqual([['pending', null]]);
      expect(listNeedsYouItems(run.world.stateRoot, IDENTITY).items, name).toEqual([]);
    }

    // A recipe is held to every condition its own body carries, in the one run
    // it was given, so a recipe matching two conditions still runs once.
    const claims = claimsOf(run.definition);
    // The fill must not drop a condition the shipped body carries. One that
    // silently stopped matching would leave its claim unasserted and read as a
    // pass. Claims the fill adds are exercised below rather than refused.
    const shipped = claimsOf(readFileSync(join(RECIPES, name, RECIPE_DEFINITION), 'utf8'));
    for (const claim of shipped) expect(claims, name).toContain(claim);
    if (claims.includes('deep-loop')) admissionClaim(run);
    if (claims.includes('secret')) noLeakClaim(run);
  }, 120_000);
});

describe('the gallery still ships the recipes those rules select', () => {
  it('ships a recipe that starts a deep-loop workflow and one that declares a secret', () => {
    // A rule that matched no recipe would leave its claim unasserted and read
    // as a pass, so the selection is pinned here without running anything.
    expect(recipesMatching(DEEP_LOOP_WORKFLOW).length).toBeGreaterThan(0);
    expect(recipesMatching(DECLARED_SECRET).length).toBeGreaterThan(0);
  });
});
