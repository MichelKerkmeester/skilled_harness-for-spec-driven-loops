// ───────────────────────────────────────────────────────────────────
// MODULE: Compaction Adapters
// ───────────────────────────────────────────────────────────────────
// The Pi post-compaction recovery includes the summary, active spec folder,
// packet purpose and recovery pointer. It does not print a history lookup offer.

import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import sessionCompactContext from '../hooks/pi/session-compact-context.js';

const WORKSPACE = mkdtempSync(join(tmpdir(), 'compaction-adapters-'));
afterAll(() => rmSync(WORKSPACE, { recursive: true, force: true }));

const sessions = new Set<string>();
const folders = new Set<string>();

function uniqueSession(label: string): string {
  const sessionId = `${label}-${process.pid}-${sessions.size}`;
  sessions.add(sessionId);
  return sessionId;
}

/** The Pi adapter reads this state file, keyed by cwd and session id. */
function statePathFor(cwd: string, sessionId: string): string {
  const projectHash = createHash('sha256').update(cwd).digest('hex').slice(0, 12);
  const sessionHash = createHash('sha256').update(sessionId).digest('hex').slice(0, 16);
  return join(tmpdir(), 'speckit-claude-hooks', projectHash, `${sessionHash}.json`);
}

function recordLastSpecFolder(sessionId: string, specFolder: string, cwd = WORKSPACE): void {
  const statePath = statePathFor(cwd, sessionId);
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify({ lastSpecFolder: specFolder }));
  sessions.add(sessionId);
}

afterEach(() => {
  for (const sessionId of sessions) rmSync(statePathFor(WORKSPACE, sessionId), { force: true });
  sessions.clear();
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
  folders.clear();
});

