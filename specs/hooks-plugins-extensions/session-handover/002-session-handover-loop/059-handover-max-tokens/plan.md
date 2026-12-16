---
title: "Implementation Plan: Phase 59: handover-max-tokens"
description: "Add one shared window-cap helper next to the existing window resolution and call it from every adapter before the fill ratio. Make Pi handover and the 0.70 threshold with 500000 ceiling built-in defaults, keep nested Barter repos opted out, route plain-language setting changes to /doctor:env, and prove each runtime with a capped-threshold case."
trigger_phrases:
  - "handover max tokens plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 59: handover-max-tokens

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (CommonJS and ESM) and TypeScript (Pi adapter), Node.js |
| **Framework** | Repository hook adapters, no UI |
| **Storage** | Plain files: `hook-flags.env` and XDG runtime state |
| **Testing** | `node --test` and Vitest |

### Overview
Clamp the resolved context window to `SESSION_HANDOVER_MAX_TOKENS` in one helper in `.skilled/hooks/session-handover/lib/context-usage.cjs`, next to `resolveWindow` and `fillRatio`, with a built-in 500000 ceiling. Every runtime adapter reads fill tokens and a window, calls the helper, then computes the ratio it compares to `SESSION_HANDOVER_THRESHOLD`, whose built-in default is now 0.70. Pi joins Claude Code and OpenCode in `DEFAULT_ON_RUNTIMES`. Nested Barter repos stay opted out through `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0`, and plain-language setting requests route to `/doctor:env` through the doctor trigger phrases. Tests cover the helper and a capped nudge at each adapter's own entry point.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `env -u AI_SESSION_CHILD -u SKILLED_LOOP_CLAIM_SEED node --test .skilled/hooks/session-handover/tests/*.test.cjs .opencode/plugins/tests/session-handover.test.cjs` prints `pass 1130` and `fail 0`, `node --test .skilled/hooks/shared/hook-flags.test.cjs` prints `pass 32` and the Pi Vitest suite prints `70 passed`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared helper with per-adapter call sites.

### Key Components
- **`capWindow` in `lib/context-usage.cjs`**: Resolves the hard ceiling from the environment then the flags file, falling back to the built-in 500000, and returns `Math.min(window, ceiling)`.
- **Five adapters**: Claude, Codex, OpenCode, Pi and Vibe each call `capWindow` on their resolved window right before `fillRatio`.
- **Flags file and defaults**: Supplied by `hook-flags.cjs` through each adapter's existing config load, with `DEFAULT_ON_RUNTIMES` carrying `claude`, `opencode` and `pi`, `DEFAULT_THRESHOLD` at 0.70 and `DEFAULT_MAX_TOKENS` at 500000.
- **Barter opt-out**: `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0` in the Barter overlay hook flags and live flags, recorded in its overlay docs and manifest.
- **Setting-change route**: `/doctor:env` trigger phrases and user docs, tracked in 015-doctor-env-change-setting-routing.

### Data Flow
The adapter reads fill tokens and resolves a window from the runtime. `capWindow` lowers that window to the ceiling, 500000 when nothing overrides it. `fillRatio` divides fill by the capped window, and `nudgeDecision` compares the ratio to `SESSION_HANDOVER_THRESHOLD`, 0.70 when nothing overrides it.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the targeted helper and adapter cases first, then the full Node suites and the Pi Vitest suite. Check the defaults with an empty config, check the Barter resolver against its live file, run the Barter overlay status and doctor phrase reach, and read the advisor for a plain-language change-setting prompt.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node.js and the installed Vitest binary at `.skilled/node_modules/.bin/vitest`. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a runtime nudges earlier than its window warrants, the defaults break an existing test, or Barter stops resolving Pi off. Revert the scoped changes in the helper, nudge defaults, hook-flags default runtimes, five adapters, tests and docs, restore the previous Barter hook flags and sync-state hash, and remove any added doctor route trigger phrases with the generated projections regenerated.
<!-- /ANCHOR:rollback -->

---
