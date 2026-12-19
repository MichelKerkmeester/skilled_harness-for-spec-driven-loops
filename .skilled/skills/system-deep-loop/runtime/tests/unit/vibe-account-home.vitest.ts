// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Shared Sign-In Unit Tests
// ───────────────────────────────────────────────────────────────────

import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const vibeAccountHome = requireCjs('../../scripts/lib/vibe-account-home.cjs') as {
  VIBE_KEYCHAIN_SERVICE: string;
  VIBE_SIGN_IN_HINT: string;
  VIBE_TOKEN_ENV_KEYS: readonly string[];
  assertVibeKeychainSignIn: (env?: Record<string, string>) => void;
  nativeVibeEnv: (env: Record<string, string>, runHome: string) => Record<string, string>;
  resolveVibeOperatorHome: (env?: Record<string, string>) => string;
  vibeExportErrorText: (record: Record<string, unknown> | null) => string;
  vibeKeychainSignInPresent: (env?: Record<string, string>) => boolean;
};
const {
  VIBE_KEYCHAIN_SERVICE,
  VIBE_TOKEN_ENV_KEYS,
  assertVibeKeychainSignIn,
  nativeVibeEnv,
  resolveVibeOperatorHome,
  vibeExportErrorText,
  vibeKeychainSignInPresent,
} = vibeAccountHome;

const tempDirs: string[] = [];

function makeTempDir(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), `vibe-account-home-${name}-`));
  tempDirs.push(dir);
  return dir;
}

function writeSecurityStub(dir: string, exitCode: number, logPath?: string): void {
  const file = join(dir, 'security');
  const lines = [
    '#!/bin/sh',
    ...(logPath ? [`printf '%s\\n' "$*" >> ${JSON.stringify(logPath)}`] : []),
    "printf 'SECRET-DO-NOT-PRINT\\n'",
    `exit ${exitCode}`,
    '',
  ];
  writeFileSync(file, lines.join('\n'), { mode: 0o755 });
  chmodSync(file, 0o755);
}

function envWithSecurity(binDir: string): Record<string, string> {
  return {
    PATH: `${binDir}:${process.env.PATH ?? ''}`,
    HOME: makeTempDir('home'),
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('resolveVibeOperatorHome', () => {
  it('defaults to ~/.vibe from HOME', () => {
    expect(resolveVibeOperatorHome({ HOME: '/home/operator' })).toBe('/home/operator/.vibe');
  });
});

describe('vibeKeychainSignInPresent', () => {
  it('queries the Vibe keychain service without reading or printing the secret', () => {
    const binDir = makeTempDir('security-ok');
    const logDir = makeTempDir('security-log');
    const logPath = join(logDir, 'calls.log');
    writeSecurityStub(binDir, 0, logPath);

    expect(vibeKeychainSignInPresent(envWithSecurity(binDir))).toBe(true);
    expect(readFileSync(logPath, 'utf8').trim()).toBe(`find-generic-password -s ${VIBE_KEYCHAIN_SERVICE}`);
    expect(VIBE_KEYCHAIN_SERVICE).toBe('ai.mistral.vibe.oidc');
    expect(readFileSync(logPath, 'utf8')).not.toContain('-w');
  });

  it('is false when the keychain entry is missing', () => {
    const binDir = makeTempDir('security-missing');
    writeSecurityStub(binDir, 44);
    expect(vibeKeychainSignInPresent(envWithSecurity(binDir))).toBe(false);
  });

  it('is false when the security tool is absent', () => {
    const emptyBin = makeTempDir('security-absent');
    expect(vibeKeychainSignInPresent({ PATH: emptyBin, HOME: makeTempDir('home') })).toBe(false);
  });
});

describe('assertVibeKeychainSignIn', () => {
  it('fails with the sign-in command when the keychain holds no sign-in', () => {
    const binDir = makeTempDir('security-missing');
    writeSecurityStub(binDir, 44);
    expect(() => assertVibeKeychainSignIn(envWithSecurity(binDir)))
      .toThrow(/sign in with vibe --setup$/);
  });

  it('passes when the keychain holds the sign-in entry', () => {
    const binDir = makeTempDir('security-ok');
    writeSecurityStub(binDir, 0);
    expect(() => assertVibeKeychainSignIn(envWithSecurity(binDir))).not.toThrow();
  });
});

describe('nativeVibeEnv', () => {
  it('sets only VIBE_HOME, strips every token-store switch and drops MISTRAL_API_KEY', () => {
    const next = nativeVibeEnv({
      PATH: '/usr/bin',
      MISTRAL_API_KEY: 'shell-key',
      VIBE_HOME: '/old',
      VIBE_TOKEN_STORE: 'file',
      VIBE_TEST_DISABLE_KEYRING: '1',
      VIBE_CLI_OIDC_ENABLED: '1',
    }, '/run/home');
    expect(next).toEqual({ PATH: '/usr/bin', VIBE_HOME: '/run/home' });
    expect(VIBE_TOKEN_ENV_KEYS).toEqual([
      'VIBE_TOKEN_STORE',
      'VIBE_TEST_DISABLE_KEYRING',
      'VIBE_CLI_OIDC_ENABLED',
    ]);
  });

  it('offers no seed or copy-back helpers', () => {
    expect(vibeAccountHome).not.toHaveProperty('seedVibeHome');
    expect(vibeAccountHome).not.toHaveProperty('copyBackIfNewer');
    expect(vibeAccountHome).not.toHaveProperty('clearVibeSignIn');
    expect(vibeAccountHome).not.toHaveProperty('VIBE_SIGN_IN_ENV');
  });
});

describe('vibeExportErrorText', () => {
  it('names a spent-account code as a usage limit and keeps a plain error message', () => {
    expect(vibeExportErrorText({ error: { code: 'usage_limit', message: 'no credit left' } }))
      .toMatch(/usage limit reached/);
    expect(vibeExportErrorText({ error: { code: 'backend_error', message: 'Status 500' } }))
      .toBe('Status 500');
    expect(vibeExportErrorText(null)).toBe('');
  });
});
