// ───────────────────────────────────────────────────────────────────
// MODULE: Phase Map Status Drift Rule Tests
// ───────────────────────────────────────────────────────────────────
// Runs the PHASE_MAP_STATUS_DRIFT shell rule against the checked-in fixture
// parents and against throwaway parents. The rule delegates the row comparison
// to the phase-map sync in dry-run mode and keeps only rows whose map cell and
// child spec.md Status fall in different status buckets, so these cases pin
// both the bucket filter and the switch and strict-mode escalation.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync as copyFile,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const CLI_ROOT = path.resolve(import.meta.dirname, '..');
const RULE = path.join(CLI_ROOT, 'rules', 'check-phase-map-status-drift.sh');
const FIXTURES = path.join(CLI_ROOT, 'tests', 'fixtures', 'phase-map-status-drift');
const DRIFTED = path.join(FIXTURES, 'drifted-parent');
const CLEAN = path.join(FIXTURES, 'clean-parent');
const REBUILD = 'npm run build';

const folders: string[] = [];

interface RuleResult {
  status: string;
  message: string;
  details: string[];
  remediation: string;
}

function runRule(
  folder: string,
  options: { enforce?: string; strict?: boolean; rule?: string } = {},
): RuleResult {
  const env: NodeJS.ProcessEnv = { ...process.env, STRICT_MODE: options.strict ? 'true' : 'false' };
  delete env.SPECKIT_PHASE_MAP_STATUS_ENFORCE;
  if (options.enforce !== undefined) env.SPECKIT_PHASE_MAP_STATUS_ENFORCE = options.enforce;
  const output = execFileSync('bash', ['-c',
    'source "$1"; run_check "$2" 2; printf "%s\\n%s\\n%s\\n" "$RULE_STATUS" "$RULE_MESSAGE" "$RULE_REMEDIATION"; '
      + 'for d in ${RULE_DETAILS[@]+"${RULE_DETAILS[@]}"}; do printf "%s\\n" "$d"; done',
    '_', options.rule ?? RULE, folder], { encoding: 'utf8', env });
  const [status, message, remediation, ...details] = output.replace(/\n$/u, '').split('\n');
  return { status, message, remediation, details };
}

function tempDir(prefix: string): string {
  const folder = mkdtempSync(path.join(tmpdir(), prefix));
  folders.push(folder);
  return folder;
}

function specText(status: string, mapRows: string[] | null = null): string {
  const lines = [
    '---',
    'title: "Feature Specification: Fixture"',
    '---',
    '# Feature Specification: Fixture',
    '',
    '| Field | Value |',
    '|-------|-------|',
    '| **Level** | 1 |',
    `| **Status** | ${status} |`,
    '',
  ];
  if (mapRows !== null) {
    lines.push('## PHASE DOCUMENTATION MAP', '', '| Phase | Folder | Focus | Status |', '|-------|--------|-------|--------|');
    mapRows.forEach((row, index) => {
      const [folder, cell] = row.split('=');
      lines.push(`| ${index + 1} | ${folder}/ | Fixture | ${cell} |`);
    });
    lines.push('');
  }
  return lines.join('\n');
}

// Builds a parent whose map rows are `folder=cell` pairs and whose children are
// `folder=status` pairs; a child status of null leaves the folder without spec.md.
function parent(mapRows: string[] | null, children: Record<string, string | null>): string {
  const root = tempDir('phase-map-drift-');
  writeFileSync(path.join(root, 'spec.md'), specText('In Progress', mapRows));
  for (const [child, status] of Object.entries(children)) {
    mkdirSync(path.join(root, child));
    if (status !== null) writeFileSync(path.join(root, child, 'spec.md'), specText(status));
  }
  return root;
}

