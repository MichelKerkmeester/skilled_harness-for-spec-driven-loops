// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Checker Tests
// ───────────────────────────────────────────────────────────────────
//
// Every run copies a fixture into a temp repository and runs the real CLI
// with an isolated environment, so identity resolves from the copy and
// never from this checkout's own remote.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { defaultRepoConfig } from '../lib/repo-config.js';
import { identityStatePaths, userStateRoot } from '../lib/state-root.js';
import { SEEN_FOLDER_ADVISORY_LIMIT } from '../lib/workflow.js';
import { cleanupTemp, HAS_SKILLED, isolatedEnv, tempDir, tempRepo } from './support.js';

const SCRIPTS = resolve(import.meta.dirname, '..', '..', 'scripts');
const CHECKER = join(SCRIPTS, 'bot-check.cjs');
const FIXTURES = join(SCRIPTS, 'fixtures');

/** A fixture's root UTCP config is the config its checker run reads, not an injected defect. */
const UTCP_CONFIG = '.utcp_config.json';

const { HARD_INVARIANTS, ADVISORY_INVARIANTS } = createRequire(import.meta.url)(CHECKER) as {
  HARD_INVARIANTS: readonly string[];
  ADVISORY_INVARIANTS: readonly string[];
};

/** Each defect fixture and the hard invariant it must fail. */
const DEFECTS: Record<string, string> = {
  'acceptance-invalid': 'acceptance-invalid',
  'missing-id': 'definition.missing-id',
  'duplicate-id': 'duplicate-id',
  'missing-trigger': 'definition.missing-trigger',
  'unknown-trigger-kind': 'definition.trigger-kind-invalid',
  'empty-body': 'definition.empty-body',
  'unknown-executor-kind': 'runtime-kind-unknown',
  'bad-budget': 'definition.budget.maxIterations-invalid',
  'timeout-over-bound': 'budget.timeoutSeconds-out-of-bounds',
  'cron-untranslatable': 'cron-reboot',
  'no-identity': 'identity-missing',
  'identity-invalid': 'config.identity-invalid',
  'isolation-undeclared': 'isolation-undeclared',
  'deliver-github-unconfigured': 'deliver-github-unconfigured',
  'isolation-invalid': 'definition.isolation-invalid',
  'worktree-shared-paths-unresolved': 'worktree-shared-paths-unresolved',
  'delivery-channel-unknown': 'delivery-channel-unknown',
  'reserved-id': 'reserved-id',
  'executor-kind-native': 'executor-kind-native',
  'runtime-undeclared': 'runtime-undeclared',
  'executor-runtime-mismatch': 'executor-runtime-mismatch',
  'posture-unhonorable': 'posture-unhonorable',
  'apps-unknown-server': 'apps-unknown-server',
  'routine-trigger-conflict': 'definition.routine-trigger-conflict',
  'routine-tell-with-targets': 'definition.routine-tell-with-targets',
  'routine-starts-empty': 'definition.routine-starts-empty',
  'routine-starts-multiple-cron': 'definition.routine-starts-multiple-cron',
  'routine-starts-cron-not-first': 'definition.routine-starts-cron-not-first',
  'routine-starts-multiple': 'definition.routine-starts-multiple',
  'routine-until-check-without-outcome': 'definition.routine-until-check-without-outcome',
  'routine-until-shell-metacharacters': 'definition.routine-until-shell-metacharacters',
  'routine-floor': 'routine-floor-15-minutes',
  'skills-unknown': 'skills-unknown',
  'skills-too-large': 'skills-too-large',
  'skills-over-budget': 'skills-over-budget',
  'workflow-file-invalid': 'workflow.file-invalid',
  'workflow-duplicate-id': 'workflow.duplicate-id',
  'workflow-step-bot-unknown': 'workflow.step-bot-unknown',
  'workflow-step-precheck-mismatch': 'workflow.step-precheck-mismatch',
  'workflow-needs-unknown': 'workflow.needs-unknown',
  'workflow-needs-cycle': 'workflow.needs-cycle',
  'workflow-event-source-unknown': 'workflow.event-source-unknown',
  'runtime-unknown-key': 'definition.unknown-key',
  'git-hook-disabled': 'trigger.git-hook-disabled',
  'spec-folder-missing': 'spec-folder-missing',
};

/** Fixtures that carry more than one defect on purpose, to prove one run reports them all. */
const MULTI_DEFECT = ['three-defects'];

interface Run {
  lines: string[];
  status: number | null;
}

/** One finding of the checker's --json document. */
interface Finding {
  status: string;
  id: string;
  message: string;
}

function run(target: string, ...flags: string[]): Run {
  const result = spawnSync(process.execPath, [CHECKER, target, ...flags], { env: isolatedEnv(), encoding: 'utf8' });
  return { lines: result.stdout.split('\n').filter((line) => line !== ''), status: result.status };
}

/** Run the checker with a given environment, for a test that seeds the queue's state folders. */
function runWith(env: NodeJS.ProcessEnv, target: string, ...flags: string[]): Run {
  const result = spawnSync(process.execPath, [CHECKER, target, ...flags], { env, encoding: 'utf8' });
  return { lines: result.stdout.split('\n').filter((line) => line !== ''), status: result.status };
}

