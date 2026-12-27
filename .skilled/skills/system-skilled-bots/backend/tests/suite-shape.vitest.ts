// ───────────────────────────────────────────────────────────────────
// MODULE: Suite Shape Tests
// ───────────────────────────────────────────────────────────────────
//
// The suite runs as three projects so the files that start processes never
// take every core and the files that assert a wall-clock bound run alone.
// This file holds the split to a partition: every suite file belongs to
// exactly one project as Vitest actually collects them, the process project
// never gets more workers than the light one, and the timing project runs
// on one worker after both.

import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';
import { createVitest } from 'vitest/node';

import config from '../vitest.config.js';

type ProjectTest = {
  name?: string;
  maxWorkers?: number | string;
  include?: string[];
  exclude?: string[];
  sequence?: { groupOrder?: number };
};

type Project = { extends?: string | true; test?: ProjectTest };

const PROJECTS = (config.test?.projects ?? []) as unknown as Project[];

function project(name: string): ProjectTest {
  const found = PROJECTS.map((entry) => entry.test).find((entry) => entry?.name === name);
  if (found === undefined) throw new Error(`no ${name} project`);
  return found;
}

describe('PF-02 suite shape', () => {
  it('gives every project a numeric worker cap', () => {
    for (const entry of PROJECTS) expect(typeof entry.test?.maxWorkers).toBe('number');
  });

  it('gives the process project the lower cap or an equal one', () => {
    expect(Number(project('process').maxWorkers)).toBeLessThanOrEqual(Number(project('light').maxWorkers));
  });

  it('runs the light project first and the process project after it', () => {
    expect(Number(project('light').sequence?.groupOrder)).toBeLessThan(Number(project('process').sequence?.groupOrder));
  });

  it('runs the timing project last on one worker', () => {
    expect(Number(project('process').sequence?.groupOrder)).toBeLessThan(Number(project('timing').sequence?.groupOrder));
    expect(project('timing').maxWorkers).toBe(1);
  });

  it('puts every suite file in exactly one project', async () => {
    const vitest = await createVitest('test', { watch: false, run: true, root: process.cwd() }, {}, {});
    try {
      const specs = await vitest.globTestSpecifications();
      const owners = new Map<string, string[]>();
      for (const spec of specs) owners.set(spec.moduleId, [...(owners.get(spec.moduleId) ?? []), spec.project.name]);
      // Every *.vitest.ts file under tests/, recursively, must be collected by exactly one project.
      const files = (readdirSync('tests', { recursive: true }) as string[])
        .filter((name) => name.endsWith('.vitest.ts'))
        .map((name) => resolve('tests', name));
      expect(files.length).toBeGreaterThan(0);
      for (const file of files) expect(owners.get(file) ?? [], file).toHaveLength(1);
      expect(owners.size).toBe(files.length);
    } finally {
      await vitest.close();
    }
  });
});
