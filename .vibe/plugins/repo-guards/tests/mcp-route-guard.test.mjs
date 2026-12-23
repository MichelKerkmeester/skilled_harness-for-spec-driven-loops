// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe MCP Route Guard Hook Tests (node --test)
// ───────────────────────────────────────────────────────────────────
//
// Vibe starts the guard only for a tool its hooks.toml match selects, and a
// match that selects nothing switches the guard off without an error. So the
// entry is read from the real file, and the guard is run on a call the match
// lets through.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const GUARDS = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOOKS_FILE = join(GUARDS, '..', '..', 'hooks.toml');

/**
 * Runs the hook on one tool name under an environment that carries none of the
 * caller's guard switches, so the result does not depend on the shell.
 * @param {string} toolName - The qualified tool name as Vibe sends it.
 * @returns {string} The hook's stdout.
 */
function runHook(toolName) {
  const env = { ...process.env };
  delete env.MCP_ROUTE_GUARD_DISABLED;
  delete env.MCP_ROUTE_GUARD_BROAD_MODE;
  delete env.SYSTEM_HOOKS_DISABLED;
  const result = spawnSync(process.execPath, [join(GUARDS, 'mcp-route-guard.mjs')], {
    input: JSON.stringify({ hook_event_name: 'pre_tool', tool_name: toolName, tool_input: {} }),
    env,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('the hooks entry starts the guard for MCP tools only', () => {
  const entries = readFileSync(HOOKS_FILE, 'utf8')
    .split(/^\[\[hooks\]\]$/m)
    .filter((block) => /^name = "mcp-route-guard"$/m.test(block));
  assert.equal(entries.length, 1);
  assert.match(entries[0], /^match = "mcp_\*"$/m);
});

test('a call the match selects is refused when its family has a manual, and a builtin is allowed', () => {
  assert.equal(JSON.parse(runHook('mcp_github.get_file')).decision, 'deny');
  assert.equal(runHook('file_system.bash'), '');
});
