// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Quota Pool Registry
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

const POOL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const CREDENTIAL_ENV_PATTERN = /^[A-Z][A-Z0-9_]*$/;
// Two accounts on one subscription run the same model, so a router profile names the
// model and the pool together; a bare model id could not tell the accounts apart.
const PROFILE_SEPARATOR = '@';
// A standalone OpenCode client reads its credentials from $XDG_DATA_HOME/opencode, so one
// data home per pool is one account per pool. OpenCode 2 keeps a login in the credential
// table of opencode.db; older clients kept it in auth.json, so either counts as a login.
const OPENCODE_DATA_SUBDIR = 'opencode';
const OPENCODE_AUTH_FILE = 'auth.json';
const OPENCODE_DB_FILE = 'opencode.db';
// A data home only switches the account of an OpenCode client. Other kinds reach the same
// model ids with their own keys, so a pool never claims their lineages.
const POOLED_KIND = 'cli-opencode';
// A run whose config names no quotaPools reads this file, so the operator declares the
// accounts once for every run. The env override names another file, and an empty value
// turns the default off.
const QUOTA_POOLS_FILE_ENV = 'DEEP_LOOP_QUOTA_POOLS_FILE';
const DEFAULT_QUOTA_POOLS_FILE = path.join('.local', 'share', 'opencode-pools', 'quota-pools.json');

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// The router is TypeScript; a CommonJS caller registers the TS loader first.
function loadRouter() {
  require('tsx/cjs');
  return require('../../lib/deep-loop/fallback-router.ts');
}

function profileIdFor(model, poolId) {
  return `${model}${PROFILE_SEPARATOR}${poolId}`;
}

function expandHome(dir) {
  if (dir === '~') return os.homedir();
  if (dir.startsWith('~/')) return path.join(os.homedir(), dir.slice(2));
  return path.resolve(dir);
}

// Reads the credential table without writing, so a running client's store is left as it is.
// A file that is not an OpenCode database, or a Node without node:sqlite, counts as no login.
function dataHomeHasDbLogin(dbPath) {
  if (!fs.existsSync(dbPath)) return false;
  let db = null;
  try {
    const { DatabaseSync } = require('node:sqlite');
    db = new DatabaseSync(dbPath, { readOnly: true });
    const row = db.prepare('SELECT COUNT(*) AS n FROM credential').get();
    return Number(row && row.n) > 0;
  } catch {
    return false;
  } finally {
    if (db) db.close();
  }
}

function dataHomeHasLogin(resolvedHome) {
  const dataDir = path.join(resolvedHome, OPENCODE_DATA_SUBDIR);
  return fs.existsSync(path.join(dataDir, OPENCODE_AUTH_FILE))
    || dataHomeHasDbLogin(path.join(dataDir, OPENCODE_DB_FILE));
}

function poolError(index, id, message) {
  const name = typeof id === 'string' && id ? `${id} (entry ${index})` : `entry ${index}`;
  return new Error(`quotaPools ${name}: ${message}`);
}

