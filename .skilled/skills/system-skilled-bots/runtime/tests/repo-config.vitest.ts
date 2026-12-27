// ───────────────────────────────────────────────────────────────────
// MODULE: Repository Config Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that `readRepoConfig` yields the defaults when
// `bots/config.json` is missing and reads a full file. They also prove that
// it names each bad value it rejects and reports an unreadable file as
// unreadable rather than as missing.

import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { DEFAULT_FATIGUE_THRESHOLD, readRepoConfig } from '../lib/repo-config.js';
import { FATIGUE_THRESHOLD } from '../lib/routine-state.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';

afterEach(cleanupTemp);

function reason(config: unknown): string | undefined {
  const root = tempDir();
  writeConfig(root, config);
  const result = readRepoConfig(root);
  return result.ok ? undefined : result.reason;
}

describe('readRepoConfig', () => {
  it('yields the defaults when bots/config.json is missing', () => {
    const result = readRepoConfig(tempDir());
    expect(result).toEqual({
      ok: true,
      value: {
        allowedExecutorKinds: null,
        stateRoot: null,
        defaultIsolation: null,
        identity: null,
        gitHookTrigger: false,
        needsYou: { expiryDays: 7 },
        retention: {
          indexRowsPerIdentity: 1000,
          runFoldersPerBot: 200,
          skippedSlotsPerSummary: 100,
          closedNeedsYouPerIdentity: 200,
          doneRequestsPerIdentity: 200,
          seenMarkerDays: null,
        },
        channels: { conversationDays: 30 },
        fatigueThreshold: 10,
        minFreeDiskGb: 5,
      },
    });
  });

  it('reads a full file', () => {
    const root = tempDir();
    const full = {
      allowedExecutorKinds: ['cli-opencode', 'native'],
      stateRoot: '/tmp/bots-state',
      defaultIsolation: 'worktree',
      identity: 'acme/tool',
      gitHookTrigger: true,
      needsYou: { expiryDays: 3 },
      retention: {
        indexRowsPerIdentity: 50,
        runFoldersPerBot: 20,
        skippedSlotsPerSummary: 10,
        closedNeedsYouPerIdentity: 5,
        doneRequestsPerIdentity: 5,
        seenMarkerDays: 30,
      },
      channels: { conversationDays: 14 },
      fatigueThreshold: 4,
    };
    writeConfig(root, full);
    expect(readRepoConfig(root)).toEqual({ ok: true, value: { ...full, minFreeDiskGb: 5 } });
  });

  it('reads gitHookTrigger as false when the key is absent', () => {
    const root = tempDir();
    writeConfig(root, { defaultIsolation: 'shared' });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.gitHookTrigger).toBe(false);
  });

  it('rejects each bad value by name', () => {
    expect(reason({ isolaton: 'worktree' })).toBe('unknown-key');
    expect(reason({ gitHookTrigger: 'yes' })).toBe('gitHookTrigger-invalid');
    expect(reason({ identity: 'not a slug' })).toBe('identity-invalid');
    expect(reason({ defaultIsolation: 'sometimes' })).toBe('defaultIsolation-invalid');
    expect(reason({ stateRoot: 'relative/path' })).toBe('stateRoot-invalid');
    expect(reason({ retention: { runFoldersPerBot: 0 } })).toBe('retention.runFoldersPerBot-invalid');
    expect(reason({ retention: { runFoldersPerBot: -1 } })).toBe('retention.runFoldersPerBot-invalid');
    expect(reason({ retention: { indexRowsPerIdentity: 1.5 } })).toBe('retention.indexRowsPerIdentity-invalid');
    expect(reason({ retention: { closedNeedsYouPerIdentity: '200' } })).toBe(
      'retention.closedNeedsYouPerIdentity-invalid',
    );
    expect(reason({ retention: { doneRequestsPerIdentity: 0 } })).toBe('retention.doneRequestsPerIdentity-invalid');
    expect(reason({ retention: { doneRequestsPerIdentity: '200' } })).toBe('retention.doneRequestsPerIdentity-invalid');
    expect(reason({ needsYou: { expiryDays: 0 } })).toBe('needsYou.expiryDays-invalid');
    expect(reason({ retention: { keepForever: 1 } })).toBe('unknown-key');
    expect(reason({ worktreeSharedPaths: 'node_modules' })).toBe('worktreeSharedPaths-invalid');
    expect(reason({ worktreeSharedPaths: [''] })).toBe('worktreeSharedPaths-invalid');
    expect(reason({ worktreeLeaveOut: 'specs/x' })).toBe('worktreeLeaveOut-invalid');
    expect(reason({ worktreeLeaveOut: [''] })).toBe('worktreeLeaveOut-invalid');
    expect(reason({ worktreeLeaveOut: ['/abs'] })).toBe('worktreeLeaveOut-invalid');
    expect(reason({ worktreeLeaveOut: ['a/../b'] })).toBe('worktreeLeaveOut-invalid');
  });

  it('reads a worktree leave-out list only when the file sets one', () => {
    const root = tempDir();
    writeConfig(root, { worktreeLeaveOut: ['specs/*/research/**'] });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.worktreeLeaveOut).toEqual(['specs/*/research/**']);
    writeConfig(root, {});
    const absent = readRepoConfig(root);
    expect(absent.ok && 'worktreeLeaveOut' in absent.value).toBe(false);
    writeConfig(root, { worktreeLeaveOut: [] });
    const empty = readRepoConfig(root);
    expect(empty.ok && empty.value.worktreeLeaveOut).toEqual([]);
  });

  it('reads a worktree shared-path list only when the file sets one', () => {
    const root = tempDir();
    writeConfig(root, { worktreeSharedPaths: ['node_modules', 'dist'] });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.worktreeSharedPaths).toEqual(['node_modules', 'dist']);
    writeConfig(root, {});
    const absent = readRepoConfig(root);
    expect(absent.ok && 'worktreeSharedPaths' in absent.value).toBe(false);
  });

  it('accepts a declared owner/name identity for a repository with no remote', () => {
    const root = tempDir();
    writeConfig(root, { identity: 'local/tool' });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.identity).toBe('local/tool');
  });

  it('reports an unreadable file as unreadable, not as missing', () => {
    const root = tempDir();
    mkdirSync(join(root, 'bots'));
    const file = join(root, 'bots', 'config.json');
    writeFileSync(file, '{}');
    chmodSync(file, 0o000);
    try {
      const result = readRepoConfig(root);
      expect(result).toMatchObject({ ok: false, reason: 'config-unreadable' });
    } finally {
      chmodSync(file, 0o600);
    }
  });

  it('reports malformed JSON by name', () => {
    const root = tempDir();
    mkdirSync(join(root, 'bots'));
    writeFileSync(join(root, 'bots', 'config.json'), '{ not json');
    expect(readRepoConfig(root)).toMatchObject({ ok: false, reason: 'config-invalid' });
  });
});

