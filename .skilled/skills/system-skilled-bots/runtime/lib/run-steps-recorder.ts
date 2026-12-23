// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Recorder
// ───────────────────────────────────────────────────────────────────
//
// Writes the steps of a working bot to a file in its run folder, for
// `bots show --follow` to read. A worker thread reads the log the child
// writes, or for Pi the session file it keeps, and appends clean records,
// because cleaning a slow text in the runner's own loop would hold up a stop
// request.
//
// The recorder is a watcher and never a part of the run. It touches neither
// the child nor its pipes nor the lease, no failure here reaches the caller,
// and every wait has a limit. What it could not record is named by one `gap`.
//
// This file is also the worker's entry. That part starts only for a thread
// whose data carries this module's own mark.

import { appendFileSync, closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, receiveMessageOnPort, Worker, workerData } from 'node:worker_threads';

import { fileDiff } from './run-steps-diff.js';
import { closingRecords, createStepStream, STEP_CAPS, STEP_KINDS } from './run-steps.js';

import type { LooseStep, StepRecord } from './run-steps.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The steps file's name in a run folder. */
export const STEPS_FILE = 'events.jsonl';

/** A recorder at work beside one run. */
export interface StepRecorder {
  /** Keep a value made for this run out of the steps. Call it before the child that holds the value starts. */
  addSecret(name: string, value: string): void;
  /** Let the recorder read the rest of the log, for at most this long. */
  stop(maxMs: number): Promise<void>;
}

/** Where Pi keeps the steps of a run, since it prints none. */
export interface PiSession {
  /** The home folder and the working folder of the child, which name the place of the file. */
  home: string;
  cwd: string;
  sessionId: string;
  /** The size a reopened file had before the child started. What stands before it is of another run. */
  startOffset: number;
}

interface RecorderInput {
  runId: string;
  runFolder: string;
  stdoutLog: string;
  kind: string;
  model: string | null;
  task: string;
  /** The values the runner knows, by the name each is filed under. */
  known: ReadonlyMap<string, string>;
  /** Set for a Pi run whose session file is on this computer. */
  piSession?: PiSession;
  /** The run's own tree, the commit it started from and the main checkout. Without one no change can be compared. */
  tree?: { path: string; baseCommit: string; checkoutRoot: string };
}

/** What the worker is started with. */
interface WorkerInput extends RecorderInput {
  mark: typeof WORKER_MARK;
  /** The steps file, opened by the runner's thread, so nothing swapped in under its name is ever written to. */
  stepsFd: number;
  /** Raised after each message, so the worker's sleep ends at once. */
  wake: Int32Array;
}

type WorkerMessage = { type: 'secret'; name: string; value: string } | { type: 'stop' };

const WORKER_MARK = 'skilled-bots-step-recorder';

/**
 * What the worker runs first. It does not take over the loader this process reads TypeScript with, and Node 22 ignores
 * one that is passed as a flag. Without a named tsconfig, tsx reads the one of the current folder, whose paths can map
 * a package to that folder's code.
 */
const WORKER_START = [
  `const { register } = require(${JSON.stringify(createRequire(import.meta.url).resolve('tsx/esm/api'))});`,
  `register({ tsconfig: ${JSON.stringify(fileURLToPath(new URL('../tsconfig.json', import.meta.url)))} });`,
  `import(${JSON.stringify(new URL('./run-steps-recorder.ts', import.meta.url).href)});`,
].join('\n');

/** How often the worker looks at the log, and how much it reads each time. */
const TICK_MS = 250;
const TICK_BYTES = 262_144;

/** How much of each end of an over-long line is kept, which is where a runtime names the call. */
const LONG_LINE_END = 4096;

/** The time all files of one edit step have to be compared. The files left over then keep their paths. */
const STEP_DIFF_MS = 1000;

/** How long a run waits for its recorder on a path that did not stop it before. */
const END_STOP_MS = 500;

/** The part of a stop's time kept for ending a worker that did not finish by itself. */
const TERMINATE_MS = 100;

/** The recorders at work in this process, by run id, so the one place that closes a run can find its own. */
const active = new Map<string, StepRecorder>();

// ───────────────────────────────────────────────────────────────────
// 2. THE FILE
// ───────────────────────────────────────────────────────────────────

