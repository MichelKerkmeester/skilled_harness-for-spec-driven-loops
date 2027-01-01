// ───────────────────────────────────────────────────────────────────
// MODULE: Public Export Tests
// ───────────────────────────────────────────────────────────────────
//
// The export script builds the public bots tree from one commit by
// rule and stops on doubt. These cases build one small repository
// per case with only the files the rules and the engine walk need,
// plus a stand-in gitleaks on PATH for the small cases. One case
// runs the real HEAD commit so that the rule table is proved on
// the whole tree. That case skips when gitleaks is not installed.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  accessSync,
  chmodSync,
  constants,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const BOT_SKILL = '.skilled/skills/system-skilled-bots';
const BACKEND = `${BOT_SKILL}/backend`;
// Assembled at runtime because the engine door check scans this file and
// a literal engine path here would read as a direct load from the backend.
const ENGINE_SEGMENT = ['system', 'deep', 'loop'].join('-');
const ENGINE = `.skilled/skills/${ENGINE_SEGMENT}/runtime`;
const ASSETS = `${BOT_SKILL}/assets/public-repo`;
const PLAYBOOK = `${BOT_SKILL}/manual-testing-playbook/terminal-screen/ui-download-verified-release.md`;
const SCRIPT = resolve(import.meta.dirname, '..', '..', 'scripts', 'public-export.mjs');
const ENGINE_SCRIPT = resolve(import.meta.dirname, '..', 'scripts', 'engine-files.mjs');
const REPO_ROOT = resolve(import.meta.dirname, '..', '..', '..', '..', '..');
const OLD_REPO = 'old-owner/old-repo';
const NEW_REPO = 'new-owner/new-repo';
const SECRET = ['planted-secret-', 'AbC123', 'xyz789'].join('');

interface Rule {
  prefix: string;
  travels: boolean;
  reason?: string;
}

interface ExportModule {
  RULES: Rule[];
}

interface KnownValue {
  file: string;
  rule: string;
  sha256: string;
}

type FileSpec = string | { content: string | Buffer; mode?: number } | { symlinkTo: string };

interface BuildOptions {
  extra?: Record<string, FileSpec>;
  replace?: Record<string, FileSpec>;
  remove?: string[];
  knownValues?: KnownValue[];
  skipRulePrefixes?: string[];
  withGitleaks?: boolean;
}

let RULES: Rule[] = [];
const bases: string[] = [];

/** True when a rule prefix covers a path in the same way the export reads it. */
function ruleCovers(prefix: string, path: string): boolean {
  if (path === prefix) return true;
  if (prefix.endsWith('-')) return path.startsWith(prefix);
  return path.startsWith(`${prefix}/`);
}

/** The deciding rule for a path by the longest covering prefix. */
function decidingRule(path: string): Rule | null {
  let best: Rule | null = null;
  for (const rule of RULES) {
    if (!ruleCovers(rule.prefix, path)) continue;
    if (best === null || rule.prefix.length > best.prefix.length) best = rule;
  }
  return best;
}

/** True when a prefix reads as one file rather than a folder. */
function looksLikeFile(prefix: string): boolean {
  const base = prefix.split('/').pop() ?? '';
  return base.includes('.') || prefix === 'LICENSE' || prefix.endsWith('/heavy-run');
}

/** Add one placeholder file for every rule that decides no file yet. */
function ensureRuleWinners(files: Map<string, FileSpec>, skip: string[]): void {
  for (const rule of RULES) {
    if (skip.includes(rule.prefix)) continue;
    let won = false;
    for (const path of files.keys()) {
      if (decidingRule(path)?.prefix === rule.prefix) {
        won = true;
        break;
      }
    }
    if (won) continue;
    let candidate: string;
    if (rule.prefix.endsWith('-')) candidate = `${rule.prefix}placeholder.vitest.ts`;
    else if (looksLikeFile(rule.prefix)) candidate = rule.prefix;
    else candidate = `${rule.prefix}/placeholder.txt`;
    if (!files.has(candidate)) files.set(candidate, 'placeholder\n');
  }
}

