// ───────────────────────────────────────────────────────────────────
// MODULE: Recipe Test Support
// ───────────────────────────────────────────────────────────────────
//
// Fills a shipped recipe the way an operator does, for the gate over the
// gallery and for the suite of the factory's own recipes.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { parse as parseYaml } from 'yaml';

import { isolatedEnv, tempDir } from '../support.js';

export const SCRIPTS = resolve(import.meta.dirname, '..', '..', '..', 'scripts');
export const HELPER = join(SCRIPTS, 'recipe-instantiate.cjs');
export const RECIPES = resolve(import.meta.dirname, '..', '..', '..', 'assets', 'recipes');
// A recipe's definition ships as plain text, not markdown: the skill doc checks
// read every markdown file under assets/ as a skill doc, and a definition's
// {{token}} placeholders are not valid YAML until they are filled.
export const RECIPE_DEFINITION = 'bot.txt';

export const FACTORY_APPROVE = 'node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve ';

export interface Run {
  lines: string[];
  status: number | null;
  stdout: string;
}

// The deep-loop commands keep their state in a bound spec folder and run
// iterations through their own workflow, which starts agents or CLIs.
const SPEC_FOLDER_WORKFLOW = /\.skilled\/commands\/deep\/|\/deep:(review|research|loop)\b/;
const DISPATCH_BAN = /\b(dispatch|start|spawn|launch) (no|nothing)( other)? (agent|agents|subagent|sub-agent)\b|\bdo not (dispatch|spawn|start) (an|any|another|other) agents?\b/i;

/** The orders in a filled BOT.md that the workflow its body names cannot follow. */
export function workflowContradictions(bot: string): string[] {
  if (!SPEC_FOLDER_WORKFLOW.test(bot)) return [];
  const found: string[] = [];
  const bound = /^spec_folder:\s*(\S+)\s*$/m.exec(bot);
  if (bound === null || bound[1] === 'null' || bound[1] === '~') found.push('spec-folder-unbound');
  if (DISPATCH_BAN.test(bot)) found.push('dispatch-banned');
  return found;
}

/** Run the helper as an operator would, with an environment that hides this checkout's own git settings. */
export function run(...args: string[]): Run {
  const result = spawnSync(process.execPath, [HELPER, ...args], { encoding: 'utf8', env: isolatedEnv() });
  return { lines: result.stdout.split('\n').filter((line) => line !== ''), status: result.status, stdout: result.stdout };
}

/** The frontmatter of a filled BOT.md. */
export function frontmatterOf(bot: string): Record<string, unknown> {
  return parseYaml(bot.split('\n---\n')[0].replace(/^---\n/, '')) as Record<string, unknown>;
}

/** A checkout whose bots folder declares an identity, the one repository setting the written bot's check needs. */
export function identifiedCheckout(): string {
  const checkout = tempDir();
  mkdirSync(join(checkout, 'bots'));
  writeFileSync(join(checkout, 'bots', 'config.json'), JSON.stringify({ identity: 'local/recipes' }));
  return checkout;
}

/** An identified checkout holding the spec folder a recipe binds, so the check after a fill can pass, as the gate does. */
export function specCheckout(specFolder: string | undefined): string {
  const checkout = identifiedCheckout();
  if (specFolder !== undefined) {
    mkdirSync(join(checkout, specFolder), { recursive: true });
    writeFileSync(join(checkout, specFolder, 'spec.md'), '# Spec folder for the recipe test\n');
  }
  return checkout;
}
