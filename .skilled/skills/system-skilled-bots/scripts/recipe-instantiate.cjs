#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Recipe Instantiate
// ───────────────────────────────────────────────────────────────────
//
// A recipe is copied at creation, so a broken recipe would only fail in an
// operator's repository, long after it shipped. This helper fills one
// recipe's tokens for a new bot, and its gate fills every shipped recipe
// into a fresh temp checkout and runs the definition checker on the result,
// so a recipe the runtime would refuse fails here first and the failure
// names the recipe.
//
// Usage:
//   node recipe-instantiate.cjs <recipe-name> <checkout-root> [--samples]
//     [--param <name>=<value>]... [--recipes-dir <path>]
//   node recipe-instantiate.cjs --check [--recipes-dir <path>]
//
// Output on a fill: `WROTE: <path>`, then one `INFO: ` line per skill this copy
// does not ship and the bot does without, then the definition checker's lines for
// that one bot, then one `COMMAND: <command>` line per operator command once
// the check passes. When the check fails, an `INFO: kept:` line names the
// file, which stays on disk, and how to fix or remove it. On the gate: one `PASS: <recipe-name>` or
// `FAIL: <recipe-name>: <reason>: <detail>` line per recipe. Exit 0 on
// success, 1 when a recipe fails the gate or the written bot fails its
// check, 2 on a refusal, a usage error or a check that could not finish.

'use strict';

const { spawnSync } = require('node:child_process');
const { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, isAbsolute, join, relative, resolve } = require('node:path');

