// ───────────────────────────────────────────────────────────────────
// MODULE: Vibe Version Rule
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The lowest accepted release. Vibe updates itself, so a later patch of the same minor is
// accepted. Any other minor is refused, because its flags and exit codes are unproven.
const VIBE_VERSION = '3.2.4';
const [VIBE_MAJOR, VIBE_MINOR, VIBE_MIN_PATCH] = VIBE_VERSION.split('.').map(Number);
const VIBE_VERSION_RANGE = `${VIBE_VERSION} or a later ${VIBE_MAJOR}.${VIBE_MINOR} patch`;

// ─────────────────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Read the version token from the stdout of `vibe --version`.
 *
 * Only the first non-empty line counts, so a number on a later line is never taken for the
 * version. Callers pass stdout alone: a version on stderr is not an answer to the probe.
 *
 * @param {unknown} stdout - Stdout of the version probe, with or without the `vibe` prefix.
 * @returns {string} The first token after the prefix, or an empty string when there is none.
 */
function readVibeVersion(stdout) {
  if (typeof stdout !== 'string') return '';
  const [firstLine] = stdout.trim().split(/\r?\n/);
  return firstLine.replace(/^vibe\s+/i, '').split(/\s+/)[0];
}

/**
 * Tell whether a version token is a release the dispatch contract covers.
 *
 * The parts compare as numbers, so 3.2.10 is later than 3.2.4. A pre-release such as
 * 3.2.5rc1 is refused, because only three plain numbers match.
 *
 * @param {string} version - Token from `readVibeVersion`.
 * @returns {boolean} True for the lowest accepted release and later patches of its minor.
 */
function isSupportedVibeVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major === VIBE_MAJOR && minor === VIBE_MINOR && patch >= VIBE_MIN_PATCH;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  isSupportedVibeVersion,
  readVibeVersion,
  VIBE_VERSION,
  VIBE_VERSION_RANGE,
};