describe('IO-05 skilledTree key', () => {
  it('accepts a string value and reads it back', () => {
    const root = tempDir();
    writeConfig(root, { skilledTree: '/tmp/skilled' });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.skilledTree).toBe('/tmp/skilled');
  });

  it('refuses a non-string value by name', () => {
    expect(reason({ skilledTree: 42 })).toBe('skilledTree-invalid');
    expect(reason({ skilledTree: '' })).toBe('skilledTree-invalid');
    expect(reason({ skilledTree: '   ' })).toBe('skilledTree-invalid');
  });

  it('leaves skilledTree undefined when the key is absent', () => {
    const root = tempDir();
    writeConfig(root, {});
    const result = readRepoConfig(root);
    expect(result.ok && result.value.skilledTree).toBeUndefined();
  });
});

describe('IO-21 fatigueThreshold key', () => {
  it('reads the default threshold when the key is absent', () => {
    const root = tempDir();
    writeConfig(root, {});
    const result = readRepoConfig(root);
    expect(result.ok && result.value.fatigueThreshold).toBe(10);
    expect(DEFAULT_FATIGUE_THRESHOLD).toBe(FATIGUE_THRESHOLD);
  });

  it('reads a declared threshold back', () => {
    const root = tempDir();
    writeConfig(root, { fatigueThreshold: 3 });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.fatigueThreshold).toBe(3);
  });

  it('refuses each bad value by name', () => {
    expect(reason({ fatigueThreshold: 0 })).toBe('fatigueThreshold-invalid');
    expect(reason({ fatigueThreshold: -1 })).toBe('fatigueThreshold-invalid');
    expect(reason({ fatigueThreshold: 2.5 })).toBe('fatigueThreshold-invalid');
    expect(reason({ fatigueThreshold: '3' })).toBe('fatigueThreshold-invalid');
  });
});

