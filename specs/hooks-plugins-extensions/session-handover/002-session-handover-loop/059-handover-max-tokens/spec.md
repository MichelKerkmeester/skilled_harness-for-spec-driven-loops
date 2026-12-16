---
title: "Feature Specification: Phase 59: handover-max-tokens"
description: "A percentage-only handover threshold lands far later in absolute tokens on a 1M-window model than on a smaller one. Adds SESSION_HANDOVER_MAX_TOKENS to clamp the window the threshold ratio is measured against in every runtime adapter, makes Pi handover and the 0.70 threshold with 500000 ceiling built-in defaults, keeps nested Barter repos opted out, and routes plain-language setting changes to /doctor:env."
trigger_phrases:
  - "handover max tokens"
  - "phase 59 handover max tokens"
  - "session handover token ceiling"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 59: handover-max-tokens

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-15 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 59 of 59 |
| **Predecessor** | 058-ignore-artifact-watch-tasks |
| **Successor** | None |
| **Handoff Criteria** | The hook-flags, context-usage and five runtime adapter suites pass, defaults resolve Pi handover on with threshold 0.70 and capped window 500000, Barter overlay status passes with Pi off, plain-language change-setting prompts reach `/doctor:env`, and the packet validates strict. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 59** of the Cap the session handover context window at a hard token ceiling so the percentage threshold nudges large-window models on time specification.

**Scope Boundary**: The handover nudge's fill ratio in all five runtime adapters, the default-on runtime list, the built-in threshold and token-ceiling defaults, the Barter opt-out and the docs and setting-change routing that feed them. It does not change a runtime's real context window or add an enforcement block.

**Dependencies**:
- The session-handover hook flags resolver (`.skilled/hooks/shared/hook-flags.cjs`) and the live `.skilled/hooks/hook-flags.env`.

**Deliverables**:
- `capWindow` in `.skilled/hooks/session-handover/lib/context-usage.cjs`, applied in the Claude, Codex, OpenCode, Pi and Vibe adapters.
- `SESSION_HANDOVER_MAX_TOKENS` documented in the hook and environment references.
- Pi handover enabled by default in `DEFAULT_ON_RUNTIMES`, with built-in defaults of 0.70 threshold and 500000 token ceiling.
- Nested Barter repositories kept off for Pi through `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0` in the Barter overlay flags, recorded in the Barter overlay docs and manifest.
- Plain-language setting changes routed to `/doctor:env` (tracked in `specs/system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing/`).
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`SESSION_HANDOVER_THRESHOLD` is a fraction of the model context window, so the same 0.7 threshold asks for a hand-over at 140000 tokens on a 200K-window model but at 700000 tokens on a 1M-window model. A session on a large window therefore works far past the token budget the operator wants before the nudge arrives. The first pass only tuned the gitignored local flags file, so other clones got neither Pi handover nor the ceiling, and a repo user had to know the `/doctor:env` command and variable name to change a setting.