/** Run the exported runCheck in a child process, for an option the command line does not take. */
function runCheckWith(env: NodeJS.ProcessEnv, target: string, options: Record<string, unknown>): Run {
  const script = [
    `require(${JSON.stringify(CHECKER)})`,
    `.runCheck(${JSON.stringify(target)}, { ...${JSON.stringify(options)}, env: process.env })`,
    '.then((result) => { console.log(result.lines.join("\\n")); process.exitCode = result.exitCode; });',
  ].join('');
  const result = spawnSync(process.execPath, ['-e', script], { env, encoding: 'utf8' });
  return { lines: result.stdout.split('\n').filter((line) => line !== ''), status: result.status };
}

/** A copy of one fixture inside a temp repository with no remote, with the fixture's root UTCP config when it has one. */
function copyFixture(name: string): string {
  const repo = tempRepo();
  cpSync(join(FIXTURES, name, 'bots'), join(repo, 'bots'), { recursive: true });
  const utcp = join(FIXTURES, name, UTCP_CONFIG);
  if (existsSync(utcp)) cpSync(utcp, join(repo, UTCP_CONFIG));
  return repo;
}

/** Every file under a folder, relative path to content. */
function tree(dir: string): Map<string, string> {
  const files = new Map<string, string>();
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.set(relative(dir, path), readFileSync(path, 'utf8'));
    }
  };
  walk(dir);
  return files;
}

/** Changed lines between two files, as a set difference of their lines. */
function lineChanges(before: string, after: string): number {
  const a = before.split('\n');
  const b = after.split('\n');
  return a.filter((line) => !b.includes(line)).length + b.filter((line) => !a.includes(line)).length;
}

/** The clean checkout a defect fixture is a copy of: workflow-clean for a workflow fixture, routine-clean for a routine fixture and clean for the rest. */
function baseOf(name: string): string {
  if (name.startsWith('workflow-')) return 'workflow-clean';
  return name.startsWith('routine-') ? 'routine-clean' : 'clean';
}

/** A clean checkout whose bot declares apps, so the checkout's UTCP config alone decides the verdict. */
function appsRepo(): string {
  const repo = copyFixture('clean');
  const bot = join(repo, 'bots', 'nightly-digest', 'BOT.md');
  writeFileSync(bot, readFileSync(bot, 'utf8').replace('isolation: shared', 'isolation: shared\napps: [github]'));
  return repo;
}

afterEach(() => cleanupTemp());

