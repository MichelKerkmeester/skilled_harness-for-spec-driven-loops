// ───────────────────────────────────────────────────────────────────
// MODULE: Template Structure Tests
// ───────────────────────────────────────────────────────────────────

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import {
  compareDocumentToTemplate,
  inferPhaseSpecAddenda,
  loadTemplateContract,
  loadTemplateContractForDocument,
  normalizeLevel,
  resolveTemplatePath,
} from '../utils/template-structure.js';
import { renderInlineGates, type RenderLevel } from '../templates/inline-gate-renderer';

const tempDirs: string[] = [];

function createTempDoc(basename: string, content: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'template-structure-'));
  tempDirs.push(dir);
  const filePath = path.join(dir, basename);
  fs.writeFileSync(filePath, content, 'utf8');
  return filePath;
}

function readRenderedTemplate(level: RenderLevel, basename: string): string {
  const templatePath = resolveTemplatePath(level, basename);
  if (!templatePath) {
    throw new Error(`Template not found for level ${level}: ${basename}`);
  }
  return renderInlineGates(fs.readFileSync(templatePath, 'utf8'), level);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('template structure helper', () => {
  it('resolves live template paths by level and basename', () => {
    expect(normalizeLevel('3+')).toBe('3');
    expect(normalizeLevel('4')).toBe('3');
    expect(resolveTemplatePath('2', 'plan.md')).toMatch(/templates\/core\/plan\.md\.tmpl$/);
    expect(resolveTemplatePath('3+', 'decision-record.md')).toMatch(/templates\/addons\/decision-record\.md\.tmpl$/);
    expect(resolveTemplatePath('phase', 'spec.md')).toMatch(/templates\/packet-types\/phase-parent\.spec\.md\.tmpl$/);
  });

  it('accepts the governance anchors of a packet that still declares 3+', () => {
    const specAnchors = ['approval-workflow', 'compliance-checkpoints', 'stakeholder-matrix', 'change-log'];
    const planAnchors = ['ai-execution', 'workstreams', 'communication'];
    for (const [basename, anchors] of [['spec.md', specAnchors], ['plan.md', planAnchors]] as const) {
      const governance = anchors.map((id) => `<!-- ANCHOR:${id} -->\n## L3+: ${id}\n<!-- /ANCHOR:${id} -->\n`).join('\n');
      const docPath = createTempDoc(basename, `${readRenderedTemplate('3', basename)}\n${governance}`);

      const result = compareDocumentToTemplate('3+', basename, docPath);

      expect(result.supported, basename).toBe(true);
      expect(result.anchors.missing, basename).toEqual([]);
      expect(result.anchors.extras, basename).toEqual([]);
    }
  });

  it('gives a packet that declares 3+ the same validation result as its Level 3 twin', () => {
    const validateScript = path.resolve(__dirname, '../spec/validate.sh');
    const fixture = path.resolve(__dirname, '../test-fixtures/063-template-compliant-level3');
    const reportFor = (declared: '3' | '3+') => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'template-structure-'));
      tempDirs.push(root);
      const folder = path.join(root, '063-template-compliant-level3');
      fs.cpSync(fixture, folder, { recursive: true });
      for (const name of fs.readdirSync(folder).filter((entry) => entry.endsWith('.md'))) {
        const file = path.join(folder, name);
        const text = fs.readFileSync(file, 'utf8')
          .replace(/SPECKIT_LEVEL: 3 -->/gu, `SPECKIT_LEVEL: ${declared} -->`)
          .replace(/\| \*\*Level\*\* \| 3 \|/gu, `| **Level** | ${declared} |`);
        fs.writeFileSync(file, text, 'utf8');
      }
      const description = path.join(folder, 'description.json');
      fs.writeFileSync(description, JSON.stringify({ ...JSON.parse(fs.readFileSync(description, 'utf8')), level: declared }), 'utf8');
      const run = spawnSync('bash', [validateScript, folder, '--no-recursive', '--strict', '--json'], { encoding: 'utf8' });
      const report = JSON.parse(run.stdout) as { level: string; entries: Array<{ rule: string; status: string }> };
      return { exit: run.status, level: report.level, rules: report.entries.map(({ rule, status }) => `${rule}: ${status}`) };
    };

    const old = reportFor('3+');

    expect(old.level).toBe('3');
    expect(old.rules).toContain('LEVEL_MATCH: pass');
    expect(old.rules).toContain('DESCRIPTION_SHAPE: pass');
    expect(old).toEqual(reportFor('3'));
  });

  it('rejects missing or invalid CLI levels', () => {
    const script = path.resolve(__dirname, '../utils/template-structure.js');
    const invalid = spawnSync(process.execPath, [script, 'docs', 'bogus'], { encoding: 'utf8' });
    const missing = spawnSync(process.execPath, [script, 'docs'], { encoding: 'utf8' });

    expect(invalid.status).toBe(3);
    expect(invalid.stderr).toContain('Internal template contract could not be resolved for Level bogus');
    expect(missing.status).toBe(3);
    expect(missing.stderr).toContain('Level is required');
  });

  it('derives required header and anchor order from the active template contract', () => {
    const contract = loadTemplateContract('2', 'spec.md');

    expect(contract.supported).toBe(true);
    expect(contract.headerRules.map((rule: { raw: string }) => rule.raw)).toEqual([
      '1. METADATA',
      '2. PROBLEM & PURPOSE',
      '3. SCOPE',
      '4. REQUIREMENTS',
      '5. SUCCESS CRITERIA',
      '6. RISKS & DEPENDENCIES',
      '10. OPEN QUESTIONS',
    ]);
    expect(contract.requiredAnchors).toEqual([
      'metadata',
      'problem',
      'scope',
      'requirements',
      'success-criteria',
      'risks',
      'questions',
    ]);
  });

  it('treats optional template sections as allowed content instead of extra custom drift', () => {
    const docPath = createTempDoc('spec.md', readRenderedTemplate('2', 'spec.md'));

    const result = compareDocumentToTemplate('2', 'spec.md', docPath);

    expect(result.supported).toBe(true);
    expect(result.headers.missing).toEqual([]);
    expect(result.headers.outOfOrder).toEqual([]);
    expect(result.headers.extras).toEqual([]);
    expect(result.anchors.missing).toEqual([]);
    expect(result.anchors.outOfOrder).toEqual([]);
    expect(result.anchors.extras).toEqual([]);
  });

  it('flags reordered required anchors and missing required headers on mutated documents', () => {
    const mutated = [
      '# Feature Specification: Mutated',
      '',
      '<!-- SPECKIT_LEVEL: 2 -->',
      '',
      '<!-- ANCHOR:metadata -->',
      '## 1. METADATA',
      '<!-- /ANCHOR:metadata -->',
      '',
      '<!-- ANCHOR:problem -->',
      '## 2. PROBLEM & PURPOSE',
      '<!-- /ANCHOR:problem -->',
      '',
      '<!-- ANCHOR:requirements -->',
      '## 3. SCOPE',
      '<!-- /ANCHOR:requirements -->',
      '',
      '<!-- ANCHOR:scope -->',
      '## 4. REQUIREMENTS',
      '<!-- /ANCHOR:scope -->',
      '',
      '<!-- ANCHOR:risks -->',
      '## 6. RISKS & DEPENDENCIES',
      '<!-- /ANCHOR:risks -->',
      '',
      '<!-- ANCHOR:questions -->',
      '## 7. OPEN QUESTIONS',
      '<!-- /ANCHOR:questions -->',
    ].join('\n');
    const docPath = createTempDoc('spec.md', mutated);

    const result = compareDocumentToTemplate('2', 'spec.md', docPath);

    expect(result.headers.missing).toContain('5. SUCCESS CRITERIA');
    expect(result.anchors.outOfOrder).toContain('requirements');
  });

  it('supports dynamic decision-record contracts without hardcoding a single ADR title', () => {
    const contract = loadTemplateContract('3', 'decision-record.md');

    expect(contract.supported).toBe(true);
    expect(contract.headerRules).toHaveLength(1);
    expect(contract.headerRules[0].dynamic).toBe(true);
    expect(contract.headerRules[0].pattern).toContain('ADR');
    // Both DR-NNN and ADR-NNN prefixed headers must match the pattern
    const re = new RegExp(contract.headerRules[0].pattern, 'i');
    expect(re.test('DR-001: Some Decision')).toBe(true);
    expect(re.test('ADR-001: Some Decision')).toBe(true);
  });

  it('merges the phase-parent addendum into spec contracts for phase parent folders', () => {
    const docPath = path.resolve(__dirname, 'fixtures/phase-validation/valid-phase/spec.md');

    expect(inferPhaseSpecAddenda(docPath)).toEqual(['parent']);

    const contract = loadTemplateContractForDocument('1', 'spec.md', docPath);
    expect(contract.optionalHeaderRules.map((rule: { raw: string }) => rule.raw)).toContain('PHASE DOCUMENTATION MAP');
    expect(contract.optionalAnchors).toContain('phase-map');
    expect(contract.allowedAnchors).toContain('phase-map');

    const result = compareDocumentToTemplate('1', 'spec.md', docPath);
    expect(result.headers.extras).not.toContain('PHASE DOCUMENTATION MAP');
    expect(result.anchors.extras).not.toContain('phase-map');
  });

  it('merges the phase-child addendum into spec contracts for child phase folders', () => {
    const docPath = path.resolve(__dirname, 'fixtures/phase-validation/valid-phase/001-design/spec.md');

    expect(inferPhaseSpecAddenda(docPath)).toEqual(['child']);

    const contract = loadTemplateContractForDocument('1', 'spec.md', docPath);
    expect(contract.optionalAnchors).toContain('phase-context');
    expect(contract.allowedAnchors).toContain('phase-context');

    const result = compareDocumentToTemplate('1', 'spec.md', docPath);
    expect(result.anchors.extras).not.toContain('phase-context');
  });
});
