// ───────────────────────────────────────────────────────────────────
// MODULE: Engine Door Tests
// ───────────────────────────────────────────────────────────────────
//
// Every bots module reaches the shared engine through the door files
// in the engine folder. One direct path from any other file would grow
// a second door that nobody updates when the engine moves. This check
// scans the backend code and fails on a direct import, require, mock
// or dynamic import of an engine path outside that folder. A comment
// and a plain folder path are not a door, because neither loads a
// module. The plain folder paths that stay are listed by file below
// with the reason each one stays.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

const BACKEND = resolve(import.meta.dirname, '..');
const ENGINE_SEGMENT = 'system-deep-loop';
const CODE_EXTENSIONS = ['.ts', '.mts', '.cjs', '.mjs'];

/**
 * The files that name the engine segment as a plain folder path and
 * load no module by it. Each entry stays because the path itself is
 * the job there, such as a folder a setup step must find or a fake
 * tree a test builds. A direct module path belongs in the door list
 * and must not join this list.
 */
const PLAIN_PATH_READS: Array<{ file: string; reason: string }> = [
  {
    file: 'scripts/setup-bootstrap.cjs',
    reason: 'The setup step finds the engine runtime folder to check and install its packages.',
  },
  {
    file: 'scripts/upgrade-drill.cjs',
    reason: 'The drill copies whole engine folders from a ref into its temp tree.',
  },
  {
    file: 'scripts/engine-files.mjs',
    reason: 'The closure script names the engine root so it can list the files under it.',
  },
  {
    file: 'tests/setup-bootstrap.vitest.ts',
    reason: 'The cases build a fake tree with an engine runtime folder in it.',
  },
  {
    file: 'tests/docker-start.vitest.ts',
    reason: 'The cases build a fake checkout with an engine runtime folder in it.',
  },
  {
    file: 'tests/doc-truth-markers.vitest.ts',
    reason: 'The cases locate the documentation checker script by its folder path.',
  },
  {
    file: 'tests/request-queue.vitest.ts',
    reason: 'One case reads the executor audit source text for its reason unions. The door file holds no type text to read.',
  },
  {
    file: 'tests/engine-door.vitest.ts',
    reason: 'This check holds the segment in its patterns. Its planted cases build the segment at run time.',
  },
];

/** Remove comments while keeping the code around them, because a comment loads no module. */
function stripComments(code: string): string {
  const withoutBlocks = code.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
  return withoutBlocks.replace(/(^|[\s;])\/\/[^\n]*/gm, '$1');
}

/** The direct engine paths one code text names, as the paths written there. */
function directEnginePaths(code: string): string[] {
  const clean = stripComments(code);
  const patterns: RegExp[] = [
    /\bfrom\s*(['"`])([^'"`]+)\1/g,
    /\bimport\s*(['"`])([^'"`]+)\1/g,
    /\bimport\s*\(\s*(['"`])([^'"`]+)\1/g,
    /\b[\w$]*require[\w$]*\s*(?:\.\s*resolve\s*)?\(\s*(['"`])([^'"`]+)\1/gi,
    /\bcreateRequire\s*\([^)]*\)\s*\(\s*(['"`])([^'"`]+)\1/g,
    /\bvi\s*\.\s*(?:doMock|importMock|mock)\s*\(\s*(['"`])([^'"`]+)\1/g,
  ];
  const found: string[] = [];
  for (const pattern of patterns) {
    for (const match of clean.matchAll(pattern)) {
      const specifier = match[2] as string;
      if (specifier.includes(ENGINE_SEGMENT)) found.push(specifier);
    }
  }
  return found;
}

/** Every backend code file outside the engine folder and node_modules, sorted. */
function backendCodeFiles(): string[] {
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name === 'node_modules') continue;
      const full = join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (CODE_EXTENSIONS.some((extension) => entry.name.endsWith(extension))) found.push(full);
    }
  };
  walk(BACKEND);
  return found
    .map((file) => relative(BACKEND, file).split(sep).join('/'))
    .filter((rel) => !rel.startsWith('engine/'))
    .sort();
}

describe('the engine door', () => {
  it('is the only place in the backend that loads an engine module by a direct path', () => {
    const violations: string[] = [];
    for (const file of backendCodeFiles()) {
      for (const specifier of directEnginePaths(readFileSync(join(BACKEND, file), 'utf8'))) {
        violations.push(`${file}: ${specifier}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('finds each planted direct path form', () => {
    const segment = ENGINE_SEGMENT;
    const planted: Array<{ label: string; code: string }> = [
      { label: 'import', code: `import { acquireLoopLock } from '../../../${segment}/runtime/lib/deep-loop/loop-lock.js';` },
      { label: 'export from', code: `export { parseExecutorConfig } from '../../../${segment}/runtime/lib/deep-loop/executor-config.js';` },
      { label: 'require', code: `const taxonomy = require('../../../${segment}/runtime/lib/deep-loop/lifecycle-taxonomy.cjs');` },
      { label: 'dynamic import', code: `const state = await import('../../../${segment}/runtime/lib/deep-loop/atomic-state.js');` },
      { label: 'mock', code: `vi.mock('../../../${segment}/runtime/lib/deep-loop/executor-audit.js', () => ({}));` },
    ];
    for (const entry of planted) {
      const found = directEnginePaths(entry.code);
      expect(found, entry.label).toHaveLength(1);
      expect(found[0], entry.label).toContain(segment);
    }
    const throughDoor = [
      `import { acquireLoopLock } from '../engine/loop-lock.js';`,
      `const fanout = require('../engine/fanout-run.cjs');`,
      `vi.mock('../engine/executor-audit.js', () => ({}));`,
    ].join('\n');
    expect(directEnginePaths(throughDoor)).toEqual([]);
  });

  it('keeps the plain folder path reads to the listed files', () => {
    const listed = new Map(PLAIN_PATH_READS.map((entry) => [entry.file, entry.reason]));
    const naming = backendCodeFiles().filter((file) =>
      stripComments(readFileSync(join(BACKEND, file), 'utf8')).includes(ENGINE_SEGMENT),
    );
    expect(naming).toEqual(PLAIN_PATH_READS.map((entry) => entry.file).sort());
    for (const [file, reason] of listed) {
      expect(reason, file).not.toBe('');
      expect(naming, file).toContain(file);
    }
  });
});
