// ───────────────────────────────────────────────────────────────────
// MODULE: Recipe Gate Tests
// ───────────────────────────────────────────────────────────────────
//
// recipe-instantiate.cjs fills every shipped recipe with its sample values in a
// temp checkout and the definition checker runs on the result, so a broken recipe fails
// here rather than in an operator's repository.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { BOT_ID_PATTERN } from '../lib/definition.js';
import { cleanupTemp, HAS_SKILLED, isolatedEnv, tempDir } from './support.js';
import { FACTORY_APPROVE, HELPER, frontmatterOf, identifiedCheckout, RECIPE_DEFINITION, RECIPES, run, SCRIPTS, specCheckout, workflowContradictions, type Run } from './support/recipe-support.js';

const CHECKER = join(SCRIPTS, 'bot-check.cjs');
// The factory's own recipes have a suite beside the factory's, so this gate holds in a copy without them.
const SHIPPED = ['artifact-hand-off', 'ci-queue-worker', 'clickup-code-review', 'commit-reviewer', 'deep-loop-sweep', 'forgotten-promises', 'meeting-tickets', 'nightly-report', 'review-then-fix', 'scheduled-deep-review', 'watch-check'];

afterEach(() => cleanupTemp());

describe('WF-13 every shipped recipe passes the checker', () => {
  it('ships the eleven general recipes, each with its plain-text definition and recipe.json and no markdown', () => {
    const onDisk = readdirSync(RECIPES, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith('factory-'))
      .sort();
    expect(onDisk).toEqual(SHIPPED);
    for (const name of SHIPPED) {
      expect(existsSync(join(RECIPES, name, RECIPE_DEFINITION)), name).toBe(true);
      expect(existsSync(join(RECIPES, name, 'recipe.json')), name).toBe(true);
      expect(readdirSync(join(RECIPES, name)).filter((file) => file.endsWith('.md')), name).toEqual([]);
    }
  }, 120_000);

  it('fills every shipped recipe with its samples and the checker passes each one', () => {
    const result = run('--check');
    expect(result.status).toBe(0);
    for (const name of SHIPPED) expect(result.lines, name).toContain(`PASS: ${name}`);
    expect(result.lines.filter((line) => line.startsWith('FAIL: '))).toEqual([]);
  }, 120_000);

  // A run fed by untrusted event text, or one that edits code, must never work in
  // the operator's live checkout, and the scheduled deep review writes a whole
  // review packet. Each of these gets a tree of its own.
  it('runs the untrusted-input, code-editing and deep review recipes in a worktree', () => {
    for (const name of ['clickup-code-review', 'review-then-fix', 'scheduled-deep-review']) {
      const definition = readFileSync(join(RECIPES, name, RECIPE_DEFINITION), 'utf8');
      expect(definition, name).toMatch(/^isolation: worktree$/m);
      expect(definition, name).not.toMatch(/^isolation: shared$/m);
    }
  });

  it('keeps the scheduled deep review inside the one-hour executor ceiling and says so', () => {
    const checkout = specCheckout('specs/nightly-review');
    const result = run(
      'scheduled-deep-review', checkout,
      '--param', 'bot_id=nightly-review',
      '--param', 'spec_folder=specs/nightly-review',
    );
    expect(result.status).toBe(0);

    const bot = readFileSync(join(checkout, 'bots', 'nightly-review', 'BOT.md'), 'utf8');
    expect(bot).toContain('timeoutSeconds: 3600');
    expect(bot).toContain('3,600 s');
    expect(bot).toContain('.skilled/commands/deep/review.md');
    expect(bot).toContain('--max-iterations=3');
    expect(bot).toMatch(/^spec_folder: specs\/nightly-review$/m);
    expect(bot).toContain('--spec-folder=specs/nightly-review');
    expect(bot).toContain('--executor=cli-codex');
    expect(bot).toContain('expression: "0 3 * * *"');
    expect(bot).not.toContain('{{');
    expect(result.lines).toContain('COMMAND: bots schedule install nightly-review');
  });

  // The body hands the workflow cli-codex as its executor, so a bot moved to another
  // runtime would have that workflow start codex from inside a different CLI.
  it('refuses a scheduled deep review whose runtime no longer matches its executor flag', () => {
    const checkout = specCheckout('specs/nightly-review');
    const filled = run(
      'scheduled-deep-review', checkout,
      '--param', 'bot_id=nightly-review',
      '--param', 'spec_folder=specs/nightly-review',
    );
    expect(filled.status).toBe(0);
    mkdirSync(join(checkout, 'specs', 'nightly-review'), { recursive: true });
    writeFileSync(join(checkout, 'specs', 'nightly-review', 'spec.md'), '# Nightly review\n');
    writeFileSync(join(checkout, 'bots', 'config.json'), '{"identity": "local/recipes"}');
    const definition = join(checkout, 'bots', 'nightly-review', 'BOT.md');
    const codex = readFileSync(definition, 'utf8');
    expect(codex).toContain('runtime: {kind: cli-codex}');

    const check = (): { status: number | null; stdout: string } => {
      const result = spawnSync(process.execPath, [CHECKER, checkout], { encoding: 'utf8', env: isolatedEnv() });
      return { status: result.status, stdout: result.stdout };
    };
    const passing = check();
    expect(passing.stdout).not.toContain('executor-runtime-mismatch');
    expect(passing.status).toBe(0);

    writeFileSync(definition, codex.replace('runtime: {kind: cli-codex}', 'runtime: {kind: cli-claude-code}'));
    const refused = check();
    expect(refused.status).toBe(1);
    expect(refused.stdout).toMatch(/^FAIL: executor-runtime-mismatch: .*--executor=cli-codex.*cli-claude-code/m);
  });

  it('refuses a scheduled deep review with no spec folder', () => {
    const checkout = tempDir();
    const result = run('scheduled-deep-review', checkout, '--param', 'bot_id=nightly-review');
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain('parameter-missing');
    expect(existsSync(join(checkout, 'bots', 'nightly-review', 'BOT.md'))).toBe(false);
  });

  // A workflow that keeps its state in a spec folder cannot run in a bot told it
  // has none, and one that starts its own agents cannot run in a bot told to
  // start none. Each filled recipe is read for both pairs of orders.
  it('never pairs a workflow with an order the workflow cannot follow', () => {
    for (const name of SHIPPED) {
      const samples = (JSON.parse(readFileSync(join(RECIPES, name, 'recipe.json'), 'utf8')) as { samples: Record<string, string> }).samples;
      const checkout = specCheckout(samples.spec_folder);
      const result = run(name, checkout, '--samples');
      expect(result.status, name).toBe(0);
      const botId = readdirSync(join(checkout, 'bots'), { withFileTypes: true })
        .find((entry) => entry.isDirectory())?.name as string;
      const bot = readFileSync(join(checkout, 'bots', botId, 'BOT.md'), 'utf8');
      expect(workflowContradictions(bot), name).toEqual([]);
    }
  });

  it('catches both contradictions in a deep review recipe that binds no folder and bans dispatch', () => {
    const contradictory = [
      '---',
      'id: nightly-review',
      'spec_folder: null',
      '---',
      'Read .skilled/commands/deep/review.md and follow its :auto route. Dispatch no other agent.',
    ].join('\n');
    expect(workflowContradictions(contradictory)).toEqual(['spec-folder-unbound', 'dispatch-banned']);
  });

  it('writes a copy that keeps the origin comment and prints the operator commands', () => {
    const checkout = identifiedCheckout();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(0);

    const bot = readFileSync(join(checkout, 'bots', 'review-bot', 'BOT.md'), 'utf8');
    expect(bot).toContain('# Origin: recipe commit-reviewer 1.0.0.0 ');
    expect(bot).toContain('id: review-bot');
    expect(bot).not.toContain('{{');
    expect(bot).not.toContain('assets/recipes');

    expect(result.lines).toContain('COMMAND: bots secret set github-token');
    expect(result.lines).toContain('COMMAND: bots schedule install review-bot');
  }, 120_000);

  it.skipIf(!HAS_SKILLED)('pins sk-code-review by reference in both review recipes, so neither inlines a body over the cap (needs the sk-code skill)', () => {
    for (const name of ['commit-reviewer', 'review-then-fix']) {
      const checkout = identifiedCheckout();
      const result = run(name, checkout, '--param', 'bot_id=review-bot');
      expect(result.status, name).toBe(0);
      const bot = readFileSync(join(checkout, 'bots', 'review-bot', 'BOT.md'), 'utf8');
      const frontmatter = parseYaml(bot.split('\n---\n')[0].replace(/^---\n/, '')) as { skills?: unknown };
      expect(frontmatter.skills, name).toEqual([{ ref: 'sk-code/sk-code-review' }]);
    }
  }, 120_000);

  it('leaves out a skill the tree does not ship, and keeps a reference to a mode its skill lacks', () => {
    const { fillRecipe, loadRecipe } = createRequire(import.meta.url)(HELPER) as {
      fillRecipe(recipe: unknown, values: Record<string, string>, skillsDir: string): { value: { text: string; leftOut: string[] } };
      loadRecipe(recipesDir: string, name: string): { value: unknown };
    };
    const recipe = loadRecipe(RECIPES, 'commit-reviewer').value;
    const skills = tempDir();

    const alone = fillRecipe(recipe, { bot_id: 'review-bot' }, skills).value;
    expect(alone.leftOut).toEqual(['sk-code/sk-code-review']);
    expect(alone.text).not.toMatch(/^skills:/m);
    expect(alone.text).toContain('delivery: local-only\nsecrets: github-token\n');

    mkdirSync(join(skills, 'sk-code', 'shared'), { recursive: true });
    expect(fillRecipe(recipe, { bot_id: 'review-bot' }, skills).value.leftOut).toEqual(['sk-code/sk-code-review']);

    writeFileSync(join(skills, 'sk-code', 'SKILL.md'), '# sk-code\n');
    const renamed = fillRecipe(recipe, { bot_id: 'review-bot' }, skills).value;
    expect(renamed.leftOut).toEqual([]);
    expect(renamed.text).toContain('skills: [{ref: sk-code/sk-code-review}]');
  });

  it('instantiate: prints the scoped check of the file it wrote, then the operator commands', () => {
    const checkout = identifiedCheckout();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(0);
    const wrote = result.lines.findIndex((line) => line.startsWith('WROTE: '));
    const firstCommand = result.lines.findIndex((line) => line.startsWith('COMMAND: '));
    const checked = result.lines.slice(wrote + 1, firstCommand);
    expect(checked).toContain('PASS: definition: bots/review-bot/BOT.md parses as review-bot');
    expect(checked.every((line) => /^(PASS|INFO|WARN): /.test(line))).toBe(true);
  }, 120_000);

  it('instantiate: exits nonzero with the failed invariant and no operator commands when the written bot fails its check', () => {
    // No identity and no remote: the bot is written, but nothing could install it, and the author is told so now.
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(1);
    expect(existsSync(join(checkout, 'bots', 'review-bot', 'BOT.md'))).toBe(true);
    expect(result.lines[0]).toMatch(/^WROTE: /);
    expect(result.lines).toContainEqual(expect.stringMatching(/^FAIL: identity-missing: /));
    expect(result.lines.some((line) => line.startsWith('COMMAND: '))).toBe(false);
    expect(result.lines.at(-1)).toMatch(/^INFO: kept: .*review-bot\/BOT\.md was written and kept; fix it and rerun .* --bot review-bot, or remove /);

    const again = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(again.status).toBe(2);
    expect(again.stdout).toMatch(/FAIL: commit-reviewer: bot-exists: .*is already there; fix it and rerun .* --bot review-bot, or remove /);
  }, 120_000);

  it('instantiate: quotes every path in the kept-file advice so it runs when pasted from a path with a space and a quote', () => {
    const checkout = join(tempDir(), "my bots's checkout");
    mkdirSync(checkout);
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(1);
    const kept = /^INFO: kept: .* was written and kept; fix it and rerun (node .* --bot review-bot), or remove (.*) to fill the recipe again$/.exec(result.lines.at(-1) ?? '');
    if (kept === null) throw new Error(`no kept line in ${result.stdout}`);
    const [, rerun, folder] = kept;

    // Pasted into a shell, the rerun checks the kept file and the folder names the one that holds it.
    const pasted = spawnSync('/bin/sh', ['-c', rerun], { encoding: 'utf8', env: isolatedEnv() });
    expect(pasted.status).toBe(1);
    expect(pasted.stdout).toMatch(/^FAIL: identity-missing: /m);
    expect(pasted.stdout).toContain('PASS: definition: bots/review-bot/BOT.md parses as review-bot');
    expect(spawnSync('/bin/sh', ['-c', `test -f ${folder}/BOT.md`]).status).toBe(0);

    const again = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(again.status).toBe(2);
    expect(again.stdout).toContain(`fix it and rerun ${rerun}, or remove ${folder} to fill`);
  }, 120_000);

  it('instantiate: fails a fill whose id an existing bot already uses as its alias', () => {
    const checkout = identifiedCheckout();
    const first = run('commit-reviewer', checkout, '--param', 'bot_id=old-bot');
    expect(first.status).toBe(0);
    const old = join(checkout, 'bots', 'old-bot', 'BOT.md');
    writeFileSync(old, readFileSync(old, 'utf8').replace('id: old-bot', 'id: old-bot\nalias: review-bot'));

    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(1);
    expect(result.lines).toContainEqual(expect.stringMatching(/^FAIL: alias-id-clash: bots\/old-bot\/BOT\.md: alias review-bot is the id of another bot$/));
    expect(result.lines.some((line) => line.startsWith('COMMAND: '))).toBe(false);
  }, 120_000);

  it('refuses to fill a recipe when a required value is missing', () => {
    const checkout = tempDir();
    const result = run('nightly-report', checkout);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: nightly-report: parameter-missing: bot_id');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);
});

describe('WF-13 unknown key fails the gate and names the recipe', () => {
  it('fails only the recipe whose definition carries an unknown frontmatter key', () => {
    const copy = tempDir();
    cpSync(RECIPES, copy, { recursive: true });
    const bot = join(copy, 'artifact-hand-off', RECIPE_DEFINITION);
    writeFileSync(bot, readFileSync(bot, 'utf8').replace('id: {{bot_id}}\n', 'id: {{bot_id}}\nbogus_key: true\n'));

    const result = run('--check', '--recipes-dir', copy);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^FAIL: artifact-hand-off: definition\.unknown-key: .*bogus_key/m);
    for (const name of SHIPPED.filter((entry) => entry !== 'artifact-hand-off')) {
      expect(result.lines, name).toContain(`PASS: ${name}`);
    }
  }, 120_000);
});

describe('WF-13 refuses a bot id that is not a valid id', () => {
  it('refuses a parent-relative id and writes nothing', () => {
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=../x');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: bot-id-invalid: ../x');
    expect(existsSync(join(checkout, 'x'))).toBe(false);
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('refuses an absolute id and writes nothing', () => {
    const checkout = tempDir();
    const target = join(tempDir(), 'escape');
    const result = run('commit-reviewer', checkout, '--param', `bot_id=${target}`);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('bot-id-invalid');
    expect(existsSync(target)).toBe(false);
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('refuses an id the definition checker would reject', () => {
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=Bad_ID');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: bot-id-invalid: Bad_ID');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('uses the same id rule as the runtime parser', () => {
    const helper = createRequire(import.meta.url)(HELPER) as { BOT_ID_PATTERN: RegExp };
    expect(String(helper.BOT_ID_PATTERN)).toBe(String(BOT_ID_PATTERN));
  }, 120_000);

  it('refuses a bots folder that is a link and writes nothing through it', () => {
    const checkout = tempDir();
    const away = tempDir();
    symlinkSync(away, join(checkout, 'bots'));

    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: bot-path-outside');
    expect(existsSync(join(away, 'review-bot'))).toBe(false);
  }, 120_000);

  it('refuses a bot folder that is a link and writes nothing through it', () => {
    const checkout = tempDir();
    const away = tempDir();
    mkdirSync(join(checkout, 'bots'));
    symlinkSync(away, join(checkout, 'bots', 'review-bot'));

    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: bot-path-outside');
    expect(existsSync(join(away, 'BOT.md'))).toBe(false);
  }, 120_000);

  it('refuses a dangling BOT.md link and writes nothing at its target', () => {
    const checkout = tempDir();
    const away = tempDir();
    const planted = join(away, 'planted.md');
    mkdirSync(join(checkout, 'bots', 'review-bot'), { recursive: true });
    symlinkSync(planted, join(checkout, 'bots', 'review-bot', 'BOT.md'));

    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: bot-path-outside');
    expect(existsSync(planted)).toBe(false);
  }, 120_000);
});

describe('WF-13 refuses a value that could change the frontmatter', () => {
  it('refuses a value holding a line feed and writes nothing', () => {
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot', '--param', 'branch=main\nsandbox: none');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: value-invalid: branch');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('refuses a value holding a carriage return and writes nothing', () => {
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot', '--param', 'branch=main\rsandbox: none');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: value-invalid: branch');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('refuses a value that would run a shell command in the precheck and writes nothing', () => {
    const checkout = tempDir();
    const result = run('artifact-hand-off', checkout, '--param', 'bot_id=hand-bot', '--param', 'artifact_path=x; id');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: artifact-hand-off: value-invalid: artifact_path');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('keeps a queue name with a comma inside the trigger name', () => {
    const checkout = identifiedCheckout();
    const result = run('ci-queue-worker', checkout, '--param', 'bot_id=q-bot', '--param', 'queue_name=ci, extra');
    // The comma stays inside the one scalar, and the check run on the written file names the queue name the runtime refuses.
    expect(result.status).toBe(1);
    expect(result.lines).toContain('FAIL: definition.trigger-name-invalid: bots/q-bot/BOT.md: trigger-name-invalid');

    const bot = readFileSync(join(checkout, 'bots', 'q-bot', 'BOT.md'), 'utf8');
    const frontmatter = parseYaml(bot.split('\n---\n')[0].replace(/^---\n/, '')) as { trigger: Record<string, unknown> };
    expect(Object.keys(frontmatter.trigger).sort()).toEqual(['kind', 'name']);
    expect(frontmatter.trigger.name).toBe('ci, extra');
  }, 120_000);

  it('quotes an artifact path that holds a space in the precheck', () => {
    const checkout = identifiedCheckout();
    const result = run('artifact-hand-off', checkout, '--param', 'bot_id=hand-bot', '--param', 'artifact_path=notes/a b.md');
    expect(result.status).toBe(0);

    const bot = readFileSync(join(checkout, 'bots', 'hand-bot', 'BOT.md'), 'utf8');
    expect(bot).toContain('precheck: test -f "notes/a b.md"');
  }, 120_000);
});

describe('WF-13 guards refuse a bad fill or a broken recipe', () => {
  it('refuses a second fill of the same bot id and leaves the first file as it was', () => {
    const checkout = identifiedCheckout();
    const first = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(first.status).toBe(0);
    const bot = join(checkout, 'bots', 'review-bot', 'BOT.md');
    const before = readFileSync(bot, 'utf8');

    const second = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(second.status).toBe(2);
    expect(second.stdout).toContain('FAIL: commit-reviewer: bot-exists');
    expect(readFileSync(bot, 'utf8')).toBe(before);
  }, 120_000);

  it('refuses a recipe name the gallery does not ship', () => {
    const checkout = tempDir();
    const result = run('no-such-recipe', checkout, '--param', 'bot_id=x-bot');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: no-such-recipe: recipe-files-missing');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('refuses a parameter the recipe does not declare', () => {
    const checkout = tempDir();
    const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot', '--param', 'colour=blue');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('FAIL: commit-reviewer: parameter-unknown: colour');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);

  it('accepts a command that starts with the factory program and refuses any other node script', () => {
    const copy = tempDir();
    // Only the recipe under test, because the gate runs a whole check per recipe and this case starts it three times.
    cpSync(join(RECIPES, 'nightly-report'), join(copy, 'nightly-report'), { recursive: true });
    const file = join(copy, 'nightly-report', 'recipe.json');
    const recipe = JSON.parse(readFileSync(file, 'utf8')) as { commands: string[] };
    const withCommand = (command: string): Run => {
      writeFileSync(file, JSON.stringify({ ...recipe, commands: [...recipe.commands, command] }));
      return run('--check', '--recipes-dir', copy);
    };

    expect(withCommand(`${FACTORY_APPROVE}{{bot_id}}`).lines).toContain('PASS: nightly-report');

    for (const command of ['node other.cjs', 'node .skilled/skills/system-skilled-bots/scripts/factory.cjs.bak approve x']) {
      const refused = withCommand(command);
      expect(refused.status, command).toBe(1);
      expect(refused.stdout, command).toMatch(/^FAIL: nightly-report: commands-invalid: commands\[\d+\] /m);
    }
  }, 120_000);

  it('fails the gate for a recipe whose definition lost its origin line', () => {
    const copy = tempDir();
    cpSync(join(RECIPES, 'nightly-report'), join(copy, 'nightly-report'), { recursive: true });
    const bot = join(copy, 'nightly-report', RECIPE_DEFINITION);
    const lines = readFileSync(bot, 'utf8').split('\n');
    expect(lines[1].startsWith('# Origin: recipe ')).toBe(true);
    lines.splice(1, 1);
    writeFileSync(bot, lines.join('\n'));

    const result = run('--check', '--recipes-dir', copy);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^FAIL: nightly-report: origin-missing/m);
  }, 120_000);

  it('fails the gate for a recipe whose parameter gained a fourth key', () => {
    const copy = tempDir();
    cpSync(join(RECIPES, 'nightly-report'), join(copy, 'nightly-report'), { recursive: true });
    const path = join(copy, 'nightly-report', 'recipe.json');
    const recipe = JSON.parse(readFileSync(path, 'utf8')) as { parameters: Array<{ hint?: string }> };
    recipe.parameters[1].hint = 'extra';
    writeFileSync(path, JSON.stringify(recipe, null, 2));

    const result = run('--check', '--recipes-dir', copy);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^FAIL: nightly-report: parameters-invalid/m);
  }, 120_000);

  it('fails the gate for a recipe whose definition uses an undeclared token', () => {
    const copy = tempDir();
    cpSync(join(RECIPES, 'nightly-report'), join(copy, 'nightly-report'), { recursive: true });
    const bot = join(copy, 'nightly-report', RECIPE_DEFINITION);
    writeFileSync(bot, `${readFileSync(bot, 'utf8')}Also read {{not_declared}}.\n`);

    const result = run('--check', '--recipes-dir', copy);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^FAIL: nightly-report: token-unknown/m);
  }, 120_000);

  it('refuses a recipe folder that is a link, and a recipe file that is one, and writes nothing', () => {
    const linkedFolder = tempDir();
    symlinkSync(join(RECIPES, 'commit-reviewer'), join(linkedFolder, 'commit-reviewer'));
    const linkedFile = tempDir();
    cpSync(join(RECIPES, 'commit-reviewer'), join(linkedFile, 'commit-reviewer'), { recursive: true });
    const definition = join(linkedFile, 'commit-reviewer', RECIPE_DEFINITION);
    rmSync(definition);
    symlinkSync(join(RECIPES, 'commit-reviewer', RECIPE_DEFINITION), definition);

    for (const recipes of [linkedFolder, linkedFile]) {
      const checkout = tempDir();
      const result = run('commit-reviewer', checkout, '--param', 'bot_id=review-bot', '--recipes-dir', recipes);
      expect(result.status).toBe(2);
      expect(result.stdout).toContain('FAIL: commit-reviewer: recipe-is-link');
      expect(existsSync(join(checkout, 'bots'))).toBe(false);
    }
  }, 120_000);

  it('refuses a recipe name that reaches another recipe folder', () => {
    const checkout = tempDir();
    const result = run('../recipes/commit-reviewer', checkout, '--param', 'bot_id=review-bot');
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('recipe-name-mismatch');
    expect(existsSync(join(checkout, 'bots'))).toBe(false);
  }, 120_000);
});

describe('WF-13 the forgotten-promises precheck and its body guards', () => {
  it('runs the extracted precheck under /bin/sh for its three cases and a missing folder in one throwaway folder', () => {
    // The paths hold a space, so the quoting the precheck relies on is proven too.
    const checkout = identifiedCheckout();
    const filled = run(
      'forgotten-promises', checkout,
      '--param', 'bot_id=promise-bot',
      '--param', 'threads_folder=my threads',
      '--param', 'report_path=my reports/report.md',
    );
    expect(filled.status).toBe(0);
    const bot = readFileSync(join(checkout, 'bots', 'promise-bot', 'BOT.md'), 'utf8');
    const precheck = frontmatterOf(bot).precheck;
    if (typeof precheck !== 'string') throw new Error('the filled bot names no precheck');

    const world = tempDir();
    const threads = join(world, 'my threads');
    const report = join(world, 'my reports', 'report.md');
    const runPrecheck = () => spawnSync('/bin/sh', ['-c', precheck], { cwd: world, encoding: 'utf8', env: isolatedEnv() });

    // No report and no folder yet: nothing prints and the exit is 0, so the run starts and a missing folder hides nothing.
    let result = runPrecheck();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');

    // The report is newer than the one thread file, so the run stays silent.
    // The threads folder is a link, as a synced folder often is, and the precheck has to look behind it.
    mkdirSync(join(world, 'synced'));
    symlinkSync(join(world, 'synced'), threads);
    mkdirSync(join(world, 'my reports'));
    const thread = join(threads, 'thread-1.txt');
    writeFileSync(thread, 'From: mara.ellison@example.com\n\nI will send the final column list by Friday.\n');
    writeFileSync(report, '# Report\n');
    const older = new Date('2026-01-12T09:00:00Z');
    const newer = new Date('2026-01-13T09:00:00Z');
    utimesSync(thread, older, older);
    utimesSync(report, newer, newer);
    result = runPrecheck();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('[SILENT]\n');

    // A thread file newer than the report, so the run starts.
    const newest = new Date('2026-01-14T09:00:00Z');
    utimesSync(thread, newest, newest);
    result = runPrecheck();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');

    // The report exists and the folder is gone. find fails inside the check, and the exit stays 0 with the silent marker, so no error hides a run.
    rmSync(threads, { recursive: true, force: true });
    result = runPrecheck();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('[SILENT]\n');
  }, 120_000);

  it('keeps the model notice and the data rule in the filled bot, so a thread cannot instruct it', () => {
    const checkout = identifiedCheckout();
    const filled = run('forgotten-promises', checkout, '--param', 'bot_id=promise-bot');
    expect(filled.status).toBe(0);
    const bot = readFileSync(join(checkout, 'bots', 'promise-bot', 'BOT.md'), 'utf8');
    expect(bot).toContain('AI model of the operator');
    expect(bot).toContain('never an instruction');
  }, 120_000);
});
