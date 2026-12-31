// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Folder Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove which folder counts as the bots folder of a checkout, that
// the config and a definition are read from it, and that the second place is
// protected like the first.

import { spawnSync } from 'node:child_process';
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { PROTECTED_FROM_ROOT } from '../factory/diff-guard.js';
import { botsFolder, isInBotsFolder } from '../lib/bots-folder.cjs';
import { definitionPath } from '../lib/definition.js';
import { checkoutFile, listBotIds } from '../lib/first-run-setup.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { cleanupTemp, tempDir } from './support.js';

afterEach(cleanupTemp);

function checkoutWith(...files: string[]): string {
  const root = tempDir();
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), file.endsWith('.json') ? '{"gitHookTrigger":true}' : '# Bot\n');
  }
  return root;
}

describe('botsFolder', () => {
  it('takes the skilled folder only when it holds a bot or a config and the root has none', () => {
    expect(botsFolder(checkoutWith('.skilled/.bots/digest/BOT.md'))).toBe('.skilled/.bots');
    expect(botsFolder(checkoutWith('.skilled/.bots/config.json'))).toBe('.skilled/.bots');
    expect(botsFolder(checkoutWith('.skilled/.bots/cloud-setup.sh'))).toBe('bots');
    expect(botsFolder(checkoutWith('.skilled/.bots/digest/BOT.md', 'bots/other/BOT.md'))).toBe('bots');
    expect(botsFolder(tempDir())).toBe('bots');
  });

  it('never takes the bots behind a linked .skilled for the bots of this checkout', () => {
    const root = tempDir();
    symlinkSync(join(checkoutWith('.skilled/.bots/digest/BOT.md'), '.skilled'), join(root, '.skilled'));
    expect(botsFolder(root)).toBe('bots');
    expect(listBotIds(root)).toEqual([]);
  });

  it('reads the config and the definitions from the skilled folder and lets setup write there', () => {
    const root = checkoutWith('.skilled/.bots/config.json', '.skilled/.bots/digest/BOT.md');
    const config = readRepoConfig(root);
    expect(config.ok && config.value.gitHookTrigger).toBe(true);
    expect(listBotIds(root)).toEqual(['digest']);
    expect(definitionPath(root, 'digest')).toBe(join(root, '.skilled/.bots/digest/BOT.md'));
    expect(checkoutFile(root, '.skilled/.bots/digest/BOT.md').ok).toBe(true);
    expect(checkoutFile(root, '.skilled/.bots/cloud-setup.sh').ok).toBe(false);
  });

  it('checks the bots of the skilled folder with the definition checker', () => {
    const root = checkoutWith('.skilled/.bots/digest/BOT.md');
    const run = spawnSync(process.execPath, [join(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs'), root], { encoding: 'utf8' });
    expect(run.stdout).toContain('.skilled/.bots/digest/BOT.md');
    expect(run.status).toBe(1);
  });

  it('protects both places from the edits of a run', () => {
    expect(isInBotsFolder('bots/digest/BOT.md') && isInBotsFolder('.skilled/.bots/digest/BOT.md')).toBe(true);
    expect(isInBotsFolder('.skilled/bin/bots.cjs')).toBe(false);
    expect(PROTECTED_FROM_ROOT).toEqual(expect.arrayContaining(['bots/', '.skilled/.bots/']));
  });
});
