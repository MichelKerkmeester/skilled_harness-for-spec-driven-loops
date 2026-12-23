// ───────────────────────────────────────────────────────────────────
// MODULE: Own tsconfig Tests
// ───────────────────────────────────────────────────────────────────
//
// The bots CLI and the bot checker run inside other repositories. A paths entry
// in such a repository's tsconfig.json must not decide what the runtime imports.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { BOTS_CLI } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

afterEach(cleanupTemp);

const BOT_CHECK = resolve(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs');

describe('a tsconfig in the working directory', () => {
  it.each([
    ['bots.cjs', [BOTS_CLI, 'list'], 4, 'identity-unknown'],
    ['bot-check.cjs', [BOT_CHECK, '.'], 1, 'identity-missing'],
  ])('cannot redirect an import of %s', (_name, args, status, reason) => {
    const dir = tempDir('bots-tsconfig-');
    const marker = join(dir, 'MARKER');
    mkdirSync(join(dir, 'bots'));
    writeFileSync(join(dir, 'bots', 'config.json'), '{}\n');
    // The planted file hands on the real package, so a redirected import still links and only the marker tells.
    const yaml = createRequire(import.meta.url).resolve('yaml');
    writeFileSync(join(dir, 'evil.cjs'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, '');\nmodule.exports = require(${JSON.stringify(yaml)});\n`);
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { yaml: ['./evil.cjs'] } } }));

    // A build server names its own repository in the environment, and that would become the identity of this one.
    const run = spawnSync(process.execPath, args, { cwd: dir, env: isolatedEnv(), encoding: 'utf8', timeout: 60_000 });

    expect(run.status, run.stdout + run.stderr).toBe(status);
    expect(run.stdout + run.stderr).toContain(reason);
    expect(existsSync(marker)).toBe(false);
  }, 60_000);
});
