// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Quota Recovery Decider
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const QUOTA_ACTIONS = Object.freeze({
  RETRY_AFTER_DELAY: 'retry_after_delay',
  REROUTE: 'reroute',
  WAIT_UNTIL_RESET: 'wait_until_reset',
  FAIL: 'fail',
});

// A throttled worker with no printed reset backs off on this ladder, so three
// retries span about 20 minutes instead of landing inside the same window.
const QUOTA_RETRY_LADDER_MS = Object.freeze([60_000, 300_000, 900_000]);
// Recoveries one lineage may take in any rolling hour. Past it the limit is
// not passing, and more retries only spend the pool's time.
const QUOTA_RECOVERIES_PER_HOUR = 3;
const QUOTA_RECOVERY_WINDOW_MS = 60 * 60 * 1000;
// A reset further out than this holds a pool slot's lineage longer than an
// operator would expect a run to sit idle, so the lineage fails and names it.
const QUOTA_WAIT_CAP_MS = 6 * 60 * 60 * 1000;

const QUOTA_FAMILY_CLASSES = Object.freeze(new Set(['rate_limit', 'quota']));
const KNOWN_FAILURE_CLASSES = Object.freeze(new Set([
  'timeout',
  'exit',
  'salvage_miss',
  'artifact_miss',
  'projection_refusal',
  'unattributed_state_log',
  'needs_input',
  'quota',
  'rate_limit',
]));

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function fail(reason) {
  return { action: QUOTA_ACTIONS.FAIL, reason };
}

// The registry's separate-pool target for the failed model: the configured
// fallback, only when it exists and draws on a different pool. The fallback
// router applies the same rule when it routes, so a target found here routes.
function findSeparatePoolTarget(registry, modelId) {
  const models = registry && Array.isArray(registry.models) ? registry.models : [];
  const failed = typeof modelId === 'string' && modelId
    ? models.find((model) => model && model.id === modelId)
    : models.find((model) => model && typeof model.fallback_target === 'string');
  if (!failed || typeof failed.fallback_target !== 'string') return null;
  const target = models.find((model) => model && model.id === failed.fallback_target);
  if (!target || target.quota_pool === failed.quota_pool) return null;
  return target.id;
}

// Worded the way the fallback router words the same refusal, so a reader sees one
// reason whichever side decided that no separate pool exists.
function noSeparatePoolReason(registry, modelId) {
  const models = registry && Array.isArray(registry.models) ? registry.models : [];
  const failed = typeof modelId === 'string' && modelId
    ? models.find((model) => model && model.id === modelId)
    : null;
  if (!failed) return 'no separate-pool fallback configured';
  return `${failed.quota_pool} pool exhausted, no separate-pool fallback configured for ${failed.id}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pick how a failed lineage recovers from a provider limit.
 *
 * @param {string} failureClass - The classified failure class.
 * @param {number|null} resetAt - When the provider said the limit resets, epoch ms.
 * @param {{models:Array<{id:string,quota_pool:string,fallback_target:string|null}>}} [registry] -
 *   Quota pools a lineage may move between; empty until pools are configured.
 * @param {{nowMs?:number,recentRecoveryAtMs?:number[],modelId?:string}} [options] -
 *   The current time, the lineage's earlier recovery times and its model id.
 *   Without `nowMs` the hourly cap and any reset time are ignored.
 * @returns {{action:string,reason:string,delay_ms?:number,reset_at?:number,target?:string}}
 */
function decideQuotaAction(failureClass, resetAt, registry, options = {}) {
  if (!KNOWN_FAILURE_CLASSES.has(failureClass)) return fail('unknown class');
  if (!QUOTA_FAMILY_CLASSES.has(failureClass)) return fail(`${failureClass} is not a provider limit`);

  // The clock comes only from the caller, so a decision replays the same for the
  // same inputs. With no clock, neither the hourly window nor a reset can be judged.
  const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : null;
  const recent = nowMs !== null && Array.isArray(options.recentRecoveryAtMs)
    ? options.recentRecoveryAtMs.filter((at) => Number.isFinite(at) && nowMs - at < QUOTA_RECOVERY_WINDOW_MS).length
    : 0;
  if (recent >= QUOTA_RECOVERIES_PER_HOUR) {
    return fail(`hourly recovery cap of ${QUOTA_RECOVERIES_PER_HOUR} reached`);
  }

  if (failureClass === 'quota') {
    const target = findSeparatePoolTarget(registry, options.modelId);
    if (target) {
      return { action: QUOTA_ACTIONS.REROUTE, target, reason: `rerouting to separate pool target ${target}` };
    }
  }

  const knownReset = nowMs !== null && Number.isFinite(resetAt) && resetAt > nowMs;
  if (knownReset) {
    const waitMs = resetAt - nowMs;
    if (waitMs <= QUOTA_WAIT_CAP_MS) {
      return {
        action: QUOTA_ACTIONS.WAIT_UNTIL_RESET,
        delay_ms: waitMs,
        reset_at: resetAt,
        reason: `waiting for the reset at ${new Date(resetAt).toISOString()}`,
      };
    }
    return fail(`reset at ${new Date(resetAt).toISOString()} is past the 6-hour wait cap`);
  }

  if (failureClass === 'quota') return fail(noSeparatePoolReason(registry, options.modelId));

  return {
    action: QUOTA_ACTIONS.RETRY_AFTER_DELAY,
    delay_ms: QUOTA_RETRY_LADDER_MS[Math.min(recent, QUOTA_RETRY_LADDER_MS.length - 1)],
    reason: `rate limited, retry ${recent + 1} of ${QUOTA_RECOVERIES_PER_HOUR} this hour`,
  };
}

/**
 * Whether a failure class goes through `decideQuotaAction` rather than the
 * pool's plain retry rule.
 *
 * @param {string} failureClass - The classified failure class.
 * @returns {boolean} True for `rate_limit` and `quota`.
 */
function isQuotaFamilyClass(failureClass) {
  return QUOTA_FAMILY_CLASSES.has(failureClass);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  QUOTA_ACTIONS,
  QUOTA_RECOVERIES_PER_HOUR,
  QUOTA_RECOVERY_WINDOW_MS,
  QUOTA_RETRY_LADDER_MS,
  QUOTA_WAIT_CAP_MS,
  decideQuotaAction,
  isQuotaFamilyClass,
};
