// ───────────────────────────────────────────────────────────────
// MODULE: Manual Testing Playbook Coverage Tests
// ───────────────────────────────────────────────────────────────

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findAdvisorWorkspaceRoot } from '../lib/utils/workspace-root.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = findAdvisorWorkspaceRoot(here);
const playbookRoot = resolve(
  repoRoot,
  '.skilled/skills/system-skilled-advisor/manual-testing-playbook',
);
const rootPlaybook = resolve(playbookRoot, 'manual-testing-playbook.md');

interface ScenarioRow {
  id: string;
  relativePath: string;
}

function listedScenarioRows(markdown: string): ScenarioRow[] {
  // ID prefix length: current playbook prefixes such as NC-NNN and CL-NNN.
  return [...markdown.matchAll(/^\| [a-z0-9-]+ \| ([A-Z]{2,4}-\d{3}) \| \[[^\]]+\]\(([^)]+)\) \|/gm)]
    .map((match) => ({
      id: match[1],
      relativePath: match[2],
    }));
}

function actualScenarioFiles(): string[] {
  return readdirSync(playbookRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name))
    .flatMap((directory) =>
      readdirSync(resolve(playbookRoot, directory.name), { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
        .map((entry) => `${directory.name}/${entry.name}`)
    )
    .sort();
}

describe('skill advisor manual testing playbook inventory', () => {
  it('lists every scenario file of the corpus exactly once', () => {
    const markdown = readFileSync(rootPlaybook, 'utf8');
    const rows = listedScenarioRows(markdown);
    const files = actualScenarioFiles();

    expect(files.length).toBeGreaterThan(0);
    expect(markdown).toContain(`all ${files.length} scenario files are \`PASS\``);
    expect(new Set(rows.map((row) => row.id)).size).toBe(files.length);
    expect(files.filter((file) => /\/\d{3}-[^/]*\.md$/.test(file))).toHaveLength(0);

    for (const row of rows) {
      expect(existsSync(resolve(playbookRoot, row.relativePath))).toBe(true);
    }

    expect(rows.map((row) => row.relativePath).sort()).toEqual(files);
  });

  it('names the folder scenario results are saved in and the recorder that writes it', () => {
    const markdown = readFileSync(rootPlaybook, 'utf8');

    expect(markdown).toContain('<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->');
    expect(markdown).toContain('record-playbook-run.cjs');
    expect(markdown).not.toContain('recorded by hand in');
    expect(markdown).toContain('system-skilled-advisor/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/');
    expect(markdown).not.toContain('renderer-owned');
  });
});
