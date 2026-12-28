// ───────────────────────────────────────────────────────────────────
// MODULE: Engine Files Tests
// ───────────────────────────────────────────────────────────────────
//
// A host that copies the bots backend also needs the engine files the
// backend loads. The closure script lists that set from the entry
// points, so a copy step can take exactly those files. This check runs
// the script twice and holds the two answers equal, holds the list
// sorted, and holds every listed file present in the checkout.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const BACKEND = resolve(import.meta.dirname, '..');
const REPO = resolve(BACKEND, '..', '..', '..', '..');
const SCRIPT = join(BACKEND, 'scripts', 'engine-files.mjs');

interface EngineFilesModule {
  collectEngineFiles: (options?: { withFactory?: boolean }) => string[];
}

/** Run the closure script as a program and read its listed paths. */
function runScript(args: string[] = []): string[] {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REPO,
    encoding: 'utf8',
    timeout: 120_000,
  });
  expect(run.status, run.stderr).toBe(0);
  expect(run.stderr).toBe('');
  return run.stdout.split('\n').filter((line) => line !== '');
}

describe('the engine file closure', () => {
  it('lists the same sorted files on two runs', () => {
    const first = runScript();
    const second = runScript();
    expect(second).toEqual(first);
    expect(first).toEqual([...first].sort());
    expect(first.length).toBeGreaterThan(0);
  });

  it('names the fanout runner and the runtime config files', () => {
    const listed = runScript();
    expect(listed.some((file) => file.endsWith('runtime/scripts/fanout-run.cjs'))).toBe(true);
    expect(listed.some((file) => file.endsWith('runtime/package.json'))).toBe(true);
    expect(listed.some((file) => file.endsWith('runtime/tsconfig.json'))).toBe(true);
    expect(listed.some((file) => file.endsWith('runtime/package-lock.json'))).toBe(true);
    expect(listed.some((file) => file.endsWith('/better-sqlite3.d.ts'))).toBe(true);
  });

  it('lists only files that exist in the checkout', () => {
    const missing = runScript().filter((file) => !existsSync(join(REPO, file)));
    expect(missing).toEqual([]);
  });

  it('exports the walk as a function', async () => {
    const moduleUrl = new URL('../scripts/engine-files.mjs', import.meta.url).href;
    const loaded = (await import(moduleUrl)) as EngineFilesModule;
    const listed = loaded.collectEngineFiles();
    expect(listed).toEqual(runScript());
    const withFactory = loaded.collectEngineFiles({ withFactory: true });
    for (const file of listed) expect(withFactory).toContain(file);
  });
});
