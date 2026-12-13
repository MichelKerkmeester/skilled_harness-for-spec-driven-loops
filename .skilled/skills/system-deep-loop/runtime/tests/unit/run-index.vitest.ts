// ───────────────────────────────────────────────────────────────────
// MODULE: Run Index Tests
// ───────────────────────────────────────────────────────────────────
//
// The index is the one place an operator can ask what every run is doing, so the
// cases below are about the two ways it can lie: a run reported live when its
// process is gone, and a run reported dead when only a recycled pid or an expired
// lock row says so. Every liveness probe is injected rather than waited for, and
// the CLI cases run the real script against a temp file.

import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(here, '..', '..', 'scripts', 'run-index.cjs');

const SPAWN_TIMEOUT_MS = 30_000;
const INDEX_RELATIVE = join('state', 'deep-loop', 'run-index.jsonl');

type RunTrigger = { kind: 'operator' } | { kind: 'bot'; run_id: string };

type RunRow = {
  run_id: string;
  loop_type: string;
  runner: 'fanout' | 'single' | 'loop';
  spec_folder: string;
  status: string;
  stop_reason: string | null;
  cost_usd: number | null;
  pid: number | null;
  lock_path: string | null;
  at: string;
  trigger: RunTrigger;
};

type AppendResult = { path: string; row: RunRow; written: boolean };
type ReadResult = { path: string; rows: RunRow[]; skipped_lines: number };
type FoldOptions = {
  isAlive?: (pid: unknown) => boolean;
  isLockStale?: (lockPath: unknown) => boolean;
};

type RunIndex = {
  resolveRunIndexPath(): string;
  appendRunIndexRow(row: RunRow): AppendResult;
  readRunIndex(target?: string): ReadResult;
  foldRuns(rows: RunRow[], options?: FoldOptions): RunRow[];
  loopRunId(packetDir: string): string;
};

const runIndex = requireCjs(SCRIPT) as RunIndex;

const ROW_FIELDS = [
  'run_id',
  'loop_type',
  'runner',
  'spec_folder',
  'status',
  'stop_reason',
  'cost_usd',
  'pid',
  'lock_path',
  'at',
  'trigger',
];

const ROW_DEFAULTS: RunRow = {
  run_id: 'run-1',
  loop_type: 'research',
  runner: 'fanout',
  spec_folder: 'specs/alpha',
  status: 'started',
  stop_reason: null,
  cost_usd: null,
  pid: 4242,
  lock_path: null,
  at: '2026-01-01T00:00:00.000Z',
  trigger: { kind: 'operator' },
};

function row(overrides: Partial<RunRow> = {}): RunRow {
  return { ...ROW_DEFAULTS, ...overrides };
}

const temporaryRoots: string[] = [];

function temporaryRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'run-index-'));
  temporaryRoots.push(root);
  return root;
}

afterEach(() => {
  while (temporaryRoots.length > 0) {
    const root = temporaryRoots.pop();
    if (root) rmSync(root, { recursive: true, force: true });
  }
});

// Points the module at a temp index whose folder does not exist yet, so every
// module case also proves the append creates the state folder.
function withIndexFile<T>(run: (indexFile: string) => T): T {
  const indexFile = join(temporaryRoot(), INDEX_RELATIVE);
  const previous = process.env.DEEP_LOOP_RUN_INDEX;
  process.env.DEEP_LOOP_RUN_INDEX = indexFile;
  try {
    return run(indexFile);
  } finally {
    if (previous === undefined) delete process.env.DEEP_LOOP_RUN_INDEX;
    else process.env.DEEP_LOOP_RUN_INDEX = previous;
  }
}

type SpawnResult = { status: number | null; stdout: string; stderr: string };