describe('fixtures', () => {
  it('has one defect fixture per hard invariant, plus the four clean ones and the multi-defect ones', () => {
    expect(Object.values(DEFECTS).sort()).toEqual([...HARD_INVARIANTS].sort());
    const folders = readdirSync(FIXTURES).filter((name) => statSync(join(FIXTURES, name)).isDirectory()).sort();
    expect(folders).toEqual(['clean', 'routine-clean', 'skills-clean', 'workflow-clean', ...MULTI_DEFECT, ...Object.keys(DEFECTS)].sort());
  });

  it('differs from the clean fixture by one injected defect each', () => {
    // A multi-defect fixture is not in DEFECTS, so this rule never reads it.
    for (const name of Object.keys(DEFECTS)) {
      const clean = tree(join(FIXTURES, baseOf(name)));
      const defect = tree(join(FIXTURES, name));
      const added = [...defect.keys()].filter((path) => !clean.has(path) && path !== UTCP_CONFIG);
      const removed = [...clean.keys()].filter((path) => !defect.has(path));
      const changed = [...clean.keys()].filter((path) => defect.has(path) && defect.get(path) !== clean.get(path));
      expect(removed, name).toEqual([]);
      expect(added.length + changed.length, name).toBe(1);
      // A changed file carries one dropped line (1) or one replaced line (2).
      for (const path of changed) {
        expect(lineChanges(clean.get(path) ?? '', defect.get(path) ?? ''), `${name}: ${path}`).toBeLessThanOrEqual(2);
      }
    }
  });

  it('prints the routine invariant for each defect fixture', () => {
    const clean = run(copyFixture('routine-clean'));
    expect(clean.status).toBe(0);
    expect(clean.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
    expect(clean.lines.some((line) => line.startsWith('PASS: routine-floor-15-minutes: '))).toBe(true);

    for (const [name, id] of Object.entries(DEFECTS)) {
      if (!name.startsWith('routine-')) continue;
      const result = run(copyFixture(name));
      expect(result.status, name).toBe(1);
      expect(result.lines.some((line) => line.startsWith(`FAIL: ${id}: `)), name).toBe(true);
    }
  });
});

describe('bot-check.cjs', () => {
  it('passes the clean fixture with exit 0 and only contract lines', () => {
    const result = run(copyFixture('clean'));
    expect(result.status).toBe(0);
    expect(result.lines.length).toBeGreaterThan(0);
    for (const line of result.lines) expect(line).toMatch(/^(PASS|FAIL|WARN|INFO): [\w.-]+: /);
    expect(result.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
  });

  for (const [name, id] of Object.entries(DEFECTS)) {
    const missing = name === 'skills-too-large' && !HAS_SKILLED
      ? ' (needs the sk-git skill)'
      : name === 'skills-over-budget' && !HAS_SKILLED
        ? ' (needs the sk-doc skill)'
        : '';
    it.skipIf(missing !== '')(`fails ${name} with exit 1 and the ${id} invariant${missing}`, () => {
      const result = run(copyFixture(name));
      expect(result.status).toBe(1);
      expect(result.lines.some((line) => line.startsWith(`FAIL: ${id}: `))).toBe(true);
    });
  }

  it('fails a bot named factory as reserved-id, the id the factory job takes', () => {
    const repo = copyFixture('clean');
    renameSync(join(repo, 'bots', 'nightly-digest'), join(repo, 'bots', 'factory'));
    const file = join(repo, 'bots', 'factory', 'BOT.md');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^id: .*$/m, 'id: factory'));
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines).toContain("FAIL: reserved-id: bots/factory/BOT.md: id factory is reserved for the repository's own agent");
  });

  it('fails a remote-less repository with no identity, and passes it once identity is set', () => {
    const repo = copyFixture('no-identity');
    const missing = run(repo);
    expect(missing.status).toBe(1);
    expect(missing.lines.filter((line) => line.startsWith('FAIL: identity-missing: '))).toHaveLength(1);

    writeFileSync(join(repo, 'bots', 'config.json'), JSON.stringify({ identity: 'local/tool' }));
    const declared = run(repo);
    expect(declared.status).toBe(0);
    expect(declared.lines.some((line) => line.includes('identity-missing'))).toBe(false);
  });

  it('fails a capped bot whose model has no price as cost-capped, the refusal its runs would end on, and passes a priced one', () => {
    const repo = copyFixture('clean');
    const capped = (model: string) => ['---', 'id: capped', 'trigger: {kind: manual}', `runtime: {kind: cli-codex, model: ${model}}`, 'isolation: shared', 'metered: true', 'gateway: true', 'budget: {maxCostUsd: 0.5}', '---', 'Answer.', ''].join('\n');
    mkdirSync(join(repo, 'bots', 'capped'));
    writeFileSync(join(repo, 'bots', 'capped', 'BOT.md'), capped('claude-test-model'));
    const unpriced = run(repo);
    expect(unpriced.status).toBe(1);
    expect(unpriced.lines).toContain('FAIL: cost-capped: bots/capped/BOT.md: cost-capped (unpriced:claude-test-model)');

    writeFileSync(join(repo, 'bots', 'capped', 'BOT.md'), capped('gpt-6-sol'));
    const priced = run(repo);
    expect(priced.lines.some((line) => line.startsWith('FAIL:')), priced.lines.join('\n')).toBe(false);
    expect(priced.lines).toContain('PASS: cost-cap: bots/capped/BOT.md: each request spends at most $0.5 through the gateway');
  });

  it('prints one INFO line for each bot that opted out of the locked start, and none for a locked one', () => {
    const repo = copyFixture('clean');
    const bot = (id: string, ...lines: string[]) => {
      mkdirSync(join(repo, 'bots', id));
      writeFileSync(join(repo, 'bots', id, 'BOT.md'), ['---', `id: ${id}`, 'trigger: {kind: manual}', ...lines, 'isolation: shared', '---', 'Answer.', ''].join('\n'));
    };
    bot('open-codex', 'runtime: {kind: cli-codex}', 'locked_start: false');
    bot('open-claude', 'runtime: {kind: cli-claude-code}', 'sandbox: read-only', 'locked_start: false');
    bot('locked', 'runtime: {kind: cli-codex}', 'locked_start: true');
    const result = run(repo);
    expect(result.status, result.lines.join('\n')).toBe(0);
    expect(result.lines.filter((line) => line.includes('locked-start'))).toEqual(['open-claude', 'open-codex'].map((id) => (
      `INFO: locked-start: bots/${id}/BOT.md: locked_start is false, so its runs load your own CLI config, servers and web search`
    )));
  });

  it('exits 2 when the target or its bots folder is missing', () => {
    const missing = run(join(tempRepo(), 'absent'));
    expect(missing.status).toBe(2);
    expect(missing.lines).toEqual([expect.stringMatching(/^FAIL: target-missing: .*absent/)]);
    expect(run(tempRepo()).status).toBe(2);
  });

  it('prints one INFO line and exits 0 for an empty bots folder', () => {
    const repo = tempRepo();
    mkdirSync(join(repo, 'bots'));
    writeFileSync(join(repo, 'bots', 'config.json'), JSON.stringify({ identity: 'local/tool' }));
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines.filter((line) => line.startsWith('INFO: no-definitions: '))).toHaveLength(1);
  });

  it('fails a folder whose name differs from its id, the definition the runner and installer refuse', () => {
    expect(ADVISORY_INVARIANTS).not.toContain('folder-id-mismatch');
    const clean = copyFixture('clean');
    renameSync(join(clean, 'bots', 'nightly-digest'), join(clean, 'bots', 'digest'));
    for (const result of [run(clean), run(clean, '--strict')]) {
      expect(result.status).toBe(1);
      expect(result.lines).toContainEqual(expect.stringMatching(/^FAIL: folder-id-mismatch: bots\/digest\/BOT\.md: folder digest differs from id nightly-digest$/));
      expect(result.lines.some((line) => line.startsWith('WARN:'))).toBe(false);
    }
  });

  it('writes nothing into the folder it checks', () => {
    const repo = copyFixture('clean');
    const before = tree(repo);
    run(repo);
    expect(tree(repo)).toEqual(before);
  });

  it('allows a worktree bot only while its shared-path list resolves', () => {
    const repo = copyFixture('clean');
    const bot = join(repo, 'bots', 'nightly-digest', 'BOT.md');
    writeFileSync(bot, readFileSync(bot, 'utf8').replace('isolation: shared', 'isolation: worktree'));
    expect(run(repo).lines).toContainEqual(expect.stringMatching(/^PASS: worktree-shared-paths: .* from launcher$/));

    const unresolved = spawnSync(process.execPath, [CHECKER, repo], {
      env: { ...isolatedEnv(), SPECKIT_WORKTREE_SHARED_PATHS: '/abs/node_modules' },
      encoding: 'utf8',
    });
    expect(unresolved.status).toBe(1);
    expect(unresolved.stdout).toMatch(/^FAIL: worktree-shared-paths-unresolved: bots\/nightly-digest\/BOT\.md: /m);
  });

  it('does not exit as a pass when it ends before its verdict', () => {
    const preload = join(tempDir('bots-stall-'), 'stall.cjs');
    // The loader never answers and nothing else keeps the process alive.
    writeFileSync(preload, [
      "const Module = require('node:module');",
      'const load = Module._load;',
      'const register = () => ({ import: () => new Promise(() => {}), unregister: async () => {} });',
      "Module._load = function (request, ...rest) { return request === 'tsx/esm/api' ? { register } : load.call(this, request, ...rest); };",
    ].join('\n'));
    const result = spawnSync(process.execPath, ['--require', preload, CHECKER, copyFixture('clean')], { env: isolatedEnv(), encoding: 'utf8' });
    expect(result.status, result.stdout + result.stderr).toBe(2);
  });

  it('exits 2 on an unknown option', () => {
    expect(run(copyFixture('clean'), '--fast').status).toBe(2);
  });
});

