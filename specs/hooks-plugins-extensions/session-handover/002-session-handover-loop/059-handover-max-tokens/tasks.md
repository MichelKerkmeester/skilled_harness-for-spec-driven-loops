---
title: "Tasks: Phase 59: handover-max-tokens"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "handover max tokens tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 59: handover-max-tokens

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the fill-ratio call sites in the shared library and five adapters and capture the baseline test counts and live threshold (`.skilled/hooks/session-handover/lib/context-usage.cjs`). Verify: the baseline suite run printed `pass 1123`, `fail 0` and `Tests 69 passed`, and the threshold probe printed `threshold_from_flags_file=0.7`, `ratio_at_700k_of_1m=0.7`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add and export `capWindow(windowTokens, config, env)` reading `SESSION_HANDOVER_MAX_TOKENS` from the environment then the flags file (`.skilled/hooks/session-handover/lib/context-usage.cjs`). Verify: the helper probe prints `500000`, `200000`, `1000000` for a 1M window with a 500000 ceiling, a 200K window with the same ceiling, and a 1M window with no ceiling.
- [x] T003 Apply the capped window before `fillRatio` in the Claude, Codex and OpenCode adapters (`.skilled/hooks/session-handover/claude/handover-context-nudge.mjs`, `codex/shared.mjs`, `.opencode/plugins/session-handover.js`). Verify: `node --test --test-name-pattern "hard token ceiling"` on the Claude and Codex suites prints `pass 2` and `fail 0`, and the OpenCode cap case passes in the full suite.
- [x] T004 Apply the capped window before `fillRatio` in the Pi and Vibe adapters (`.skilled/hooks/session-handover/pi/session-handover.ts`, `vibe/handover-parts.mjs`). Verify: `node --test --test-name-pattern "hard token ceiling"` on the Vibe and OpenCode suites prints `pass 2` and `fail 0`, and the Pi Vitest suite passes the cap case.
- [x] T005 Add the helper test, one cap test per adapter, and drop the ceiling from inherited test env (`.skilled/hooks/session-handover/tests/`, `.opencode/plugins/tests/session-handover.test.cjs`, `.skilled/hooks/session-handover/pi/session-handover.test.ts`). Verify: the Node suite prints `pass 1128` and `fail 0`, and the Pi Vitest suite prints `70 passed`.
- [x] T006 Document `SESSION_HANDOVER_MAX_TOKENS` and the combined example (`.skilled/hooks/session-handover/README.md`, `runtime-behavior.md`, `.skilled/hooks/hook-flags.env.example`, `.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`). Verify: `rg -l SESSION_HANDOVER_MAX_TOKENS` over those five files prints 5 lines.
- [x] T007 Fix the live flags file: current `SYSTEM_SESSION_HANDOVER_*` names, Pi enabled, notice key current, `SESSION_HANDOVER_MAX_TOKENS=500000` (`.skilled/hooks/hook-flags.env`). Verify: the resolver probe prints `{"enabled":true,"key":"SYSTEM_SESSION_HANDOVER_PI_ENABLED","reason":"runtime"}` and `{"pi":true,"threshold":0.7,"capped":500000,"nudgeAt":350000}`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Validate this packet strict after the last edit (`.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh`). Verify: `validate.sh` on `059-handover-max-tokens` prints `RESULT: PASSED`.
- [x] T009 Add `pi` to the default-on runtimes in the JavaScript and shell resolvers and extend the tests and CLI fixtures for Pi default-on (`.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh`, `hook-flags.test.cjs`, `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs`). Verify: the empty-config probe prints `pi_default={"enabled":true,"key":null,"reason":"default"}` and `hook-flags.test.cjs` prints `pass 32`, `fail 0`.
- [x] T010 Make 0.70 the built-in threshold default and 500000 the built-in window ceiling, and update the helper and nudge tests (`.skilled/hooks/session-handover/lib/nudge.cjs`, `lib/context-usage.cjs`, `tests/nudge.test.cjs`, `tests/context-usage.test.cjs`). Verify: the defaults probe prints `default_threshold=0.7` and `default_capped_window=500000`.
- [x] T011 Sync the docs that state the default-on runtimes and the new defaults (`README.md`, `.skilled/hooks/README.md`, `shared/README.md`, `injection-contract.md`, `.pi/extensions/README.md`, feature catalogs and manual playbooks, `.skilled/hooks/hook-flags.env.example`, `.env.example`, ENV-REFERENCE). Verify: `rg` finds Claude Code, OpenCode and Pi together and the 0.70/500000 defaults in the core docs.
- [x] T012 Keep nested Barter repos off for Pi and record the opt-out (`barter/ai-speckit/overlays/framework/hooks/hook-flags.env`, `.skilled/hooks/hook-flags.env`, `overlays/sync-state.json`, Barter READMEs and `overlay-manifest.json`). Verify: the new resolver against Barter's config prints `{"enabled":false,"key":"SYSTEM_SESSION_HANDOVER_PI_ENABLED","reason":"runtime"}` and `overlay-engine.cjs status` prints `RESULT: PASSED`.
- [x] T013 Wire plain-language setting-change triggers to `/doctor:env` and document the path (`.skilled/commands/doctor/_routes.yaml`, scorer projections, routing prompts, `README.md`, doctor README; tracked in 015-doctor-env-change-setting-routing). Verify: `doctor-phrase-reach.cjs` prints `STATUS=OK`, and `advisor_recommend` returns `command-doctor-env` for `change a setting` and `change session handover threshold to 0.70`.
- [x] T014 Rerun the full handover, hook-flags and Pi suites and validate this packet strict after the extension. Verify: handover suite prints `pass 1130`, `fail 0`, Pi suite prints `70 passed`, and `validate.sh --strict --quiet` prints `RESULT: PASSED`.
- [x] T015 Refresh the manual playbooks, playbook indexes and user docs for the built-in defaults, token ceiling, Pi CLI default-on path and plain-language /doctor:env routing (`.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/session-handover-pi-opencode.md`, sibling handover playbooks, root playbook index, feature catalog, `.skilled/skills/system-skilled-doctor/manual-testing-playbook/`, README examples). Verify: the defaults probe prints `default_pi={"enabled":true,"key":null,"reason":"default"}`, `threshold=0.7`, `cap_1m=500000` and `cap_200k=200000`; the Pi CLI default-on nudge check exits 0 and its session JSONL contains `[session-handover]` for both `pi` and `pi-bolt`; the OpenCode CLI default-on nudge check shows `[session-handover] Context is` on the second turn with empty flags and no enable variable; the named Pi and OpenCode token-ceiling cases pass; DOC-411's hook brief prints `/doctor:env list` and its recommend command returns `command-doctor-env`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