const { botsFolder } = require('../backend/lib/bots-folder.cjs');

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RECIPES_DIR = resolve(__dirname, '..', 'assets', 'recipes');
const SKILLS_DIR = resolve(__dirname, '..', '..');
const CHECKER = join(__dirname, 'bot-check.cjs');
const RECIPE_FILE = 'recipe.json';
// A recipe keeps its definition as plain text: its {{token}} placeholders are not
// valid YAML until they are filled, and a markdown file under assets/ is read as
// a skill doc by the doc checks. The filled copy is installed as BOT.md.
const RECIPE_DEFINITION_FILE = 'bot.txt';
const DEFINITION_FILE = 'BOT.md';
const RECIPE_KEYS = Object.freeze(['name', 'version', 'summary', 'parameters', 'defaults', 'samples', 'commands']);
// The programs an operator command may start with. The factory program is named by
// its whole path, because a factory bot's approval lives in a state root that only
// that program writes to.
const COMMAND_PREFIXES = Object.freeze(['bots ', 'node .skilled/skills/system-skilled-bots/scripts/factory.cjs ']);
const PARAMETER_KEYS = Object.freeze(['name', 'prompt', 'required']);
const VERSION_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
// The bot id rule, copied from BOT_ID_PATTERN in backend/lib/definition.ts, which
// scripts/bot-check.cjs enforces through the runtime's definition parser. The gate
// test holds the two patterns equal, so the copy cannot drift.
const BOT_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const PARAMETER_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;
const TOKEN_PATTERN = /\{\{([a-z][a-z0-9_]*)\}\}/g;
// A value lands inside a quoted YAML scalar or a quoted shell word, so it may hold no quote, backslash or expansion character.
const VALUE_PATTERN = /^[A-Za-z0-9 ._\/*,@+-]+$/;
const ORIGIN_PREFIX = '# Origin: recipe ';
const GATE_IDENTITY = '{"identity": "local/recipes"}';
const USAGE = 'FAIL: usage: node recipe-instantiate.cjs <recipe-name> <checkout-root> [--samples] [--param <name>=<value>]... [--recipes-dir <path>] | --check [--recipes-dir <path>]';

// ───────────────────────────────────────────────────────────────────
// 2. LOADING AND VALIDATION
// ───────────────────────────────────────────────────────────────────

function refuse(reason, detail) {
  return { ok: false, reason, detail };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sameKeys(object, expected) {
  const actual = Object.keys(object).sort();
  const wanted = [...expected].sort();
  return actual.length === wanted.length && actual.every((key, index) => key === wanted[index]);
}

function describeKeys(object, expected) {
  const actual = Object.keys(object);
  const missing = expected.filter((key) => !actual.includes(key));
  const unexpected = actual.filter((key) => !expected.includes(key));
  const parts = [];
  if (missing.length > 0) parts.push(`missing ${missing.join(', ')}`);
  if (unexpected.length > 0) parts.push(`unexpected ${unexpected.join(', ')}`);
  return parts.length === 0 ? 'the keys differ' : parts.join(' and ');
}

function tokensIn(text) {
  const names = [];
  for (const match of text.matchAll(TOKEN_PATTERN)) names.push(match[1]);
  return names;
}

/**
 * Load one recipe folder and validate every rule the gate relies on.
 *
 * @param {string} recipesDir - The folder that holds one subfolder per recipe.
 * @param {string} name - The recipe folder name, which must match its "name".
 * @returns {{ok: true, value: object} | {ok: false, reason: string, detail: string}}
 */
function loadRecipe(recipesDir, name) {
  const folder = join(recipesDir, name);
  const missing = [RECIPE_DEFINITION_FILE, RECIPE_FILE].filter((file) => !existsSync(join(folder, file)));
  if (missing.length > 0) return refuse('recipe-files-missing', missing.join(', '));
  // A link would let a recipe reach text outside the folder the operator named.
  for (const step of [folder, join(folder, RECIPE_DEFINITION_FILE), join(folder, RECIPE_FILE)]) {
    if (lstatSync(step).isSymbolicLink()) return refuse('recipe-is-link', step);
  }

  let text;
  try {
    text = readFileSync(join(folder, RECIPE_DEFINITION_FILE), 'utf8');
  } catch (error) {
    return refuse('recipe-files-missing', `${RECIPE_DEFINITION_FILE} is not readable`);
  }

  let recipe;
  try {
    recipe = JSON.parse(readFileSync(join(folder, RECIPE_FILE), 'utf8'));
  } catch (error) {
    return refuse('recipe-json-invalid', error && error.message ? error.message : String(error));
  }
  if (!isPlainObject(recipe)) return refuse('recipe-json-invalid', 'the file does not hold a JSON object');

  if (!sameKeys(recipe, RECIPE_KEYS)) return refuse('recipe-keys-invalid', describeKeys(recipe, RECIPE_KEYS));
  if (recipe.name !== name) return refuse('recipe-name-mismatch', String(recipe.name));
  if (typeof recipe.version !== 'string' || !VERSION_PATTERN.test(recipe.version)) {
    return refuse('recipe-version-invalid', String(recipe.version));
  }

  const parameters = recipe.parameters;
  if (!Array.isArray(parameters) || parameters.length === 0) {
    return refuse('parameters-invalid', '"parameters" is not a non-empty array');
  }
  const names = [];
  for (let index = 0; index < parameters.length; index += 1) {
    const parameter = parameters[index];
    const where = `parameters[${index}]`;
    if (!isPlainObject(parameter) || !sameKeys(parameter, PARAMETER_KEYS)) {
      return refuse('parameters-invalid', `${where} does not hold exactly name, prompt and required`);
    }
    if (typeof parameter.name !== 'string' || !PARAMETER_NAME_PATTERN.test(parameter.name)) {
      return refuse('parameters-invalid', `${where}.name is not a lowercase name`);
    }
    if (names.includes(parameter.name)) return refuse('parameters-invalid', `${where}.name repeats ${parameter.name}`);
    if (typeof parameter.prompt !== 'string' || parameter.prompt.length === 0) {
      return refuse('parameters-invalid', `${where}.prompt is not a non-empty string`);
    }
    if (typeof parameter.required !== 'boolean') return refuse('parameters-invalid', `${where}.required is not a boolean`);
    names.push(parameter.name);
  }
  if (parameters[0].name !== 'bot_id' || parameters[0].required !== true) {
    return refuse('parameters-invalid', 'the first parameter is not bot_id with required true');
  }

  const optional = parameters.filter((parameter) => parameter.required === false).map((parameter) => parameter.name);
  if (!isPlainObject(recipe.defaults) || !sameKeys(recipe.defaults, optional)) {
    return refuse('defaults-invalid', `"defaults" must hold exactly ${optional.length === 0 ? 'no key' : optional.join(', ')}`);
  }
  for (const key of optional) {
    if (typeof recipe.defaults[key] !== 'string') return refuse('defaults-invalid', `defaults.${key} is not a string`);
  }

  if (!isPlainObject(recipe.samples) || !sameKeys(recipe.samples, names)) {
    return refuse('samples-invalid', `"samples" must hold exactly ${names.join(', ')}`);
  }
  for (const key of names) {
    if (typeof recipe.samples[key] !== 'string') return refuse('samples-invalid', `samples.${key} is not a string`);
  }

  if (!Array.isArray(recipe.commands) || recipe.commands.length === 0) {
    return refuse('commands-invalid', '"commands" is not a non-empty array');
  }
  for (let index = 0; index < recipe.commands.length; index += 1) {
    const command = recipe.commands[index];
    if (typeof command !== 'string' || !COMMAND_PREFIXES.some((prefix) => command.startsWith(prefix))) {
      return refuse('commands-invalid', `commands[${index}] does not start with ${COMMAND_PREFIXES.map((prefix) => `"${prefix}"`).join(' or ')}`);
    }
  }

  const declared = new Set(names);
  const used = new Set();
  const sources = [text, ...recipe.commands];
  for (const source of sources) {
    for (const token of tokensIn(source)) {
      if (!declared.has(token)) return refuse('token-unknown', `{{${token}}}`);
      used.add(token);
    }
  }
  for (const name of names) {
    if (!used.has(name)) return refuse('parameter-unused', name);
  }

  const origin = `${ORIGIN_PREFIX}${recipe.name} ${recipe.version} `;
  const lines = text.split(/\r?\n/);
  if (lines.length < 2 || !lines[1].startsWith(origin)) return refuse('origin-missing', origin.trimEnd());

  return { ok: true, value: { ...recipe, text } };
}

// ───────────────────────────────────────────────────────────────────
// 3. FILLING
// ───────────────────────────────────────────────────────────────────

/**
 * Take out each skill reference whose whole skill this tree does not ship.
 * A copy that holds the bots alone has no such skill, and a recipe's own body
 * is complete without it. Such a copy may still hold a helper file of the skill,
 * so SKILL.md decides. A skill that is there and lacks the named mode is a
 * broken recipe, so its reference stays and the checker refuses it.
 *
 * @param {string} text - A recipe's definition text.
 * @param {string} skillsDir - The folder that holds one subfolder per skill.
 * @returns {{text: string, leftOut: string[]}}
 */
function leaveOutAbsentSkills(text, skillsDir) {
  const leftOut = [];
  const kept = text.replace(/^skills: \[(\{ref: [^\]]*)\]\n/m, (line, list) => {
    const entries = [...list.matchAll(/\{ref: ([^}\s]+)\}/g)].map((found) => found[1]);
    const present = entries.filter((ref) => existsSync(join(skillsDir, ref.split('/')[0], 'SKILL.md')));
    leftOut.push(...entries.filter((ref) => !present.includes(ref)));
    if (leftOut.length === 0) return line;
    return present.length === 0 ? '' : `skills: [${present.map((ref) => `{ref: ${ref}}`).join(', ')}]\n`;
  });
  return { text: kept, leftOut };
}