describe('the author loop', () => {
  /** The three-defect fixture with the clean bot beside it, so a scoped run has another bot to leave out. */
  function twoBotRepo(): string {
    const repo = copyFixture('three-defects');
    cpSync(join(FIXTURES, 'clean', 'bots', 'nightly-digest'), join(repo, 'bots', 'nightly-digest'), { recursive: true });
    return repo;
  }

  function runJson(repo: string, ...flags: string[]): { status: number | null; document: { bot: string | null; exitCode: number; failed: number; findings: Finding[] } } {
    const result = spawnSync(process.execPath, [CHECKER, repo, '--json', ...flags], { env: isolatedEnv(), encoding: 'utf8' });
    return { status: result.status, document: JSON.parse(result.stdout) };
  }

  it('every refusal: prints each defect of one file in one run', () => {
    const result = run(copyFixture('three-defects'));
    expect(result.status).toBe(1);
    expect(result.lines.filter((line) => line.startsWith('FAIL: '))).toEqual([
      'FAIL: definition.unknown-key: bots/three-defects/BOT.md: unknown-key (isolaton; did you mean isolation?)',
      'FAIL: definition.budget.maxIterations-invalid: bots/three-defects/BOT.md: budget.maxIterations-invalid (expected a positive integer)',
      'FAIL: definition.enabled-invalid: bots/three-defects/BOT.md: enabled-invalid (expected true or false)',
    ]);
  });

  it('json: prints one document for the named bot only and exits 1 on its refusals', () => {
    const { status, document } = runJson(twoBotRepo(), '--bot', 'three-defects');
    expect(status).toBe(1);
    expect(document).toMatchObject({ bot: 'three-defects', exitCode: 1, failed: 3 });
    expect(document.findings.filter((finding) => finding.status === 'FAIL').map((finding) => finding.id)).toEqual([
      'definition.unknown-key',
      'definition.budget.maxIterations-invalid',
      'definition.enabled-invalid',
    ]);
    // The repository checks the bot depends on stay; the other bot's findings do not.
    expect(document.findings.map((finding) => finding.id)).toContain('identity');
    expect(document.findings.some((finding) => finding.message.includes('nightly-digest'))).toBe(false);
  });

  it('json: passes a clean bot scoped beside a failing one with exit 0', () => {
    const { status, document } = runJson(twoBotRepo(), '--bot', 'nightly-digest');
    expect(status).toBe(0);
    expect(document).toMatchObject({ bot: 'nightly-digest', exitCode: 0, failed: 0 });
    expect(document.findings.some((finding) => finding.message.includes('three-defects'))).toBe(false);
  });

  /** The clean checkout plus a second bot, aaa-new, whose BOT.md carries the given extra line. */
  function clashRepo(extra: string, nightlyExtra?: string): string {
    const repo = copyFixture('clean');
    const clean = join(repo, 'bots', 'nightly-digest', 'BOT.md');
    const text = readFileSync(clean, 'utf8');
    mkdirSync(join(repo, 'bots', 'aaa-new'));
    writeFileSync(join(repo, 'bots', 'aaa-new', 'BOT.md'), text.replace('id: nightly-digest', `id: aaa-new\n${extra}`));
    if (nightlyExtra !== undefined) writeFileSync(clean, text.replace('id: nightly-digest', `id: nightly-digest\n${nightlyExtra}`));
    return repo;
  }

  it('scope: reports a shared alias under both bots, whichever folder sorts first', () => {
    const repo = clashRepo('alias: shared-alias', 'alias: shared-alias');
    for (const bot of ['aaa-new', 'nightly-digest']) {
      const result = run(repo, '--bot', bot);
      expect(result.status, bot).toBe(1);
      expect(result.lines, bot).toContainEqual(expect.stringMatching(/^FAIL: duplicate-alias: /));
    }
  });

  it('scope: reports an alias equal to another bot id under both bots', () => {
    const repo = clashRepo('alias: nightly-digest');
    for (const bot of ['aaa-new', 'nightly-digest']) {
      const result = run(repo, '--bot', bot);
      expect(result.status, bot).toBe(1);
      expect(result.lines, bot).toContainEqual(expect.stringMatching(/^FAIL: alias-id-clash: bots\/aaa-new\/BOT\.md: alias nightly-digest is the id of another bot$/));
    }
  });

  it('scope: keeps a workflow step finding for the bot the step names, and not for the other step bots', () => {
    const repo = copyFixture('workflow-step-precheck-mismatch');
    const review = run(repo, '--bot', 'review');
    expect(review.status).toBe(1);
    expect(review.lines).toContainEqual(expect.stringMatching(/^FAIL: workflow\.step-precheck-mismatch: /));
    const triage = run(repo, '--bot', 'triage');
    expect(triage.status).toBe(0);
    expect(triage.lines).toContainEqual(expect.stringMatching(/^PASS: workflow: bots\/review-chain\.workflow\.yaml parses/));
  });

  it('scope: reports the executor flag mismatch of the named bot and not of another', () => {
    const repo = copyFixture('executor-runtime-mismatch');
    cpSync(join(FIXTURES, 'clean', 'bots', 'nightly-digest'), join(repo, 'bots', 'other-digest'), { recursive: true });
    const other = join(repo, 'bots', 'other-digest', 'BOT.md');
    writeFileSync(other, readFileSync(other, 'utf8').replace('id: nightly-digest', 'id: other-digest'));
    const mismatched = runJson(repo, '--bot', 'nightly-digest');
    expect(mismatched.status).toBe(1);
    expect(mismatched.document.findings.filter((finding) => finding.status === 'FAIL').map((finding) => finding.id)).toEqual(['executor-runtime-mismatch']);
    expect(runJson(repo, '--bot', 'other-digest').status).toBe(0);
  });

  it('json: prints a usage refusal as one document too', () => {
    const repo = copyFixture('clean');
    for (const args of [['--json'], [repo, '--json', '--bogus'], [repo, '--json', '--bot']]) {
      const result = spawnSync(process.execPath, [CHECKER, ...args], { env: isolatedEnv(), encoding: 'utf8' });
      expect(result.status, args.join(' ')).toBe(2);
      expect(JSON.parse(result.stdout), args.join(' ')).toMatchObject({ exitCode: 2, failed: 1, findings: [{ status: 'FAIL', id: 'usage' }] });
    }
  });

  it('json: exits 2 naming a bot that has no folder, and refuses --bot with no id', () => {
    const { status, document } = runJson(twoBotRepo(), '--bot', 'absent');
    expect(status).toBe(2);
    expect(document.findings.filter((finding) => finding.status === 'FAIL')).toEqual([expect.objectContaining({ id: 'bot-missing' })]);
    expect(run(twoBotRepo(), '--bot').status).toBe(2);
    expect(run(twoBotRepo(), '--bot', '../clean').status).toBe(2);
  });
});

