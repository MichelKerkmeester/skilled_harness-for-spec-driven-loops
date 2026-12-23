// ───────────────────────────────────────────────────────────────────
// MODULE: Python Skill Graph Fallback
// ───────────────────────────────────────────────────────────────────

import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(process.cwd(), '../../../..');

describe('skill graph fallback of the Python advisor', () => {
  it('does not silently fall back to the legacy skill-graph.json runtime artifact', () => {
    const scriptPath = path.join(
      repoRoot,
      '.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py',
    );
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'advisor-graph-fallback-'));
    const sqlitePath = path.join(tmpDir, 'missing-skill-graph.sqlite');
    const jsonPath = path.join(tmpDir, 'skill-graph.json');
    fs.writeFileSync(
      jsonPath,
      JSON.stringify({
        schema_version: 1,
        generated_at: '2026-04-21T00:00:00Z',
        skill_count: 1,
        families: {},
        adjacency: {},
        signals: {},
        conflicts: [],
        hub_skills: [],
      }),
    );

    const probe = [
      'import importlib.util, json',
      `spec = importlib.util.spec_from_file_location("advisor", ${JSON.stringify(scriptPath)})`,
      'advisor = importlib.util.module_from_spec(spec)',
      'spec.loader.exec_module(advisor)',
      `advisor.SKILL_GRAPH_SQLITE_PATH = ${JSON.stringify(sqlitePath)}`,
      `advisor.SKILL_GRAPH_PATH = ${JSON.stringify(jsonPath)}`,
      'advisor._SKILL_GRAPH = None',
      'advisor._SKILL_GRAPH_SOURCE = None',
      'loaded = advisor._load_skill_graph()',
      'health = advisor.health_check()',
      'print(json.dumps({"loaded": loaded is not None, "source": advisor._SKILL_GRAPH_SOURCE, "error": health.get("skill_graph_error")}))',
    ].join('\n');

    const output = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
    const result = JSON.parse(output) as { loaded: boolean; source: string | null; error: string };

    expect(result).toEqual({
      loaded: false,
      source: null,
      error: 'sqlite_missing_json_ignored',
    });
  });
});
