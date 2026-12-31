// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Folder
// ───────────────────────────────────────────────────────────────────
// CommonJS, because the CLI and the recipe script ask this before they load the TypeScript runtime.

'use strict';

const { existsSync, lstatSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

/** The bots folder in the root of a repository. */
const ROOT_BOTS_FOLDER = 'bots';

/** The bots folder of a repository that keeps its bots with the rest of Skilled. */
const SKILLED_BOTS_FOLDER = '.skilled/.bots';

function isRealFolder(path) {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function holdsBots(folder) {
  try {
    return existsSync(join(folder, 'config.json')) || readdirSync(folder).some((name) => existsSync(join(folder, name, 'BOT.md')));
  } catch {
    return false;
  }
}

/**
 * The folder that holds the bots of a checkout, relative to its root. The one
 * in the root wins. A linked `.skilled` belongs to another checkout, so its
 * bots are never taken for the bots of this one.
 *
 * @param {string} checkoutRoot - The repository checkout
 * @returns {string} `bots` or `.skilled/.bots`
 */
function botsFolder(checkoutRoot) {
  if (existsSync(join(checkoutRoot, ROOT_BOTS_FOLDER))) return ROOT_BOTS_FOLDER;
  const folder = join(checkoutRoot, SKILLED_BOTS_FOLDER);
  const isOwn = isRealFolder(join(checkoutRoot, '.skilled')) && isRealFolder(folder);
  return isOwn && holdsBots(folder) ? SKILLED_BOTS_FOLDER : ROOT_BOTS_FOLDER;
}

/**
 * Whether a checkout-relative path lies in either bots folder.
 *
 * @param {string} path - A path with forward slashes
 * @returns {boolean} True for a file under `bots/` or `.skilled/.bots/`
 */
function isInBotsFolder(path) {
  return path.startsWith(`${ROOT_BOTS_FOLDER}/`) || path.startsWith(`${SKILLED_BOTS_FOLDER}/`);
}

module.exports = { ROOT_BOTS_FOLDER, SKILLED_BOTS_FOLDER, botsFolder, isInBotsFolder };