function normalizePool(raw, index, options) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw poolError(index, null, 'must be an object');
  }
  const { id, model, credentialEnv, dataHome, fallback } = raw;
  if (typeof id !== 'string' || !POOL_ID_PATTERN.test(id)) {
    throw poolError(index, id, 'id must match /^[a-z0-9][a-z0-9-]*$/');
  }
  if (typeof model !== 'string' || model.trim() === '') {
    throw poolError(index, id, 'model must be a non-empty string');
  }
  const hasEnv = credentialEnv !== undefined && credentialEnv !== null;
  const hasHome = dataHome !== undefined && dataHome !== null;
  // One pool is one account, so it names exactly one credential source.
  if (hasEnv === hasHome) {
    throw poolError(index, id, 'name exactly one of credentialEnv or dataHome');
  }
  if (hasEnv && (typeof credentialEnv !== 'string' || !CREDENTIAL_ENV_PATTERN.test(credentialEnv))) {
    throw poolError(index, id, 'credentialEnv must be an upper-case environment variable name');
  }
  let resolvedHome = null;
  if (hasHome) {
    if (typeof dataHome !== 'string' || dataHome.trim() === '') {
      throw poolError(index, id, 'dataHome must be a non-empty path');
    }
    resolvedHome = expandHome(dataHome.trim());
    // A missing login would fail every rerouted attempt with an auth error, so the run
    // refuses at start and says how to create the login instead.
    if (options.checkDataHome && !dataHomeHasLogin(resolvedHome)) {
      throw poolError(
        index,
        id,
        `dataHome has no OpenCode login (no credential in ${OPENCODE_DATA_SUBDIR}/${OPENCODE_DB_FILE} `
          + `or ${OPENCODE_DATA_SUBDIR}/${OPENCODE_AUTH_FILE}); `
          + `log in once with: XDG_DATA_HOME=${resolvedHome} opencode --standalone auth login`,
      );
    }
  }
  if (fallback !== undefined && fallback !== null && (typeof fallback !== 'string' || !POOL_ID_PATTERN.test(fallback))) {
    throw poolError(index, id, 'fallback must be a pool id or null');
  }
  return Object.freeze({
    id,
    model: model.trim(),
    credentialEnv: hasEnv ? credentialEnv : null,
    dataHome: resolvedHome,
    fallback: typeof fallback === 'string' ? fallback : null,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the fallback router's registry from a fan-out config's `quotaPools` list.
 *
 * Each pool is one account: `{ id, model, credentialEnv | dataHome, fallback }`. The
 * registry is validated by the router's own graph check, so a cycle, a chain longer
 * than one hop or a fallback to an unknown pool fails here, before any dispatch.
 *
 * @param {Array<Object>|undefined|null} rawPools - The config's `quotaPools` value.
 * @param {{checkDataHome?:boolean}} [options] - `checkDataHome` (default true) refuses a
 *   data home that holds no OpenCode login.
 * @returns {Object} The registry plus the lookups the runner needs.
 * @throws {Error} Naming the bad entry when the list is malformed.
 */
function buildQuotaPoolRegistry(rawPools, options = {}) {
  const normalizeOptions = { checkDataHome: options.checkDataHome !== false };
  if (rawPools !== undefined && rawPools !== null && !Array.isArray(rawPools)) {
    throw new Error('quotaPools must be an array of pool entries');
  }
  const pools = (rawPools ?? []).map((raw, index) => normalizePool(raw, index, normalizeOptions));
  const poolsById = new Map();
  for (const [index, pool] of pools.entries()) {
    if (poolsById.has(pool.id)) throw poolError(index, pool.id, 'duplicate pool id');
    poolsById.set(pool.id, pool);
  }
  for (const [index, pool] of pools.entries()) {
    if (pool.fallback !== null && !poolsById.has(pool.fallback)) {
      throw poolError(index, pool.id, `fallback ${pool.fallback} is not a declared pool`);
    }
  }

  const registry = Object.freeze({
    models: Object.freeze(pools.map((pool) => Object.freeze({
      id: profileIdFor(pool.model, pool.id),
      quota_pool: pool.id,
      fallback_target: pool.fallback === null
        ? null
        : profileIdFor(poolsById.get(pool.fallback).model, pool.fallback),
    }))),
  });
  const router = pools.length > 0 ? loadRouter() : null;
  if (router) {
    try {
      router.validateFallbackGraph(registry);
    } catch (error) {
      throw new Error(`quotaPools: ${error.message}`);
    }
  }

  // A lineage the runner moved carries its pool; an unmoved one starts in the first
  // pool declared for its model, so config order says which account is spent first.
  function poolForLineage(lineage) {
    if (!lineage) return null;
    if (typeof lineage.kind === 'string' && lineage.kind !== POOLED_KIND) return null;
    if (typeof lineage.quotaPool === 'string' && poolsById.has(lineage.quotaPool)) {
      return poolsById.get(lineage.quotaPool);
    }
    return pools.find((pool) => pool.model === lineage.model) ?? null;
  }

  /**
   * The router profile id for a lineage, or an id no profile carries when the lineage
   * sits in no pool, so the decider finds no target for it.
   *
   * @param {Object} lineage - A fan-out lineage.
   * @returns {string} Profile id.
   */
  function profileIdOf(lineage) {
    const pool = poolForLineage(lineage);
    if (pool) return profileIdFor(pool.model, pool.id);
    return String(lineage?.model || lineage?.label || 'unpooled');
  }

  /**
   * What a lineage's child may hold: the pool's single credential key, or no credential
   * key plus the pool's data home. Null when the lineage sits in no pool.
   *
   * @param {Object} lineage - A fan-out lineage.
   * @returns {{poolId:string,grantId:string,envGrant:string[],extraEnv:Object}|null}
   */
  function grantFor(lineage) {
    const pool = poolForLineage(lineage);
    if (!pool) return null;
    if (pool.credentialEnv) {
      return { poolId: pool.id, grantId: `env:${pool.credentialEnv}`, envGrant: [pool.credentialEnv], extraEnv: {} };
    }
    // An inherited provider key would still carry the call to the first account, so a
    // data-home pool keeps no credential key at all.
    return { poolId: pool.id, grantId: `data-home:${pool.id}`, envGrant: [], extraEnv: { XDG_DATA_HOME: pool.dataHome } };
  }

  /**
   * Credential keys a lineage could be handed across its pool and its fallback, so the
   * runner can check them against the kind filter before the first dispatch.
   *
   * @param {Object} lineage - A fan-out lineage.
   * @returns {string[]} Credential key names.
   */
  function grantKeysFor(lineage) {
    const pool = poolForLineage(lineage);
    if (!pool) return [];
    const reachable = [pool, pool.fallback === null ? null : poolsById.get(pool.fallback)];
    return reachable.filter((entry) => entry && entry.credentialEnv).map((entry) => entry.credentialEnv);
  }

  /**
   * Ask the router where a quota-exhausted lineage goes and, on a route, move it there.
   * Only a target running the same model is approved, so a reroute changes the account
   * and never the model. A lineage reroutes once.
   *
   * @param {Object} lineage - The lineage object the pool requeues; mutated on success.
   * @returns {{applied:boolean,reason:string,fromPool?:string,toPool?:string,model?:string,grantId?:string}}
   */
  function rerouteLineage(lineage) {
    const from = poolForLineage(lineage);
    if (!from || !router) return { applied: false, reason: 'lineage sits in no quota pool' };
    if (typeof lineage.quotaRerouteFrom === 'string') {
      return {
        applied: false,
        reason: `quota pools ${lineage.quotaRerouteFrom} and ${from.id} both exhausted; a lineage reroutes once`,
      };
    }
    const failedProfileId = profileIdFor(from.model, from.id);
    const approved = registry.models
      .filter((profile) => poolsById.get(profile.quota_pool).model === from.model)
      .map((profile) => profile.id);
    const route = router.resolveFallback(failedProfileId, registry, approved, { failureKind: 'quota-exceeded' });
    if (route.action !== 'fallback' || typeof route.target !== 'string') {
      return { applied: false, reason: route.reason };
    }
    const targetProfile = registry.models.find((profile) => profile.id === route.target);
    const to = poolsById.get(targetProfile.quota_pool);
    lineage.quotaPool = to.id;
    lineage.quotaRerouteFrom = from.id;
    lineage.model = to.model;
    return {
      applied: true,
      reason: route.reason,
      fromPool: from.id,
      toPool: to.id,
      model: to.model,
      grantId: grantFor(lineage).grantId,
    };
  }

  return {
    registry,
    pools,
    poolForLineage,
    profileIdOf,
    grantFor,
    grantKeysFor,
    rerouteLineage,
  };
}

/**
 * The pool list a run uses: the config's own `quotaPools` when it names the key, even as
 * an empty list, else the operator's default pools file when one exists.
 *
 * The file holds a pool list, or an object with a `quotaPools` list.
 *
 * @param {Object|null|undefined} rawConfig - The parsed fan-out config.
 * @param {Object} [env] - Environment to read the file override and HOME from.
 * @returns {{pools:Array<Object>|null|undefined, source:string|null}} `source` is
 *   `config`, the file path, or null when the run has no pools.
 * @throws {Error} Naming the file when it is not valid JSON or holds no pool list.
 */
function resolveQuotaPoolsSource(rawConfig, env = process.env) {
  if (rawConfig && Object.prototype.hasOwnProperty.call(rawConfig, 'quotaPools')) {
    return { pools: rawConfig.quotaPools, source: 'config' };
  }
  const override = env[QUOTA_POOLS_FILE_ENV];
  if (override === '') return { pools: null, source: null };
  const home = env.HOME || os.homedir();
  const filePath = override ? expandHome(override) : path.join(home, DEFAULT_QUOTA_POOLS_FILE);
  if (!fs.existsSync(filePath)) return { pools: null, source: null };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`quotaPools file ${filePath} is not valid JSON: ${error.message}`);
  }
  const pools = Array.isArray(parsed) ? parsed : parsed && parsed.quotaPools;
  if (!Array.isArray(pools)) {
    throw new Error(`quotaPools file ${filePath} must hold a pool list or { "quotaPools": [...] }`);
  }
  return { pools, source: filePath };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  buildQuotaPoolRegistry,
  profileIdFor,
  resolveQuotaPoolsSource,
  QUOTA_POOLS_FILE_ENV,
};