describe('the definition checks for settings that run nothing', () => {
  it('unknown-key: fails a misspelt runtime key by name with the near key as its hint', () => {
    const result = run(copyFixture('runtime-unknown-key'));
    expect(result.status).toBe(1);
    expect(result.lines).toContainEqual(
      'FAIL: definition.unknown-key: bots/nightly-digest/BOT.md: unknown-key (runtime.reasoning_effort; did you mean reasoningEffort?)',
    );
  });

  it('git-hook-disabled: fails a git-hook bot while gitHookTrigger is absent or false, and passes it once true', () => {
    const repo = copyFixture('git-hook-disabled');
    const config = join(repo, 'bots', 'config.json');
    const absent = run(repo);
    expect(absent.status).toBe(1);
    expect(absent.lines).toContainEqual(expect.stringMatching(/^FAIL: trigger\.git-hook-disabled: bots\/nightly-digest\/BOT\.md: .*gitHookTrigger/));

    writeFileSync(config, JSON.stringify({ identity: 'local/tool', gitHookTrigger: false }));
    expect(run(repo).lines.some((line) => line.startsWith('FAIL: trigger.git-hook-disabled: '))).toBe(true);

    writeFileSync(config, JSON.stringify({ identity: 'local/tool', gitHookTrigger: true }));
    const enabled = run(repo);
    expect(enabled.status).toBe(0);
    expect(enabled.lines.some((line) => line.includes('git-hook-disabled'))).toBe(false);
  });

  it('spec-folder: fails a spec_folder with no spec.md, and passes it once the folder holds one', () => {
    const repo = copyFixture('spec-folder-missing');
    const missing = run(repo);
    expect(missing.status).toBe(1);
    expect(missing.lines).toContainEqual(expect.stringMatching(/^FAIL: spec-folder-missing: bots\/nightly-digest\/BOT\.md: specs\/demo\/001-absent /));

    mkdirSync(join(repo, 'specs', 'demo', '001-absent'), { recursive: true });
    expect(run(repo).status).toBe(1);

    writeFileSync(join(repo, 'specs', 'demo', '001-absent', 'spec.md'), '# Spec\n');
    const present = run(repo);
    expect(present.status).toBe(0);
    expect(present.lines).toContainEqual('PASS: spec-folder: bots/nightly-digest/BOT.md: specs/demo/001-absent holds spec.md');
  });

  it('spec-folder: fails a spec_folder outside specs/ even when it holds a spec.md', () => {
    const repo = copyFixture('spec-folder-missing');
    const bot = join(repo, 'bots', 'nightly-digest', 'BOT.md');
    writeFileSync(bot, readFileSync(bot, 'utf8').replace('spec_folder: specs/demo/001-absent', 'spec_folder: docs'));
    mkdirSync(join(repo, 'docs'));
    writeFileSync(join(repo, 'docs', 'spec.md'), '# Spec\n');
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('FAIL: spec-folder-missing: bots/nightly-digest/BOT.md: docs '))).toBe(true);
  });
});

