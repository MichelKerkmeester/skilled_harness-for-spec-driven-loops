// ───────────────────────────────────────────────────────────────
// MODULE: Lifecycle Derived Metadata Tests
// ───────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('chokidar', () => ({
  default: {
    watch: vi.fn(() => {
      throw new Error('chokidar should be injected by watcher fixtures');
    }),
  },
}));

import { isAuthorLane } from '../lib/derived/trust-lanes.js';
import { createSkillGraphWatcher, type SkillGraphFsWatcher } from '../lib/daemon/watcher.js';
import { readSkillGraphGeneration } from '../lib/freshness/generation.js';
import { filterCorpusStatEligible, routePolicyForPath } from '../lib/lifecycle/archive-handling.js';
import { applyAgeHaircutToLane } from '../lib/lifecycle/age-haircut.js';

import { lifecycleFixtures } from './fixtures/lifecycle/index.js';

interface WatchHarness {
  readonly emit: (event: string, path: string) => void;
  readonly watchFactory: (paths: string[], options: Record<string, unknown>) => SkillGraphFsWatcher;
}

const workspaces: string[] = [];

function workspace(name: string): string {
  const root = join(tmpdir(), `${name}-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  workspaces.push(root);
  return root;
}

function write(filePath: string, content: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, 'utf8');
}

function skillDir(root: string, slug = 'alpha'): string {
  return join(root, '.skilled', 'skills', slug);
}

function writeSkillFixture(root: string, slug = 'alpha'): string {
  const dir = skillDir(root, slug);
  write(join(dir, 'references', 'guide.md'), '# Reference Routing\n\nUse local docs for lifecycle routing.\n');
  write(join(dir, 'assets', 'lifecycle-diagram.png'), 'asset');
  write(join(dir, 'docs', 'key-file.md'), '# Key File\n\nDerived key files are B1 sources.\n');
  write(join(dir, 'SKILL.md'), [
    '---',
    `name: ${slug}`,
    'description: Lifecycle metadata advisor skill',
    'allowed-tools: []',
    '---',
    '<!-- Keywords: lifecycle metadata, derived routing -->',
    '# Lifecycle Heading',
    '',
    'This body describes deterministic schema migration and rollback routing.',
    '',
    '```bash',
    'advisor route lifecycle',
    '```',
    '',
  ].join('\n'));
  write(join(dir, 'graph-metadata.json'), JSON.stringify({
    schema_version: 1,
    skill_id: slug,
    family: 'system',
    category: 'test',
    domains: ['lifecycle'],
    intent_signals: ['intent signal route'],
    derived: {
      source_docs: ['references/guide.md'],
      key_files: [join('.skilled', 'skills', slug, 'docs', 'key-file.md')],
    },
    edges: {},
  }, null, 2));
  return dir;
}

function createWatchHarness(): WatchHarness {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const watcher: SkillGraphFsWatcher = {
    on(event, listener) {
      const existing = listeners.get(event) ?? [];
      existing.push(listener);
      listeners.set(event, existing);
      return watcher;
    },
    add() {
      return watcher;
    },
    close: async () => undefined,
  };
  return {
    emit(event, path) {
      for (const listener of listeners.get(event) ?? []) {
        listener(path);
      }
    },
    watchFactory: () => watcher,
  };
}

async function advance(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await Promise.resolve();
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  for (const root of workspaces.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('027/002 derived metadata acceptance', () => {
  // drift: verified against shipped behavior during Unit H
  it('reindexes only the skill whose SKILL.md changed', async () => {
    const root = workspace('derived-watcher');
    const dir = writeSkillFixture(root);
    const harness = createWatchHarness();
    const touched: string[] = [];
    const watcher = createSkillGraphWatcher({
      workspaceRoot: root,
      watchFactory: harness.watchFactory,
      reindexSkill: ({ skillSlug }) => {
        touched.push(skillSlug);
        return { indexedFiles: 1 };
      },
      backpressure: { debounceMs: 20, stableWriteMs: 5 },
    });
    const skillPath = join(dir, 'SKILL.md');

    write(skillPath, `${readFileSync(skillPath, 'utf8')}\nNew lifecycle body phrase.\n`);
    harness.emit('change', skillPath);
    await advance(25);

    expect(touched).toEqual(['alpha']);
    expect(readSkillGraphGeneration(root).generation).toBe(1);
    await watcher.close();
  });

  it('trust lanes keep author intent non-decaying and decay derived scores', () => {
    expect(isAuthorLane('explicit_author')).toBe(true);

    const now = new Date('2026-04-20T00:00:00Z');
    const old = new Date('2025-04-20T00:00:00Z');
    const author = applyAgeHaircutToLane({ trustLane: 'explicit_author', score: 1 }, { generatedAt: old, now });
    const derived = applyAgeHaircutToLane({ trustLane: 'derived_generated', score: 1 }, { generatedAt: old, now, halfLifeDays: 90 });

    expect(author.score).toBe(1);
    expect(derived.score).toBeLessThan(1);
  });

  it('discounts a derived block more at a later explicit date, so the calendar keeps mattering', () => {
    const generatedAt = new Date('2026-01-01T00:00:00Z');
    const lane = { trustLane: 'derived_generated', score: 1 } as const;

    const earlier = applyAgeHaircutToLane(lane, { generatedAt, now: new Date('2026-02-01T00:00:00Z') });
    const later = applyAgeHaircutToLane(lane, { generatedAt, now: new Date('2026-10-01T00:00:00Z') });

    expect(earlier.score).toBeLessThan(1);
    expect(later.score).toBeLessThan(earlier.score);
  });

  it('AC-7 keeps z_archive and z_future structurally indexed but out of routing and corpus stats', () => {
    const entries = [
      { sourcePath: '.skilled/skills/active/graph-metadata.json', terms: ['active'], skillId: 'active' },
      { sourcePath: '.skilled/skills/z_archive/old/graph-metadata.json', terms: ['old'], skillId: 'old' },
      { sourcePath: '.skilled/skills/z-future/planned/graph-metadata.json', terms: ['planned'], skillId: 'planned' },
    ];

    expect(routePolicyForPath(entries[1].sourcePath)).toMatchObject({
      lifecycleStatus: 'archived',
      structurallyIndexed: true,
      defaultRoutable: false,
      includeInCorpusStats: false,
    });
    expect(routePolicyForPath(entries[2].sourcePath).defaultRoutable).toBe(false);
    expect(filterCorpusStatEligible(entries).map((entry) => entry.skillId)).toEqual(['active']);
  });

  it('exports lifecycle fixtures for 027/003 consumption', () => {
    expect(lifecycleFixtures.superseded.redirectTo).toBe('sk-x-v2');
    expect(lifecycleFixtures.archived.sourcePath).toContain('/z_archive/');
    expect(lifecycleFixtures.mixedVersion).toHaveLength(2);
    expect(existsSync(join(dirname(new URL(import.meta.url).pathname), 'fixtures', 'lifecycle', 'index.ts'))).toBe(true);
  });
});
