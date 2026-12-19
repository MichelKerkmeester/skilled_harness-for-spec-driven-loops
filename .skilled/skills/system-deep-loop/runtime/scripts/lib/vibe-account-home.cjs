// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Account Home
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const { acquireWriterLock } = require('./cli-guards.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// On macOS Vibe keeps its sign-in in one keychain slot for the whole user, so a home alone
// cannot switch the account. In file mode the sign-in lives in the home's own token file.
const VIBE_TOKEN_FILE = 'oidc_tokens.json';
// Names the sign-in as the mechanism and tells Vibe to ignore a shell API key, so the run
// bills the signed-in plan.
const VIBE_AUTH_FILE = 'auth_mechanism.json';
const VIBE_TOKEN_ENTRY = 'cli-oidc:v1:tokens';
// A file-mode home with no token file falls back to the keychain slot and so to whichever
// account signed in there last. VIBE_TEST_DISABLE_KEYRING is the only switch that turns
// that read off; its name says test, so the runner pins the Vibe version it was checked on.
const VIBE_POOL_ENV = Object.freeze({
  VIBE_TOKEN_STORE: 'file',
  VIBE_TEST_DISABLE_KEYRING: '1',
  VIBE_CLI_OIDC_ENABLED: '1',
});
// An exported provider key wins over the sign-in in headless mode, so a pooled run never
// carries one.
const VIBE_SHELL_KEY = 'MISTRAL_API_KEY';
// Vibe's own codes for a spent account. A spent budget has also come back as a
// `backend_error` whose message carries the provider's 402 body, which the shared quota
// patterns read from the message itself.
const VIBE_QUOTA_CODE_PATTERN = /usage[_-]?limit|billing[_-]?denied/i;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Written beside the target and renamed over it, so a reader never sees half a file. Vibe
// refuses a token file that is a symlink, so the result is always a plain file.
function writeFileAtomic(target, contents, mode) {
  const temp = path.join(path.dirname(target), `.${path.basename(target)}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(temp, contents, { mode });
  fs.renameSync(temp, target);
}

/**
 * When a home's sign-in stops being valid, in epoch seconds, or null when the home holds
 * no readable token file.
 *
 * @param {string} home - A Vibe home.
 * @returns {number|null} The access token's expiry.
 */
function tokenExpiresAt(home) {
  try {
    const outer = JSON.parse(fs.readFileSync(path.join(home, VIBE_TOKEN_FILE), 'utf8'));
    const inner = JSON.parse(outer.entries[VIBE_TOKEN_ENTRY]);
    return typeof inner.expires_at === 'number' ? inner.expires_at : null;
  } catch {
    return null;
  }
}

/**
 * True when a pool home holds a sign-in a run can be seeded from.
 *
 * @param {string} home - A Vibe pool home.
 * @returns {boolean} Whether the token file exists.
 */
function vibeHomeHasLogin(home) {
  return fs.existsSync(path.join(home, VIBE_TOKEN_FILE));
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

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Copy a pool account's sign-in into a run's own Vibe home, so the run uses that account
 * while its config, trust and hooks stay the run's own.
 *
 * @param {string} poolHome - The pool's Vibe home, signed in once by the operator.
 * @param {string} runHome - The run's disposable Vibe home.
 */
function seedVibeHome(poolHome, runHome) {
  fs.mkdirSync(runHome, { recursive: true });
  const tokens = fs.readFileSync(path.join(poolHome, VIBE_TOKEN_FILE));
  writeFileAtomic(path.join(runHome, VIBE_TOKEN_FILE), tokens, 0o600);
  const authPath = path.join(poolHome, VIBE_AUTH_FILE);
  if (fs.existsSync(authPath)) {
    writeFileAtomic(path.join(runHome, VIBE_AUTH_FILE), fs.readFileSync(authPath), 0o600);
  }
}

/**
 * Copy a run's sign-in back to its pool home when the run refreshed it. Each refresh hands
 * out a new refresh token, so a pool that kept only its first one would sign in with an
 * ever older grant.
 *
 * @param {string} runHome - The run's Vibe home.
 * @param {string} poolHome - The pool's Vibe home.
 * @returns {boolean} True when the pool's token file was replaced.
 */
function copyBackIfNewer(runHome, poolHome) {
  const runExpiry = tokenExpiresAt(runHome);
  if (runExpiry === null) return false;
  // The lock helper creates missing folders, so a pool home removed mid-run would come
  // back empty and take the sign-in silently; a missing home is an error instead.
  if (!fs.existsSync(poolHome)) throw new Error(`pool home ${poolHome} no longer exists`);
  // Parallel lineages share one pool home, and the newest refresh token must win, so
  // the pool read, compare and write run under one lock.
  const release = acquireWriterLock(path.join(poolHome, '.copy-back.lock'));
  try {
    const poolExpiry = tokenExpiresAt(poolHome);
    if (poolExpiry !== null && runExpiry <= poolExpiry) return false;
    writeFileAtomic(path.join(poolHome, VIBE_TOKEN_FILE), fs.readFileSync(path.join(runHome, VIBE_TOKEN_FILE)), 0o600);
    return true;
  } finally {
    release();
  }
}

/**
 * Remove the copied sign-in from a run's Vibe home. The run home sits inside the lineage
 * folder, which can be synced off the machine, and every attempt seeds the sign-in again,
 * so nothing later needs it.
 *
 * @param {string} runHome - The run's Vibe home.
 */
function clearVibeSignIn(runHome) {
  fs.rmSync(path.join(runHome, VIBE_TOKEN_FILE), { force: true });
  fs.rmSync(path.join(runHome, VIBE_AUTH_FILE), { force: true });
}

/**
 * The env a pooled Vibe child runs with: the file token store, no keychain fallback and
 * no shell provider key.
 *
 * @param {Object} env - The env the child would otherwise get.
 * @param {string} runHome - The run's seeded Vibe home.
 * @returns {Object} A new env object.
 */
function pooledVibeEnv(env, runHome) {
  const next = { ...env, ...VIBE_POOL_ENV, VIBE_HOME: runHome };
  delete next[VIBE_SHELL_KEY];
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  VIBE_AUTH_FILE,
  VIBE_POOL_ENV,
  VIBE_SHELL_KEY,
  VIBE_TOKEN_FILE,
  clearVibeSignIn,
  copyBackIfNewer,
  pooledVibeEnv,
  seedVibeHome,
  tokenExpiresAt,
  vibeExportErrorText,
  vibeHomeHasLogin,
};
