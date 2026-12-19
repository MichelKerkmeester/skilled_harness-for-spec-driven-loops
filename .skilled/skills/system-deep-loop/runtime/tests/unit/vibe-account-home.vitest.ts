// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Native Sign-In Unit Tests
// ───────────────────────────────────────────────────────────────────

import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const {
  VIBE_SIGN_IN_ENV,
  copyBackIfNewer,
  nativeVibeEnv,
  resolveVibeNativeHome,
  seedVibeHome,
} = requireCjs('../../scripts/lib/vibe-account-home.cjs');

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

function writeAuth(home: string): string {
  const body = JSON.stringify({ version: 1, mechanism: 'oidc', source: 'explicit', ignore_shell_api_key: true });
  writeFileSync(join(home, 'auth_mechanism.json'), body);
  return body;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('resolveVibeNativeHome', () => {
  it('defaults to ~/.vibe and honours the one test override', () => {
    expect(resolveVibeNativeHome({ HOME: '/home/operator' })).toBe('/home/operator/.vibe');
    expect(resolveVibeNativeHome({ HOME: '/home/operator', VIBE_NATIVE_HOME: '/tmp/native-vibe' }))
      .toBe('/tmp/native-vibe');
    expect(resolveVibeNativeHome({ HOME: '/home/operator', VIBE_NATIVE_HOME: '' }))
      .toBe('/home/operator/.vibe');
  });
});

describe('seedVibeHome', () => {
  it('copies both native sign-in files into the run home at mode 0600', () => {
    const nativeHome = makeHome('native');
    const runHome = makeHome('run');
    const token = writeToken(nativeHome, 1000, 'native');
    const auth = writeAuth(nativeHome);

    seedVibeHome(nativeHome, runHome);

    expect(readFileSync(join(runHome, 'oidc_tokens.json'), 'utf8')).toBe(token);
    expect(readFileSync(join(runHome, 'auth_mechanism.json'), 'utf8')).toBe(auth);
    expect(statSync(join(runHome, 'oidc_tokens.json')).mode & 0o777).toBe(0o600);
    expect(statSync(join(runHome, 'auth_mechanism.json')).mode & 0o777).toBe(0o600);
  });

  it('fails with the sign-in command when the native home holds no sign-in', () => {
    const nativeHome = makeHome('empty-native');
    const runHome = makeHome('run');
    expect(() => seedVibeHome(nativeHome, runHome))
      .toThrow(/sign in with: VIBE_TOKEN_STORE=file vibe --setup/);
  });
});

describe('copyBackIfNewer', () => {
  it('copies a newer run token to the native home and refuses an older one', () => {
    const nativeHome = makeHome('native');
    const runHome = makeHome('run');
    const nativeBody = writeToken(nativeHome, 100, 'native');
    const newerBody = writeToken(runHome, 200, 'newer');

    expect(copyBackIfNewer(runHome, nativeHome)).toBe(true);
    expect(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).toBe(newerBody);

    writeToken(runHome, 150, 'older');
    expect(copyBackIfNewer(runHome, nativeHome)).toBe(false);
    expect(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).toBe(newerBody);
    expect(newerBody).not.toBe(nativeBody);
  });

  it('throws when the lock is held by a live process and leaves the native token unchanged', () => {
    const nativeHome = makeHome('native');
    const runHome = makeHome('run');
    const nativeBody = writeToken(nativeHome, 100, 'native');
    writeToken(runHome, 200, 'newer');
    const previousWait = process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS;
    process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS = '50';
    try {
      writeFileSync(
        join(nativeHome, '.copy-back.lock'),
        JSON.stringify({ pid: process.pid, ts: Date.now(), nonce: 'x' }),
      );
      expect(() => copyBackIfNewer(runHome, nativeHome)).toThrow();
      expect(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).toBe(nativeBody);
    } finally {
      if (previousWait === undefined) delete process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS;
      else process.env.DEEP_LOOP_WRITER_LOCK_MAX_WAIT_MS = previousWait;
    }
  });

  it('throws when the native home was removed instead of recreating it', () => {
    const nativeHome = makeHome('native');
    const runHome = makeHome('run');
    writeToken(runHome, 200, 'run');
    rmSync(nativeHome, { recursive: true, force: true });
    expect(() => copyBackIfNewer(runHome, nativeHome)).toThrow(/no longer exists/);
    expect(existsSync(nativeHome)).toBe(false);
  });

  it('removes the lock file after a successful copy', () => {
    const nativeHome = makeHome('native');
    const runHome = makeHome('run');
    writeToken(nativeHome, 100, 'native');
    writeToken(runHome, 200, 'newer');

    expect(copyBackIfNewer(runHome, nativeHome)).toBe(true);
    expect(existsSync(join(nativeHome, '.copy-back.lock'))).toBe(false);
  });
});

describe('nativeVibeEnv', () => {
  it('gives the file-store env, points VIBE_HOME at the run home and drops MISTRAL_API_KEY', () => {
    const next = nativeVibeEnv({ PATH: '/usr/bin', MISTRAL_API_KEY: 'shell-key', VIBE_HOME: '/old' }, '/run/home');
    expect(next).toMatchObject({
      PATH: '/usr/bin',
      ...VIBE_SIGN_IN_ENV,
      VIBE_HOME: '/run/home',
    });
    expect(next).not.toHaveProperty('MISTRAL_API_KEY');
  });
});