/** The meaningful files every small case starts from. */
function defaultFiles(options: BuildOptions): Map<string, FileSpec> {
  const files = new Map<string, FileSpec>();
  const add = (path: string, spec: FileSpec) => files.set(path, spec);
  add('LICENSE', 'MIT\n');
  add('.skilled/bin/bots.cjs', `const UI_RELEASE_REPO = '${OLD_REPO}';\nmodule.exports = {};\n`);
  add('.skilled/bin/heavy-run', { content: '#!/usr/bin/env python3\n', mode: 0o755 });
  add('.skilled/commands/bots/create.md', '# Create\n');
  add('.skilled/commands/doctor/bots.md', '# Doctor bots\n');
  add('.claude/commands/bots/create.md', { symlinkTo: '../../../.skilled/commands/bots/create.md' });
  add('.claude/commands/doctor/bots.md', { symlinkTo: '../../../.skilled/commands/doctor/bots.md' });
  add(`${BOT_SKILL}/README.md`, '[license](../../../LICENSE) and [guide](INSTALL-GUIDE.md)\n');
  add(PLAYBOOK, `release ${OLD_REPO} and signer ${OLD_REPO}/.github/workflows/bots-ui-release.yml\n`);
  add(`${BOT_SKILL}/scripts/bot-check.cjs`, '// fake checker\n');
  add(`${BACKEND}/scripts/engine-files.mjs`, readFileSync(ENGINE_SCRIPT, 'utf8'));
  add(`${BACKEND}/lib/entry.ts`, `import { sample } from '../../../${ENGINE_SEGMENT}/runtime/lib/sample.js';\nexport const value = sample;\n`);
  add(`${BACKEND}/tests/sample.vitest.ts`, 'export {};\n');
  add(`${ENGINE}/lib/sample.ts`, 'export const sample = 1;\n');
  add(`${ENGINE}/tsconfig.json`, '{}\n');
  add(
    `${ENGINE}/package.json`,
    `${JSON.stringify(
      {
        name: '@deep-loop/runtime',
        version: '1.0.0',
        scripts: {
          typecheck: '../../system-spec-kit/node_modules/.bin/tsc --noEmit',
          test: 'vitest run --no-coverage',
        },
        dependencies: {
          '@spec-kit/shared': 'file:../../system-spec-kit/shared',
          'left-pad': '1.0.0',
        },
      },
      null,
      2,
    )}\n`,
  );
  add(
    `${ENGINE}/package-lock.json`,
    `${JSON.stringify(
      {
        name: '@deep-loop/runtime',
        version: '1.0.0',
        lockfileVersion: 3,
        packages: {
          '':
            {
            name: '@deep-loop/runtime',
            version: '1.0.0',
            dependencies: {
              '@spec-kit/shared': 'file:../../system-spec-kit/shared',
              'left-pad': '1.0.0',
            },
          },
          '../../system-spec-kit/shared': {
            name: '@spec-kit/shared',
            version: '1.0.0',
            dependencies: { 'only-spec-dep': '1.0.0', 'js-yaml': '4.0.0' },
          },
          'node_modules/@spec-kit/shared': { resolved: '../../system-spec-kit/shared', link: true },
          'node_modules/only-spec-dep': { version: '1.0.0' },
          'node_modules/js-yaml': { version: '4.0.0' },
          'node_modules/left-pad': { version: '1.0.0' },
        },
      },
      null,
      2,
    )}\n`,
  );
  add(`${ASSETS}/README.md`, `# Fake\nRepo {{REPO}} source {{SOURCE_REPO}} commit {{COMMIT}}\n[guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md) and [security](SECURITY.md)\n`);
  add(`${ASSETS}/CONTRIBUTING.md`, '---\ntitle: Contributing\n---\n\nFrom {{SOURCE_REPO}}\n\n---\n\nEnd\n');
  add(`${ASSETS}/SECURITY.md`, '# Security\n');
  add(`${ASSETS}/dot-gitignore`, 'node_modules/\n');
  add(`${ASSETS}/dot-github/workflows/tests.yml`, 'name: Tests\nrepo: {{REPO}}\n');
  add(`${ASSETS}/dot-github/issue-template/bug-report.yml`, 'name: Bug report\n');
  add(`${BOT_SKILL}/assets/public-export-known-values.json`, `${JSON.stringify(options.knownValues ?? [], null, 2)}\n`);
  return files;
}

/** Write one file spec into a folder. */
function writeSpec(root: string, path: string, spec: FileSpec): void {
  const absolute = join(root, path);
  mkdirSync(dirname(absolute), { recursive: true });
  if (typeof spec === 'object' && 'symlinkTo' in spec) {
    symlinkSync(spec.symlinkTo, absolute);
    return;
  }
  const content = typeof spec === 'string' ? spec : spec.content;
  writeFileSync(absolute, content);
  if (typeof spec === 'object' && spec.mode !== undefined) chmodSync(absolute, spec.mode);
}

/** Run git in a folder and require success. */
function git(folder: string, args: string[], home: string): string {
  const run = spawnSync('git', args, {
    cwd: folder,
    encoding: 'utf8',
    env: {
      ...process.env,
      HOME: home,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z',
      GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z',
    },
  });
  expect(run.status, run.stderr).toBe(0);
  return run.stdout.trim();
}

