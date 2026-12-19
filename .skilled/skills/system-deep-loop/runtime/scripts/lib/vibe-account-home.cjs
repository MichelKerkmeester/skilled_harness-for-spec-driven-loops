// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Native Sign-In
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const os = require('os');
const path = require('path');
const { acquireWriterLock } = require('./cli-guards.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The native home holds the operator's one Vibe sign-in. A test may point at another home
// with VIBE_NATIVE_HOME, and nothing else changes the source.
const VIBE_NATIVE_HOME_ENV = 'VIBE_NATIVE_HOME';
const VIBE_TOKEN_FILE = 'oidc_tokens.json';
// Names the sign-in as the mechanism and tells Vibe to ignore a shell API key, so the run
// bills the signed-in plan.
const VIBE_AUTH_FILE = 'auth_mechanism.json';
const VIBE_TOKEN_ENTRY = 'cli-oidc:v1:tokens';
// A file-mode home with no token file falls back to the keychain slot and so to whichever
// account signed in there last. VIBE_TEST_DISABLE_KEYRING is the only switch that turns
// that read off; its name says test, so the runner pins the Vibe version it was checked on.
const VIBE_SIGN_IN_ENV = Object.freeze({
  VIBE_TOKEN_STORE: 'file',
  VIBE_TEST_DISABLE_KEYRING: '1',
  VIBE_CLI_OIDC_ENABLED: '1',
});
// An exported provider key wins over the sign-in in headless mode, so a Vibe run never
// carries one.
const VIBE_SHELL_KEY = 'MISTRAL_API_KEY';
// Vibe's own codes for a spent account. A spent budget has also come back as a
// `backend_error` whose message carries the provider's 402 body, which the shared quota
// patterns read from the message itself.
const VIBE_QUOTA_CODE_PATTERN = /usage[_-]?limit|billing[_-]?denied/i;
const VIBE_SIGN_IN_HINT = 'sign in with: VIBE_TOKEN_STORE=file vibe --setup';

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
 * The native Vibe home: ~/.vibe unless VIBE_NATIVE_HOME names another folder for tests.
 *
 * @param {Object} [env] - Environment that carries HOME and the one override.
 * @returns {string} Absolute native home path.
 */
function resolveVibeNativeHome(env = process.env) {
  const raw = env[VIBE_NATIVE_HOME_ENV];
  if (typeof raw === 'string' && raw.trim() !== '') {
    const value = raw.trim();
    if (value === '~') return os.homedir();
    if (value.startsWith('~/')) return path.join(os.homedir(), value.slice(2));
    return path.resolve(value);
  }
  return path.join(env.HOME || os.homedir(), '.vibe');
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
 * True when the native home holds a sign-in the runner can seed from.
 *
 * @param {string} home - The native Vibe home.
 * @returns {boolean} Whether the token file exists.
 */
function vibeNativeHomeHasLogin(home) {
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
 * Copy the native sign-in files into a run's own Vibe home, so the run uses the one
 * signed-in account while its config, trust and hooks stay the run's own.
 *
 * @param {string} nativeHome - The operator's native Vibe home.
 * @param {string} runHome - The run's disposable Vibe home.
 * @throws {Error} When the native home holds no token file.
 */
function seedVibeHome(nativeHome, runHome) {
  const tokenPath = path.join(nativeHome, VIBE_TOKEN_FILE);
  if (!fs.existsSync(tokenPath)) {
    throw new Error(`no Vibe sign-in in ${nativeHome}; ${VIBE_SIGN_IN_HINT}`);
  }
  fs.mkdirSync(runHome, { recursive: true });
  writeFileAtomic(path.join(runHome, VIBE_TOKEN_FILE), fs.readFileSync(tokenPath), 0o600);
  const authPath = path.join(nativeHome, VIBE_AUTH_FILE);
  if (fs.existsSync(authPath)) {
    writeFileAtomic(path.join(runHome, VIBE_AUTH_FILE), fs.readFileSync(authPath), 0o600);
  }
}

/**
 * Copy a run's sign-in back to the native home when the run refreshed it. Each refresh
 * hands out a new refresh token, so a home that kept only its first one would sign in with
 * an ever older grant.
 *
 * @param {string} runHome - The run's Vibe home.
 * @param {string} nativeHome - The operator's native Vibe home.
 * @returns {boolean} True when the native home's token file was replaced.
 */
function copyBackIfNewer(runHome, nativeHome) {
  const runExpiry = tokenExpiresAt(runHome);
  if (runExpiry === null) return false;
  // The lock helper creates missing folders, so a native home removed mid-run would come
  // back empty and take the sign-in silently; a missing home is an error instead.
  if (!fs.existsSync(nativeHome)) throw new Error(`native Vibe home ${nativeHome} no longer exists`);
  // Parallel lineages share one native home, and the newest refresh token must win, so
  // the native read, compare and write run under one lock.
  const release = acquireWriterLock(path.join(nativeHome, '.copy-back.lock'));
  try {
    const nativeExpiry = tokenExpiresAt(nativeHome);
    if (nativeExpiry !== null && runExpiry <= nativeExpiry) return false;
    writeFileAtomic(path.join(nativeHome, VIBE_TOKEN_FILE), fs.readFileSync(path.join(runHome, VIBE_TOKEN_FILE)), 0o600);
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
 * The env a native Vibe child runs with: the file token store, no keychain fallback and
 * no shell provider key.
 *
 * @param {Object} env - The env the child would otherwise get.
 * @param {string} runHome - The run's seeded Vibe home.
 * @returns {Object} A new env object.
 */
function nativeVibeEnv(env, runHome) {
  const next = { ...env, ...VIBE_SIGN_IN_ENV, VIBE_HOME: runHome };
  delete next[VIBE_SHELL_KEY];
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  VIBE_AUTH_FILE,
  VIBE_NATIVE_HOME_ENV,
  VIBE_SHELL_KEY,
  VIBE_SIGN_IN_ENV,
  VIBE_TOKEN_FILE,
  clearVibeSignIn,
  copyBackIfNewer,
  nativeVibeEnv,
  resolveVibeNativeHome,
  seedVibeHome,
  tokenExpiresAt,
  vibeExportErrorText,
  vibeNativeHomeHasLogin,
};
