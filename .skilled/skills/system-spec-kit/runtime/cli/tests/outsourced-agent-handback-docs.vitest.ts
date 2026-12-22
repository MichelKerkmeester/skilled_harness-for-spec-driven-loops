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
  const errorCodeDocs = [
    ...promptDocs,
    '.skilled/skills/system-cli-orchestration/cli-codex/assets/prompt-templates.md',
    '.skilled/skills/system-spec-kit/references/cli/memory-handback.md',
    '.skilled/skills/system-spec-kit/references/debugging/troubleshooting.md',
  ];
  // Every module of the save path that throws or prints a named error code.
  const errorCodeSources = [
    '.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts',
    '.skilled/skills/system-spec-kit/runtime/cli/loaders/data-loader.ts',
    '.skilled/skills/system-spec-kit/runtime/cli/spec-folder/alignment-validator.ts',
    '.skilled/skills/system-spec-kit/shared/parsing/memory-sufficiency.ts',
  ];

  it('keeps remaining prompt templates aligned on richer payload guidance', () => {
    for (const docPath of promptDocs) {
      const content = readWorkspaceFile(docPath);

      expect(content, `${docPath} should include the handback delimiter`).toContain('MEMORY_HANDBACK_START');
      expect(content, `${docPath} should include a FILES payload example`).toContain('"FILES": [');
      expect(content, `${docPath} should include recentContext guidance`).toContain('"recentContext": [');
      expect(content, `${docPath} should mention snake_case support`).toContain('recent_context');
      expect(content, `${docPath} should document insufficiency rejection`).toContain('INSUFFICIENT_CONTEXT_ABORT');
      expect(content, `${docPath} should recommend DESCRIPTION metadata`).toContain('DESCRIPTION');
      expect(content, `${docPath} should recommend ACTION metadata`).toContain('ACTION');
      expect(content, `${docPath} should recommend MODIFICATION_MAGNITUDE metadata`).toContain('MODIFICATION_MAGNITUDE');
      expect(content, `${docPath} should recommend provenance metadata`).toContain('_provenance');
      expect(content, `${docPath} should include nextSteps in payload example`).toContain('"nextSteps"');
    }
  });

  it('names only error codes the save path can emit', () => {
    const source = errorCodeSources.map(readWorkspaceFile).join('\n');

    for (const docPath of errorCodeDocs) {
      const codes = readWorkspaceFile(docPath).match(/\b[A-Z]+(?:_[A-Z]+)*_(?:ABORT|BLOCK|FAILED)\b/g) ?? [];

      expect(codes.length, `${docPath} should name at least one save error code`).toBeGreaterThan(0);
      for (const code of new Set(codes)) {
        expect(source, `${docPath} names ${code}, which the save path never emits`).toMatch(new RegExp(`\\b${code}\\b`));
      }
    }
  });
});
