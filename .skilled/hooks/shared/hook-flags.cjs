// ───────────────────────────────────────────────────────────────────
// MODULE: Hook Kill-Switch Resolver
// ───────────────────────────────────────────────────────────────────
"use strict";

// Central kill-switch resolver for every repo-authored runtime hook. A hook is
// enabled by default and only goes silent when the operator sets a kill-switch,
// so adding this guard changes no behavior until a flag is set. The few concerns
// in DEFAULT_OFF invert that and stay silent until their enable switch is set,
// though a kill-switch still silences them. The master
// switch disables the whole enforcement layer at once; a per-concern switch
// disables one hook family across every runtime that carries it. Names that
// predate this convention are honored as aliases so existing operator config
// keeps working.
//
// Flags come from two places: the live environment, and an optional operator
// config file (hook-flags.env) that lets a user persist their choices without
// exporting env vars every session. The environment always wins over the file,
// so a persistent default in the file can still be overridden per session.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require("node:fs");
const path = require("node:path");
const { applyEnvAliases, legacyNamesFor, newNameFor } = require("./env-aliases.cjs");

// Bridge the live environment's legacy MK_ names onto their new equivalents
// once, as early as possible. Nearly every runtime hook loads this module, so
// wiring the bridge here covers the whole library from a single place; entry
// points with no flag dependency (the standalone daemon launchers) call it
// themselves. Injected env and config objects are bridged on private copies
// inside the resolvers.
applyEnvAliases();

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const MASTER_FLAG = "SYSTEM_HOOKS_DISABLED";
// The master switch was renamed from its opaque prefix to a self-describing one.
// The old name stays honored so any operator who exported it keeps their opt-out.
const MASTER_ALIASES = ["MK_HOOKS_DISABLED"];

// Canonical per-concern kill-switch, where the new name does not follow the
// default `SYSTEM_<CONCERN>_DISABLED` shape because the hook is owned by a named
// skill or CLI surface rather than the framework core. Concerns not listed here
// fall back to the default shape in concernFlag().
const CONCERN_CANONICAL = {
  goal: "OPENCODE_GOAL_DISABLED",
  dispatch: "CLI_DISPATCH_AUDIT_DISABLED",
  "mcp-route-guard": "MCP_ROUTE_GUARD_DISABLED",
  "codex-watchdog": "CODEX_HOOKS_WATCHDOG_DISABLED",
  "git-preflight": "SK_GIT_PREFLIGHT_DISABLED",
  "post-edit-quality": "SK_CODE_POST_EDIT_QUALITY_DISABLED",
};

// concern -> extra env vars that also disable it: the SPECKIT_ aliases and the
// self-describing variant names that a concern's own plugin/config/docs use
// where they differ from concernFlag()'s canonical name (e.g. a plugin's
// *_PLUGIN_DISABLED / *_HOOK_DISABLED const, or a doc's shorter spelling). MK_
// names are not listed here; env-aliases.cjs bridges them onto their new names
// at load and on the copies the resolver reads. concernFlag() supplies the one
// canonical name; everything a real surface also documents or exports for the
// same concern is listed here so the documented switch actually disables the
// hook.
const LEGACY_ALIASES = {
  goal: ["OPENCODE_GOAL_PLUGIN_DISABLED"],
  dispatch: ["SYSTEM_DISPATCH_DISABLED"],
  // The preflight guard split off from the audit log, but the whole-surface
  // switch that predates the split still has to silence both halves.
  "dispatch-guard": ["SYSTEM_DISPATCH_DISABLED"],
  "skill-advisor": [
    // The skill was renamed, and daemons started from older checkouts keep
    // exporting the pre-rename spellings, so both generations stay honored.
    "SYSTEM_SKILLED_ADVISOR_DISABLED",
    "SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED",
    "SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED",
    "SYSTEM_SKILL_ADVISOR_HOOK_DISABLED",
    "SYSTEM_SKILL_ADVISOR_PLUGIN_DISABLED",
    "SPECKIT_SKILL_ADVISOR_HOOK_DISABLED",
    "SPECKIT_SKILL_ADVISOR_PLUGIN_DISABLED",
  ],
  completion: [
    "SYSTEM_SPECKIT_COMPLETION_DISABLED",
    "SYSTEM_COMPLETION_SENTINEL_DISABLED",
  ],
  "spec-gate": ["SPECKIT_SPEC_GATE_DISABLED"],
  "codex-watchdog": ["CODEX_WATCHDOG_DISABLED"],
  "dist-freshness": ["SYSTEM_DIST_FRESHNESS_GUARD_DISABLED"],
};