/**
 * Find the file Pi keeps one session in. Pi names the folder by the real place
 * of its working folder and the file by the time and the session id.
 *
 * @param home - The child's home folder.
 * @param cwd - The child's working folder.
 * @param sessionId - The id the runner gave the child.
 * @returns The path, or null while there is no such file. A link does not count.
 */
export function findPiSessionFile(home: string, cwd: string, sessionId: string): string | null {
  try {
    const name = realpathSync(cwd).replace(/^[/\\]/, '').replace(/[/\\:]/g, '-');
    const folder = join(home, '.pi', 'agent', 'sessions', `--${name}--`);
    const file = readdirSync(folder, { withFileTypes: true }).find((entry) => entry.isFile() && entry.name.endsWith(`_${sessionId}.jsonl`));
    return file === undefined ? null : join(folder, file.name);
  } catch {
    // Pi makes the folder with its first session there.
    return null;
  }
}

function toLines(records: StepRecord[]): string {
  return records.map((record) => `${JSON.stringify(record)}\n`).join('');
}

/**
 * Append records made from what the file holds. The file is opened by name,
 * because the end-of-run scan may have put a cleaned copy in its place. It is
 * never created, and a link or anything else but a regular file is left alone.
 *
 * @throws When the file is missing, is a link or cannot be written.
 */
function appendToSteps(runFolder: string, make: (text: string) => StepRecord[]): void {
  const fd = openSync(join(runFolder, STEPS_FILE), constants.O_RDWR | constants.O_APPEND | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!fstatSync(fd).isFile()) return;
    const text = readFileSync(fd, 'utf8');
    const records = make(text);
    if (records.length === 0) return;
    // A writer that was killed may have left half a line, which must not swallow the next record.
    const separator = text === '' || text.endsWith('\n') ? '' : '\n';
    appendFileSync(fd, separator + toLines(records));
  } finally {
    closeSync(fd);
  }
}

function lastSeq(text: string): number {
  for (const line of text.split('\n').reverse()) {
    try {
      const { seq } = JSON.parse(line) as { seq?: unknown };
      if (typeof seq === 'number') return seq;
    } catch {
      // An empty or broken line carries no number.
    }
  }
  return 0;
}

