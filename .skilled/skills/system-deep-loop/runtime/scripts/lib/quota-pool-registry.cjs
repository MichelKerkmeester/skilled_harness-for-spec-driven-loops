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

const { createQuotaAccountState } = require('./quota-account-state.cjs');
const { VIBE_POOL_ENV, VIBE_TOKEN_FILE, vibeHomeHasLogin } = require('./vibe-account-home.cjs');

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
// Runs that start together read the same opencode.db, and a client may hold a write lock
// on it. A locked read waits up to this long, so a lock is never mistaken for no login.
const OPENCODE_DB_BUSY_TIMEOUT_MS = 5000;
// A data home switches the account of an OpenCode client. Pi keeps its provider keys in
// its agent folder's auth.json and ignores an env key, so an account serves pi only when
// its data home also holds a pi agent folder with that account's key. Other kinds reach
// the same model ids with their own keys, so a pool never claims their lineages.
const OPENCODE_KIND = 'cli-opencode';
const PI_KIND = 'cli-pi';
const PI_AGENT_SUBDIR = 'pi-agent';
const PI_AUTH_FILE = 'auth.json';
// A Vibe account is a signed-in Vibe home. Only a Vibe client can use that sign-in, and a
// Vibe lineage can use no other kind of account, so the two never cross.
const VIBE_KIND = 'cli-mistral-vibe';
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
    db = new DatabaseSync(dbPath, { readOnly: true, timeout: OPENCODE_DB_BUSY_TIMEOUT_MS });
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

function servesKind(pool, kind) {
  if (pool.vibeHome) return kind === VIBE_KIND;
  if (kind === VIBE_KIND) return false;
  if (kind === undefined || kind === null || kind === OPENCODE_KIND) return true;
  if (kind !== PI_KIND || !pool.dataHome) return false;
  return fs.existsSync(path.join(pool.dataHome, PI_AGENT_SUBDIR, PI_AUTH_FILE));
}

// One account can serve several pools, one per model, and a monthly limit spends them
// all, so exhaustion is recorded against the account and not the pool.
function accountKeyOf(pool) {
  if (pool.vibeHome) return `vibe-home:${pool.vibeHome}`;
  return pool.dataHome ? `data-home:${pool.dataHome}` : `env:${pool.credentialEnv}`;
}

// $HOME and not ~: zsh does not expand ~ after `env`, and the launcher then makes a
// literal ./~ folder.
function vibeSignInCommand(home) {
  return `env -u MISTRAL_API_KEY ${Object.entries(VIBE_POOL_ENV).map(([key, value]) => `${key}=${value}`).join(' ')} `
    + `VIBE_HOME=${home} vibe`;
}

/**
 * Link every entry of the operator's pi agent folder into an account's pi agent folder,
 * except its auth.json, so a pi child on that account keeps the operator's models,
 * settings and extensions and changes only its key. Entries already present are left as
 * they are.
 *
 * @param {string} agentDir - The account's pi agent folder.
 * @param {string} [sourceDir] - The operator's pi agent folder; defaults to ~/.pi/agent.
 */
function linkPiAgentDir(agentDir, sourceDir = path.join(os.homedir(), '.pi', 'agent')) {
  if (path.resolve(sourceDir) === path.resolve(agentDir) || !fs.existsSync(sourceDir)) return;
  for (const name of fs.readdirSync(sourceDir)) {
    if (name === PI_AUTH_FILE) continue;
    const target = path.join(agentDir, name);
    let present = true;
    try {
      fs.lstatSync(target);
    } catch {
      present = false;
    }
    if (!present) fs.symlinkSync(path.join(sourceDir, name), target);
  }
}

function poolError(index, id, message) {
  const name = typeof id === 'string' && id ? `${id} (entry ${index})` : `entry ${index}`;
  return new Error(`quotaPools ${name}: ${message}`);
}

