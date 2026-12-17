// ───────────────────────────────────────────────────────────────────
// MODULE: Suite Shape Tests
// ───────────────────────────────────────────────────────────────────
//
// The suite runs as three projects so the files that start processes never
// take every core and the files that assert a wall-clock bound run alone.
// This file holds the split to a partition: every suite file belongs to
// exactly one project, the process project never gets more workers than the
// light one, and the timing project runs on one worker after both.

import { readdirSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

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

/** A glob to a regular expression, enough for the patterns this config uses. */
function glob(pattern: string): RegExp {
  const source = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '(?:.*/)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*');
  return new RegExp(`^${source}$`);
}

function matched(entry: ProjectTest, file: string): boolean {
  const included = (entry.include ?? []).some((pattern) => glob(pattern).test(file));
  const excluded = (entry.exclude ?? []).some((pattern) => glob(pattern).test(file));
  return included && !excluded;
}

describe('PF-02 suite shape', () => {
  it('gives every project a numeric worker cap', () => {
    expect(PROJECTS).toHaveLength(3);
    for (const entry of PROJECTS) expect(typeof entry.test?.maxWorkers).toBe('number');
  });

  it('gives the process project the lower cap or an equal one', () => {
    expect(Number(project('process').maxWorkers)).toBeLessThanOrEqual(Number(project('light').maxWorkers));
  });

  it('runs the light project first and the process project after it', () => {
    expect(project('light').sequence?.groupOrder).toBe(0);
    expect(project('process').sequence?.groupOrder).toBe(1);
  });

  it('runs the timing project last on one worker', () => {
    expect(project('timing').sequence?.groupOrder).toBe(2);
    expect(project('timing').maxWorkers).toBe(1);
  });

  it('puts every suite file in exactly one project', () => {
    const files = readdirSync('tests')
      .filter((name) => name.endsWith('.vitest.ts'))
      .map((name) => `tests/${name}`);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const owners = PROJECTS.map((entry) => entry.test).filter((entry) => entry !== undefined && matched(entry, file));
      expect(owners, file).toHaveLength(1);
    }
  });
});
