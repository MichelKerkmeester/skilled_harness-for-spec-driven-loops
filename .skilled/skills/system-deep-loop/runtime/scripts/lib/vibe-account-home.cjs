// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Shared Sign-In
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Vibe's default macOS Keychain service for the OIDC sign-in. Vibe serializes refreshes
// across processes with a lock keyed to the OS user and this slot, not to VIBE_HOME, so
// runs with different temp homes share one sign-in safely.
const VIBE_KEYCHAIN_SERVICE = 'ai.mistral.vibe.oidc';
// An exported provider key wins over the sign-in in headless mode, so a Vibe run never
// carries one.
const VIBE_SHELL_KEY = 'MISTRAL_API_KEY';
// A private token copy forks the shared sign-in. Mistral rotates refresh tokens, so two
// runs refreshing their own copies revoke the sign-in for every other run. The runner
// leaves these unset and the dispatch hard rule refuses a command that sets them.
const VIBE_TOKEN_ENV_KEYS = Object.freeze([
  'VIBE_TOKEN_STORE',
  'VIBE_TEST_DISABLE_KEYRING',
  'VIBE_CLI_OIDC_ENABLED',
]);
// Vibe's own codes for a spent account. A spent budget has also come back as a
// `backend_error` whose message carries the provider's 402 body, which the shared quota
// patterns read from the message itself.
const VIBE_QUOTA_CODE_PATTERN = /usage[_-]?limit|billing[_-]?denied/i;
const VIBE_SIGN_IN_HINT = 'sign in with vibe --setup';
// Without an OS keyring Vibe keeps the sign-in in this file of its home, and the choice between
// the plan and an API key in the other one.
const VIBE_TOKEN_FILE = 'oidc_tokens.json';
const VIBE_MECHANISM_FILE = 'auth_mechanism.json';
// Set to `api_key`, this variable makes Vibe pass over the plan sign-in for one run.
const VIBE_MECHANISM_ENV = 'VIBE_AUTH_MECHANISM';

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The operator's own ~/.vibe folder. A run gets its own disposable home instead, so its
 * trust store, journal and hooks never land there. The one exception is a host that keeps the
 * plan sign-in in a file of this folder, where vibeFileSignInHome hands the folder to the run.
 *
 * @param {Object} [env] - Environment that carries HOME.
 * @returns {string} Absolute operator Vibe home path.
 */
function resolveVibeOperatorHome(env = process.env) {
  return path.join(env.HOME || os.homedir(), '.vibe');
}

/**
 * True when the macOS Keychain holds Vibe's OIDC sign-in entry. Only the entry's presence
 * is read. `security` runs with all output discarded and without `-w`, so no secret ever
 * reaches this process or its logs.
 *
 * @param {Object} [env] - Environment that carries PATH.
 * @returns {boolean} Whether the keychain entry exists.
 */
function vibeKeychainSignInPresent(env = process.env) {
  const result = spawnSync('security', ['find-generic-password', '-s', VIBE_KEYCHAIN_SERVICE], {
    env,
    stdio: ['ignore', 'ignore', 'ignore'],
    timeout: 5000,
  });
  return !result.error && result.status === 0;
}

/**
 * Fail closed when the shared keychain sign-in is absent.
 *
 * @param {Object} [env] - Environment that carries PATH.
 * @throws {Error} When the keychain entry does not exist.
 */
function assertVibeKeychainSignIn(env = process.env) {
  if (vibeKeychainSignInPresent(env)) return;
  throw new Error(`no Vibe keychain sign-in (${VIBE_KEYCHAIN_SERVICE}), ${VIBE_SIGN_IN_HINT}`);
}

/**
 * The operator's Vibe home when it holds a plan sign-in in a file, or null.
 *
 * Vibe refuses a linked token file and replaces the file on every renewal, and its renewal lock
 * lies beside that file. So runs share this sign-in only by sharing the whole home. The token
 * file is never opened here. The mechanism file holds no secret, and it must name the plan:
 * otherwise a key stored in the same home could bill the API budget.
 *
 * @param {Object} [env] - Environment that carries HOME.
 * @param {string} [platform] - The host platform. macOS keeps the sign-in in its Keychain.
 * @returns {string|null} Absolute home path, or null without a usable sign-in.
 */
function vibeFileSignInHome(env = process.env, platform = process.platform) {
  if (platform === 'darwin') return null;
  const home = resolveVibeOperatorHome(env);
  try {
    const tokens = fs.lstatSync(path.join(home, VIBE_TOKEN_FILE));
    if (!tokens.isFile() || tokens.size === 0) return null;
    const choice = JSON.parse(fs.readFileSync(path.join(home, VIBE_MECHANISM_FILE), 'utf8'));
    return choice !== null && typeof choice === 'object' && choice.mechanism === 'oidc' ? home : null;
  } catch {
    return null;
  }
}

/**
 * The error a Vibe export record names, as text the shared quota patterns read, or an
 * empty string. A spent-account code is spelled as a usage limit, so the code decides even
 * when the message wording changes.
 *
 * @param {Object|null} exportRecord - A parsed export.json.
 * @returns {string} The error text.
 */
function vibeExportErrorText(exportRecord) {
  const error = exportRecord && typeof exportRecord === 'object' ? exportRecord.error : null;
  if (!error || typeof error !== 'object') return '';
  const code = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message : '';
  if (VIBE_QUOTA_CODE_PATTERN.test(code)) return `usage limit reached (vibe ${code}): ${message}`;
  return message;
}

/**
 * The env a Vibe child runs with: its own disposable VIBE_HOME, the shared keychain
 * sign-in, no token-store switches and no shell provider key.
 *
 * @param {Object} env - The env the child would otherwise get.
 * @param {string} runHome - The run's disposable Vibe home.
 * @returns {Object} A new env object.
 */
function nativeVibeEnv(env, runHome) {
  const next = { ...env, VIBE_HOME: runHome };
  delete next[VIBE_SHELL_KEY];
  for (const key of VIBE_TOKEN_ENV_KEYS) delete next[key];
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  VIBE_KEYCHAIN_SERVICE,
  VIBE_MECHANISM_ENV,
  VIBE_SHELL_KEY,
  VIBE_SIGN_IN_HINT,
  VIBE_TOKEN_ENV_KEYS,
  assertVibeKeychainSignIn,
  nativeVibeEnv,
  resolveVibeOperatorHome,
  vibeExportErrorText,
  vibeFileSignInHome,
  vibeKeychainSignInPresent,
};