/** Make the stand-in gitleaks script that reports the planted marker. */
function fakeGitleaksScript(): string {
  const lines = [
    '#!/usr/bin/env node',
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    'let report = null;',
    "let source = '.';",
    'for (let index = 2; index < process.argv.length; index += 1) {',
    "  if (process.argv[index] === '--report-path') report = process.argv[index + 1];",
    "  if (process.argv[index] === '--source') source = process.argv[index + 1];",
    '}',
    'const root = path.resolve(source);',
    'const findings = [];',
    'function visit(folder, relativeFolder) {',
    '  for (const name of fs.readdirSync(folder).sort()) {',
    '    const absolute = path.join(folder, name);',
    '    const relativePath = relativeFolder === \'\' ? name : relativeFolder + \'/\' + name;',
    '    const info = fs.lstatSync(absolute);',
    '    if (info.isSymbolicLink()) continue;',
    '    if (info.isDirectory()) { visit(absolute, relativePath); continue; }',
    '    if (!info.isFile()) continue;',
    "    const lines = fs.readFileSync(absolute, 'utf8').split('\\n');",
    '    lines.forEach((line, lineIndex) => {',
    "      const found = line.match(/planted-secret-[A-Za-z0-9-]+/g) || [];",
    '      for (const secret of found) {',
    '        const at = line.indexOf(secret);',
    '        findings.push({',
    "          RuleID: 'planted-secret',",
    '          StartLine: lineIndex + 1,',
    '          EndLine: lineIndex + 1,',
    '          StartColumn: at + 1,',
    '          EndColumn: at + secret.length,',
    "          Secret: 'REDACTED',",
    "          Match: 'REDACTED',",
    '          File: relativePath,',
    '        });',
    '      }',
    '    });',
    '  }',
    '}',
    'visit(root, \'\');',
    'if (report !== null) fs.writeFileSync(report, JSON.stringify(findings, null, 2));',
    'process.exit(findings.length > 0 ? 1 : 0);',
    '',
  ];
  return lines.join('\n');
}

/** Make a bin folder with a fake or missing gitleaks. */
function makeBin(base: string, withGitleaks: boolean): string {
  const bin = join(base, withGitleaks ? 'fakebin' : 'plainbin');
  mkdirSync(bin, { recursive: true });
  if (withGitleaks) {
    const script = join(bin, 'gitleaks');
    writeFileSync(script, fakeGitleaksScript(), 'utf8');
    chmodSync(script, 0o755);
    return bin;
  }
  for (const name of ['git', 'tar']) {
    const found = spawnSync('which', [name], { encoding: 'utf8' });
    expect(found.status).toBe(0);
    symlinkSync(found.stdout.trim(), join(bin, name));
  }
  return bin;
}

interface Built {
  base: string;
  repo: string;
  hash: string;
  names: string;
  bin: string;
}

/** Build and commit one small repository for one case. */
function buildFake(options: BuildOptions = {}): Built {
  const base = mkdtempSync(join(tmpdir(), 'public-export-'));
  bases.push(base);
  const repo = join(base, 'repo');
  mkdirSync(repo, { recursive: true });
  const files = defaultFiles(options);
  for (const path of options.remove ?? []) {
    for (const key of [...files.keys()]) {
      if (key === path || key.startsWith(`${path}/`)) files.delete(key);
    }
  }
  for (const [path, spec] of Object.entries(options.replace ?? {})) files.set(path, spec);
  for (const [path, spec] of Object.entries(options.extra ?? {})) files.set(path, spec);
  ensureRuleWinners(files, options.skipRulePrefixes ?? []);
  for (const path of [...files.keys()].sort()) {
    writeSpec(repo, path, files.get(path) as FileSpec);
  }
  const home = join(base, 'home');
  mkdirSync(home, { recursive: true });
  git(repo, ['init', '-q', '-b', 'main'], home);
  git(repo, ['add', '-A'], home);
  git(repo, ['-c', 'user.name=Export Test', '-c', 'user.email=test@example.invalid', 'commit', '-q', '-m', 'fake'], home);
  const hash = git(repo, ['rev-parse', 'HEAD'], home);
  const names = join(base, 'names.txt');
  writeFileSync(names, 'zxqwobbleprivate\n', 'utf8');
  return { base, repo, hash, names, bin: makeBin(base, options.withGitleaks ?? true) };
}