function runCli(
  args: string[],
  options: { indexFile: string; botRunId?: string; cwd?: string },
): SpawnResult {
  const env: Record<string, string | undefined> = {
    ...process.env,
    DEEP_LOOP_RUN_INDEX: options.indexFile,
  };
  if (options.botRunId === undefined) delete env.SKILLED_BOT_RUN_ID;
  else env.SKILLED_BOT_RUN_ID = options.botRunId;
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT_MS,
    env,
    cwd: options.cwd,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function cliJson(result: SpawnResult): { runs: RunRow[]; skipped_lines: number } {
  expect(result.status).toBe(0);
  return JSON.parse(result.stdout.trim()) as { runs: RunRow[]; skipped_lines: number };
}

function indexLines(indexFile: string): RunRow[] {
  return readFileSync(indexFile, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as RunRow);
}

// ───────────────────────────────────────────────────────────────────
// 2. MODULE CASES
// ───────────────────────────────────────────────────────────────────

describe('run index rows', () => {
  it('round-trips one appended row through one read', () => {
    withIndexFile((indexFile) => {
      expect(runIndex.resolveRunIndexPath()).toBe(indexFile);

      const appended = runIndex.appendRunIndexRow(row({ status: 'finished', stop_reason: 'done' }));

      expect(appended.written).toBe(true);
      expect(appended.path).toBe(indexFile);
      expect(runIndex.readRunIndex()).toEqual({
        path: indexFile,
        rows: [row({ status: 'finished', stop_reason: 'done' })],
        skipped_lines: 0,
      });
    });
  });

  it('stores exactly the declared row fields', () => {
    withIndexFile(() => {
      runIndex.appendRunIndexRow(row({ status: 'finished' }));

      expect(Object.keys(runIndex.readRunIndex().rows[0])).toEqual(ROW_FIELDS);
    });
  });

  it('stores a null cost when the cost is unknown and keeps a reported zero', () => {
    withIndexFile(() => {
      runIndex.appendRunIndexRow(row({ run_id: 'unknown-cost' }));
      runIndex.appendRunIndexRow(row({ run_id: 'reported-zero', status: 'finished', cost_usd: 0 }));

      const [unknown, reported] = runIndex.readRunIndex().rows;
      expect(unknown.cost_usd).toBeNull();
      expect(reported.cost_usd).toBe(0);
    });
  });

  it('writes a started row once for a resumed run, and every finished row', () => {
    withIndexFile((indexFile) => {
      const first = runIndex.appendRunIndexRow(row());
      const repeated = runIndex.appendRunIndexRow(row({ pid: 9999 }));
      const finished = runIndex.appendRunIndexRow(row({ status: 'finished', stop_reason: 'done' }));
      const reopened = runIndex.appendRunIndexRow(
        row({ status: 'finished', stop_reason: 'capped', at: '2026-02-01T00:00:00.000Z' }),
      );

      expect(first.written).toBe(true);
      expect(repeated.written).toBe(false);
      expect(finished.written).toBe(true);
      expect(reopened.written).toBe(true);
      expect(indexLines(indexFile).map((stored) => stored.status)).toEqual([
        'started',
        'finished',
        'finished',
      ]);
    });
  });

  it('skips and counts a torn last line instead of failing the read', () => {
    withIndexFile((indexFile) => {
      runIndex.appendRunIndexRow(row({ status: 'finished' }));
      appendFileSync(indexFile, '{"run_id":"torn-row"', 'utf8');

      const read = runIndex.readRunIndex();
      expect(read.rows).toHaveLength(1);
      expect(read.skipped_lines).toBe(1);

      const listed = cliJson(runCli(['list'], { indexFile }));
      expect(listed.runs).toHaveLength(1);
      expect(listed.skipped_lines).toBe(1);
    });
  });
});

describe('run index fold', () => {
  it('folds a started row and a finished row of one run to the finished row', () => {
    const folded = runIndex.foldRuns([
      row({ at: '2026-01-01T00:00:00.000Z' }),
      row({ status: 'finished', stop_reason: 'done', at: '2026-01-01T01:00:00.000Z' }),
    ]);

    expect(folded).toHaveLength(1);
    expect(folded[0].status).toBe('finished');
    expect(folded[0].stop_reason).toBe('done');
  });

  it('keeps the latest finished row when a loop is reopened', () => {
    const folded = runIndex.foldRuns([
      row({ runner: 'loop', pid: null, status: 'finished', stop_reason: 'done', at: '2026-01-01T00:00:00.000Z' }),
      row({ runner: 'loop', pid: null, status: 'finished', stop_reason: 'capped', at: '2026-03-01T00:00:00.000Z' }),
      row({ runner: 'loop', pid: null, status: 'finished', stop_reason: 'no_progress', at: '2026-02-01T00:00:00.000Z' }),
    ]);

    expect(folded).toHaveLength(1);
    expect(folded[0].stop_reason).toBe('capped');
  });

  it('reads a started fan-out run as running while its pid lives', () => {
    const folded = runIndex.foldRuns([row({ pid: 4242 })], { isAlive: () => true });

    expect(folded[0].status).toBe('running');
  });

  it('reads a started fan-out run as interrupted when its pid is dead', () => {
    const folded = runIndex.foldRuns([row({ pid: 4242 })], { isAlive: () => false });

    expect(folded[0].status).toBe('interrupted');
  });

  it('reads a started single run as interrupted when its lock is gone or stale', () => {
    const folded = runIndex.foldRuns(
      [row({ runner: 'single', pid: null, lock_path: 'packet/.loop-lock.json' })],
      { isLockStale: () => true },
    );

    expect(folded[0].status).toBe('interrupted');
  });

  it('reads a started single run as running while its lock is fresh', () => {
    const folded = runIndex.foldRuns(
      [row({ runner: 'single', pid: null, lock_path: 'packet/.loop-lock.json' })],
      { isLockStale: () => false },
    );

    expect(folded[0].status).toBe('running');
  });

  it('never probes a single run by pid', () => {
    const folded = runIndex.foldRuns(
      [row({ runner: 'single', pid: null, lock_path: 'packet/.loop-lock.json' })],
      {
        isAlive: () => {
          throw new Error('a single run is never read by pid');
        },
        isLockStale: () => false,
      },
    );

    expect(folded[0].status).toBe('running');
  });

  it('keeps a finished single run when its lock is stale', () => {
    const folded = runIndex.foldRuns(
      [
        row({ runner: 'single', pid: null, lock_path: 'packet/.loop-lock.json' }),
        row({ runner: 'single', pid: null, lock_path: 'packet/.loop-lock.json', status: 'finished' }),
      ],
      { isLockStale: () => true },
    );

    expect(folded[0].status).toBe('finished');
  });

  it('never reads a started loop run as interrupted', () => {
    const folded = runIndex.foldRuns([row({ runner: 'loop', pid: null })], {
      isAlive: () => {
        throw new Error('a loop run has no process to probe');
      },
      isLockStale: () => {
        throw new Error('a loop run has no lock to probe');
      },
    });

    expect(folded[0].status).toBe('running');
  });

  it('orders folded runs newest first', () => {
    const folded = runIndex.foldRuns([
      row({ run_id: 'older', status: 'finished', at: '2026-01-01T00:00:00.000Z' }),
      row({ run_id: 'newer', status: 'finished', at: '2026-03-01T00:00:00.000Z' }),
    ]);

    expect(folded.map((entry) => entry.run_id)).toEqual(['newer', 'older']);
  });
});

describe('run id for a loop', () => {
  it('takes the packet name and the timestamp of the first state row of any kind', () => {
    const packetDir = join(temporaryRoot(), '010-sample-packet');
    mkdirSync(packetDir, { recursive: true });
    writeFileSync(
      join(packetDir, 'loop-state.jsonl'),
      [
        JSON.stringify({ ts: '2026-05-04T03:02:01.000Z', kind: 'verify_review', status: 'passed' }),
        JSON.stringify({ ts: '2026-05-04T04:00:00.000Z', kind: 'final', status: 'passed' }),
        '',
      ].join('\n'),
      'utf8',
    );

    expect(runIndex.loopRunId(packetDir)).toBe(`${basename(packetDir)}-2026-05-04T03:02:01.000Z`);
  });

  it('refuses a packet whose state log holds no row', () => {
    const packetDir = join(temporaryRoot(), 'empty-packet');
    mkdirSync(packetDir, { recursive: true });
    writeFileSync(join(packetDir, 'loop-state.jsonl'), '', 'utf8');

    expect(() => runIndex.loopRunId(packetDir)).toThrow(/holds no row with a ts/u);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. CLI CASES
// ───────────────────────────────────────────────────────────────────

describe('run index list filters', () => {
  it('filters by --since', () => {
    withIndexFile((indexFile) => {
      runIndex.appendRunIndexRow(
        row({ run_id: 'old', status: 'finished', at: '2026-01-01T00:00:00.000Z' }),
      );
      runIndex.appendRunIndexRow(
        row({ run_id: 'new', status: 'finished', at: '2026-03-01T00:00:00.000Z' }),
      );

      const listed = cliJson(runCli(['list', '--since', '2026-02-01T00:00:00.000Z'], { indexFile }));
      expect(listed.runs.map((entry) => entry.run_id)).toEqual(['new']);
    });
  });

  it('filters by --spec-folder', () => {
    withIndexFile((indexFile) => {
      runIndex.appendRunIndexRow(row({ run_id: 'alpha', spec_folder: 'specs/alpha', status: 'finished' }));
      runIndex.appendRunIndexRow(row({ run_id: 'beta', spec_folder: 'specs/beta', status: 'finished' }));

      const listed = cliJson(runCli(['list', '--spec-folder', 'specs/beta'], { indexFile }));
      expect(listed.runs.map((entry) => entry.run_id)).toEqual(['beta']);
    });
  });

  it('filters by --status after the fold', () => {
    withIndexFile((indexFile) => {
      runIndex.appendRunIndexRow(
        row({ run_id: 'dead-single', runner: 'single', pid: null, lock_path: join(dirname(indexFile), 'gone.lock') }),
      );
      runIndex.appendRunIndexRow(row({ run_id: 'live-loop', runner: 'loop', pid: null }));

      const running = cliJson(runCli(['list', '--status', 'running'], { indexFile }));
      const interrupted = cliJson(runCli(['list', '--status', 'interrupted'], { indexFile }));
      expect(running.runs.map((entry) => entry.run_id)).toEqual(['live-loop']);
      expect(interrupted.runs.map((entry) => entry.run_id)).toEqual(['dead-single']);
    });
  });

  it('keeps the newest n runs with --limit', () => {
    withIndexFile((indexFile) => {
      runIndex.appendRunIndexRow(
        row({ run_id: 'january', status: 'finished', at: '2026-01-01T00:00:00.000Z' }),
      );
      runIndex.appendRunIndexRow(
        row({ run_id: 'march', status: 'finished', at: '2026-03-01T00:00:00.000Z' }),
      );
      runIndex.appendRunIndexRow(
        row({ run_id: 'february', status: 'finished', at: '2026-02-01T00:00:00.000Z' }),
      );

      const limited = cliJson(runCli(['list', '--limit', '2'], { indexFile }));
      expect(limited.runs.map((entry) => entry.run_id)).toEqual(['march', 'february']);
    });
  });
});

describe('run index append command', () => {
  it('records an operator trigger without a bot run id', () => {
    withIndexFile((indexFile) => {
      const result = runCli(
        [
          'append',
          '--status',
          'started',
          '--run-id',
          'manual-run',
          '--loop-type',
          'review',
          '--runner',
          'single',
          '--spec-folder',
          'specs/alpha',
          '--lock-path',
          'specs/alpha/.loop-lock.json',
        ],
        { indexFile },
      );

      expect(result.status).toBe(0);
      expect(indexLines(indexFile)[0].trigger).toEqual({ kind: 'operator' });
    });
  });

  it('records a bot trigger from SKILLED_BOT_RUN_ID', () => {
    withIndexFile((indexFile) => {
      const result = runCli(
        [
          'append',
          '--status',
          'started',
          '--run-id',
          'scheduled-run',
          '--loop-type',
          'research',
          '--runner',
          'fanout',
          '--spec-folder',
          'specs/alpha',
          '--pid',
          String(process.pid),
        ],
        { indexFile, botRunId: 'bot-run-77' },
      );

      expect(result.status).toBe(0);
      expect(indexLines(indexFile)[0].trigger).toEqual({ kind: 'bot', run_id: 'bot-run-77' });
    });
  });

  it('derives the run id and a null pid for a loop run with no --run-id', () => {
    withIndexFile((indexFile) => {
      const packetDir = join(temporaryRoot(), '010-sample-packet');
      mkdirSync(packetDir, { recursive: true });
      writeFileSync(
        join(packetDir, 'loop-state.jsonl'),
        `${JSON.stringify({ ts: '2026-05-04T03:02:01.000Z', kind: 'baseline' })}\n`,
        'utf8',
      );

      const result = runCli(
        [
          'append',
          '--status',
          'started',
          '--loop-type',
          'loop',
          '--runner',
          'loop',
          '--spec-folder',
          packetDir,
        ],
        { indexFile },
      );

      expect(result.status).toBe(0);
      const stored = indexLines(indexFile)[0];
      expect(stored.run_id).toBe('010-sample-packet-2026-05-04T03:02:01.000Z');
      expect(stored.pid).toBeNull();
    });
  });

  it('requires --run-id for a runner that is not a loop', () => {
    withIndexFile((indexFile) => {
      const result = runCli(
        ['append', '--status', 'started', '--loop-type', 'research', '--runner', 'single', '--spec-folder', 'specs/alpha'],
        { indexFile },
      );

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('--run-id');
    });
  });
});

describe('run index CLI refusals', () => {
  it('exits 2 on an unknown flag', () => {
    withIndexFile((indexFile) => {
      const result = runCli(['list', '--nope'], { indexFile });

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('--nope');
    });
  });

  it('exits 2 on a flag the subcommand does not read', () => {
    withIndexFile((indexFile) => {
      const result = runCli(['list', '--run-id', 'run-1'], { indexFile });

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('--run-id');
    });
  });

  it('exits 2 on an unknown subcommand', () => {
    withIndexFile((indexFile) => {
      const result = runCli(['fold'], { indexFile });

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('unknown subcommand: fold');
    });
  });
});