describe('the apps invariant', () => {
  it('keeps the INFO line for a bot that declares apps in a checkout with no UTCP config', () => {
    const repo = appsRepo();
    expect(existsSync(join(repo, UTCP_CONFIG))).toBe(false);
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines).toContainEqual(expect.stringMatching(/^INFO: apps-unknown-server: .*\.utcp_config\.json is not there, so no server name can be checked$/));
  });

  it('fails a bot that declares apps in a checkout whose UTCP config does not parse', () => {
    const repo = appsRepo();
    writeFileSync(join(repo, UTCP_CONFIG), '{ not json');
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines).toContainEqual(expect.stringMatching(/^FAIL: apps-unknown-server: .*\.utcp_config\.json does not read \(utcp-config-invalid: .*\), so the runner refuses this bot's runs until it reads$/));
  });
});

describe('the skills invariants', () => {
  it('refuses an unknown skill', () => {
    const unknown = run(copyFixture('skills-unknown'));
    expect(unknown.status).toBe(1);
    expect(unknown.lines.some((line) => line.startsWith('FAIL: skills-unknown: nightly-digest: no-such-skill'))).toBe(true);

    const clean = run(copyFixture('skills-clean'));
    expect(clean.status).toBe(0);
    expect(clean.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
    expect(clean.lines.some((line) => line.startsWith('PASS: skills: '))).toBe(true);
  });

  it.skipIf(!HAS_SKILLED)('resolves a reference to a hub mode without the caps, and refuses one that names no SKILL.md (needs the sk-code-review skill)', () => {
    const repo = copyFixture('skills-clean');
    const bot = join(repo, 'bots', 'nightly-digest', 'BOT.md');
    const original = readFileSync(bot, 'utf8');
    writeFileSync(bot, original.replace('skills: [system-skilled-bots]', 'skills: [{ref: sk-code/sk-code-review}]'));
    const pinned = run(repo);
    expect(pinned.status).toBe(0);
    expect(pinned.lines).toContain('PASS: skill-references: bots/nightly-digest/BOT.md: 1 reference(s) resolve under .skilled/skills, read by the child and never inlined');

    writeFileSync(bot, original.replace('skills: [system-skilled-bots]', 'skills: [{ref: sk-code/no-such-mode}]'));
    const unknown = run(repo);
    expect(unknown.status).toBe(1);
    expect(unknown.lines).toContain('FAIL: skills-unknown: nightly-digest: sk-code/no-such-mode');
  });

  it.skipIf(!HAS_SKILLED)('refuses a body over the per-skill cap (needs the sk-git skill)', () => {
    const result = run(copyFixture('skills-too-large'));
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('FAIL: skills-too-large: nightly-digest: sk-git is ') && line.endsWith(' bytes, over 16384'))).toBe(true);
  });

  it.skipIf(!HAS_SKILLED)('refuses a list over the total cap (needs the sk-code and sk-doc skills)', () => {
    const result = run(copyFixture('skills-over-budget'));
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('FAIL: skills-over-budget: nightly-digest: sk-doc takes the list to ') && line.endsWith(' bytes, over 20480'))).toBe(true);
  });
});

