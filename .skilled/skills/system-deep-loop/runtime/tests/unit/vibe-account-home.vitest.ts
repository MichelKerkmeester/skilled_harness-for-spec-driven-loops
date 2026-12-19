// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Account Home Unit Tests
// ───────────────────────────────────────────────────────────────────

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const { copyBackIfNewer } = requireCjs('../../scripts/lib/vibe-account-home.cjs');

const TOKEN_ENTRY = 'cli-oidc:v1:tokens';
const tempDirs: string[] = [];

function makeHome(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), `vibe-account-home-${name}-`));
  tempDirs.push(dir);
  return dir;
}

function writeToken(home: string, expiresAt: number, marker: string): string {
  const body = JSON.stringify({
    entries: { [TOKEN_ENTRY]: JSON.stringify({ expires_at: expiresAt, marker }) },
  });
  writeFileSync(join(home, 'oidc_tokens.json'), body);
  return body;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('copyBackIfNewer', () => {
  it('copies a newer run token and refuses an older one', () => {
    const poolHome = makeHome('pool');
    const runHome = makeHome('run');
    const poolBody = writeToken(poolHome, 100, 'pool');
    const newerBody = writeToken(runHome, 200, 'newer');

    expect(copyBackIfNewer(runHome, poolHome)).toBe(true);
    expect(readFileSync(join(poolHome, 'oidc_tokens.json'), 'utf8')).toBe(newerBody);

    writeToken(runHome, 150, 'older');
    expect(copyBackIfNewer(runHome, poolHome)).toBe(false);
    expect(readFileSync(join(poolHome, 'oidc_tokens.json'), 'utf8')).toBe(newerBody);
    expect(newerBody).not.toBe(poolBody);
  });

  it('throws when the lock is held by a live process and leaves the pool token unchanged', () => {
    const poolHome = makeHome('pool');
    const runHome = makeHome('run');
    const poolBody = writeToken(poolHome, 100, 'pool');
    writeToken(runHome, 200, 'newer');
    const previousWait = process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS;
    process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS = '50';
    try {
      writeFileSync(
        join(poolHome, '.copy-back.lock'),
        JSON.stringify({ pid: process.pid, ts: Date.now(), nonce: 'x' }),
      );
      expect(() => copyBackIfNewer(runHome, poolHome)).toThrow();
      expect(readFileSync(join(poolHome, 'oidc_tokens.json'), 'utf8')).toBe(poolBody);
    } finally {
      if (previousWait === undefined) delete process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS;
      else process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS = previousWait;
    }
  });

  it('throws when the pool home was removed instead of recreating it', () => {
    const poolHome = makeHome('pool');
    const runHome = makeHome('run');
    writeToken(runHome, 200, 'run');
    rmSync(poolHome, { recursive: true, force: true });
    expect(() => copyBackIfNewer(runHome, poolHome)).toThrow(/no longer exists/);
    expect(existsSync(poolHome)).toBe(false);
  });

  it('removes the lock file after a successful copy', () => {
    const poolHome = makeHome('pool');
    const runHome = makeHome('run');
    writeToken(poolHome, 100, 'pool');
    writeToken(runHome, 200, 'newer');

    expect(copyBackIfNewer(runHome, poolHome)).toBe(true);
    expect(existsSync(join(poolHome, '.copy-back.lock'))).toBe(false);
  });
});
