// ───────────────────────────────────────────────────────────────────
// MODULE: Generate Context Board Refresh
// ───────────────────────────────────────────────────────────────────

// TEST: Generate Context Board Refresh
// Verifies the board rebuild after a full-auto save:
// a stored yes gets its page, and every other packet is left as it was.
import * as fsSync from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { refreshBoardAfterSave } from '../continuity/generate-context';

const tempRoots: string[] = [];

function makeTempPacket(withBoardJson?: string): string {
  const root = fsSync.mkdtempSync(path.join(os.tmpdir(), 'generate-context-board-refresh-'));
  tempRoots.push(root);
  const packetDir = path.join(root, 'specs', 'demo', '001-first');
  fsSync.mkdirSync(packetDir, { recursive: true });
  fsSync.writeFileSync(path.join(packetDir, 'spec.md'), '# Fixture packet\n', 'utf8');
  if (withBoardJson !== undefined) {
    fsSync.writeFileSync(path.join(packetDir, 'board.json'), withBoardJson, 'utf8');
  }
  return packetDir;
}

describe('generate-context board refresh after save', () => {
  afterEach(() => {
    delete process.env.LOOP_BOARD_TIMEOUT_MS;
    for (const tempRoot of tempRoots.splice(0)) {
      fsSync.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  const pages = (packetDir: string): string[] =>
    fsSync.readdirSync(path.resolve(packetDir, '../..')).filter((name) => name.endsWith('.html'));

  it('builds the page of a packet with a stored yes', () => {
    const packetDir = makeTempPacket(JSON.stringify({ answer: 'local' }));
    refreshBoardAfterSave(packetDir);
    expect(pages(packetDir)).toHaveLength(1);
  });

  it.each([undefined, JSON.stringify({ answer: 'none' }), '{"answer":"local"'])(
    'writes nothing for the stored answer %s',
    (answer) => {
      const packetDir = makeTempPacket(answer);
      const before = fsSync.readdirSync(packetDir);
      refreshBoardAfterSave(packetDir);
      expect(pages(packetDir)).toHaveLength(0);
      expect(fsSync.readdirSync(packetDir)).toEqual(before);
    },
  );

  it('ends a build that reaches the time limit', () => {
    process.env.LOOP_BOARD_TIMEOUT_MS = '1';
    const packetDir = makeTempPacket(JSON.stringify({ answer: 'local' }));
    refreshBoardAfterSave(packetDir);
    expect(pages(packetDir)).toHaveLength(0);
  });
});
