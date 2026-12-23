// ───────────────────────────────────────────────────────────────────
// MODULE: Pi Post-Edit Quality Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Tests for the Pi tool_result quality adapter.
//
// The adapter filters on the tool name, and a tool missing from that filter
// fails silently: the edit lands and no check runs. Each case therefore drives
// the real adapter, router and comment-hygiene checker against a fixture file
// whose comment the checker flags. `read` and a refused `edit_lines` call are
// the negative controls, because neither one changed the file.

const assert = require('node:assert/strict');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

const ADAPTER_URL = pathToFileURL(join(__dirname, '..', 'pi', 'post-edit-quality.ts')).href;

// A disabled hook registers nothing, which would turn every negative case into
// a false pass, so the switches and the operator config are neutralized.
for (const key of [
  'SYSTEM_HOOKS_DISABLED',
  'MK_HOOKS_DISABLED',
  'SK_CODE_POST_EDIT_QUALITY_DISABLED',
  'MK_POST_EDIT_QUALITY_DISABLED',
]) {
  delete process.env[key];
}
process.env.HOOK_FLAGS_CONFIG = join(tmpdir(), 'pi-post-edit-quality-flags.missing');

async function runAdapter(t, toolName, isError = false) {
  const projectDir = mkdtempSync(join(tmpdir(), 'pi-post-edit-quality-'));
  t.after(() => rmSync(projectDir, { recursive: true, force: true }));
  mkdirSync(join(projectDir, 'src'), { recursive: true });
  writeFileSync(join(projectDir, 'src', 'app.js'), '// see ADR-12\nmodule.exports = {};\n', 'utf8');

  const handlers = [];
  const { default: postEditQuality } = await import(ADAPTER_URL);
  postEditQuality({
    on(eventName, handler) {
      if (eventName === 'tool_result') handlers.push(handler);
    },
  });
  assert.equal(handlers.length, 1, 'the adapter must register one tool_result handler');

  return handlers[0](
    {
      toolName,
      isError,
      input: { path: 'src/app.js' },
      content: [{ type: 'text', text: 'tool output' }],
    },
    { cwd: projectDir },
  );
}

for (const toolName of ['edit', 'write', 'edit_lines']) {
  test(`${toolName} result carries the quality finding`, async (t) => {
    const result = await runAdapter(t, toolName);

    assert.equal(result?.content[0].text, 'tool output', 'the tool output must stay first');
    assert.match(result.content[1].text, /^\[comment-hygiene\]/);
    assert.match(result.content[1].text, /\[ADR reference\]/);
  });
}

test('refused edit_lines result stays as it is', async (t) => {
  assert.equal(await runAdapter(t, 'edit_lines', true), undefined);
});

test('read result is not an edit event', async (t) => {
  assert.equal(await runAdapter(t, 'read'), undefined);
});