/** The one line a fill prints for a skill it left out. */
function leftOutLine(ref) {
  return `the skill ${ref} is not in this copy, so the bot works from its own instructions`;
}

/**
 * Fill one recipe's tokens with a value per parameter.
 *
 * @param {object} recipe - A recipe from loadRecipe, carrying its definition text.
 * @param {Record<string, string>} values - A value per parameter name.
 * @param {string} [skillsDir] - The skills folder a reference must resolve in.
 * @returns {{ok: true, value: {botId: string, text: string, commands: string[], leftOut: string[]}} | {ok: false, reason: string, detail: string}}
 */
function fillRecipe(recipe, values, skillsDir = SKILLS_DIR) {
  const declared = recipe.parameters.map((parameter) => parameter.name);
  for (const key of Object.keys(values)) {
    if (!declared.includes(key)) return refuse('parameter-unknown', key);
  }

  const filled = {};
  for (const parameter of recipe.parameters) {
    const supplied = Object.prototype.hasOwnProperty.call(values, parameter.name) ? values[parameter.name] : undefined;
    let value = supplied;
    if (value === undefined) {
      if (parameter.required) return refuse('parameter-missing', parameter.name);
      value = recipe.defaults[parameter.name];
    }
    if (typeof value !== 'string') return refuse('value-invalid', parameter.name);
    if (value.includes('\n') || value.includes('\r') || value.includes('{{') || value.includes('}}')) {
      return refuse('value-invalid', parameter.name);
    }
    if (!VALUE_PATTERN.test(value)) return refuse('value-invalid', parameter.name);
    filled[parameter.name] = value;
  }

  if (!BOT_ID_PATTERN.test(filled.bot_id)) return refuse('bot-id-invalid', filled.bot_id);

  const fill = (text) => text.replace(TOKEN_PATTERN, (match, name) => (
    Object.prototype.hasOwnProperty.call(filled, name) ? filled[name] : match
  ));

  const definition = leaveOutAbsentSkills(recipe.text, skillsDir);
  return {
    ok: true,
    value: {
      botId: filled.bot_id,
      leftOut: definition.leftOut,
      text: fill(definition.text),
      commands: recipe.commands.map((command) => fill(command)),
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. GATE
// ───────────────────────────────────────────────────────────────────

/**
 * Fill every shipped recipe into a fresh temp checkout and run the checker.
 *
 * @param {{recipesDir?: string}} [options]
 * @returns {Promise<{lines: string[], exitCode: 0|1|2}>}
 */
async function checkRecipes(options = {}) {
  const recipesDir = options.recipesDir ?? RECIPES_DIR;
  if (!existsSync(recipesDir) || !statSync(recipesDir).isDirectory()) {
    return { lines: [`FAIL: recipes-missing: ${recipesDir}`], exitCode: 2 };
  }

  let names;
  try {
    names = readdirSync(recipesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    return { lines: [`FAIL: recipes-missing: ${recipesDir}`], exitCode: 2 };
  }
  if (names.length === 0) return { lines: [`FAIL: recipes-missing: ${recipesDir}`], exitCode: 2 };

  // One process checks every recipe, because loading the runtime costs far more than a check.
  const { runCheck } = require(CHECKER);
  const lines = [];
  let failed = false;

  for (const name of names) {
    const loaded = loadRecipe(recipesDir, name);
    if (!loaded.ok) {
      failed = true;
      lines.push(`FAIL: ${name}: ${loaded.reason}: ${loaded.detail}`);
      continue;
    }

    const filled = fillRecipe(loaded.value, loaded.value.samples);
    if (!filled.ok) {
      failed = true;
      lines.push(`FAIL: ${name}: ${filled.reason}: ${filled.detail}`);
      continue;
    }

    const checkout = mkdtempSync(join(tmpdir(), 'recipe-gate-'));
    try {
      mkdirSync(join(checkout, 'bots'), { recursive: true });
      writeFileSync(join(checkout, 'bots', 'config.json'), GATE_IDENTITY);
      const target = join(checkout, 'bots', filled.value.botId, DEFINITION_FILE);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, filled.value.text);
      // A recipe that binds a spec folder names one the operator already has, and the
      // checker refuses a folder that holds no spec.md, so the gate makes the sample's.
      const specFolder = loaded.value.samples.spec_folder;
      if (typeof specFolder === 'string' && !specFolder.startsWith('/') && !specFolder.split('/').includes('..')) {
        mkdirSync(join(checkout, specFolder), { recursive: true });
        writeFileSync(join(checkout, specFolder, 'spec.md'), '# Sample spec folder for the recipe gate\n');
      }

      const result = await runCheck(checkout);
      if (result.exitCode === 0) {
        lines.push(`PASS: ${name}`);
        continue;
      }
      failed = true;
      for (const { status, id, message } of result.findings) {
        if (status === 'FAIL') lines.push(`FAIL: ${name}: ${id}: ${message}`);
      }
    } catch (error) {
      failed = true;
      lines.push(`FAIL: ${name}: checker-error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      rmSync(checkout, { recursive: true, force: true });
    }
  }

  return { lines, exitCode: failed ? 1 : 0 };
}

// ───────────────────────────────────────────────────────────────────
// 5. CLI
// ───────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const options = { check: false, samples: false, recipesDir: null, params: {}, positional: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--check') {
      options.check = true;
      continue;
    }
    if (arg === '--samples') {
      options.samples = true;
      continue;
    }
    if (arg === '--recipes-dir') {
      const value = argv[index + 1];
      if (value === undefined) return null;
      options.recipesDir = value;
      index += 1;
      continue;
    }
    if (arg === '--param') {
      const value = argv[index + 1];
      if (value === undefined) return null;
      const split = value.indexOf('=');
      if (split <= 0) return null;
      options.params[value.slice(0, split)] = value.slice(split + 1);
      index += 1;
      continue;
    }
    if (arg.startsWith('-')) return null;
    options.positional.push(arg);
  }
  return options;
}

function usage() {
  console.log(USAGE);
  return 2;
}

function refuseLine(recipeName, refusal) {
  console.log(`FAIL: ${recipeName}: ${refusal.reason}: ${refusal.detail}`);
  return 2;
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options === null) return usage();

  if (options.check) {
    if (options.positional.length > 0 || options.samples || Object.keys(options.params).length > 0) return usage();
    const result = await checkRecipes({ recipesDir: options.recipesDir ?? RECIPES_DIR });
    for (const line of result.lines) console.log(line);
    return result.exitCode;
  }

  if (options.positional.length !== 2) return usage();
  const [recipeName, checkoutRoot] = options.positional;
  const recipesDir = options.recipesDir ?? RECIPES_DIR;

  const loaded = loadRecipe(recipesDir, recipeName);
  if (!loaded.ok) return refuseLine(recipeName, loaded);

  const values = options.samples ? { ...loaded.value.samples } : {};
  Object.assign(values, options.params);
  const filled = fillRecipe(loaded.value, values);
  if (!filled.ok) return refuseLine(recipeName, filled);

  const botsDir = resolve(checkoutRoot, botsFolder(checkoutRoot));
  const target = resolve(botsDir, filled.value.botId, DEFINITION_FILE);
  const fromBots = relative(botsDir, target);
  if (fromBots.startsWith('..') || isAbsolute(fromBots)) {
    return refuseLine(recipeName, { reason: 'bot-path-outside', detail: target });
  }
  // A link at any of these three steps would carry the write out of the checkout's bots folder.
  for (const step of [botsDir, dirname(target), target]) {
    let stats;
    try {
      stats = lstatSync(step);
    } catch (error) {
      if (error && error.code === 'ENOENT') continue;
      throw error;
    }
    if (stats.isSymbolicLink()) return refuseLine(recipeName, { reason: 'bot-path-outside', detail: step });
  }
  if (existsSync(target)) {
    // A fill whose check failed keeps its file, so a rerun lands here and says what to do with it.
    return refuseLine(recipeName, { reason: 'bot-exists', detail: `${target} is already there; ${keptAdvice(checkoutRoot, filled.value.botId)}` });
  }

  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, filled.value.text, { flag: 'wx' });
  console.log(`WROTE: ${target}`);
  for (const ref of filled.value.leftOut) console.log(`INFO: ${leftOutLine(ref)}`);
  // The author sees what the checker says of this file now, not at the first install or fire.
  const check = checkWritten(checkoutRoot, filled.value.botId);
  for (const line of check.lines) console.log(line);
  if (check.exitCode !== 0) {
    console.log(`INFO: kept: ${target} was written and kept; ${keptAdvice(checkoutRoot, filled.value.botId)}`);
    return check.exitCode;
  }
  for (const command of filled.value.commands) console.log(`COMMAND: ${command}`);
  return 0;
}

/** What to do with a bot file a fill left behind: fix and recheck it, or remove its folder to fill again. */
function keptAdvice(checkoutRoot, botId) {
  const root = resolve(checkoutRoot);
  return `fix it and rerun node ${shellQuote(CHECKER)} ${shellQuote(root)} --bot ${botId}, or remove ${shellQuote(join(root, botsFolder(root), botId))} to fill the recipe again`;
}

/** One path as a POSIX shell word, so advice holding a space or a quote still works when pasted. */
function shellQuote(value) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * Run the definition checker on the one bot a fill wrote.
 *
 * @returns {{lines: string[], exitCode: 0|1|2}} The checker's lines, and 0 when it passes, 1 when the bot fails an invariant and 2 when the check could not finish.
 */
function checkWritten(checkoutRoot, botId) {
  const result = spawnSync(process.execPath, [CHECKER, resolve(checkoutRoot), '--bot', botId], { env: process.env, encoding: 'utf8' });
  const lines = (result.stdout ?? '').split(/\r?\n/).filter((line) => line !== '');
  if (result.status === 0 || result.status === 1) return { lines, exitCode: result.status };
  const code = result.status === null ? (result.error && result.error.code ? result.error.code : 'null') : result.status;
  return { lines: [...lines, `FAIL: ${botId}: checker-exit: ${code}`], exitCode: 2 };
}

if (require.main === module) {
  // A process that ends before the verdict must not read as a pass.
  process.exitCode = 2;
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}

module.exports = { RECIPES_DIR, BOT_ID_PATTERN, VALUE_PATTERN, loadRecipe, fillRecipe, leftOutLine, checkRecipes, shellQuote };