### Purpose
Clamp the resolved window to a hard token ceiling before the threshold ratio is taken, make Pi handover and the 0.70 threshold with 500000 ceiling the built-in defaults for every repo user, keep nested Barter repositories opted out, and let a plain-language request to change a setting reach `/doctor:env`.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node -e "const hf=require('./.skilled/hooks/shared/hook-flags.cjs'); const n=require('./.skilled/hooks/session-handover/lib/nudge.cjs'); const cfg=hf.loadConfigFile(hf.configPath()); console.log('threshold_from_flags_file=' + n.relaunchThreshold(cfg, {}));"
threshold_from_flags_file=0.7
$ node -e "const u=require('./.skilled/hooks/session-handover/lib/context-usage.cjs'); console.log('ratio_at_700k_of_1m=' + u.fillRatio(700000,1000000)); console.log('ratio_at_350k_of_1m=' + u.fillRatio(350000,1000000));"
ratio_at_700k_of_1m=0.7
ratio_at_350k_of_1m=0.35
$ node -e "const hf=require('./.skilled/hooks/shared/hook-flags.cjs'); const n=require('./.skilled/hooks/session-handover/lib/nudge.cjs'); const u=require('./.skilled/hooks/session-handover/lib/context-usage.cjs'); console.log('default_threshold='+n.relaunchThreshold({},{})); console.log('default_capped_window='+u.capWindow(1000000,{},{})); console.log('pi_default='+JSON.stringify(hf.hookFlagDecision('session-handover',{}, {}, {runtime:'pi'})));"
default_threshold=0.7
default_capped_window=500000
pi_default={"enabled":true,"key":null,"reason":"default"}
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `capWindow(windowTokens, config, env)` to `lib/context-usage.cjs`, reading `SESSION_HANDOVER_MAX_TOKENS` from the environment then the flags file.
- Apply the capped window before `fillRatio` in the Claude, Codex, OpenCode, Pi and Vibe adapters.
- Document the setting in the session-handover README, runtime behavior, flags example, `.env.example` and ENV-REFERENCE.
- Fix the live `.skilled/hooks/hook-flags.env` retired flag names, enable Pi handover and set the cap to 500000.
- Make Pi default-on in `DEFAULT_ON_RUNTIMES` in `hook-flags.cjs` and `hook-flags.sh`, make 0.70 the threshold default in `nudge.cjs` and 500000 the `capWindow` default in `context-usage.cjs`, and update the tests and docs that state those defaults.
- Keep nested Barter repos off for Pi (`SYSTEM_SESSION_HANDOVER_PI_ENABLED=0`) in the Barter overlay source and live flags, and record the opt-out in the Barter READMEs and overlay manifest.
- Route plain-language change-setting prompts to `/doctor:env` through the doctor route trigger phrases and user docs.
- Cover the helper, one capped nudge case per runtime adapter, the default Pi flag resolution and the default threshold and ceiling.

