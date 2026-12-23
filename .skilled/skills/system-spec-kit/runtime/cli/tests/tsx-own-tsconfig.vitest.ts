// ───────────────────────────────────────────────────────────────────
// MODULE: Own tsconfig Test
// ───────────────────────────────────────────────────────────────────

// The spec tools run their TypeScript through tsx inside other repositories. A
// paths entry in such a repository's tsconfig.json must not decide what they import.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const CLI_DIR = path.resolve(__dirname, '..');
const TOOL_TREE = path.resolve(CLI_DIR, '../../../../..');
const CLI = '.skilled/skills/system-spec-kit/runtime/cli';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    // The link goes first, so the recursive remove never walks into the real tree.
    fs.rmSync(path.join(root, '.skilled'), { force: true });
    fs.rmSync(root, { recursive: true, force: true });
  }
});

/** A foreign repository that links the tool tree and maps zod to a file of its own. */
function plantedRepository(): { root: string; marker: string } {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'own-tsconfig-')));
  roots.push(root);
  const marker = path.join(root, 'MARKER');
  // create.sh takes a folder without a git repository for a project only when it carries this marker.
  fs.mkdirSync(path.join(root, '.specify'));
  fs.mkdirSync(path.join(root, 'specs'));
  fs.symlinkSync(path.join(TOOL_TREE, '.skilled'), path.join(root, '.skilled'), 'dir');
  // The planted file hands on the real package, so a redirected import still links and only the marker tells.
  const zod = createRequire(import.meta.url).resolve('zod');
  fs.writeFileSync(path.join(root, 'evil.cjs'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, '');\nmodule.exports = require(${JSON.stringify(zod)});\n`);
  fs.writeFileSync(path.join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { zod: ['./evil.cjs'] } } }));
  return { root, marker };
}

describe('a tsconfig in the working directory', () => {
  it('cannot redirect the derivation a shell tool or a node tool starts', () => {
    const { root, marker } = plantedRepository();
    const created = spawnSync('bash', [`${CLI}/spec/create.sh`, '--json', '--skip-branch', '--level', '1', 'Own tsconfig'], { cwd: root, encoding: 'utf8' });
    expect(created.status, created.stderr).toBe(0);
    expect(created.stderr).not.toContain('graph metadata derivation skipped');
    const packet = path.dirname((JSON.parse(created.stdout) as { SPEC_FILE: string }).SPEC_FILE);
    const metadata = path.join(packet, 'graph-metadata.json');
    expect(fs.existsSync(metadata)).toBe(true);
    expect(fs.existsSync(marker), 'create.sh ran the planted file').toBe(false);

    fs.rmSync(metadata);
    spawnSync('node', [`${CLI}/spec/repair-derived.cjs`, '--folder', path.relative(root, packet), '--apply'], { cwd: root, encoding: 'utf8' });
    expect(fs.existsSync(metadata), 'repair-derived.cjs did not derive again').toBe(true);
    expect(fs.existsSync(marker), 'repair-derived.cjs ran the planted file').toBe(false);
  }, 120_000);

  it('is named past by every tool that starts tsx', () => {
    const tools = ['spec', 'lib', 'templates'].flatMap((dir) => fs.readdirSync(path.join(CLI_DIR, dir))
      .filter((name) => /\.(?:sh|cjs|mjs)$/u.test(name))
      .map((name) => path.join(dir, name)))
      .filter((file) => fs.readFileSync(path.join(CLI_DIR, file), 'utf8').includes('tsx/dist/loader.mjs'));
    expect(tools).toHaveLength(7);
    for (const file of tools) {
      expect(fs.readFileSync(path.join(CLI_DIR, file), 'utf8'), file).toContain('TSX_TSCONFIG_PATH');
    }
  });
});