/** Run the export command in one folder. */
function runExport(
  cwd: string,
  args: { out: string; names: string; bin: string; commit?: string; repo?: string; onlyBin?: boolean },
): { status: number; stdout: string; stderr: string } {
  const run = spawnSync(
    process.execPath,
    [
      SCRIPT,
      '--commit',
      args.commit ?? 'HEAD',
      '--repo',
      args.repo ?? NEW_REPO,
      '--out',
      args.out,
      '--names',
      args.names,
    ],
    {
      cwd,
      encoding: 'utf8',
      timeout: 300_000,
      env: { ...process.env, PATH: args.onlyBin === true ? args.bin : `${args.bin}:${process.env.PATH ?? ''}` },
    },
  );
  return { status: run.status ?? -1, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

/** Build the frame of a small PNG picture around the given chunks. */
function picture(...chunks: [kind: string, data: string][]): Buffer {
  const parts = [Buffer.from('89504e470d0a1a0a', 'hex')];
  for (const [kind, data] of [['IHDR', '\0'.repeat(13)], ...chunks, ['IEND', '']] as [string, string][]) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    parts.push(length, Buffer.from(kind + data, 'latin1'), Buffer.alloc(4));
  }
  return Buffer.concat(parts);
}

/** Assert an output folder is absent or empty. */
function expectOutEmpty(out: string): void {
  if (existsSync(out)) expect(readdirSync(out)).toEqual([]);
}

/** List every entry below one folder by repo path. */
function treePaths(root: string): string[] {
  const paths: string[] = [];
  const visit = (folder: string, relativeFolder: string): void => {
    for (const name of readdirSync(folder).sort()) {
      const relativePath = relativeFolder === '' ? name : `${relativeFolder}/${name}`;
      paths.push(relativePath);
      const absolute = join(folder, name);
      const info = lstatSync(absolute);
      if (info.isDirectory() && !info.isSymbolicLink()) visit(absolute, relativePath);
    }
  };
  visit(root, '');
  return paths.sort();
}

/** Describe one tree by path, mode, link target and content hash. */
function describeTree(root: string): Record<string, string> {
  const described: Record<string, string> = {};
  for (const path of treePaths(root)) {
    const absolute = join(root, path);
    const info = lstatSync(absolute);
    if (info.isSymbolicLink()) described[path] = `link:${readlinkSync(absolute)}`;
    else if (info.isDirectory()) described[path] = `dir:${(info.mode & 0o777).toString(8)}`;
    else {
      const hash = createHash('sha256').update(readFileSync(absolute)).digest('hex');
      described[path] = `file:${(info.mode & 0o777).toString(8)}:${hash}`;
    }
  }
  return described;
}

/** Assert no factory or export only path landed in one tree. */
function expectNoFactoryPaths(root: string): void {
  const paths = treePaths(root);
  const stayed = [
    `${BOT_SKILL}/backend/factory/`,
    `${BOT_SKILL}/scripts/factory.cjs`,
    `${BOT_SKILL}/manual-testing-playbook/z_benchmark/`,
    `${BOT_SKILL}/references/feature-catalog/features--software-factory.md`,
    `${BOT_SKILL}/manual-testing-playbook/factory/`,
    `${BOT_SKILL}/scripts/public-export.mjs`,
    `${BOT_SKILL}/assets/public-export-known-values.json`,
    `${BOT_SKILL}/assets/public-repo/`,
    `${BACKEND}/tests/factory-`,
    `${BACKEND}/tests/public-export.vitest.ts`,
    `${BACKEND}/tests/support/factory-support.ts`,
    `${BACKEND}/tests/support/factory-publisher-support.ts`,
    `${BACKEND}/tests/support/factory-feeder-driver.cjs`,
    `${BACKEND}/tests/support/factory-publish-driver.cjs`,
    `${BACKEND}/tests/support/fake-clickup.ts`,
  ];
  for (const prefix of stayed) {
    expect(paths.some((path) => path === prefix || path.startsWith(prefix)), prefix).toBe(false);
  }
}

/** Run the engine walk on one exported tree and require every listed file. */
async function expectEngineWalkWorks(root: string): Promise<string[]> {
  const script = join(root, BACKEND, 'scripts', 'engine-files.mjs');
  const loaded = (await import(pathToFileURL(script).href)) as {
    collectEngineFiles: (options?: { root?: string }) => string[];
  };
  const listed = loaded.collectEngineFiles({ root });
  for (const file of listed) expect(existsSync(join(root, file)), file).toBe(true);
  return listed;
}

/** True when a command is on PATH in this test process. */
function onPath(name: string): boolean {
  for (const entry of (process.env.PATH ?? '').split(delimiter)) {
    if (entry === '') continue;
    try {
      accessSync(join(entry, name), constants.X_OK);
      if (statSync(join(entry, name)).isFile()) return true;
    } catch {
      continue;
    }
  }
  return false;
}

const HAS_GITLEAKS = onPath('gitleaks');

describe('public export', () => {
  beforeAll(async () => {
    const loaded = (await import(pathToFileURL(SCRIPT).href)) as ExportModule;
    RULES = loaded.RULES;
    expect(RULES.length).toBeGreaterThan(40);
    for (const rule of RULES) {
      expect(rule.prefix).not.toBe(BOT_SKILL);
      if (!rule.travels) expect(rule.reason).toBeTruthy();
    }
  });

  afterEach(() => {
    for (const base of bases.splice(0)) {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('finishes when tar stops reading before git has sent all of its padding', { timeout: 120_000 }, () => {
    const built = buildFake();
    const archive = join(built.base, 'archive.tar');
    const realPath = (name: string): string => spawnSync('which', [name], { encoding: 'utf8' }).stdout.trim();
    // Far more padding than a pipe holds, so git still writes when tar is gone.
    const shims: Record<string, string> = {
      git: `if [ "$1" != archive ]; then exec '${realPath('git')}' "$@"; fi
set -e
'${realPath('git')}' "$@" > '${archive}'
cat '${archive}'
head -c 4194304 /dev/zero`,
      tar: `head -c 1 > /dev/null
exec '${realPath('tar')}' -xf '${archive}' "$3" "$4"`,
    };
    for (const [name, body] of Object.entries(shims)) {
      writeFileSync(join(built.bin, name), `#!/bin/sh\n${body}\n`, { encoding: 'utf8', mode: 0o755 });
    }
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status, run.stderr).toBe(0);
    expect(existsSync(join(out, BOT_SKILL, 'README.md'))).toBe(true);
  });

  it('builds the same tree twice and sets the address and tokens', { timeout: 120_000 }, async () => {
    const built = buildFake();
    writeFileSync(join(built.repo, BOT_SKILL, 'README.md'), '[license](../../../LICENSE) and [guide](INSTALL-GUIDE.md)\nUNCOMMITTEDWORD\n', 'utf8');
    const outOne = join(built.base, 'out-one');
    const outTwo = join(built.base, 'out-two');
    const first = runExport(built.repo, { out: outOne, names: built.names, bin: built.bin });
    const second = runExport(built.repo, { out: outTwo, names: built.names, bin: built.bin });
    expect(first.status, first.stderr).toBe(0);
    expect(second.status, second.stderr).toBe(0);
    expect(first.stderr).toBe('');
    expect(first.stdout).toMatch(/^public-export: \d+ files, \d+ bytes, [0-9a-f]{40}\n$/);
    expect(first.stdout).toContain(built.hash);
    expect(describeTree(outOne)).toEqual(describeTree(outTwo));

    const readme = readFileSync(join(outOne, BOT_SKILL, 'README.md'), 'utf8');
    expect(readme).not.toContain('UNCOMMITTEDWORD');
    expect(readme).toContain('[license](../../../LICENSE)');
    const bots = readFileSync(join(outOne, '.skilled/bin/bots.cjs'), 'utf8');
    expect(bots).toContain(`const UI_RELEASE_REPO = '${NEW_REPO}';`);
    expect(bots).not.toContain(OLD_REPO);
    const playbook = readFileSync(join(outOne, PLAYBOOK), 'utf8');
    expect(playbook.split(NEW_REPO)).toHaveLength(3);
    expect(playbook).not.toContain(OLD_REPO);
    const front = readFileSync(join(outOne, 'README.md'), 'utf8');
    expect(front).toContain(NEW_REPO);
    expect(front).toContain(OLD_REPO);
    expect(front).toContain(built.hash);
    expect(front).not.toContain('{{REPO}}');
    expect(front).not.toContain('{{SOURCE_REPO}}');
    expect(front).not.toContain('{{COMMIT}}');
    expect(readFileSync(join(outOne, '.gitignore'), 'utf8')).toBe('node_modules/\n');
    // Only the block at the top goes, a later rule stays.
    expect(readFileSync(join(outOne, 'CONTRIBUTING.md'), 'utf8')).toBe(`From ${OLD_REPO}\n\n---\n\nEnd\n`);
    expect(readFileSync(join(outOne, '.github/workflows/tests.yml'), 'utf8')).toContain(NEW_REPO);
    // Listed by name, because a Mac disk would also find the folder in the wrong case.
    expect(readdirSync(join(outOne, '.github')).sort()).toEqual(['ISSUE_TEMPLATE', 'workflows']);
    expect(readdirSync(join(outOne, '.github/ISSUE_TEMPLATE'))).toEqual(['bug-report.yml']);
    expect(readFileSync(join(outOne, 'SOURCE-COMMIT'), 'utf8')).toBe(`${OLD_REPO}\n${built.hash}\n`);
    expect(lstatSync(join(outOne, '.skilled/bin/heavy-run')).mode & 0o777).toBe(0o755);
    expect(lstatSync(join(outOne, BOT_SKILL, 'README.md')).mode & 0o777).toBe(0o644);
    expect(lstatSync(join(outOne, '.claude/commands/bots/create.md')).isSymbolicLink()).toBe(true);
    expectNoFactoryPaths(outOne);

    const pkg = JSON.parse(readFileSync(join(outOne, ENGINE, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
      dependencies?: Record<string, string>;
    };
    expect(pkg.dependencies).toEqual({ 'left-pad': '1.0.0' });
    expect(pkg.scripts).toEqual({ test: 'vitest run --no-coverage' });
    const lock = JSON.parse(readFileSync(join(outOne, ENGINE, 'package-lock.json'), 'utf8')) as {
      packages: Record<string, unknown>;
    };
    expect(Object.keys(lock.packages).sort()).toEqual(['', 'node_modules/left-pad']);
    const listed = await expectEngineWalkWorks(outOne);
    expect(listed).toContain(`${ENGINE}/lib/sample.ts`);
    expect(listed).toContain(`${ENGINE}/package.json`);
  });

  it('refuses a full output folder', () => {
    const built = buildFake();
    const out = join(built.base, 'out');
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'keep.txt'), 'keep\n', 'utf8');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('output folder already holds files');
    expect(run.stderr.trim().split('\n')).toHaveLength(1);
    expect(readFileSync(join(out, 'keep.txt'), 'utf8')).toBe('keep\n');
    expect(readdirSync(out)).toEqual(['keep.txt']);
  });

  it('refuses a file below the bots skill with no rule', () => {
    const built = buildFake({ extra: { [`${BOT_SKILL}/mystery-note.txt`]: 'new\n' } });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${BOT_SKILL}/mystery-note.txt`);
    expect(run.stderr).toContain('has no rule');
    expectOutEmpty(out);
  });

  it('refuses a planted secret and never prints it', () => {
    const built = buildFake({ replace: { [`${BOT_SKILL}/README.md`]: `note ${SECRET}\n` } });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${BOT_SKILL}/README.md:1`);
    expect(run.stderr).toContain('rule planted-secret');
    expect(run.stderr).not.toContain(SECRET);
    expect(run.stdout).not.toContain(SECRET);
    expectOutEmpty(out);
  });

  it('accepts a planted value listed as a known test value', () => {
    const entry: KnownValue = {
      file: `${BOT_SKILL}/README.md`,
      rule: 'planted-secret',
      sha256: createHash('sha256').update(SECRET, 'utf8').digest('hex'),
    };
    const built = buildFake({
      replace: { [`${BOT_SKILL}/README.md`]: `note ${SECRET}\n` },
      knownValues: [entry],
    });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(out, BOT_SKILL, 'README.md'), 'utf8')).toContain(SECRET);
  });

  it('refuses a known entry that matches nothing', () => {
    const entry: KnownValue = {
      file: `${BOT_SKILL}/README.md`,
      rule: 'planted-secret',
      sha256: createHash('sha256').update('nothing planted here', 'utf8').digest('hex'),
    };
    const built = buildFake({ knownValues: [entry] });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('known values entry 1');
    expectOutEmpty(out);
  });

  it('refuses a planted private name and never prints it', () => {
    const planted = 'ZorblaxPrivateName';
    const built = buildFake({ replace: { [`${BOT_SKILL}/README.md`]: `hello ${planted}\n` } });
    writeFileSync(built.names, '# a comment\n\nzorblaxprivatename\n', 'utf8');
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${BOT_SKILL}/README.md:1`);
    expect(run.stderr).toContain('line 3 of the names file');
    expect(run.stderr.toLowerCase()).not.toContain('zorblaxprivatename');
    expect(run.stdout.toLowerCase()).not.toContain('zorblaxprivatename');
    expectOutEmpty(out);
  });

  it.each<[string, Record<string, FileSpec>, string]>([
    ['a file name', { [`.skilled/commands/bots/${SECRET}.md`]: 'harmless\n' }, 'a file name or a link target in .skilled/commands/bots'],
    ['a link target', { '.skilled/commands/bots/alias.md': { symlinkTo: `./${SECRET}/../create.md` } }, 'a file name or a link target in .skilled/commands/bots'],
    ['a file name without a rule', { [`${BOT_SKILL}/note-${SECRET}.md`]: 'harmless\n' }, 'a path in the commit'],
  ])('refuses a planted secret in %s and never prints it', (_, extra, place) => {
    const built = buildFake({ extra });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(place);
    expect(run.stderr).toContain('rule planted-secret');
    expect(run.stderr).not.toContain(SECRET);
    expectOutEmpty(out);
  });

  it.skipIf(!HAS_GITLEAKS)('finds a secret with the real scanner where that scanner does not look by itself', () => {
    const token = ['xoxb', '263594206564', '2343594206574', 'FGqddMF8t08v8N7Oq4i57vs1'].join('-');
    const plants: Record<string, FileSpec>[] = [
      { [`.skilled/commands/bots/${token}.md`]: 'harmless\n' },
      { '.skilled/commands/bots/alias.md': { symlinkTo: `./${token}/../create.md` } },
      { [`${BOT_SKILL}/assets/shot.svg`]: `<svg><text>${token}</text></svg>\n` },
      { [`${BOT_SKILL}/assets/shot.png`]: { content: picture(['tEXt', `note\0${token}`]) } },
      { [`${BOT_SKILL}/assets/note.md`]: `${token} gitleaks:allow\n` },
    ];
    for (const extra of plants) {
      const built = buildFake({ extra, withGitleaks: false });
      const out = join(built.base, 'out');
      const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
      const label = Object.keys(extra)[0]?.replace(token, 'token');
      expect(run.status, label).toBe(1);
      expect(run.stderr, label).toContain('matches a secret under rule slack');
      expect(run.stderr, label).not.toContain(token);
      expectOutEmpty(out);
    }
  });

  it.each<[string, Record<string, FileSpec>, string]>([
    ['a file name', { [`${BOT_SKILL}/assets/Zorblax Person.md`]: 'harmless\n' }, `name in ${BOT_SKILL}/assets holds`],
    ['a folder name joined by a dash', { [`${BOT_SKILL}/assets/zorblax-person/note.md`]: 'harmless\n' }, `name in ${BOT_SKILL}/assets holds`],
    ['a file name without a rule', { [`${BOT_SKILL}/ZorblaxPerson.md`]: 'harmless\n' }, 'a path in the commit holds'],
    ['a link target', { '.skilled/commands/bots/alias.md': { symlinkTo: './zorblax person/../create.md' } }, 'symlink .skilled/commands/bots/alias.md holds'],
    [
      'the web address of a rewritten link',
      { [`${BOT_SKILL}/README.md`]: 'first\n[stay](manual-testing-playbook/z_benchmark/Zorblax%20Person.md)\n', [`${BOT_SKILL}/manual-testing-playbook/z_benchmark/Zorblax Person.md`]: 'stays\n' },
      `${BOT_SKILL}/README.md:2 holds`,
    ],
    ['two lines', { [`${BOT_SKILL}/README.md`]: 'first\nhello Zorblax\nPerson here\n' }, `${BOT_SKILL}/README.md:3 holds`],
    ['two comment lines', { [`${BOT_SKILL}/scripts/bot-check.cjs`]: '// asked by Zorblax\n// Person\n' }, `${BOT_SKILL}/scripts/bot-check.cjs:2 holds`],
    ['an entity', { [`${BOT_SKILL}/README.md`]: 'hello Zorblax&nbsp;P&#101;rson\n' }, `${BOT_SKILL}/README.md:1 holds`],
    ['a string escape', { [`${BOT_SKILL}/scripts/bot-check.cjs`]: "'Zorblax\\u0020Person'\n" }, `${BOT_SKILL}/scripts/bot-check.cjs:1 holds`],
    ['a tag', { [`${BOT_SKILL}/README.md`]: 'hello Zorblax <b>Person</b>\n' }, `${BOT_SKILL}/README.md:1 holds`],
    ['a picture', { [`${BOT_SKILL}/assets/shot.png`]: { content: picture(['tEXt', 'Author\0Zorblax Person']) } }, `${BOT_SKILL}/assets/shot.png:2 holds`],
  ])('refuses a planted private name in %s and never prints it', (_, extra, place) => {
    const built = buildFake({ extra });
    writeFileSync(built.names, 'Zorblax Person\n', 'utf8');
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(place);
    expect(run.stderr).toContain('line 1 of the names file');
    expect(run.stderr.toLowerCase()).not.toContain('zorblax');
    expectOutEmpty(out);
  });

  it('finds a name written as one word where its parts stand apart', () => {
    const plants = { [`${BOT_SKILL}/assets/zorblax-private.md`]: 'harmless\n', [`${BOT_SKILL}/README.md`]: 'hello Zorblax\nPrivate here\n' };
    for (const [path, content] of Object.entries(plants)) {
      const built = buildFake({ extra: { [path]: content } });
      writeFileSync(built.names, 'ZorblaxPrivate\n', 'utf8');
      const run = runExport(built.repo, { out: join(built.base, 'out'), names: built.names, bin: built.bin });
      expect(run.status, path).toBe(1);
      expect(run.stderr, path).toContain('line 1 of the names file');
      expect(run.stderr.toLowerCase(), path).not.toContain('zorblax');
    }
  });

  it('refuses a file the scans cannot read and takes a plain picture', () => {
    const plain = buildFake({ extra: { [`${BOT_SKILL}/assets/shot.png`]: { content: picture(['tEXt', 'gallery\0abc']) } } });
    const passed = runExport(plain.repo, { out: join(plain.base, 'out'), names: plain.names, bin: plain.bin });
    expect(passed.status, passed.stderr).toBe(0);
    for (const content of [
      Buffer.from('hello there\n', 'utf16le'),
      Buffer.from([0x68, 0xe9, 0x0a]),
      picture(['zTXt', 'note\0\0packed']),
      Buffer.concat([picture(), Buffer.from('behind the end')]),
    ]) {
      const built = buildFake({ extra: { [`${BOT_SKILL}/assets/shot.png`]: { content } } });
      const out = join(built.base, 'out');
      const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
      expect(run.status).toBe(1);
      expect(run.stderr).toContain(`${BOT_SKILL}/assets/shot.png is neither UTF-8 text nor a plain PNG picture`);
      expectOutEmpty(out);
    }
  });

  it('keeps the address of the source repository when its owner is a private name', () => {
    const built = buildFake();
    writeFileSync(built.names, 'old-owner\n', 'utf8');
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(out, 'README.md'), 'utf8')).toContain(OLD_REPO);
  });

  it('refuses a names file line without a letter or digit', () => {
    const built = buildFake();
    writeFileSync(built.names, 'someone\n--\n', 'utf8');
    const run = runExport(built.repo, { out: join(built.base, 'out'), names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('line 2 of the names file holds no letter and no digit');
  });

  it('refuses when gitleaks is missing', () => {
    const built = buildFake({ withGitleaks: false });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin, onlyBin: true });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('gitleaks is not on PATH');
    expectOutEmpty(out);
  });

  it('refuses when the names file is missing', () => {
    const built = buildFake();
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: join(built.base, 'no-names.txt'), bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('names file cannot be read');
    expectOutEmpty(out);
  });

  it('rewrites a link to a file that stays', () => {
    const built = buildFake({
      replace: { [`${BOT_SKILL}/README.md`]: '[staying](manual-testing-playbook/z_benchmark/) and [kept](INSTALL-GUIDE.md)\n' },
      extra: { [`${BOT_SKILL}/manual-testing-playbook/z_benchmark/README.md`]: 'bench\n' },
    });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status, run.stderr).toBe(0);
    const readme = readFileSync(join(out, BOT_SKILL, 'README.md'), 'utf8');
    expect(readme).toContain(`https://github.com/${OLD_REPO}/tree/${built.hash}/${BOT_SKILL}/manual-testing-playbook/z_benchmark`);
    expect(readme).toContain('[kept](INSTALL-GUIDE.md)');
  });

  it('refuses a link that leads nowhere', () => {
    const built = buildFake({ replace: { [`${BOT_SKILL}/README.md`]: '[missing](no-such-file.md)\n' } });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${BOT_SKILL}/README.md:1`);
    expect(run.stderr).toContain('not in the commit');
    expectOutEmpty(out);
  });

  it('refuses an engine import of the shared package', () => {
    const built = buildFake({
      replace: { [`${ENGINE}/lib/sample.ts`]: "import { shared } from '@spec-kit/shared';\nexport const sample = shared;\n" },
    });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('imports the shared package');
    expectOutEmpty(out);
  });

  it('refuses when the public files folder is missing', () => {
    const built = buildFake({ remove: [ASSETS], skipRulePrefixes: [ASSETS] });
    const out = join(built.base, 'out');
    const run = runExport(built.repo, { out, names: built.names, bin: built.bin });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('public files folder');
    expectOutEmpty(out);
  });

  it.skipIf(!HAS_GITLEAKS)(
    'real HEAD export proves the rules and skips without gitleaks',
    { timeout: 300_000 },
    async () => {
      const base = mkdtempSync(join(tmpdir(), 'public-export-real-'));
      bases.push(base);
      const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' });
      expect(head.status, head.stderr).toBe(0);
      const hash = head.stdout.trim();
      const names = join(base, 'names.txt');
      writeFileSync(names, 'zxqwobbleprivate\nquizzicalzebra42\n', 'utf8');
      const out = join(base, 'out');
      const run = spawnSync(
        process.execPath,
        [SCRIPT, '--commit', 'HEAD', '--repo', NEW_REPO, '--out', out, '--names', names],
        { cwd: REPO_ROOT, encoding: 'utf8', timeout: 280_000, maxBuffer: 16 * 1024 * 1024 },
      );
      expect(run.status, run.stderr).toBe(0);
      expect(run.stderr).toBe('');
      expect(run.stdout).toMatch(/^public-export: \d+ files, \d+ bytes, [0-9a-f]{40}\n$/);
      const bots = readFileSync(join(REPO_ROOT, '.skilled/bin/bots.cjs'), 'utf8');
      const match = bots.match(/^const UI_RELEASE_REPO = '([^']+)';$/m);
      expect(match).not.toBeNull();
      const oldRepo = (match as RegExpMatchArray)[1] as string;
      expect(readFileSync(join(out, 'SOURCE-COMMIT'), 'utf8')).toBe(`${oldRepo}\n${hash}\n`);
      expect(readFileSync(join(out, '.skilled/bin/bots.cjs'), 'utf8')).toContain(`const UI_RELEASE_REPO = '${NEW_REPO}';`);
      expect(readFileSync(join(out, PLAYBOOK), 'utf8')).not.toContain(oldRepo);
      const frontFiles = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', '.gitignore', '.github/workflows/tests.yml', '.vibe/config.toml'];
      // The worktree scripts load these two and only log or fail late when one is missing.
      const loaded = ['.skilled/bin/fsmonitor-daemon-reaper.sh', '.skilled/skills/sk-git/scripts/worktree-provision-paths.txt'];
      for (const name of [...frontFiles, ...loaded]) {
        expect(existsSync(join(out, name)), name).toBe(true);
      }
      for (const name of ['README.md', 'CONTRIBUTING.md', 'SECURITY.md']) {
        // The front page may centre its head, and no page may still open on the frontmatter of Skilled.
        expect(readFileSync(join(out, name), 'utf8'), name).toMatch(/^(<div align="center">\n\n)?# /);
      }
      const front = readFileSync(join(out, 'README.md'), 'utf8');
      expect(front).not.toContain('{{REPO}}');
      expect(front).not.toContain('{{SOURCE_REPO}}');
      expect(front).not.toContain('{{COMMIT}}');
      // A Vibe run is refused without its config, its hooks and the renderer, and every script a hook names must travel.
      const home = join(base, 'vibe-home');
      const render = spawnSync(process.execPath, [join(out, '.vibe/plugins/repo-guards/render-home-hooks.cjs'), home], { encoding: 'utf8' });
      expect(render.status, render.stderr).toBe(0);
      const hooks = [...readFileSync(join(home, 'hooks.toml'), 'utf8').matchAll(/node \\"([^"\\]+)\\"/g)].map((found) => found[1] as string);
      expect(hooks.length).toBeGreaterThan(0);
      const payload = JSON.stringify({ hook_event_name: 'pre_tool', tool_name: 'read_file', tool_input: { path: 'README.md' }, cwd: out });
      for (const script of hooks) {
        const guard = spawnSync(process.execPath, [script], { cwd: base, encoding: 'utf8', input: payload });
        expect(guard.status, `${script}: ${guard.stderr}`).toBe(0);
        expect(guard.stderr, script).toBe('');
      }
      expectNoFactoryPaths(out);
      const listed = await expectEngineWalkWorks(out);
      expect(listed.length).toBeGreaterThan(0);
    },
  );
});