### Out of Scope
- Enforcing a hard stop at the ceiling - the nudge stays a request and auto-compaction remains the fallback.
- Changing the runtime's real context window - the cap only shapes the hook's ratio.
- Per-model tuning beyond the single shared ceiling, and any enforcement block at the ceiling.
- Writing a Barter re-pin or merging Barter's pinned overlay sources; this phase records the opt-out and the repin impact only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/context-usage.cjs` | Modify | Add and export `capWindow`. |
| `.skilled/hooks/session-handover/claude/handover-context-nudge.mjs` | Modify | Cap the window before `fillRatio`. |
| `.skilled/hooks/session-handover/codex/shared.mjs` | Modify | Cap the window before `fillRatio`. |
| `.opencode/plugins/session-handover.js` | Modify | Cap the window in `queueNudge` (the `.skilled/hooks/session-handover/opencode/session-handover.js` link). |
| `.skilled/hooks/session-handover/pi/session-handover.ts` | Modify | Cap the window in `message_end`. |
| `.skilled/hooks/session-handover/vibe/handover-parts.mjs` | Modify | Cap the window in `buildHandoverContextPart`. |
| `.skilled/hooks/session-handover/tests/` and `.opencode/plugins/tests/session-handover.test.cjs` | Modify | Helper and per-adapter cap tests plus hermetic env drop. |
| `.skilled/hooks/session-handover/README.md`, `runtime-behavior.md`, `.skilled/hooks/hook-flags.env.example`, `.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | Document the switch, the Pi default-on runtimes and the 0.70/500000 defaults. |
| `.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh`, `hook-flags.test.cjs` | Modify | Add `pi` to the default-on runtimes and cover the default answer. |
| `.skilled/hooks/session-handover/lib/nudge.cjs`, `tests/nudge.test.cjs` | Modify | Raise the built-in threshold default to 0.70. |
| `README.md`, `.skilled/hooks/README.md`, `shared/README.md`, `injection-contract.md`, `.pi/extensions/README.md`, feature catalogs and manual playbooks | Modify | State the three default-on runtimes and the new defaults. |
| `.skilled/commands/doctor/_routes.yaml`, scorer projections and `system-skilled-advisor` routing prompts | Modify | Route plain-language setting changes to `/doctor:env`; tracked by the 015 packet. |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env`, `.skilled/hooks/hook-flags.env`, `overlays/sync-state.json`, Barter READMEs and `overlay-manifest.json` | Modify | Keep Pi handover off across Barter and record the opt-out. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `SESSION_HANDOVER_MAX_TOKENS` clamps the resolved window before the fill ratio; environment beats the flags file; unset, non-numeric or non-positive uses the built-in 500000 ceiling. | The `capWindow` test in `context-usage.test.cjs` passes. |
| REQ-002 | Every runtime adapter computes its ratio against the capped window. | With threshold 0.70 and cap 500000 against a 1M-window model, each adapter suite is quiet at 349999 fill and nudges at 350000. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The switch is documented in the hook README, runtime behavior, flags example, `.env.example` and ENV-REFERENCE. | `rg -l SESSION_HANDOVER_MAX_TOKENS` lists all five docs. |
| REQ-004 | The live flags file enables Pi handover with current switch names and sets the ceiling to 500000. | `hookFlagDecision('session-handover', {}, cfg, { runtime: 'pi' })` returns `{"enabled":true,"key":"SYSTEM_SESSION_HANDOVER_PI_ENABLED","reason":"runtime"}`, threshold is 0.7, capped window 500000 and nudge at 350000. |
| REQ-005 | Pi is in `DEFAULT_ON_RUNTIMES` in both `hook-flags.cjs` and `hook-flags.sh`, so a clone with no flags file gets Pi handover on. | `hookFlagDecision('session-handover', {}, {}, { runtime: 'pi' })` returns `{"enabled":true,"key":null,"reason":"default"}`, and `hook-flags.test.cjs` passes. |
| REQ-006 | The built-in defaults are a 0.70 threshold and a 500000 token ceiling when no environment value or flags file value is set. | `relaunchThreshold({}, {})` returns `0.7`, `capWindow(1000000, {}, {})` returns `500000`, and the nudge and context-usage tests pass. |
| REQ-007 | The docs state the three default-on runtimes and the new defaults. | `rg` finds Claude Code, OpenCode and Pi together and the 0.70/500000 defaults in the hook README, `hook-flags.env.example`, `.env.example` and ENV-REFERENCE. |
| REQ-008 | Nested Barter repositories keep Pi handover off by default and the opt-out is documented where Barter maintains its hook-flag differences. | Barter hook-flags source and live file set `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0`; Barter overlay docs and manifest name it; `overlay-engine.cjs status` prints `RESULT: PASSED`. |
| REQ-009 | A plain-language request to change a setting reaches `/doctor:env` through the skill advisor, and the user docs name the plain-language path. | `advisor_recommend` returns `command-doctor-env` for `change a setting` and `change session handover threshold to 0.70`; `doctor-phrase-reach.cjs` ends `STATUS=OK`. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The session-handover Node suite passes 1130 of 1130, the hook-flags suite 32 of 32 and the Pi vitest suite 70 of 70.
- **SC-002**: Resolving with no flags gives Pi handover on by default, threshold 0.7 and capped window 500000, so a 1M-window model first nudges at 350000 tokens.
- **SC-003**: `validate.sh` on this packet prints `RESULT: PASSED`.
- **SC-004**: Barter overlay status ends `RESULT: PASSED` with `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0` in its source and live flags.
- **SC-005**: `doctor-phrase-reach.cjs` ends `STATUS=OK`, and plain-language change-setting prompts return `command-doctor-env`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `hook-flags.env` resolution in every adapter | A wrong or missing config leaves the cap unset | Read through the same resolver the threshold uses and cover env and config in tests |
| Risk | The 500000 ceiling is now a built-in default, so every runtime on a larger window nudges earlier | Earlier hand-overs on large-window models | The window is clamped with `Math.min`, so a smaller window is untouched; a larger `SESSION_HANDOVER_MAX_TOKENS` value raises the ceiling |
| Risk | Pi is default-on everywhere that installs Skilled, including nested Barter repositories | Barter sessions start hopping when they expect Claude Code only | Barter sets `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0` in its overlay hook flags, and the opt-out must be carried into the next Barter re-pin |
| Risk | Enabling Pi handover changes live loop behavior | Unexpected hops in Pi sessions | The live file sets the ceiling and threshold together, and the loop hop cap stays at 100 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None - the user chose the clamp semantics (500000 ceiling, nudge at 350000), asked for Pi handover and the ceiling to be built-in defaults for repo users, chose to keep nested Barter repos off, and asked for plain-language setting changes to route to `/doctor:env`.
<!-- /ANCHOR:questions -->

---