describe('WF-18 retention.seenMarkerDays key', () => {
  it('defaults to null, which keeps every seen marker', () => {
    const result = readRepoConfig(tempDir());
    expect(result.ok && result.value.retention.seenMarkerDays).toBeNull();
  });

  it('reads a positive whole number of days and keeps the other retention defaults', () => {
    const root = tempDir();
    writeConfig(root, { retention: { seenMarkerDays: 30 } });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.retention.seenMarkerDays).toBe(30);
    expect(result.ok && result.value.retention.indexRowsPerIdentity).toBe(1000);
  });

  it('refuses a value that is not a positive whole number', () => {
    expect(reason({ retention: { seenMarkerDays: 0 } })).toBe('retention.seenMarkerDays-invalid');
    expect(reason({ retention: { seenMarkerDays: -1 } })).toBe('retention.seenMarkerDays-invalid');
    expect(reason({ retention: { seenMarkerDays: 1.5 } })).toBe('retention.seenMarkerDays-invalid');
    expect(reason({ retention: { seenMarkerDays: '30' } })).toBe('retention.seenMarkerDays-invalid');
    expect(reason({ retention: { seenMarkerDays: null } })).toBe('retention.seenMarkerDays-invalid');
  });
});

describe('channels.conversationDays key', () => {
  it('defaults to 30 days and reads 0, which keeps every conversation', () => {
    const missing = readRepoConfig(tempDir());
    expect(missing.ok && missing.value.channels.conversationDays).toBe(30);
    const root = tempDir();
    writeConfig(root, { channels: { conversationDays: 0 } });
    const result = readRepoConfig(root);
    expect(result.ok && result.value.channels.conversationDays).toBe(0);
  });

  it('refuses a value that is not a whole number of days from 0, and a key the block does not know', () => {
    for (const bad of [-1, 1.5, '30', null]) expect(reason({ channels: { conversationDays: bad } })).toBe('channels.conversationDays-invalid');
    expect(reason({ channels: 'thirty' })).toBe('channels-invalid');
    expect(reason({ channels: { keepDays: 3 } })).toBe('unknown-key');
  });
});

describe('seatbelt key', () => {
  it('seatbelt off: an absent key and "off" parse, and every other value is refused naming the key', () => {
    const absent = readRepoConfig(tempDir());
    expect(absent.ok && absent.value.seatbelt).toBeUndefined();

    const off = tempDir();
    writeConfig(off, { seatbelt: 'off' });
    expect(readRepoConfig(off)).toMatchObject({ ok: true, value: { seatbelt: 'off' } });

    const required = tempDir();
    writeConfig(required, { seatbelt: 'required' });
    expect(readRepoConfig(required)).toMatchObject({ ok: true, value: { seatbelt: 'required' } });

    for (const bad of ['maybe', 'on', true, 1, null, ['required']]) {
      const root = tempDir();
      writeConfig(root, { seatbelt: bad });
      const refused = readRepoConfig(root);
      expect(refused, JSON.stringify(bad)).toMatchObject({ ok: false, reason: 'seatbelt-invalid' });
      if (!refused.ok) expect(refused.detail).toContain('off, required');
    }
  });

  it('leaves every other value as it was when the key is absent', () => {
    const root = tempDir();
    writeConfig(root, { fatigueThreshold: 4, drainLanes: 2 });
    const parsed = readRepoConfig(root);
    expect(parsed.ok && parsed.value.fatigueThreshold).toBe(4);
    expect(parsed.ok && parsed.value.drainLanes).toBe(2);
    expect(parsed.ok && parsed.value.seatbelt).toBeUndefined();
  });
});

describe('live steps', () => {
  it('stays unset when the key is absent, which reads as on, and is off when it says false', () => {
    const absent = readRepoConfig(tempDir());
    expect(absent.ok && absent.value.liveSteps).toBeUndefined();
    const off = tempDir();
    writeConfig(off, { live_steps: false });
    expect(readRepoConfig(off)).toMatchObject({ ok: true, value: { liveSteps: false } });
    const on = tempDir();
    writeConfig(on, { live_steps: true });
    expect(readRepoConfig(on)).toMatchObject({ ok: true, value: { liveSteps: true } });
  });

  it('refuses a text value by name', () => {
    expect(reason({ live_steps: 'false' })).toBe('live_steps-invalid');
    expect(reason({ live_steps: 0 })).toBe('live_steps-invalid');
  });
});
