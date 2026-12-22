// ───────────────────────────────────────────────────────────────────
// MODULE: Integration Tests
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/* ───────────────────────────────────────────────────────────────
   1. CONSTANTS
──────────────────────────────────────────────────────────────── */

// CJS require bridge: dist files are CommonJS, Vitest runs ESM
const require = createRequire(import.meta.url);
const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPTS_DIR = path.join(SKILL_ROOT, 'runtime', 'cli');

/* ───────────────────────────────────────────────────────────────
   2. TESTS
──────────────────────────────────────────────────────────────── */

describe('cross-cutting export surface parity', () => {
  it('keeps the key scripts export surfaces available', () => {
    const core = require(path.join(SCRIPTS_DIR, 'dist', 'core', 'index.js'));
    const extractors = require(path.join(SCRIPTS_DIR, 'dist', 'extractors', 'index.js'));
    const specFolder = require(path.join(SCRIPTS_DIR, 'dist', 'spec-folder', 'index.js'));

    expect(core.CONFIG).toBeDefined();
    expect(typeof core.findActiveSpecsDir).toBe('function');
    expect(typeof extractors.extractConversations).toBe('function');
    expect(typeof extractors.extractDecisions).toBe('function');
    expect(typeof extractors.extractDiagrams).toBe('function');
    expect(typeof specFolder.detectSpecFolder).toBe('function');
    expect(typeof specFolder.setupContextDirectory).toBe('function');
  });
});

describe('memory save workflow parity', () => {
  it('preserves valid anchor comments through workflow HTML cleanup', () => {
    // W1-T5 parity: stripWorkflowHtmlOutsideCodeFences keeps ANCHOR pairs intact
    const workflow = require(path.join(SCRIPTS_DIR, 'dist', 'core', 'workflow.js'));
    const testContent = '<!-- ANCHOR:test -->content<!-- /ANCHOR:test -->';
    const cleaned = workflow.stripWorkflowHtmlOutsideCodeFences(testContent);

    expect(cleaned).toContain('<!-- ANCHOR:test -->');
    expect(cleaned).toContain('<!-- /ANCHOR:test -->');
  });

  it('preserves unclosed anchor openers for downstream validation', () => {
    // W1-T6 parity: unclosed opener survives cleanup so validators can flag it
    const workflow = require(path.join(SCRIPTS_DIR, 'dist', 'core', 'workflow.js'));
    const badContent = '<!-- ANCHOR:unclosed -->content';
    const cleaned = workflow.stripWorkflowHtmlOutsideCodeFences(badContent);

    expect(cleaned).toContain('<!-- ANCHOR:unclosed -->');
    expect(cleaned).not.toContain('<!-- /ANCHOR:unclosed -->');
  });

  it('confirms generate-context.js compiled entrypoint exists', () => {
    // W1-T3 parity: compiled generate-context must be present for CLI invocation
    const generateContextPath = path.join(SCRIPTS_DIR, 'dist', 'continuity', 'generate-context.js');
    expect(fs.existsSync(generateContextPath)).toBe(true);
  });
});
