// ───────────────────────────────────────────────────────────────────
// MODULE: Orchestrator Delegation Tool Tests (node --test)
// ───────────────────────────────────────────────────────────────────
//
// The orchestrator is told to delegate through its runtime's own tool. A mirror
// whose tool list leaves that tool out cannot dispatch, so the text has to name
// that runtime instead of promising the tool to every mirror.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

// Codex and Vibe profiles carry no tool list, so they have nothing to compare.
const MIRRORS = [
  { runtime: 'Claude', file: '.claude/agents/orchestrate.md', tool: 'Agent' },
  { runtime: 'Pi', file: '.pi/agents/orchestrate.md', tool: 'subagent' },
];

function read(rel) {
  return readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

// Reads both list forms the mirrors use: one comma line, or one dash per line.
function toolList(text) {
  const match = /^tools:(.*(?:\n[ \t]+- .*)*)/m.exec(text.split('\n---')[0]);
  assert.ok(match, 'the mirror has no tool list');
  return match[1].split(/[,\n]/).map((entry) => entry.replace(/^\s*-\s*/, '').trim()).filter(Boolean);
}

test('the orchestrator text names exactly the mirrors whose tool list has no delegation tool', () => {
  const source = read('.skilled/agents/orchestrate.md');
  for (const { runtime, file, tool } of MIRRORS) {
    assert.ok(source.includes(`\`${tool}\` in ${runtime}`), `the text does not name ${tool} for ${runtime}`);
    const missing = !toolList(read(file)).includes(tool);
    const stated = source.includes(`The ${runtime} mirror is one`);
    assert.equal(stated, missing, `${file} ${missing ? 'lacks' : 'holds'} ${tool}, and the text says otherwise`);
  }
});