// concern -> the switch that turns it on. A concern listed here is off until the
// operator opts in, because it acts on the session itself (the relaunch loop can
// end a running session and start a new one) or on a file outside the checkout
// (the user-hook sync rewrites the operator's own Claude settings) or refuses a
// project's own test command (the heavy-run guard), except on a runtime
// DEFAULT_ON_RUNTIMES names for it. The opt-in resolves like every other
// flag, environment over file, and the master and kill switches still win over it.
const DEFAULT_OFF = {
  "session-handover": "SYSTEM_SESSION_HANDOVER_ENABLED",
  "subagent-handover": "SYSTEM_SUBAGENT_HANDOVER_ENABLED",
  "claude-user-hook-sync": "SYSTEM_CLAUDE_USER_HOOK_SYNC_ENABLED",
  "heavy-run-guard": "SYSTEM_HEAVY_RUN_GUARD_ENABLED",
};

// The CLI runtimes that can carry a default-off concern. An operator may want the
// relaunch loop on in one runtime and off in another, so each runtime gets its own
// enable switch, SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED, which answers before
// the global one whenever it holds a value. A caller names its runtime explicitly;
// the resolver never guesses it from the environment.
const RUNTIMES = Object.freeze(["claude", "codex", "pi", "opencode", "vibe"]);

// concern -> the runtimes where a default-off concern is on when neither its runtime
// switch nor its global switch holds a value. The hand-over needs no extra wiring beyond
// the hooks or plugin every install loads, so a project gets it without finding the
// switch, and a runtime added later stays off until it is named here. A set value, the
// master switch and the kill switches all answer before this default.
const DEFAULT_ON_RUNTIMES = Object.freeze({
  "session-handover": Object.freeze(["claude", "codex", "opencode", "vibe"]),
  "subagent-handover": Object.freeze(["opencode"]),
});

// Main switch prefix -> the second spelling also read for it. People call the hand-over
// "in-session handover" too, so a switch written with that name works. The second
// spelling answers only when the main switch is unset or blank, so the main name wins
// whenever both hold a value.
const SWITCH_ALIAS_PREFIXES = Object.freeze({
  SYSTEM_SESSION_HANDOVER_: "SYSTEM_IN_SESSION_HANDOVER_",
});

