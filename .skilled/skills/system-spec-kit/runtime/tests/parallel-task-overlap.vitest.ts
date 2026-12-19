// ───────────────────────────────────────────────────────────────────
// TEST: Parallel Task Overlap Rule
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

interface TaskClaims {
  id: string;
  touchedFiles: string[];
}

interface OverlapGroup {
  path: string;
  tasks: string[];
  severity: 'high' | 'medium' | 'low';
  kinds: string[];
}

interface OverlapModule {
  parseParallelTasks(text: string): { tasks: TaskClaims[]; unchecked: string[] };
  findOverlapGroups(tasks: TaskClaims[]): OverlapGroup[];
}

const SCRIPT_PATH = path.resolve(import.meta.dirname, '..', 'cli', 'spec', 'parallel-task-overlap.mjs');

let rule: OverlapModule;
let tempDir: string;

beforeAll(async () => {
  const scriptUrl: string = pathToFileURL(SCRIPT_PATH).href;
  rule = (await import(scriptUrl)) as OverlapModule;
  tempDir = mkdtempSync(path.join(tmpdir(), 'parallel-task-overlap-'));
});

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function runCommand(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [SCRIPT_PATH, ...args], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

// Each row is one input task list and the exact groups the rule must return,
// so a rule change that breaks a row names the row that failed.
const TRUTH_TABLE: Array<{ name: string; tasks: TaskClaims[]; groups: OverlapGroup[] }> = [
  {
    name: 'two tasks, one literal claim',
    tasks: [
      { id: 'T102', touchedFiles: ['.skilled/commands/speckit/implement.md'] },
      { id: 'T101', touchedFiles: ['.skilled/commands/speckit/implement.md'] },
    ],
    groups: [
      { path: '.skilled/commands/speckit/implement.md', tasks: ['T101', 'T102'], severity: 'high', kinds: ['identical'] },
    ],
  },
  {
    name: 'three tasks, one literal claim',
    tasks: [
      { id: 'T110', touchedFiles: ['src/a.ts'] },
      { id: 'T102', touchedFiles: ['src/a.ts', 'src/a.ts'] },
      { id: 'T109', touchedFiles: ['./src/a.ts'] },
    ],
    groups: [
      { path: 'src/a.ts', tasks: ['T102', 'T109', 'T110'], severity: 'high', kinds: ['identical'] },
    ],
  },
  {
    name: 'glob covers a literal path',
    tasks: [
      { id: 'T101', touchedFiles: ['docs/*.md'] },
      { id: 'T102', touchedFiles: ['docs/a.md'] },
    ],
    groups: [
      { path: 'docs/a.md', tasks: ['T101', 'T102'], severity: 'medium', kinds: ['glob-covers-path'] },
    ],
  },
  {
    name: 'two nesting globs',
    tasks: [
      { id: 'T101', touchedFiles: ['docs/**'] },
      { id: 'T102', touchedFiles: ['docs/*.md'] },
    ],
    groups: [
      { path: 'docs/**', tasks: ['T101', 'T102'], severity: 'low', kinds: ['glob-nesting'] },
    ],
  },
  {
    name: 'an identical claim outranks a glob match on the same path',
    tasks: [
      { id: 'T101', touchedFiles: ['docs/a.md'] },
      { id: 'T102', touchedFiles: ['docs/a.md'] },
      { id: 'T103', touchedFiles: ['docs/{a,b}.md'] },
    ],
    groups: [
      { path: 'docs/a.md', tasks: ['T101', 'T102', 'T103'], severity: 'high', kinds: ['glob-covers-path', 'identical'] },
    ],
  },
  {
    name: 'no shared claim',
    tasks: [
      { id: 'T101', touchedFiles: ['docs/*.md'] },
      { id: 'T102', touchedFiles: ['docs/sub/a.md', 'src/**/*.ts'] },
      { id: 'T103', touchedFiles: [] },
    ],
    groups: [],
  },
];

describe('findOverlapGroups truth table', () => {
  it.each(TRUTH_TABLE)('$name', ({ tasks, groups }) => {
    expect(rule.findOverlapGroups(tasks)).toEqual(groups);
  });

  it('same input, same bytes', () => {
    const tasks = TRUTH_TABLE.flatMap((row) => row.tasks);
    const first = JSON.stringify(rule.findOverlapGroups(tasks));
    const second = JSON.stringify(rule.findOverlapGroups(structuredClone(tasks)));
    expect(second).toBe(first);
  });

  it('task ids sort by number, so T9 comes before T10', () => {
    const groups = rule.findOverlapGroups([
      { id: 'T10', touchedFiles: ['a'] },
      { id: 'T9', touchedFiles: ['a'] },
    ]);
    expect(groups[0]?.tasks).toEqual(['T9', 'T10']);
  });
});

describe('parseParallelTasks', () => {
  it('reads a list on the row or on the line above it, and skips rows without [P]', () => {
    const text = [
      '<!-- agent: direct | deps: [] | touched-files: ["docs/a.md"] -->',
      '- [ ] T101 [P] Above the row',
      '- [x] T102 [P] On the row <!-- agent: direct | deps: [] | touched-files: ["docs/*.md"] -->',
      '- [ ] T103 Not parallel <!-- touched-files: ["docs/a.md"] -->',
      '- [ ] T104 Mentions `[P]` in its text <!-- touched-files: ["docs/a.md"] -->',
    ].join('\n');
    expect(rule.parseParallelTasks(text)).toEqual({
      tasks: [
        { id: 'T101', touchedFiles: ['docs/a.md'] },
        { id: 'T102', touchedFiles: ['docs/*.md'] },
      ],
      unchecked: [],
    });
  });

  it('reads the touched-files comment when another comment comes first on the row', () => {
    const text = '- [ ] T101 [P] Wire it <!-- see plan --> <!-- agent: direct | deps: [] | touched-files: ["docs/a.md"] -->';
    expect(rule.parseParallelTasks(text)).toEqual({
      tasks: [{ id: 'T101', touchedFiles: ['docs/a.md'] }],
      unchecked: [],
    });
  });

  it('names a [P] row with a malformed or missing list in unchecked and never throws', () => {
    const text = [
      '- [ ] T110 [P] Missing list',
      '- [ ] T102 [P] Unquoted list with an open brace <!-- touched-files: [docs/{a,b.md] -->',
      '- [ ] T103 [P] Unclosed list <!-- touched-files: ["docs/a.md" -->',
      '- [ ] T104 [P] Empty entry <!-- touched-files: [""] -->',
      '- [ ] T105 [P] Declares no file <!-- touched-files: [] -->',
    ].join('\n');
    expect(rule.parseParallelTasks(text)).toEqual({
      tasks: [{ id: 'T105', touchedFiles: [] }],
      unchecked: ['T102', 'T103', 'T104', 'T110'],
    });
  });

  it('reads a list written without quotes, keeping a brace glob whole and refusing an empty item', () => {
    const text = [
      '- [ ] T101 [P] Two files <!-- agent: direct | deps: [] | touched-files: [docs/a.md, docs/b.md] -->',
      "- [ ] T102 [P] Brace glob and a quoted item <!-- touched-files: [src/{a,b,c}.ts, 'docs/c.md'] -->",
      '- [ ] T103 [P] Trailing comma <!-- touched-files: [docs/a.md, ] -->',
    ].join('\n');
    expect(rule.parseParallelTasks(text)).toEqual({
      tasks: [
        { id: 'T101', touchedFiles: ['docs/a.md', 'docs/b.md'] },
        { id: 'T102', touchedFiles: ['src/{a,b,c}.ts', 'docs/c.md'] },
      ],
      unchecked: ['T103'],
    });
  });

  it('keeps a quoted name with a comma whole in a mixed list and refuses a bracket glob rather than cutting it short', () => {
    const text = [
      '- [ ] T101 [P] Mixed list <!-- touched-files: ["docs/a,b.md", docs/c.md] -->',
      '- [ ] T102 [P] Character class <!-- touched-files: [src/[a-z].ts] -->',
    ].join('\n');
    expect(rule.parseParallelTasks(text)).toEqual({
      tasks: [{ id: 'T101', touchedFiles: ['docs/a,b.md', 'docs/c.md'] }],
      unchecked: ['T102'],
    });
  });

  it('runs two tasks whose unquoted lists name one file one after another', () => {
    const text = [
      '- [ ] T023 [P] One <!-- touched-files: [lib/storage/incremental-index.ts, tests/] -->',
      '- [ ] T024 [P] Two <!-- touched-files: [lib/storage/incremental-index.ts] -->',
    ].join('\n');
    const groups = rule.findOverlapGroups(rule.parseParallelTasks(text).tasks);
    expect(groups).toEqual([
      expect.objectContaining({ path: 'lib/storage/incremental-index.ts', tasks: ['T023', 'T024'], severity: 'high' }),
    ]);
  });

  it('returns nothing for empty input', () => {
    expect(rule.parseParallelTasks('')).toEqual({ tasks: [], unchecked: [] });
  });
});

describe('parallel-task-overlap command', () => {
  it('prints empty groups and unchecked for an empty tasks file and exits 0', () => {
    const file = path.join(tempDir, 'empty-tasks.md');
    writeFileSync(file, '');
    const result = runCommand([file]);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('{"groups":[],"unchecked":[]}');
  });

  it('prints the groups of a real tasks file', () => {
    const file = path.join(tempDir, 'shared-tasks.md');
    writeFileSync(file, [
      '- [ ] T101 [P] First <!-- touched-files: ["a.md"] -->',
      '- [ ] T102 [P] Second <!-- touched-files: ["a.md"] -->',
      '- [ ] T103 [P] Unannotated',
    ].join('\n'));
    const result = runCommand([file]);
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      groups: [{ path: 'a.md', tasks: ['T101', 'T102'], severity: 'high', kinds: ['identical'] }],
      unchecked: ['T103'],
    });
  });

  it.each([
    { name: 'a missing argument', args: [] as string[] },
    { name: 'an unreadable file', args: ['missing-tasks-file.md'] },
    { name: 'two arguments', args: ['a.md', 'b.md'] },
  ])('prints the usage line and exits 2 on $name', ({ args }) => {
    const result = runCommand(args.map((arg) => (arg.endsWith('.md') ? path.join(tempDir, arg) : arg)));
    expect(result.status).toBe(2);
    expect(result.stderr.trim()).toBe('usage: parallel-task-overlap <tasks.md>');
    expect(result.stdout).toBe('');
  });
});