function normalizePool(raw, index, options) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw poolError(index, null, 'must be an object');
  }
  const { id, model, credentialEnv, dataHome, vibeHome, fallback } = raw;
  if (typeof id !== 'string' || !POOL_ID_PATTERN.test(id)) {
    throw poolError(index, id, 'id must match /^[a-z0-9][a-z0-9-]*$/');
  }
  if (typeof model !== 'string' || model.trim() === '') {
    throw poolError(index, id, 'model must be a non-empty string');
  }
  const hasEnv = credentialEnv !== undefined && credentialEnv !== null;
  const hasHome = dataHome !== undefined && dataHome !== null;
  const hasVibeHome = vibeHome !== undefined && vibeHome !== null;
  // One pool is one account, so it names exactly one credential source.
  if ([hasEnv, hasHome, hasVibeHome].filter(Boolean).length !== 1) {
    throw poolError(index, id, 'name exactly one of credentialEnv, dataHome or vibeHome');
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
  let resolvedVibeHome = null;
  if (hasVibeHome) {
    if (typeof vibeHome !== 'string' || vibeHome.trim() === '') {
      throw poolError(index, id, 'vibeHome must be a non-empty path');
    }
    resolvedVibeHome = expandHome(vibeHome.trim());
    if (options.checkDataHome && !vibeHomeHasLogin(resolvedVibeHome)) {
      throw poolError(
        index,
        id,
        `vibeHome has no Vibe sign-in (no ${VIBE_TOKEN_FILE}); sign in once with: ${vibeSignInCommand(resolvedVibeHome)}`,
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
    vibeHome: resolvedVibeHome,
    fallback: typeof fallback === 'string' ? fallback : null,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the fallback router's registry from a fan-out config's `quotaPools` list.
 *
 * Each pool is one account: `{ id, model, credentialEnv | dataHome | vibeHome, fallback }`. The
 * registry is validated by the router's own graph check, so a cycle, a chain longer
 * than one hop or a fallback to an unknown pool fails here, before any dispatch.
 *
 * @param {Array<Object>|undefined|null} rawPools - The config's `quotaPools` value.
 * @param {{checkDataHome?:boolean,accountState?:Object}} [options] - `checkDataHome`
 *   (default true) refuses a data home that holds no OpenCode login and a Vibe home that
 *   holds no sign-in. `accountState` is a
 *   `createQuotaAccountState()` store; without one, exhaustion is remembered in memory.
 *   `piSourceDir` names the operator's pi agent folder that account folders link to.
 * @returns {Object} The registry plus the lookups the runner needs.
 * @throws {Error} Naming the bad entry when the list is malformed.
 */
function buildQuotaPoolRegistry(rawPools, options = {}) {
  const normalizeOptions = { checkDataHome: options.checkDataHome !== false };
  const accountState = options.accountState ?? createQuotaAccountState();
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

  /**
   * The pools that can run a model for a kind, in declared order, so config order says
   * which account is spent first.
   *
   * @param {string} model - Model id.
   * @param {string} [kind] - Executor kind; omitted means an OpenCode client.
   * @returns {Object[]} Pools.
   */
  function poolsForModel(model, kind) {
    return pools.filter((pool) => pool.model === model && servesKind(pool, kind));
  }

  function isPoolExhausted(pool) {
    return accountState.isExhausted(accountKeyOf(pool));
  }

  /**
   * Record that a pool's account hit its limit, so every pool on that account is skipped
   * until the given time.
   *
   * @param {Object} pool - A declared pool.
   * @param {number} untilMs - When the account may be tried again.
   */
  function markPoolExhausted(pool, untilMs) {
    accountState.markExhausted(accountKeyOf(pool), untilMs, pool.id);
  }

  // A lineage the runner moved carries its pool. An unmoved one starts in the first pool
  // whose account is not known to be exhausted, else the first pool, which then fails
  // and reroutes as before.
  function poolForLineage(lineage) {
    if (!lineage) return null;
    if (typeof lineage.kind === 'string' && ![OPENCODE_KIND, PI_KIND, VIBE_KIND].includes(lineage.kind)) return null;
    if (typeof lineage.quotaPool === 'string' && poolsById.has(lineage.quotaPool)) {
      const pinned = poolsById.get(lineage.quotaPool);
      return servesKind(pinned, lineage.kind) ? pinned : null;
    }
    const candidates = poolsForModel(lineage.model, lineage.kind);
    return candidates.find((pool) => !isPoolExhausted(pool)) ?? candidates[0] ?? null;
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
   * key plus the pool's data home. A Vibe pool also names the home its sign-in is seeded
   * from. Null when the lineage sits in no pool.
   *
   * @param {Object} lineage - A fan-out lineage.
   * @returns {{poolId:string,grantId:string,envGrant:string[],extraEnv:Object,vibeHome?:string}|null}
   */
  function grantFor(lineage) {
    const pool = poolForLineage(lineage);
    if (!pool) return null;
    // The lineage keeps the pool it was dispatched on, so marking that account exhausted
    // after a failure does not make a later lookup place the lineage on another account.
    lineage.quotaPool = pool.id;
    if (lineage.kind === VIBE_KIND) {
      // No credential key at all: the Vibe sign-in key the kind filter would hand the child
      // overrides the sign-in, and so would bill another account.
      return {
        poolId: pool.id,
        grantId: `vibe-home:${pool.id}`,
        envGrant: [],
        extraEnv: { ...VIBE_POOL_ENV },
        vibeHome: pool.vibeHome,
      };
    }
    if (lineage.kind === PI_KIND) {
      linkPiAgentDir(path.join(pool.dataHome, PI_AGENT_SUBDIR), options.piSourceDir);
      return {
        poolId: pool.id,
        grantId: `pi-agent:${pool.id}`,
        envGrant: [],
        extraEnv: { PI_CODING_AGENT_DIR: path.join(pool.dataHome, PI_AGENT_SUBDIR) },
      };
    }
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
    if (lineage.kind === PI_KIND || lineage.kind === VIBE_KIND) return [];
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
    // A target on an account already known to be exhausted would only fail again.
    const approved = registry.models
      .filter((profile) => {
        const pool = poolsById.get(profile.quota_pool);
        return pool.model === from.model && servesKind(pool, lineage.kind)
          && (pool.id === from.id || !isPoolExhausted(pool));
      })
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
    poolsForModel,
    isPoolExhausted,
    markPoolExhausted,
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
  accountKeyOf,
  linkPiAgentDir,
  profileIdFor,
  resolveQuotaPoolsSource,
  QUOTA_POOLS_FILE_ENV,
};