describe('Pi post-compaction context', () => {
  function createPi() {
    const handlers = new Map<string, (event: unknown, ctx: unknown) => Promise<void>>();
    const messages: Array<{ content?: string }> = [];
    const pi = {
      on(event: string, handler: (event: unknown, ctx: unknown) => Promise<void>) {
        handlers.set(event, handler);
      },
      sendMessage(message: { content?: string }) {
        messages.push(message);
      },
    };
    return { pi, handlers, messages };
  }

  it('keeps the summary and the spec folder in the message', async () => {
    const sessionId = uniqueSession('pi-summary');
    recordLastSpecFolder(sessionId, 'specs/demo/001-demo');
    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'Pi summary' } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages).toHaveLength(1);
    expect(messages[0].content).toContain('## Post-Compaction Summary\nPi summary');
    expect(messages[0].content).toContain('## Active Spec Folder\nspecs/demo/001-demo');
    expect(messages[0].content).toContain('/speckit:resume');
  });

  it('names the packet purpose of the last active spec folder', async () => {
    const sessionId = uniqueSession('pi-purpose');
    const packetDir = mkdtempSync(join(WORKSPACE, 'pi-purpose-'));
    folders.add(packetDir);
    writeFileSync(
      join(packetDir, 'spec.md'),
      '### Problem Statement\nThe reason gets lost.\n\n### Purpose\nKeep the reason for the work in view.\n',
    );
    // Pi reads the state file keyed by the cwd it is handed, not by process.cwd().
    recordLastSpecFolder(sessionId, relative(WORKSPACE, packetDir));

    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'Pi summary' } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages).toHaveLength(1);
    expect(messages[0].content).toContain(
      '## Packet Purpose\nPurpose: Keep the reason for the work in view.\nProblem: The reason gets lost.',
    );
    expect(messages[0].content).toContain(`## Active Spec Folder\n${relative(WORKSPACE, packetDir)}`);
  });

  it('walks up from a packet subfolder to the packet purpose', async () => {
    const sessionId = uniqueSession('pi-purpose-walkup');
    const packetDir = mkdtempSync(join(WORKSPACE, 'pi-purpose-walkup-'));
    folders.add(packetDir);
    writeFileSync(join(packetDir, 'spec.md'), '### Purpose\nShow the packet purpose from a subfolder.\n');
    recordLastSpecFolder(sessionId, join(relative(WORKSPACE, packetDir), 'scratch'));

    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'Pi summary' } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages[0].content).toContain('## Packet Purpose\nPurpose: Show the packet purpose from a subfolder.');
  });

  it('adds no packet purpose for a last spec folder outside the workspace', async () => {
    const sessionId = uniqueSession('pi-purpose-outside');
    const outsideDir = mkdtempSync(join(tmpdir(), 'compaction-outside-'));
    folders.add(outsideDir);
    writeFileSync(join(outsideDir, 'spec.md'), '### Purpose\nA purpose from outside the workspace.\n');
    recordLastSpecFolder(sessionId, outsideDir);

    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'Pi summary' } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages).toHaveLength(1);
    expect(messages[0].content).not.toContain('## Packet Purpose');
    expect(messages[0].content).toContain(`## Active Spec Folder\n${outsideDir}`);
  });

  it('keeps the recovery pointer whole when a long summary fills the budget', async () => {
    const sessionId = uniqueSession('pi-long');
    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'x'.repeat(5_000) } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages).toHaveLength(1);
    const content = messages[0].content as string;
    expect(Buffer.byteLength(content, 'utf8')).toBeLessThanOrEqual(4_096);
    expect(content.startsWith('## Post-Compaction Summary')).toBe(true);
    expect(content).toContain('## Recovery');
    expect(content).toContain('Run `/speckit:resume` against the active packet to recover session state.');
  });

  it('emits no history lookup section', async () => {
    const sessionId = uniqueSession('pi-no-lookup');
    const { pi, handlers, messages } = createPi();
    sessionCompactContext(pi as never);
    await handlers.get('session_compact')!(
      { compactionEntry: { summary: 'Pi summary' } },
      { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
    );

    expect(messages[0].content).not.toContain('History Lookup');
  });

  describe('with a handoff note', () => {
    let repoRoot: string;
    let previousRepoRoot: string | undefined;
    let previousSwitch: string | undefined;

    beforeEach(() => {
      repoRoot = mkdtempSync(join(tmpdir(), 'pi-handoff-note-'));
      previousRepoRoot = process.env.SESSION_HANDOVER_REPO_ROOT;
      process.env.SESSION_HANDOVER_REPO_ROOT = repoRoot;
      // The hand-over is off on Pi until this switch turns it on.
      previousSwitch = process.env.SYSTEM_SESSION_HANDOVER_ENABLED;
      process.env.SYSTEM_SESSION_HANDOVER_ENABLED = '1';
    });

    afterEach(() => {
      if (previousRepoRoot === undefined) delete process.env.SESSION_HANDOVER_REPO_ROOT;
      else process.env.SESSION_HANDOVER_REPO_ROOT = previousRepoRoot;
      if (previousSwitch === undefined) delete process.env.SYSTEM_SESSION_HANDOVER_ENABLED;
      else process.env.SYSTEM_SESSION_HANDOVER_ENABLED = previousSwitch;
      rmSync(repoRoot, { recursive: true, force: true });
    });

    function writeHandoffNote(sessionId: string, specFolder: string): void {
      const directory = join(repoRoot, '.skilled', 'skills', '.state', 'session-handover', 'handoffs');
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, `20261017T000000Z-${sessionId}.md`), [
        '---',
        'status: open',
        `session_id: ${sessionId}`,
        `spec_folder: ${specFolder}`,
        '---',
        '',
      ].join('\n'));
    }

    it('drops the recovery pointer when the handoff note gives the resume line', async () => {
      const sessionId = uniqueSession('pi-handoff-note');
      writeHandoffNote(sessionId, 'specs/demo/001-demo');
      const { pi, handlers, messages } = createPi();
      sessionCompactContext(pi as never);
      await handlers.get('session_compact')!(
        { compactionEntry: { summary: 'Pi summary' } },
        { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
      );

      expect(messages).toHaveLength(1);
      expect(messages[0].content).toContain('## Post-Compaction Summary\nPi summary');
      expect(messages[0].content).not.toContain('/speckit:resume');
    });

    it('keeps the recovery pointer when the hand-over is switched off', async () => {
      process.env.SYSTEM_SESSION_HANDOVER_ENABLED = '0';
      const sessionId = uniqueSession('pi-handoff-off');
      writeHandoffNote(sessionId, 'specs/demo/001-demo');
      const { pi, handlers, messages } = createPi();
      sessionCompactContext(pi as never);
      await handlers.get('session_compact')!(
        { compactionEntry: { summary: 'Pi summary' } },
        { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
      );

      expect(messages[0].content).toContain('## Recovery');
    });

    it('keeps the recovery pointer when the session has no handoff note', async () => {
      const sessionId = uniqueSession('pi-handoff-none');
      const { pi, handlers, messages } = createPi();
      sessionCompactContext(pi as never);
      await handlers.get('session_compact')!(
        { compactionEntry: { summary: 'Pi summary' } },
        { cwd: WORKSPACE, sessionManager: { getSessionId: () => sessionId } },
      );

      expect(messages).toHaveLength(1);
      expect(messages[0].content).toContain('## Recovery');
      expect(messages[0].content).toContain(
        'Run `/speckit:resume` against the active packet to recover session state.',
      );
    });
  });
});