describe('WF-08 workflow invariants', () => {
  it('passes the clean workflow checkout with its workflow lines', () => {
    const result = run(copyFixture('workflow-clean'));
    expect(result.status).toBe(0);
    expect(result.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
    expect(result.lines).toContain('PASS: workflow: bots/review-chain.workflow.yaml parses as review-chain with 2 step(s)');
    expect(result.lines.some((line) => line.startsWith('PASS: workflow-steps: bots/review-chain.workflow.yaml: '))).toBe(true);
    expect(result.lines).toContain("PASS: workflow-chain: bots/review-chain.workflow.yaml: the drain follows 2 step(s) from sort under the step cap of 8, once an operator approves the file's sha256");
  });

  it('says the drain follows only eight steps of a nine-step workflow', () => {
    const repo = copyFixture('workflow-clean');
    const steps = ['what: sort the open issues nine times', 'steps:', '  - id: sort', '    bot: triage'];
    for (let index = 2; index <= 9; index += 1) {
      steps.push(`  - id: s${index}`, '    bot: triage', `    needs: [${index === 2 ? 'sort' : `s${index - 1}`}]`);
    }
    writeFileSync(join(repo, 'bots', 'review-chain.workflow.yaml'), `${steps.join('\n')}\n`);
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines).toContain('INFO: workflow-chain: bots/review-chain.workflow.yaml: the drain follows 8 of its 9 steps from sort and refuses the rest, because the step cap is 8');
  });

  it('says the drain starts no chain from a workflow whose first step needs another step', () => {
    const repo = copyFixture('workflow-clean');
    const path = join(repo, 'bots', 'review-chain.workflow.yaml');
    const fixture = readFileSync(path, 'utf8');
    const steps = [
      'steps:',
      '  - id: check',
      '    bot: review',
      '    precheck: "test -f notes/ready.md"',
      '    needs: [sort]',
      '  - id: sort',
      '    bot: triage',
    ];
    writeFileSync(path, `${fixture.slice(0, fixture.indexOf('steps:'))}${steps.join('\n')}\n`);
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines).toContain('INFO: workflow-chain: bots/review-chain.workflow.yaml: the drain starts no chain from it, because its first step check needs another step');
  });

  it('fails a step naming a missing bot with a FAIL line and exit 1', () => {
    const result = run(copyFixture('workflow-step-bot-unknown'));
    expect(result.status).toBe(1);
    expect(result.lines).toContain('FAIL: workflow.step-bot-unknown: bots/review-chain.workflow.yaml: step check names bot reviewer, which has no parsed bots/reviewer/BOT.md');
  });

  it('keeps a control character in a workflow file from forging a line', () => {
    const repo = copyFixture('workflow-clean');
    const path = join(repo, 'bots', 'review-chain.workflow.yaml');
    writeFileSync(path, readFileSync(path, 'utf8').replace('needs: [sort]', 'needs: ["zz\\nPASS: forged"]'));
    const result = run(repo);
    expect(result.status).toBe(1);
    const forged = result.lines.filter((line) => line.includes('forged'));
    expect(forged).toHaveLength(1);
    expect(forged[0]?.startsWith('FAIL: workflow.needs-unknown: ')).toBe(true);

    const forgedText = readFileSync(path, 'utf8');
    for (const separator of ['\u2028', '\u2029', '\u0085', '\u009b']) {
      writeFileSync(path, forgedText.replace('needs: ["zz\\nPASS: forged"]', `needs: ["zz${separator}x"]`));
      const separated = run(repo);
      expect(separated.status, separator).toBe(1);
      const needs = separated.lines.filter((line) => line.startsWith('FAIL: workflow.needs-unknown: '));
      expect(needs, separator).toHaveLength(1);
      expect(separated.lines.some((line) => line.includes(separator)), separator).toBe(false);
    }
  });

  it('fails each workflow defect fixture by its own id', () => {
    for (const [name, id] of Object.entries(DEFECTS)) {
      if (!name.startsWith('workflow-')) continue;
      const result = run(copyFixture(name));
      expect(result.status, name).toBe(1);
      expect(result.lines.some((line) => line.startsWith(`FAIL: ${id}: bots/review-chain.workflow.yaml: `)), name).toBe(true);
    }
  });

  it('passes the step once its bot declares the precheck it names', () => {
    const repo = copyFixture('workflow-step-precheck-mismatch');
    expect(run(repo).status).toBe(1);

    const bot = join(repo, 'bots', 'review', 'BOT.md');
    writeFileSync(bot, readFileSync(bot, 'utf8').replace('precheck: "test -f notes/ready.md"', 'precheck: "test -f notes/done.md"'));
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
  });

  it('checks workflow files when no BOT.md exists', () => {
    const repo = tempRepo();
    mkdirSync(join(repo, 'bots'));
    writeFileSync(join(repo, 'bots', 'config.json'), JSON.stringify({ identity: 'local/tool' }));
    writeFileSync(join(repo, 'bots', 'lone.workflow.yaml'), 'what: one step\nsteps:\n  - id: only\n    bot: ghost\n');
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('INFO: no-definitions: '))).toBe(true);
    expect(result.lines.some((line) => line.startsWith('FAIL: workflow.step-bot-unknown: bots/lone.workflow.yaml: step only names bot ghost'))).toBe(true);
  });

  it('advises on quarantined event requests and a large seen folder, and fails them under --strict', () => {
    expect([...ADVISORY_INVARIANTS].sort()).toEqual(['workflow.quarantined-events', 'workflow.seen-folder-large']);
    const env = isolatedEnv(tempDir('bots-state-'));
    const requests = identityStatePaths(userStateRoot(defaultRepoConfig(), env), 'local/tool').requests;
    const repo = copyFixture('workflow-clean');
    const clean = runWith(env, repo);
    expect(clean.status).toBe(0);
    expect(clean.lines.some((line) => line.startsWith('WARN:'))).toBe(false);

    mkdirSync(requests.quarantine, { recursive: true });
    writeFileSync(join(requests.quarantine, 'rq-1.json'), JSON.stringify({ source: 'clickup' }));
    writeFileSync(join(requests.quarantine, 'rq-1.json.reason.json'), '{}');
    writeFileSync(join(requests.quarantine, 'rq-2.json'), JSON.stringify({ source: 'cli' }));
    const advised = runWith(env, repo);
    expect(advised.status).toBe(0);
    expect(advised.lines).toContainEqual(expect.stringMatching(/^WARN: workflow\.quarantined-events: 1 event request\(s\) from clickup sit in .*, each with its reason file beside it$/));

    const strict = runWith(env, repo, '--strict');
    expect(strict.status).toBe(1);
    expect(strict.lines.some((line) => line.startsWith('FAIL: workflow.quarantined-events: '))).toBe(true);

    mkdirSync(requests.seen, { recursive: true });
    for (const name of ['m-1', 'm-2', 'm-3']) writeFileSync(join(requests.seen, name), '');
    expect(runWith(env, repo).lines.some((line) => line.startsWith('WARN: workflow.seen-folder-large: '))).toBe(false);
    const large = runCheckWith(env, repo, { seenLimit: 2 });
    expect(large.status).toBe(0);
    expect(large.lines.some((line) => line.startsWith('WARN: workflow.seen-folder-large: ') && line.endsWith(' holds 3 seen markers, over 2'))).toBe(true);
    expect(SEEN_FOLDER_ADVISORY_LIMIT).toBe(5000);
  }, 60_000);
});

