// ───────────────────────────────────────────────────────────────────
// MODULE: Session Reader Fixtures
// ───────────────────────────────────────────────────────────────────
// Each builder writes one runtime store in a temp root and returns the options
// its reader needs. The shapes follow the live store contracts the decision
// capture sweeps already parse, trimmed to the entries a history read needs.

import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { piProjectDirectory } from '../../session-readers/pi.mjs';
import { writeJson, writeJsonl } from './helpers.mjs';

export const SESSION = 'aaaaaaaa-1111-4111-8111-111111111111';
export const DECOY = 'bbbbbbbb-2222-4222-8222-222222222222';
export const NOW = '2026-11-07T12:00:00.000Z';
export const T0 = Date.parse(NOW);

function iso(offset) {
  return new Date(T0 + offset).toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. CLAUDE
// ─────────────────────────────────────────────────────────────────────────────

export function claudeSession({ root, sessionId = SESSION, headerId = sessionId, fileName, subagents = false, resultText = null } = {}) {
  const claudeRoot = join(root, 'claude', 'projects');
  const filePath = subagents
    ? join(claudeRoot, sessionId, 'subagents', 'agent-1.jsonl')
    : join(claudeRoot, sessionId, fileName ?? `${sessionId}.jsonl`);

  writeJsonl(filePath, [
    { type: 'user', uuid: 'claude-u1', sessionId: headerId, timestamp: iso(0), message: { role: 'user', content: [{ type: 'text', text: 'Read the file.' }] } },
    {
      type: 'assistant',
      uuid: 'claude-a1',
      sessionId: headerId,
      timestamp: iso(1000),
      message: {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Reading it now.' },
          { type: 'tool_use', id: 'claude-call-1', name: 'Read', input: { path: 'file.txt' } },
        ],
      },
    },
    {
      type: 'user',
      uuid: 'claude-u2',
      sessionId: headerId,
      timestamp: iso(2000),
      toolUseResult: { content: 'file contents' },
      message: {
        role: 'user',
        content: [
          ...(resultText ? [{ type: 'text', text: resultText }] : []),
          { type: 'tool_result', tool_use_id: 'claude-call-1', content: 'file contents' },
        ],
      },
    },
    {
      type: 'assistant',
      uuid: 'claude-a2',
      sessionId: headerId,
      timestamp: iso(3000),
      message: { role: 'assistant', content: [{ type: 'text', text: 'The file holds one line.' }] },
    },
  ]);

  return { root: claudeRoot, filePath, options: { claudeRoot, transcriptPath: filePath } };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. CODEX
// ─────────────────────────────────────────────────────────────────────────────

export function codexSession({ root, sessionId = SESSION, headerId = sessionId, fileName, projectDir = '/fixture/project' } = {}) {
  const codexRoot = join(root, 'codex', 'sessions');
  const filePath = join(codexRoot, '2026', '11', '07', fileName ?? `rollout-2026-11-07T12-00-00-${sessionId}.jsonl`);

  writeJsonl(filePath, [
    { timestamp: iso(0), type: 'session_meta', payload: { id: headerId, session_id: headerId, cwd: projectDir } },
    {
      timestamp: iso(1000),
      type: 'response_item',
      payload: { type: 'message', id: 'codex-u1', role: 'user', content: [{ type: 'input_text', text: 'Read the file.' }] },
    },
    {
      timestamp: iso(2000),
      type: 'response_item',
      payload: { type: 'function_call', call_id: 'codex-call-1', name: 'shell', arguments: '{"command":"cat file.txt"}' },
    },
    {
      timestamp: iso(3000),
      type: 'response_item',
      payload: { type: 'function_call_output', call_id: 'codex-call-1', output: 'file contents' },
    },
    {
      timestamp: iso(4000),
      type: 'response_item',
      payload: { type: 'message', id: 'codex-a1', role: 'assistant', content: [{ type: 'output_text', text: 'The file holds one line.' }] },
    },
  ]);

  return { root: codexRoot, filePath, options: { codexRoot, transcriptPath: filePath } };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PI
// ─────────────────────────────────────────────────────────────────────────────

export function piSession({ root, projectDir, sessionId = SESSION, headerId = sessionId, headerCwd = projectDir, fileNameId = sessionId, createdAt = T0 } = {}) {
  const piRoot = join(root, 'pi', 'sessions');
  const filePath = join(piRoot, piProjectDirectory(projectDir), `${createdAt}_${fileNameId}.jsonl`);

  writeJsonl(filePath, [
    { type: 'session', version: 3, id: headerId, timestamp: iso(0), cwd: headerCwd },
    {
      type: 'message',
      id: 'pi-u1',
      timestamp: iso(1000),
      message: { role: 'user', content: [{ type: 'text', text: 'Read the file.' }] },
    },
    {
      type: 'message',
      id: 'pi-a1',
      timestamp: iso(2000),
      message: {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Reading it now.' },
          { type: 'toolCall', id: 'pi-call-1', name: 'read', arguments: { path: 'file.txt' } },
        ],
      },
    },
    {
      type: 'message',
      id: 'pi-r1',
      timestamp: iso(3000),
      message: { role: 'toolResult', toolCallId: 'pi-call-1', isError: false, content: [{ type: 'text', text: 'file contents' }] },
    },
    {
      type: 'message',
      id: 'pi-a2',
      timestamp: iso(4000),
      message: { role: 'assistant', content: [{ type: 'text', text: 'The file holds one line.' }] },
    },
  ]);

  return { root: piRoot, filePath, options: { piRoot, projectDir } };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. OPENCODE
// ─────────────────────────────────────────────────────────────────────────────

export function opencodeSession({ root, projectDir = '/fixture/project', sessionId = SESSION, withSession = true } = {}) {
  const opencodeRoot = join(root, 'opencode');
  const dbPath = join(opencodeRoot, 'opencode.db');
  mkdirSync(opencodeRoot, { recursive: true });

  const database = new DatabaseSync(dbPath);
  try {
    database.exec('CREATE TABLE session_v2 (id TEXT, directory TEXT, time_updated INTEGER)');
    database.exec('CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INTEGER, data TEXT)');

    if (withSession) {
      database
        .prepare('INSERT INTO session_v2 (id, directory, time_updated) VALUES (?, ?, ?)')
        .run(sessionId, projectDir, T0 + 5000);
    }

    database
      .prepare('INSERT INTO session_message (id, session_id, type, seq, data) VALUES (?, ?, ?, ?, ?)')
      .run('oc-u1', sessionId, 'user', 1, JSON.stringify({ text: 'Read the file.', time: { created: T0 + 1000 } }));

    database
      .prepare('INSERT INTO session_message (id, session_id, type, seq, data) VALUES (?, ?, ?, ?, ?)')
      .run('oc-a1', sessionId, 'assistant', 2, JSON.stringify({
        time: { created: T0 + 2000 },
        content: [{ type: 'text', text: 'The file holds one line.' }],
      }));
  } finally {
    database.close();
  }

  return { root: opencodeRoot, dbPath, options: { opencodeRoot, dbPath } };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. PRESENT STORES
// ─────────────────────────────────────────────────────────────────────────────

export function presentStores({ root, projectDir }) {
  const claude = claudeSession({ root });
  const codex = codexSession({ root });
  const pi = piSession({ root, projectDir });
  const opencode = opencodeSession({ root, projectDir });

  return {
    claude,
    codex,
    pi,
    opencode,
    storePaths: [claude.filePath, codex.filePath, pi.filePath, opencode.dbPath],
  };
}
