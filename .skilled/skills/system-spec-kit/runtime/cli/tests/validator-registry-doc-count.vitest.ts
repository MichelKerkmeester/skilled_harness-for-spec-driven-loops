// ───────────────────────────────────────────────────────────────────
// MODULE: Validator Registry Doc Count Test
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const CLI_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_ROOT = path.resolve(CLI_ROOT, '..', '..');
const REGISTRY_PATH = path.join(CLI_ROOT, 'lib', 'validator-registry.json');

/** The documents allowed to state the registry's size as "<N>-rule registry". */
const DOCS = [
  path.join(SKILL_ROOT, 'README.md'),
  path.join(CLI_ROOT, 'README.md'),
  path.join(SKILL_ROOT, 'SKILL.md'),
];

function registrySize(): number {
  const registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8')) as unknown[];
  expect(Array.isArray(registry), 'validator-registry.json must stay an array').toBe(true);
  return registry.length;
}

/** Collects every "<N>-rule registry" phrase written in the tracked docs. */
function documentedCounts(): Array<{ count: number; doc: string }> {
  const claims: Array<{ count: number; doc: string }> = [];
  for (const doc of DOCS) {
    const text = fs.readFileSync(doc, 'utf8');
    for (const match of text.matchAll(/(\d+)-rule registry/g)) {
      claims.push({ count: Number.parseInt(match[1] as string, 10), doc });
    }
  }
  return claims;
}

describe('validator-registry.json versus the documented rule count', () => {
  it('keeps every "<N>-rule registry" claim equal to the registry length', () => {
    const size = registrySize();
    const claims = documentedCounts();
    expect(claims.length, 'at least one documented count must exist to guard').toBeGreaterThan(0);
    for (const claim of claims) {
      expect(claim.count, `${path.relative(SKILL_ROOT, claim.doc)} claims ${claim.count} rules`).toBe(size);
    }
  });
});

// The registry severity caps what a failing rule may report, and the script header is where a
// reader looks it up. A rule without a fail branch that is registered as an error promises a
// block it can never produce.
describe('validator-registry.json versus the shell rule scripts', () => {
  const shellRules = (JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8')) as Array<{
    rule_id: string;
    script_path?: string;
    severity: string;
  }>)
    .filter((rule) => rule.script_path?.startsWith('rules/') && rule.script_path.endsWith('.sh'))
    .map((rule) => ({
      id: rule.rule_id,
      severity: rule.severity,
      source: fs.readFileSync(path.join(CLI_ROOT, rule.script_path as string), 'utf8'),
    }));

  it('keeps every "# Severity:" header equal to the registered severity', () => {
    const headed = shellRules.flatMap(({ id, severity, source }) => {
      const header = source.match(/^# Severity:\s*(\w+)/m)?.[1];
      return header ? [{ id, severity, header }] : [];
    });
    expect(headed.length, 'at least one severity header must exist to guard').toBeGreaterThan(0);
    expect(headed.filter(({ severity, header }) => severity !== header)).toEqual([]);
  });

  it('registers a rule as an error only when its script can fail', () => {
    const cannotFail = shellRules
      .filter(({ severity, source }) => severity === 'error' && !source.includes('RULE_STATUS="fail"'))
      .map(({ id }) => id);
    expect(cannotFail).toEqual([]);
  });
});