/** Name what a recorder that is gone did not record. A file that cannot be written has no place for it. */
function appendGap(runFolder: string, why: string): void {
  try {
    appendToSteps(runFolder, (text) => [{ v: 1, seq: lastSeq(text) + 1, at: new Date().toISOString(), type: 'gap', why }]);
  } catch {
    // The run goes on without its steps.
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. STARTING AND STOPPING
// ───────────────────────────────────────────────────────────────────

/** A full or lost disk can report its failure on close, and a throw there would end the runner. */
function closeQuietly(fd: number): void {
  try {
    closeSync(fd);
  } catch {
    // The number is free either way.
  }
}

/** Whether a promise settles in time. The timer keeps the process alive, which the worker itself does not. */
async function settlesWithin(promise: Promise<void>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), Math.max(0, ms));
  });
  try {
    return await Promise.race([promise.then(() => true), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Create the steps file with the two records it starts with, or return null when it cannot be made. */
function createStepsFile(input: RecorderInput): number | null {
  const path = join(input.runFolder, STEPS_FILE);
  let fd: number;
  try {
    fd = openSync(path, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  } catch {
    return null;
  }
  try {
    // Written here and not by the worker, so a worker that never starts still leaves a file a reader can open.
    appendFileSync(fd, toLines(createStepStream(input).first(input, input.task)));
    return fd;
  } catch {
    closeQuietly(fd);
    try {
      rmSync(path, { force: true });
    } catch {
      // A started file that cannot be removed is closed with the run like any other.
    }
    return null;
  }
}

/**
 * Start recording the steps of one run.
 *
 * @param input - The run, its log and the values that must never be written.
 * @returns The recorder, or null when the kind has no reader or the file
 *   cannot be created. The run then goes on without steps.
 */
export function startStepRecorder(input: RecorderInput): StepRecorder | null {
  if (STEP_KINDS[input.kind] === undefined) return null;
  const stepsFd = createStepsFile(input);
  if (stepsFd === null) return null;

  const wake = new Int32Array(new SharedArrayBuffer(4));
  let worker: Worker | null = null;
  let isTerminated = false;
  let isFinished = false;
  let markExited: () => void = () => undefined;
  const exited = new Promise<void>((resolve) => {
    markExited = resolve;
  });

  const finish = (gap: string | null): void => {
    if (isFinished) return;
    isFinished = true;
    active.delete(input.runId);
    if (gap !== null) appendGap(input.runFolder, gap);
  };

  const onExit = (code: number): void => {
    // Only now is no thread left that could write to this number, which the next opened file may get.
    closeQuietly(stepsFd);
    if (code === 0) finish(null);
    else finish(isTerminated ? 'recorder-behind' : 'recorder-stopped');
    markExited();
  };

  const send = (message: WorkerMessage): void => {
    if (isFinished || worker === null) return;
    worker.postMessage(message);
    Atomics.add(wake, 0, 1);
    Atomics.notify(wake, 0);
  };

  const recorder: StepRecorder = {
    addSecret: (name, value) => send({ type: 'secret', name, value }),
    async stop(maxMs) {
      if (isFinished) return;
      send({ type: 'stop' });
      if (await settlesWithin(exited, maxMs - TERMINATE_MS)) return;
      isTerminated = true;
      void worker?.terminate().catch(() => undefined);
      await settlesWithin(exited, Math.min(maxMs, TERMINATE_MS));
      finish('recorder-behind');
    },
  };
  active.set(input.runId, recorder);

  try {
    const data: WorkerInput = { ...input, mark: WORKER_MARK, stepsFd, wake };
    worker = new Worker(WORKER_START, {
      eval: true,
      // The flags of this process stay out of the worker, which registers its own loader.
      execArgv: [],
      workerData: data,
      // Whatever the thread prints stays out of the run's own output, since it could quote the log.
      stdout: true,
      stderr: true,
    });
    // An error without a listener would end the runner. The exit that follows it carries the news.
    worker.on('error', () => undefined);
    worker.on('exit', onExit);
    worker.unref();
  } catch {
    onExit(1);
  }
  return recorder;
}

/**
 * Close the steps file of a run that ended: every step still open, then `end`.
 * A recorder that still runs is stopped first. A run without a steps file is
 * left without one. Never throws, because a run closes with or without steps.
 *
 * @param input - The run, how it ended and why.
 */
export async function endSteps(input: { runId: string; runFolder: string; outcome: string; reason: string | null }): Promise<void> {
  try {
    await active.get(input.runId)?.stop(END_STOP_MS);
    appendToSteps(input.runFolder, (text) => closingRecords(text, input.outcome, input.reason, new Date().toISOString()));
  } catch {
    // Most often there is no steps file, as for a run with its steps switched off.
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. THE WORKER
// ───────────────────────────────────────────────────────────────────

interface LogSource {
  /** Gives the path, or null while the file is not there yet. */
  find(): string | null;
  /** Where to start reading. */
  startOffset: number;
  /** The file is not the runner's own. One that shrinks or loses its name is read no further, because nobody knows what in it is new. */
  isForeign: boolean;
}

interface LogTail {
  /** Read the next piece. Returns how many bytes there were. */
  read(): number;
  /** Hand on a last line that has no line feed. */
  end(): void;
  /** Whether everything in the file could be read so far. */
  isWhole(): boolean;
}

/**
 * Follow a growing file line by line. No more than one line is held, and of a
 * line past the limit only both ends.
 */
function tailLog(source: LogSource, onLine: (line: string) => void, onLongLine: (head: string, tail: string) => void): LogTail {
  const { find, startOffset, isForeign } = source;
  // A character of several bytes may be split over two reads.
  const decoder = new StringDecoder('utf8');
  const buffer = Buffer.alloc(TICK_BYTES);
  let path: string | null = null;
  let fd: number | null = null;
  let position = startOffset;
  let isBroken = false;
  let rest = '';
  let longHead: string | null = null;

  const closeLine = (line: string): void => {
    if (longHead === null) {
      onLine(line);
      return;
    }
    const head = longHead;
    longHead = null;
    onLongLine(head, line.slice(-LONG_LINE_END));
  };

  const open = (): number | null => {
    path = find();
    if (path === null) return null;
    try {
      return openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    } catch (error: unknown) {
      // The log is made when the child starts.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  };

  const isSameFile = (): boolean => {
    if (fd === null || path === null) return false;
    const opened = fstatSync(fd);
    if (opened.size < position) return false;
    try {
      const standing = lstatSync(path);
      return standing.ino === opened.ino && standing.dev === opened.dev;
    } catch {
      return false;
    }
  };

  return {
    read() {
      if (isBroken) return 0;
      fd ??= open();
      if (fd === null) return 0;
      if (isForeign && !isSameFile()) {
        isBroken = true;
        return 0;
      }
      const bytes = readSync(fd, buffer, 0, buffer.length, position);
      position += bytes;
      const lines = (rest + decoder.write(buffer.subarray(0, bytes))).split('\n');
      rest = lines.pop() ?? '';
      lines.forEach(closeLine);
      if (longHead === null && rest.length > STEP_CAPS.line) longHead = rest.slice(0, LONG_LINE_END);
      if (longHead !== null) rest = rest.slice(-LONG_LINE_END);
      return bytes;
    },
    end() {
      rest += decoder.end();
      if (rest !== '' || longHead !== null) closeLine(rest);
    },
    isWhole: () => fd !== null && !isBroken,
  };
}

/** Adds to each file of a finished Codex edit what changed in it, which Codex does not say. */
function addPatches(input: WorkerInput, step: LooseStep, hideSecrets: (text: string) => string): LooseStep {
  const { tree } = input;
  if (tree === undefined || input.kind !== 'cli-codex' || step.kind !== 'edit' || step.state !== 'ok' || !Array.isArray(step.files)) return step;
  const deadline = performance.now() + STEP_DIFF_MS;
  const files = (step.files as Array<{ path: unknown; change: string }>).map((file) => {
    if (typeof file.path !== 'string') return file;
    const patch = fileDiff({
      checkoutRoot: tree.checkoutRoot,
      treePath: tree.path,
      baseCommit: tree.baseCommit,
      path: file.path,
      change: file.change,
      env: process.env,
      timeoutMs: deadline - performance.now(),
      clean: hideSecrets,
    });
    return patch === null ? file : { ...file, patch };
  });
  return { ...step, files };
}

function recordSteps(input: WorkerInput, port: NonNullable<typeof parentPort>): void {
  const { piSession } = input;
  const stream = createStepStream({ ...input, complete: (step, hideSecrets) => addPatches(input, step, hideSecrets) });
  // These two stand in the file already. Making them again brings this stream's count level with it.
  stream.first(input, input.task);
  const write = (records: StepRecord[]): void => {
    if (records.length > 0) appendFileSync(input.stepsFd, toLines(records));
  };
  let isStopping = false;
  const takeMessages = (): void => {
    for (let next = receiveMessageOnPort(port); next !== undefined; next = receiveMessageOnPort(port)) {
      const message = next.message as WorkerMessage;
      if (message.type === 'stop') isStopping = true;
      else stream.addSecret(message.name, message.value);
    }
  };
  const findLog = (): string | null => {
    // Pi prints only its answer, so what stands in its log is no step.
    if (input.kind !== 'cli-pi') return input.stdoutLog;
    return piSession === undefined ? null : findPiSessionFile(piSession.home, piSession.cwd, piSession.sessionId);
  };
  const log = tailLog(
    { find: findLog, startOffset: piSession?.startOffset ?? 0, isForeign: piSession !== undefined },
    (line) => {
      // A token is sent before the child that prints it starts. Looking once the line is read
      // finds it even when both happened between two looks of a slow thread.
      takeMessages();
      write(stream.line(line));
    },
    (head, tail) => write(stream.tooLong(head, tail)),
  );

  for (;;) {
    const seen = Atomics.load(input.wake, 0);
    takeMessages();
    const bytes = log.read();
    if (!isStopping) Atomics.wait(input.wake, 0, seen, TICK_MS);
    else if (bytes === 0) break;
  }
  log.end();
  const unread = stream.unread();
  // A log that was never made is a child that never printed, but a Pi run without its file has steps nobody saw.
  if (unread > 0 || (input.kind === 'cli-pi' && !log.isWhole())) write(stream.gap('unread', unread > 0 ? unread : undefined));
}

const started = workerData as WorkerInput | null | undefined;
if (!isMainThread && parentPort !== null && started?.mark === WORKER_MARK) recordSteps(started, parentPort);