// The second spelling of a switch, or null when the switch has none.
function switchAlias(key) {
  for (const [prefix, aliasPrefix] of Object.entries(SWITCH_ALIAS_PREFIXES)) {
    if (key.startsWith(prefix)) return aliasPrefix + key.slice(prefix.length);
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// The operator config file: sibling of this shared/ dir, in the hooks hub root.
// Overridable via HOOK_FLAGS_CONFIG so tests and alternate layouts can point
// elsewhere without touching the repo copy. Resolved per read (not at load) so
// a late override is honored after _resetConfigCache().
function configPath() {
  return process.env.HOOK_FLAGS_CONFIG || path.join(__dirname, "..", "hook-flags.env");
}

const EMPTY_CONFIG = Object.freeze({});

function isTruthy(value) {
  if (typeof value !== "string") return false;
  const v = value.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

// Parse a KEY=value config file into a plain object. Blank lines and lines
// beginning with '#' are ignored; a '#' after a space or tab ends the value, so
// the example file's lines, which carry a trailing comment, still work once
// uncommented; surrounding single/double quotes on the value are stripped. The
// other readers of this file (hook-flags.sh, sk-doc's validation_switch.py and
// sk-code's check-dist-staleness.sh) parse it the same way. Any read/parse
// failure returns {} so a broken or absent file can never disable a hook the
// operator did not ask to disable (fail-open).
function loadConfigFile(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return {};
  }
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key) continue;
    let val = trimmed.slice(eq + 1).replace(/[ \t]#.*$/, "").trim();
    if (
      val.length >= 2 &&
      ((val[0] === '"' && val[val.length - 1] === '"') ||
        (val[0] === "'" && val[val.length - 1] === "'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

// The config file is read once per process — hooks run on every turn, so a
// re-read per lookup would be wasteful. Tests reset this via _resetConfigCache.
let cachedConfig = null;
function fileConfig() {
  if (cachedConfig === null) cachedConfig = loadConfigFile(configPath());
  return cachedConfig;
}
function _resetConfigCache() {
  cachedConfig = null;
}

// A reader over the environment to resolve against. Only the legacy names are copied
// and bridged, so the caller's object is never mutated and a variable no switch asks
// for is never read. The live process.env is bridged here as well, because a legacy
// name can be set after this module loaded.
function bridgedEnv(env, hasEnv) {
  const live = hasEnv ? env : process.env;
  const legacy = Object.create(null);
  for (const key of Object.keys(live)) {
    if (newNameFor(key)) legacy[key] = live[key];
  }
  applyEnvAliases(legacy);
  return (key) => {
    const value = live[key];
    return value !== undefined ? value : legacy[key];
  };
}

// A bridged private copy of the config source, so neither the caller's object
// nor the cached file config is mutated.
function bridgedConfig(config, hasEnv) {
  const raw =
    config !== undefined && config !== null
      ? config
      : hasEnv
        ? EMPTY_CONFIG
        : fileConfig();
  return applyEnvAliases({ ...raw });
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

// True unless the master switch or one of this concern's kill-switches is set.
// A concern in DEFAULT_OFF also needs its enable switch set before it is true.
// `env` is injectable for testing; it defaults to the live process environment.
// When `env` is passed explicitly, the config file is skipped so tests stay
// isolated — unless a `config` object is also injected to exercise the merge.
// The environment always overrides the config file for a given key.
// `options.runtime` names the calling runtime. For a default-off concern, that
// runtime's enable switch decides whenever it resolves to a non-empty value, and
// the global enable switch decides whenever it does. With both blank, a runtime in
// DEFAULT_ON_RUNTIMES is on and any other is off. The master and kill switches still
// win over all of them. With no runtime, or one outside RUNTIMES, only the global applies.
function isHookEnabled(concern, env, config, options) {
  return hookFlagDecision(concern, env, config, options).enabled;
}

// The single decision behind isHookEnabled, with the switch that made it, so a caller
// can tell the operator which flag to change. `key` is the switch that decided, or null
// when nothing did and the concern is on by default. `reason` says which rung of the
// precedence answered: "master" (the master switch or an alias), "kill" (the concern's
// kill switch or a legacy alias), "runtime" (the runtime's enable switch, which held a
// value), "global" (the global enable switch, unset or set) or "default" (a default-on
// concern, or a default-off one on a runtime DEFAULT_ON_RUNTIMES names). Arguments are
// those of isHookEnabled.
function hookFlagDecision(concern, env, config, options) {
  const hasEnv = env !== undefined && env !== null;
  const readEnv = bridgedEnv(env, hasEnv);
  const cfg = bridgedConfig(config, hasEnv);
  const resolve = (key) => {
    const fromEnv = readEnv(key);
    return fromEnv !== undefined ? fromEnv : cfg[key];
  };
  const holds = (value) => typeof value === "string" && value.trim() !== "";
  // A switch's own value when it holds one, else its second spelling's when that holds
  // one, so `key` names whichever switch the operator actually set.
  const resolveSwitch = (key) => {
    const value = resolve(key);
    const alias = holds(value) ? null : switchAlias(key);
    if (alias && holds(resolve(alias))) return { key: alias, value: resolve(alias) };
    return { key, value };
  };
  for (const key of [MASTER_FLAG].concat(MASTER_ALIASES)) {
    if (isTruthy(resolve(key))) return { enabled: false, key, reason: "master" };
  }
  const flag = concernFlag(concern);
  if (flag) {
    const kill = resolveSwitch(flag);
    if (isTruthy(kill.value)) return { enabled: false, key: kill.key, reason: "kill" };
  }
  for (const key of LEGACY_ALIASES[concern] || []) {
    if (isTruthy(resolve(key))) return { enabled: false, key, reason: "kill" };
  }
  if (Object.prototype.hasOwnProperty.call(DEFAULT_OFF, concern)) {
    const runtimeFlag = runtimeEnableFlag(concern, options && options.runtime);
    if (runtimeFlag) {
      const runtimeSwitch = resolveSwitch(runtimeFlag);
      if (holds(runtimeSwitch.value)) {
        return { enabled: isTruthy(runtimeSwitch.value), key: runtimeSwitch.key, reason: "runtime" };
      }
    }
    const globalSwitch = resolveSwitch(DEFAULT_OFF[concern]);
    if (!holds(globalSwitch.value)) {
      const runtime = options && typeof options.runtime === "string" ? options.runtime.trim().toLowerCase() : "";
      if ((DEFAULT_ON_RUNTIMES[concern] || []).includes(runtime)) {
        return { enabled: true, key: null, reason: "default" };
      }
    }
    return { enabled: isTruthy(globalSwitch.value), key: globalSwitch.key, reason: "global" };
  }
  return { enabled: true, key: null, reason: "default" };
}

// The per-runtime enable switch for a default-off concern, such as
// SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED, or null when the concern has no enable
// switch or the runtime is not one of RUNTIMES.
function runtimeEnableFlag(concern, runtime) {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_OFF, concern)) return null;
  if (typeof runtime !== "string") return null;
  const name = runtime.trim().toLowerCase();
  if (!RUNTIMES.includes(name)) return null;
  return DEFAULT_OFF[concern].replace(/_ENABLED$/, "_" + name.toUpperCase() + "_ENABLED");
}

// True when one named switch resolves truthy, for a switch that is not a hook
// concern (a validator's opt-out, say) but is saved in the same file under the
// same precedence: the environment answers whenever the name is set there, even
// to an empty value, and the config file answers otherwise. `env` and `config`
// are injectable exactly as they are for isHookEnabled.
function isFlagOn(name, env, config) {
  if (typeof name !== "string" || !name.trim()) return false;
  const hasEnv = env !== undefined && env !== null;
  const readEnv = bridgedEnv(env, hasEnv);
  const cfg = bridgedConfig(config, hasEnv);
  const names = [name];
  const bridged = newNameFor(name);
  if (bridged && bridged !== name) names.push(bridged);
  for (const key of names) {
    const fromEnv = readEnv(key);
    if (fromEnv !== undefined) return isTruthy(fromEnv);
  }
  for (const key of names) {
    if (cfg[key] !== undefined) return isTruthy(cfg[key]);
  }
  return false;
}

// The canonical per-concern kill-switch env var for a concern slug. A blank
// concern has no flag (skipped), so callers never look up "MK__DISABLED".
function concernFlag(concern) {
  if (concern === null || concern === undefined) return null;
  const slug = String(concern).trim();
  if (!slug) return null;
  if (CONCERN_CANONICAL[slug]) return CONCERN_CANONICAL[slug];
  return "SYSTEM_" + slug.toUpperCase().replace(/[^A-Z0-9]+/g, "_") + "_DISABLED";
}

// Every env name that switches a concern off on its own: the canonical flag, its
// aliases and the legacy spellings the bridge maps onto any of them. A caller that
// strips a concern's switches from an environment needs all of them, because one
// left behind is bridged back. The master switch is not included.
function concernSwitchNames(concern) {
  const canonical = concernFlag(concern);
  if (canonical === null) return [];
  const names = [canonical, ...(LEGACY_ALIASES[String(concern).trim()] || [])];
  return [...new Set([...names, ...names.flatMap(legacyNamesFor)])];
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  isHookEnabled,
  hookFlagDecision,
  isFlagOn,
  concernFlag,
  concernSwitchNames,
  runtimeEnableFlag,
  isTruthy,
  loadConfigFile,
  MASTER_FLAG,
  MASTER_ALIASES,
  CONCERN_CANONICAL,
  LEGACY_ALIASES,
  DEFAULT_OFF,
  DEFAULT_ON_RUNTIMES,
  RUNTIMES,
  SWITCH_ALIAS_PREFIXES,
  switchAlias,
  configPath,
  _resetConfigCache,
};