describe('IO-37 the checker accepts several cron starts', () => {
  it('passes two cron starts and names both in the schedule line', () => {
    const repo = copyFixture('routine-clean');
    const digest = join(repo, 'bots', 'digest', 'BOT.md');
    const one = '    - {kind: cron, expression: "15 */6 * * *"}';
    writeFileSync(digest, readFileSync(digest, 'utf8').replace(one, `${one}\n    - {kind: cron, expression: "0 9 * * *"}`));
    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines.filter((line) => line.startsWith('FAIL:'))).toEqual([]);
    expect(result.lines.some((line) => line.startsWith('PASS: schedule: ') && line.includes('"15 */6 * * *" and "0 9 * * *"'))).toBe(true);
  });

  it('fails two starts whose merged slots come closer than 15 minutes', () => {
    const repo = copyFixture('routine-clean');
    const digest = join(repo, 'bots', 'digest', 'BOT.md');
    const one = '    - {kind: cron, expression: "15 */6 * * *"}';
    writeFileSync(digest, readFileSync(digest, 'utf8').replace(one, `${one}\n    - {kind: cron, expression: "20 */6 * * *"}`));
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('FAIL: routine-floor-15-minutes: '))).toBe(true);
  });

  it('fails a poll start under the floor as the intake does', () => {
    const repo = copyFixture('routine-clean');
    const digest = join(repo, 'bots', 'digest', 'BOT.md');
    const one = '    - {kind: cron, expression: "15 */6 * * *"}';
    const poll = '    - {kind: event, source: clickup, events: [taskStatusUpdated]}\n    - {kind: cron, expression: "* * * * *"}';
    writeFileSync(digest, readFileSync(digest, 'utf8').replace(one, poll));
    const result = run(repo);
    expect(result.status).toBe(1);
    expect(result.lines.some((line) => line.startsWith('FAIL: routine-floor-15-minutes: '))).toBe(true);
  });

  it('fails a cron start beside an event start of a source that has no poll', () => {
    for (const source of ['github', 'linear']) {
      const repo = copyFixture('routine-clean');
      const digest = join(repo, 'bots', 'digest', 'BOT.md');
      const one = '    - {kind: cron, expression: "15 */6 * * *"}';
      const starts = `    - {kind: event, source: ${source}, events: [push]}\n    - {kind: cron, expression: "*/30 * * * *"}`;
      writeFileSync(digest, readFileSync(digest, 'utf8').replace(one, starts));
      const result = run(repo);
      expect(result.status, source).toBe(1);
      expect(result.lines.some((line) => line.startsWith('FAIL: ') && line.includes('routine-event-source-unknown')), source).toBe(true);
    }
  });
});

describe('the acceptance stub', () => {
  it('acceptance: passes a bot whose stub reads, and prints its own line', () => {
    const repo = copyFixture('clean');
    writeFileSync(
      join(repo, 'bots', 'nightly-digest', 'acceptance.json'),
      JSON.stringify({ prompt: 'Review the change.', expect: { outcome: 'completed', answerContains: ['stub done'] } }),
    );

    const result = run(repo);
    expect(result.status).toBe(0);
    expect(result.lines).toContain('PASS: acceptance: bots/nightly-digest/acceptance.json states what one run of nightly-digest should produce');
    expect(result.lines.some((line) => line.startsWith('FAIL:'))).toBe(false);
  });

  it('acceptance-invalid: names the file and the first thing that did not read', () => {
    const result = run(copyFixture('acceptance-invalid'));
    expect(result.status).toBe(1);
    expect(result.lines).toContain('FAIL: acceptance-invalid: bots/nightly-digest/acceptance.json: unknown key: expects');
  });
});
