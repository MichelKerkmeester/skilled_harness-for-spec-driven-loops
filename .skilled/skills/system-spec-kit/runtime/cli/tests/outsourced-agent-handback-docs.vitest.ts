// ───────────────────────────────────────────────────────────────────
// MODULE: Outsourced Agent Handback Docs
// ───────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(TEST_DIR, '../../../../../../');

function readWorkspaceFile(relativePath: string): string {
  return fs.readFileSync(path.join(WORKSPACE_ROOT, relativePath), 'utf8');
}

describe('outsourced agent handback docs', () => {
  const promptDocs = [
    '.skilled/skills/system-cli-orchestration/cli-opencode/assets/prompt-templates.md',
    '.skilled/skills/system-cli-orchestration/cli-claude-code/assets/prompt-templates.md',
  ];

  it('keeps remaining prompt templates aligned on richer payload guidance', () => {
    for (const docPath of promptDocs) {
      const content = readWorkspaceFile(docPath);

      expect(content, `${docPath} should include the handback delimiter`).toContain('MEMORY_HANDBACK_START');
      expect(content, `${docPath} should include a FILES payload example`).toContain('"FILES": [');
      expect(content, `${docPath} should include recentContext guidance`).toContain('"recentContext": [');
      expect(content, `${docPath} should mention snake_case support`).toContain('recent_context');
      expect(content, `${docPath} should document insufficiency rejection`).toContain('INSUFFICIENT_CONTEXT_ABORT');
      expect(content, `${docPath} should document contamination rejection`).toContain('CONTAMINATION_GATE_ABORT');
      expect(content, `${docPath} should recommend DESCRIPTION metadata`).toContain('DESCRIPTION');
      expect(content, `${docPath} should recommend ACTION metadata`).toContain('ACTION');
      expect(content, `${docPath} should recommend MODIFICATION_MAGNITUDE metadata`).toContain('MODIFICATION_MAGNITUDE');
      expect(content, `${docPath} should recommend provenance metadata`).toContain('_provenance');
      expect(content, `${docPath} should include nextSteps in payload example`).toContain('"nextSteps"');
    }
  });
});
