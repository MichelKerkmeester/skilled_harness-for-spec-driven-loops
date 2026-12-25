// ───────────────────────────────────────────────────────────────────
// MODULE: Weighted Shard Sequencer Tests
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { divideByTime, FILE_SECONDS } from './helpers/weighted-shard-sequencer';

const testFiles = fs.readdirSync(__dirname, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.vitest.ts'));

describe('weighted shard sequencer', () => {
  it('puts every test file in exactly one shard, whatever order the files arrive in', () => {
    const shards = divideByTime(testFiles, 3);
    expect(shards.flat().sort()).toEqual([...testFiles].sort());
    expect(divideByTime([...testFiles].reverse(), 3)).toEqual(shards);
  });

  it('keeps a file without a recorded time and fills no more shards than there are files', () => {
    expect(divideByTime(['new-file.vitest.ts'], 3)).toEqual([['new-file.vitest.ts'], [], []]);
  });

  it('spreads the longest files over the shards', () => {
    const longest = Object.keys(FILE_SECONDS).sort((a, b) => FILE_SECONDS[b] - FILE_SECONDS[a]).slice(0, 3);
    for (const shard of divideByTime(testFiles, 3)) {
      expect(shard.filter((file) => longest.includes(path.basename(file)))).toHaveLength(1);
    }
  });

  it('records times only for test files that exist', () => {
    const names = new Set(testFiles.map((file) => path.basename(file)));
    expect(Object.keys(FILE_SECONDS).filter((file) => !names.has(file))).toEqual([]);
  });
});
