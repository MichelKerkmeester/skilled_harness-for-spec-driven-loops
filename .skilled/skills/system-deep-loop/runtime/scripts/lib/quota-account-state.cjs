// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Quota Account State
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const os = require('os');
const path = require('path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Every fan-out run and every single dispatch reads one file, so an account one caller
// found exhausted is skipped by the next caller instead of costing it a failed call.
// The env override names another file, and an empty value keeps the state in memory only.
const QUOTA_STATE_FILE_ENV = 'DEEP_LOOP_QUOTA_STATE_FILE';
const DEFAULT_QUOTA_STATE_FILE = path.join('.local', 'share', 'opencode-pools', 'exhausted.json');
// A limit message that names no reset holds the account this long. One failed call after
// it re-tests the account, which is cheap next to skipping a usable account for a month.
const DEFAULT_HOLD_MS = 6 * 60 * 60 * 1000;
// A monthly limit can print a reset weeks out; a longer reading is a misread.
const MAX_HOLD_MS = 40 * 24 * 60 * 60 * 1000;
const RESET_IN_UNIT_MS = Object.freeze({ d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 });

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function expandHome(filePath, home) {
  if (filePath === '~') return home;
  if (filePath.startsWith('~/')) return path.join(home, filePath.slice(2));
  return path.resolve(filePath);
}

function readStateFile(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object'
      ? parsed.accounts
      : {};
  } catch {
    // A missing or damaged file means no account is known to be exhausted.
    return {};
  }
}

// Written through a temp file and a rename, so a reader never sees half a file. Two
// writers racing can drop one mark, which costs one extra failed call later, not a wrong
// dispatch.
function writeStateFile(filePath, accounts) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify({ accounts }, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The state file a caller uses, or null when the env override turns it off.
 *
 * @param {Object} [env] - Environment to read the override and HOME from.
 * @returns {string|null} Absolute path, or null for memory-only state.
 */
function resolveQuotaStateFile(env = process.env) {
  const home = env.HOME || os.homedir();
  const override = env[QUOTA_STATE_FILE_ENV];
  if (override === '') return null;
  return override ? expandHome(override, home) : path.join(home, DEFAULT_QUOTA_STATE_FILE);
}

/**
 * Read a "resets in 16d 16h" style reset from provider text.
 *
 * @param {string} text - Provider output.
 * @param {number} nowMs - The current time.
 * @returns {number|null} Epoch ms of the reset, or null when none is printed or it
 *   falls past the 40-day misread cap.
 */
function parseResetInMs(text, nowMs) {
  // The millisecond spellings ("ms", "msec", "milliseconds") are tried before the
  // one-letter units, or their leading "m" would read as minutes. The rest of a
  // spelled-out word ("5 minutes", "2 hours") is consumed after its first letter.
  const match = String(text || '').match(/resets?\s+in\s+((?:\d+\s*(?:ms(?![a-z])|msecs?(?![a-z])|millis[a-z]*|[dhms])[a-z]*\s*)+)/i);
  if (!match) return null;
  let totalMs = 0;
  for (const [, amount, unit] of match[1].matchAll(/(\d+)\s*(ms(?![a-z])|msecs?(?![a-z])|millis[a-z]*|[dhms])[a-z]*/gi)) {
    const word = unit.toLowerCase();
    const key = word.length > 1 ? 'ms' : word;
    totalMs += Number(amount) * RESET_IN_UNIT_MS[key];
  }
  if (totalMs <= 0 || totalMs > MAX_HOLD_MS) return null;
  return nowMs + totalMs;
}

/**
 * When an exhausted account may be tried again: the reset the provider stated, else a
 * reset read from its text, else the default hold.
 *
 * @param {{resetAtMs?:number|null,text?:string,nowMs:number}} input - What the failure said.
 * @returns {number} Epoch ms.
 */
function exhaustedUntilMs({ resetAtMs, text, nowMs }) {
  if (Number.isFinite(resetAtMs) && resetAtMs > nowMs && resetAtMs - nowMs <= MAX_HOLD_MS) return resetAtMs;
  return parseResetInMs(text, nowMs) ?? nowMs + DEFAULT_HOLD_MS;
}

/**
 * Exhausted-account state shared by every caller that reads the same file. Keys name an
 * account, never a credential value.
 *
 * @param {{filePath?:string|null,now?:()=>number}} [options] - The state file, or null for
 *   memory-only state, and a clock for tests.
 * @returns {{isExhausted:(key:string)=>boolean,untilOf:(key:string)=>number|null,
 *   markExhausted:(key:string,untilMs:number,poolId?:string)=>void}}
 */
function createQuotaAccountState(options = {}) {
  const filePath = options.filePath ?? null;
  const now = typeof options.now === 'function' ? options.now : Date.now;
  const memory = new Map();

  // The file is re-read on every question, so a mark another process wrote since this
  // one started still counts.
  function liveAccounts() {
    const nowMs = now();
    const merged = new Map();
    const fromFile = filePath ? readStateFile(filePath) : {};
    for (const [key, entry] of Object.entries(fromFile)) {
      if (entry && Number.isFinite(entry.until) && entry.until > nowMs) merged.set(key, entry);
    }
    for (const [key, entry] of memory) {
      if (entry.until > nowMs && (!merged.has(key) || merged.get(key).until < entry.until)) merged.set(key, entry);
    }
    return merged;
  }

  function untilOf(key) {
    const entry = liveAccounts().get(key);
    return entry ? entry.until : null;
  }

  function markExhausted(key, untilMs, poolId) {
    const nowMs = now();
    const entry = { until: untilMs, marked_at: nowMs, ...(poolId ? { pool: poolId } : {}) };
    memory.set(key, entry);
    if (!filePath) return;
    try {
      const accounts = readStateFile(filePath);
      // Expired entries are dropped on write, so the file never grows past the accounts.
      for (const [existingKey, existing] of Object.entries(accounts)) {
        if (!existing || !Number.isFinite(existing.until) || existing.until <= nowMs) delete accounts[existingKey];
      }
      accounts[key] = entry;
      writeStateFile(filePath, accounts);
    } catch (error) {
      // The in-memory mark still steers this process; only the sharing is lost.
      process.stderr.write(`[quota-account-state] could not write ${filePath}: ${error.message}\n`);
    }
  }

  return {
    isExhausted: (key) => untilOf(key) !== null,
    untilOf,
    markExhausted,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  createQuotaAccountState,
  exhaustedUntilMs,
  parseResetInMs,
  resolveQuotaStateFile,
  DEFAULT_HOLD_MS,
  QUOTA_STATE_FILE_ENV,
};