function digest(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

afterEach(() => {
  while (folders.length > 0) rmSync(folders.pop() as string, { recursive: true, force: true });
});

describe('PHASE_MAP_STATUS_DRIFT shell rule', () => {
  it('warns on the drifted fixture, names the child and both statuses, and writes nothing', () => {
    const before = digest(path.join(DRIFTED, 'spec.md'));
    const result = runRule(DRIFTED, { strict: true });
    expect(result.status).toBe('warn');
    expect(result.details).toEqual([
      "001-complete-stale: phase map says 'Pending' (planned) but its spec.md says 'Complete' (complete)",
      result.remediation,
    ]);
    expect(result.remediation).toContain('repair-derived.cjs --folder');
    expect(digest(path.join(DRIFTED, 'spec.md'))).toBe(before);
  });

  it('passes the clean fixture with the switch unset and with enforcement on under strict', () => {
    expect(runRule(CLEAN).status).toBe('pass');
    expect(runRule(CLEAN, { enforce: 'true', strict: true }).status).toBe('pass');
  });

  describe('bucket agreement', () => {
    it('treats a Done child against a Complete row as agreement', () => {
      const result = runRule(parent(['001-done=Complete'], { '001-done': 'Done' }), { enforce: 'true', strict: true });
      expect(result).toMatchObject({ status: 'pass', details: [] });
    });

    it('sees no change for a Draft child whose scaffolded summary carries a Completed date', () => {
      const root = parent(['001-draft=Draft'], { '001-draft': 'Draft' });
      writeFileSync(path.join(root, '001-draft', 'implementation-summary.md'),
        '# Summary\n\n| Field | Value |\n|-------|-------|\n| **Completed** | 2026-12-17 |\n');
      const raw = execFileSync('node', [path.join(CLI_ROOT, 'dist', 'spec', 'sync-phase-map-status.js'), '--dry-run', root], { encoding: 'utf8' });
      expect(raw).toContain('phaseMapRowsCorrected: 0');
      expect(runRule(root, { enforce: 'true', strict: true }).status).toBe('pass');
    });

    it('ignores a Draft child whose summary claims completion, as its own spec.md does not', () => {
      const root = parent(['001-draft=Draft'], { '001-draft': 'Draft' });
      writeFileSync(path.join(root, '001-draft', 'implementation-summary.md'), '---\ncompletion_pct: 100\n---\n# Summary\n');
      const raw = execFileSync('node', [path.join(CLI_ROOT, 'dist', 'spec', 'sync-phase-map-status.js'), '--dry-run', root], { encoding: 'utf8' });
      expect(raw).toContain('001-draft: Draft -> Complete (implementation-summary)');
      expect(runRule(root, { enforce: 'true', strict: true }).status).toBe('pass');
    });
  });

  it('fails only when enforcement is on and the run is strict', () => {
    expect(runRule(DRIFTED, { enforce: 'true', strict: true }).status).toBe('fail');
    expect(runRule(DRIFTED, { enforce: 'true', strict: false }).status).toBe('warn');
    expect(runRule(DRIFTED, { strict: true }).status).toBe('warn');
  });

  it('reduces drift to an advisory pass when the switch is off, even under strict', () => {
    const result = runRule(DRIFTED, { enforce: 'false', strict: true });
    expect(result.status).toBe('pass');
    expect(result.message).toContain('ADVISORY');
  });

  it('keeps the default warning for an unrecognized switch value and names the value', () => {
    const result = runRule(DRIFTED, { enforce: 'maybe', strict: true });
    expect(result.status).toBe('warn');
    expect(result.details.some((line) => line.includes("'maybe'"))).toBe(true);
  });

  it('is not applicable to a leaf packet or a parent with no phase map', () => {
    const leaf = tempDir('phase-map-leaf-');
    writeFileSync(path.join(leaf, 'spec.md'), specText('Complete'));
    expect(runRule(leaf).message).toContain('not applicable');
    const noMap = parent(null, { '001-child': 'Complete' });
    const result = runRule(noMap, { enforce: 'true', strict: true });
    expect(result).toMatchObject({ status: 'pass' });
    expect(result.message).toContain('not applicable');
  });

  it('skips unknown statuses, a child with no spec.md, a row with no folder and a folder with no row', () => {
    const root = parent(
      ['001-odd=Wibble', '002-nospec=Pending', '003-ghost=Pending', '004-unknown=Pending'],
      { '001-odd': 'Complete', '002-nospec': null, '004-unknown': 'Mystery', '005-extra': 'Complete' },
    );
    expect(runRule(root, { enforce: 'true', strict: true })).toMatchObject({ status: 'pass', details: [] });
  });

  it('warns rather than passing when the sync cannot read the whole map', () => {
    const truncated = parent(['001-alpha=Complete', '002-beta=Pending'], { '001-alpha': 'Complete', '002-beta': 'Complete' });
    const specPath = path.join(truncated, 'spec.md');
    writeFileSync(specPath, readFileSync(specPath, 'utf8').replace('| 2 | 002-beta/', '\n| 2 | 002-beta/'));
    const cut = runRule(truncated, { enforce: 'true', strict: true });
    expect(cut.status).toBe('warn');
    expect(cut.details.some((line) => line.startsWith('unread: blank line at'))).toBe(true);

    const renamed = parent(['001-alpha=Pending'], { '001-alpha': 'Complete' });
    const renamedSpec = path.join(renamed, 'spec.md');
    writeFileSync(renamedSpec, readFileSync(renamedSpec, 'utf8').replace('| Focus | Status |', '| Focus | State |'));
    const unread = runRule(renamed);
    expect(unread.status).toBe('warn');
    expect(unread.message).not.toContain('not applicable');
  });

  it('warns rather than failing when STRICT_MODE is absent from the environment', () => {
    const env: NodeJS.ProcessEnv = { ...process.env, SPECKIT_PHASE_MAP_STATUS_ENFORCE: 'true' };
    delete env.STRICT_MODE;
    const status = execFileSync('bash', ['-c', 'source "$1"; run_check "$2" 2; printf "%s" "$RULE_STATUS"', '_', RULE, DRIFTED],
      { encoding: 'utf8', env });
    expect(status).toBe('warn');
  });

  function sandboxRule(freshness: string, sync: string | null): string {
    const sandbox = tempDir('phase-map-sandbox-');
    for (const dir of ['rules', 'lib', path.join('dist', 'spec')]) mkdirSync(path.join(sandbox, dir), { recursive: true });
    const rule = path.join(sandbox, 'rules', 'check-phase-map-status-drift.sh');
    copyFile(RULE, rule);
    for (const lib of ['status-classifier.sh', 'parse-bool-flag.sh']) {
      copyFile(path.join(CLI_ROOT, 'lib', lib), path.join(sandbox, 'lib', lib));
    }
    writeFileSync(path.join(sandbox, 'lib', 'dist-freshness.cjs'), freshness);
    if (sync !== null) writeFileSync(path.join(sandbox, 'dist', 'spec', 'sync-phase-map-status.js'), sync);
    return rule;
  }

  it('warns with the rebuild command when the sync build is stale, never passing', () => {
    const rule = sandboxRule('console.error("dist is stale"); process.exit(69);\n', null);
    const result = runRule(DRIFTED, { rule, strict: true });
    expect(result.status).toBe('warn');
    expect(result.message).toContain('rc=69');
    expect(result.remediation).toContain(REBUILD);
  });

  it('warns with the rebuild command when a fresh-looking sync build cannot run', () => {
    const rule = sandboxRule('process.exit(0);\n', 'throw new Error("broken build");\n');
    const result = runRule(DRIFTED, { rule, enforce: 'true', strict: true });
    expect(result.status).toBe('warn');
    expect(result.message).toContain('could not run');
    expect(result.remediation).toContain(REBUILD);
  });
});
