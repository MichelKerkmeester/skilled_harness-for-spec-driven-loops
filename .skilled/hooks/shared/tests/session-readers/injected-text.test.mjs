// ───────────────────────────────────────────────────────────────────
// MODULE: Injected User Text Tests
// ───────────────────────────────────────────────────────────────────
// Every runtime injects harness context alongside operator prompts. A reader
// may drop that injected content, but only where the store or a known tag says
// it is injected; operator text that merely opens with '<' must survive.

import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { loadSession, readSession } from '../../session-readers/index.mjs';
import {
  codexSession,
  NOW,
  opencodeSession,
  piSession,
  SESSION,
  T0,
} from './fixtures.mjs';
import { withTempAsync } from './helpers.mjs';

// The head of a live advisor brief, used as the text a harness injects into a
// session through an entry that is not a turn.
const BRIEF = 'Advisor: live; use sk-doc → /create:readme (start) 0.82/0.12 pass.';

function appendJsonLines(filePath, rows) {
  appendFileSync(filePath, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
}

test('Codex keeps operator text that opens with a tag and drops only injected context', async () => {
  await withTempAsync('codex-injected-text', async (root) => {
    const fixture = codexSession({ root });
    appendJsonLines(fixture.filePath, [
      {
        timestamp: NOW,
        type: 'response_item',
        payload: {
          type: 'message',
          id: 'codex-environment',
          role: 'user',
          content: [{ type: 'input_text', text: '<environment_context>\n<cwd>/workspace</cwd>\n</environment_context>' }],
        },
      },
      {
        timestamp: NOW,
        type: 'response_item',
        payload: {
          type: 'message',
          id: 'codex-instructions',
          role: 'user',
          content: [{ type: 'input_text', text: '<user_instructions>Attached instructions.</user_instructions>' }],
        },
      },
      {
        timestamp: NOW,
        type: 'response_item',
        payload: {
          type: 'message',
          id: 'codex-instruction-file',
          role: 'user',
          content: [
            { type: 'input_text', text: '# AGENTS.md instructions for /workspace\n\n<INSTRUCTIONS>\nProject rules.\n</INSTRUCTIONS>' },
            { type: 'input_text', text: '<environment_context>\n<cwd>/workspace</cwd>\n</environment_context>' },
          ],
        },
      },
      {
        timestamp: NOW,
        type: 'response_item',
        payload: {
          type: 'message',
          id: 'codex-permissions',
          role: 'user',
          content: [{ type: 'input_text', text: '<permissions instructions>Sandboxed.</permissions instructions>' }],
        },
      },
      {
        timestamp: NOW,
        type: 'response_item',
        payload: {
          type: 'message',
          id: 'codex-div',
          role: 'user',
          content: [{ type: 'input_text', text: '<div>hello</div>' }],
        },
      },
    ]);

    const result = await readSession({ runtime: 'codex', sessionId: SESSION, ...fixture.options });
    assert.equal(result.ok, true);
    const ids = result.items.map((item) => item.id);
    assert.equal(ids.includes('codex-environment'), false);
    assert.equal(ids.includes('codex-instructions'), false);
    assert.equal(ids.includes('codex-instruction-file'), false);
    assert.equal(ids.includes('codex-permissions'), false);
    assert.equal(result.items.find((item) => item.id === 'codex-div')?.content[0].text, '<div>hello</div>');
  });
});

test('Pi keeps operator text that opens with a tag and ignores custom messages', async () => {
  await withTempAsync('pi-injected-text', async (root) => {
    const projectDir = join(root, 'project');
    mkdirSync(projectDir, { recursive: true });
    const fixture = piSession({ root, projectDir });
    appendJsonLines(fixture.filePath, [
      {
        type: 'custom_message',
        customType: 'session-start-context',
        id: 'pi-context',
        timestamp: NOW,
        content: '<system-reminder>injected</system-reminder>',
      },
      {
        type: 'message',
        id: 'pi-div',
        timestamp: NOW,
        message: { role: 'user', content: [{ type: 'text', text: '<div>hello</div>' }] },
      },
    ]);

    const result = await readSession({ runtime: 'pi', sessionId: SESSION, ...fixture.options });
    assert.equal(result.ok, true);
    assert.equal(result.items.some((item) => item.id === 'pi-context'), false);
    assert.equal(result.items.find((item) => item.id === 'pi-div')?.content[0].text, '<div>hello</div>');
  });
});

test('loadSession carries the Pi custom message while readSession leaves it out', async () => {
  await withTempAsync('pi-load-session-injected', async (root) => {
    const projectDir = join(root, 'project');
    mkdirSync(projectDir, { recursive: true });
    const fixture = piSession({ root, projectDir });
    appendJsonLines(fixture.filePath, [
      {
        type: 'custom_message',
        customType: 'session-start-context',
        id: 'pi-context',
        timestamp: NOW,
        content: BRIEF,
      },
    ]);

    const loaded = await loadSession({ runtime: 'pi', sessionId: SESSION, ...fixture.options });
    assert.equal(loaded.ok, true);
    assert.deepEqual(loaded.injected, [{ source: 'session-start-context', text: BRIEF }]);

    const projected = await readSession({ runtime: 'pi', sessionId: SESSION, ...fixture.options });
    assert.equal(projected.ok, true);
    assert.equal(projected.items.some((item) => item.id === 'pi-context'), false);
  });
});

test('OpenCode keeps an operator row that opens with a tag and ignores synthetic rows', async () => {
  await withTempAsync('opencode-injected-text', async (root) => {
    const fixture = opencodeSession({ root });
    const database = new DatabaseSync(fixture.dbPath);
    try {
      const insert = database.prepare(
        'INSERT INTO session_message (id, session_id, type, seq, data) VALUES (?, ?, ?, ?, ?)',
      );
      insert.run(
        'oc-synthetic',
        SESSION,
        'synthetic',
        3,
        JSON.stringify({ text: '<system>injected</system>', time: { created: T0 + 3000 } }),
      );
      insert.run(
        'oc-div',
        SESSION,
        'user',
        4,
        JSON.stringify({ text: '<div>hello</div>', time: { created: T0 + 4000 } }),
      );
    } finally {
      database.close();
    }

    const result = await readSession({ runtime: 'opencode', sessionId: SESSION, ...fixture.options });
    assert.equal(result.ok, true);
    assert.equal(result.items.some((item) => item.id === 'oc-synthetic'), false);
    assert.equal(result.items.find((item) => item.id === 'oc-div')?.content[0].text, '<div>hello</div>');
  });
});

// A message the operator types while a turn is still running reaches the Claude log as a
// queued_command attachment rather than a user entry, so it comes back in `queued` and
// never in the projected items. Only a human origin with commandMode 'prompt' counts.
test('Claude reads a queued human message apart from the user entries', async () => {
  await withTempAsync('claude-queued-text', async (root) => {
    const projectsDir = join(root, 'projects');
    mkdirSync(projectsDir, { recursive: true });
    const filePath = join(projectsDir, `${SESSION}.jsonl`);
    appendJsonLines(filePath, [
      {
        type: 'user',
        uuid: 'claude-user-1',
        sessionId: SESSION,
        timestamp: NOW,
        message: { role: 'user', content: 'first turn' },
      },
      {
        type: 'attachment',
        uuid: 'claude-queued-list',
        sessionId: SESSION,
        timestamp: '2026-12-30T07:11:45.316Z',
        attachment: {
          type: 'queued_command',
          prompt: [{ type: 'text', text: 'Use ask q tool for decisions' }],
          commandMode: 'prompt',
          origin: { kind: 'human' },
          timestamp: '2026-12-30T07:11:42.856Z',
        },
      },
      {
        type: 'attachment',
        uuid: 'claude-queued-string',
        sessionId: SESSION,
        timestamp: '2026-12-30T07:12:45.316Z',
        attachment: {
          type: 'queued_command',
          prompt: 'Check the diff before committing',
          commandMode: 'prompt',
          origin: { kind: 'human' },
          timestamp: '2026-12-30T07:12:42.856Z',
        },
      },
      {
        type: 'attachment',
        uuid: 'claude-queued-peer',
        sessionId: SESSION,
        timestamp: '2026-12-30T07:13:45.316Z',
        attachment: {
          type: 'queued_command',
          prompt: 'a message from a peer session',
          commandMode: 'prompt',
          origin: { kind: 'peer' },
          timestamp: '2026-12-30T07:13:42.856Z',
        },
      },
      {
        type: 'attachment',
        uuid: 'claude-queued-task',
        sessionId: SESSION,
        timestamp: '2026-12-30T07:14:45.316Z',
        attachment: {
          type: 'queued_command',
          prompt: 'a background task finished',
          commandMode: 'task-notification',
          origin: { kind: 'human' },
          timestamp: '2026-12-30T07:14:42.856Z',
        },
      },
      {
        type: 'attachment',
        uuid: 'claude-queued-no-origin',
        sessionId: SESSION,
        timestamp: '2026-12-30T07:15:45.316Z',
        attachment: {
          type: 'queued_command',
          prompt: 'an entry with no origin at all',
          commandMode: 'prompt',
          timestamp: '2026-12-30T07:15:42.856Z',
        },
      },
    ]);

    const options = {
      runtime: 'claude',
      sessionId: SESSION,
      transcriptPath: filePath,
      claudeRoot: projectsDir,
    };
    const expected = [
      { timestamp: '2026-12-30T07:11:42.856Z', text: 'Use ask q tool for decisions' },
      { timestamp: '2026-12-30T07:12:42.856Z', text: 'Check the diff before committing' },
    ];

    const loaded = await loadSession(options);
    assert.equal(loaded.ok, true);
    assert.deepEqual(loaded.queued, expected);

    const projected = await readSession(options);
    assert.equal(projected.ok, true);
    assert.deepEqual(projected.queued, expected);
    const itemText = projected.items
      .flatMap((item) => (Array.isArray(item.content) ? item.content : []))
      .map((block) => (typeof block?.text === 'string' ? block.text : ''))
      .join('\n');
    assert.equal(itemText.includes('Use ask q tool for decisions'), false);
    assert.equal(itemText.includes('Check the diff before committing'), false);
  });
});
