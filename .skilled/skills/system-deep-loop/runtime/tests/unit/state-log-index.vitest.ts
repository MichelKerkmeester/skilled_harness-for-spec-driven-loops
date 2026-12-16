// ───────────────────────────────────────────────────────────────────
// MODULE: State Log Digest Index Tests
// ───────────────────────────────────────────────────────────────────
//
// Every case drives the real CLI against a real state log in a temporary
// directory, because the whole point of the index is what it says about a log
// another process wrote. The reformatted case rewrites a record with its keys in
// the opposite order and the separators spaced out, which is the shape a later
// write leaves behind; a digest taken over the raw line would call that an edit
// and stop a resume that has nothing wrong with it.

import { afterEach, describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = resolve(here, '..', '..', 'scripts', 'state-log-index.cjs');

const dirs: string[] = [];

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

interface Fixture {
  stateLog: string;
  indexPath: string;
}

interface CliResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function freshFixture(): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'state-log-index-'));
  dirs.push(dir);
  return {
    stateLog: join(dir, 'deep-research-state.jsonl'),
    indexPath: join(dir, 'deep-research-state.index.json'),
  };
}

function runCli(...args: string[]): CliResult {
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function iterationRow(run: number, status = 'complete'): Record<string, unknown> {
  return {
    type: 'iteration',
    iteration: run,
    run,
    status,
    newInfoRatio: 0.5,
    timestamp: '2026-12-13T09:00:00.000Z',
  };
}

function appendRow(stateLog: string, row: unknown): void {
  appendFileSync(stateLog, `${JSON.stringify(row)}\n`, 'utf8');
}

function readLines(stateLog: string): string[] {
  return readFileSync(stateLog, 'utf8').split('\n').filter((line) => line !== '');
}

function writeLines(stateLog: string, lines: string[]): void {
  writeFileSync(stateLog, `${lines.join('\n')}\n`, 'utf8');
}

/** Seeds a log with one config row and three iteration rows, recording each run after its row. */
function seedThreeRecordedRuns(fixture: Fixture): void {
  appendRow(fixture.stateLog, { type: 'config', topic: 'state log digest index' });
  for (const run of [1, 2, 3]) {
    appendRow(fixture.stateLog, iterationRow(run));
    expect(runCli('record', '--state-log', fixture.stateLog, '--run', String(run)).status).toBe(0);
  }
}

function checkOf(fixture: Fixture): { status: number | null; result: Record<string, unknown> } {
  const cli = runCli('check', '--state-log', fixture.stateLog);
  return { status: cli.status, result: JSON.parse(cli.stdout) as Record<string, unknown> };
}

describe('state-log-index.cjs record', () => {
  it('appends the digest of the run record and keeps the newest entries', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);

    const index = JSON.parse(readFileSync(fixture.indexPath, 'utf8')) as {
      entries: Array<{ run: number; recordDigest: string; lineCount: number }>;
    };

    expect(index.entries.map((entry) => entry.run)).toEqual([1, 2, 3]);
    expect(index.entries.every((entry) => /^[0-9a-f]{64}$/.test(entry.recordDigest))).toBe(true);
    expect(index.entries.map((entry) => entry.lineCount)).toEqual([2, 3, 4]);
  });

  it('records nothing and exits 0 when the log holds no record for the run', () => {
    const fixture = freshFixture();
    appendRow(fixture.stateLog, { type: 'config', topic: 'state log digest index' });

    const cli = runCli('record', '--state-log', fixture.stateLog, '--run', '1');

    expect(cli.status).toBe(0);
    expect(cli.stdout).toBe('');
    expect(cli.stderr).toContain('no iteration record for run 1');
    expect(() => readFileSync(fixture.indexPath, 'utf8')).toThrow();
  });

  it('prints a note and exits 0 when the index cannot be written', () => {
    const fixture = freshFixture();
    appendRow(fixture.stateLog, iterationRow(1));
    // A folder where the replacement file belongs makes the write itself fail.
    mkdirSync(`${fixture.indexPath}.tmp`);

    const cli = runCli('record', '--state-log', fixture.stateLog, '--run', '1');

    expect(cli.status).toBe(0);
    expect(cli.stdout).toBe('');
    expect(cli.stderr).toContain('the state log index was not updated');
  });

  it('rejects an unknown flag with exit 2', () => {
    const fixture = freshFixture();

    expect(runCli('record', '--state-log', fixture.stateLog, '--mode', 'research').status).toBe(2);
    expect(runCli('check', '--state-log', fixture.stateLog, '--run', '1').status).toBe(2);
    expect(runCli('check', '--run', '1').status).toBe(2);
  });
});

describe('state-log-index.cjs check', () => {
  it('reports ok for a log a later run extended', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);
    appendRow(fixture.stateLog, iterationRow(4));

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result).toEqual({ status: 'ok', indexed: 3 });
  });

  it('reports truncated naming the run whose last record was removed', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);
    writeLines(fixture.stateLog, readLines(fixture.stateLog).slice(0, -1));

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result).toEqual({ status: 'truncated', run: 3 });
  });

  it('reports edited for a record whose content changed in place', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);
    const lines = readLines(fixture.stateLog);
    lines[2] = JSON.stringify(iterationRow(2, 'aborted'));
    writeLines(fixture.stateLog, lines);

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result).toEqual({ status: 'edited', run: 2 });
  });

  it('stays ok when a record is reformatted with its keys reordered', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);
    const row = iterationRow(2);
    const reordered = JSON.stringify({
      timestamp: row.timestamp,
      status: row.status,
      run: row.run,
      newInfoRatio: row.newInfoRatio,
      iteration: row.iteration,
      type: row.type,
    }).replace(/":/g, '" : ').replace(/,/g, ', ');
    const lines = readLines(fixture.stateLog);
    lines[2] = reordered;
    writeLines(fixture.stateLog, lines);

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result).toEqual({ status: 'ok', indexed: 3 });
  });

  it('reports index_missing and exits 0 when no record ever ran', () => {
    const fixture = freshFixture();
    appendRow(fixture.stateLog, iterationRow(1));

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result.status).toBe('index_missing');
    expect(result.note).toContain('resume continues');
  });

  it('reports index_unreadable and exits 0 when the index is corrupt', () => {
    const fixture = freshFixture();
    seedThreeRecordedRuns(fixture);
    writeFileSync(fixture.indexPath, '{"version":1,"entries":[', 'utf8');

    const { status, result } = checkOf(fixture);

    expect(status).toBe(0);
    expect(result.status).toBe('index_unreadable');
    expect(result.note).toContain('resume continues');
  });
});
