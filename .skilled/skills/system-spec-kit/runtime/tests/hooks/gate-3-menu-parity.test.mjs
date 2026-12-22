// ───────────────────────────────────────────────────────────────────
// MODULE: Gate 3 Menu Parity Tests
// ───────────────────────────────────────────────────────────────────
// Drift guard: every presentation and compiled contract that shows the Gate 3
// spec-folder menu must carry the canonical option C wording from the shared
// core, so a rewording of GATE_3_CHOICE_RELATED cannot leave a stale menu
// behind. The deep run menus carry their own option C and are held to that one.
// A failure names the file, the drifting line and the expected text.
// Run with: node --test gate-3-menu-parity.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GATE_3_CHOICE_RELATED } from '../../hooks/lib/spec-gate/spec-gate-core.mjs';

// This suite sits six directories below the repository root.
const REPO_ROOT = fileURLToPath(new URL('../../../../../../', import.meta.url));

const GATE_3_MENU_FILES = [
  '.skilled/commands/create/assets/create-agent-presentation.txt',
  '.skilled/commands/create/assets/create-command-presentation.txt',
  '.skilled/commands/create/assets/create-feature-catalog-presentation.txt',
  '.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt',
  '.skilled/commands/create/assets/create-skill-parent-presentation.txt',
  '.skilled/commands/create/assets/create-sk-skill-presentation.txt',
  '.skilled/commands/speckit/assets/speckit-complete-presentation.txt',
  '.skilled/commands/speckit/assets/speckit-implement.yaml',
  '.skilled/commands/speckit/assets/speckit-plan-presentation.txt',
  '.skilled/skills/system-spec-kit/references/memory/trigger-config.md',
  '.skilled/skills/system-spec-kit/references/workflows/worked-examples.md',
];

// A deep run always lands in a phase child, so its option C says what happens to
// the run instead of listing the folder kinds the canonical wording offers.
const deepRunChoice = (runPrefix) =>
  'C) Related phase child: the run becomes the next child beside it under the same parent, '
  + `or resumes a \`${runPrefix}\` run child that already holds its state`;

const DEEP_RUN_MENU_FILES = [
  ['.skilled/commands/deep/assets/deep-research-presentation.txt', 'research-'],
  ['.skilled/commands/deep/assets/deep-review-presentation.txt', 'review-'],
  ['.skilled/commands/deep/assets/compiled/deep-research.contract.markdown', 'research-'],
  ['.skilled/commands/deep/assets/compiled/deep-review.contract.markdown', 'review-'],
];

function findOptionCLine(content) {
  const lines = content.split('\n');
  const index = lines.findIndex((line) => /\bC\)\s*Related\b/.test(line));
  return index === -1 ? null : { number: index + 1, text: lines[index].trim() };
}

function assertOptionC(file, expected) {
  const content = readFileSync(join(REPO_ROOT, file), 'utf8');
  const found = findOptionCLine(content);
  assert.ok(
    found !== null && found.text.includes(expected),
    `${file} has drifted from its Gate 3 option C wording`
      + (found ? ` (line ${found.number}): ${found.text}` : ' and has no "C) Related" menu line')
      + `\nExpected to contain: ${expected}`,
  );
}

for (const file of GATE_3_MENU_FILES) {
  test(`option C menu in ${file} matches GATE_3_CHOICE_RELATED`, () => {
    assertOptionC(file, GATE_3_CHOICE_RELATED);
  });
}

for (const [file, runPrefix] of DEEP_RUN_MENU_FILES) {
  test(`option C menu in ${file} says where a deep run lands`, () => {
    assertOptionC(file, deepRunChoice(runPrefix));
  });
}
