---
title: "Tasks: Phase 5: retry-loop-stall-detector"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "retry loop stall detector tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: retry-loop-stall-detector

<!-- SPECKIT_LEVEL: 2 -->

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

`C` is `.skilled/hooks/retry-loop-stall` and `S` is `.skilled/skills/.state/retry-loop-stall`. Every path below is written out in full, so the task lines run as they read.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Write the concern README with one row per runtime and its failure marker left as `UNKNOWN` (`.skilled/hooks/retry-loop-stall/README.md`). Verify: `rg -c 'UNKNOWN' .skilled/hooks/retry-loop-stall/README.md` prints 5.
- [ ] T002 Capture one failed call per reachable runtime and replace its `UNKNOWN` with the field that marks the failure (`.skilled/hooks/retry-loop-stall/README.md`, `scratch/payloads/`). Verify: `rg -c 'UNKNOWN' .skilled/hooks/retry-loop-stall/README.md` prints 0.
- [ ] T003 [P] Write the tracked state-folder README and leave the state files to the hook (`.skilled/skills/.state/retry-loop-stall/README.md`). Verify: `ls .skilled/skills/.state/retry-loop-stall` prints `README.md`.
- [ ] T004 [P] Confirm the switch resolves from the slug with no resolver edit (`.skilled/hooks/shared/hook-flags.cjs`). Verify: `node -e "console.log(require('./.skilled/hooks/shared/hook-flags.cjs').concernFlag('retry-loop-stall'))"` prints `SYSTEM_RETRY_LOOP_STALL_DISABLED`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write the policy core with `payloadToObservation()`, `recordObservation()` and `renderAdvisory()` (`.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs`). Verify: `node --check .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs` exits 0.
- [ ] T006 Write the suite for the threshold, the reset, the disabled switch, the corrupt state, the missing session id, the per-tool separation and the five payload mappings (`.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`). Verify: `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0`.
- [ ] T007 [P] Write the Claude Code `PostToolUse` adapter (`.skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs`). Verify: `node --check .skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs` exits 0.
- [ ] T008 [P] Write the Codex `PostToolUse` adapter (`.skilled/hooks/retry-loop-stall/codex/retry-loop-stall.cjs`). Verify: `node --check .skilled/hooks/retry-loop-stall/codex/retry-loop-stall.cjs` exits 0.
- [ ] T009 [P] Write the Pi `tool_result` adapter (`.skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts`). Verify: `rg -c '\.\./lib/retry-loop-stall\.cjs' .skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts` prints 1.
- [ ] T010 [P] Write the OpenCode `tool.execute.after` plugin and its index link (`.opencode/plugins/retry-loop-stall.js`, `.skilled/hooks/retry-loop-stall/opencode/retry-loop-stall.js`). Verify: `node --check .opencode/plugins/retry-loop-stall.js` exits 0.
- [ ] T011 [P] Write the Vibe `post_tool` adapter and its index link (`.vibe/plugins/repo-guards/retry-loop-stall.mjs`, `.skilled/hooks/retry-loop-stall/vibe/retry-loop-stall.mjs`). Verify: `node --check .vibe/plugins/repo-guards/retry-loop-stall.mjs` exits 0.
- [ ] T012 Add the Claude, Codex and Pi bindings and regenerate the three generated files (`.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` exits 0.
- [ ] T013 Add the `post_tool` entry for the Vibe adapter (`.vibe/hooks.toml`). Verify: `rg -c 'retry-loop-stall' .vibe/hooks.toml` prints 1.
- [ ] T014 Add the kill-switch row, the tree line, the coverage-matrix row and the suite command (`.skilled/hooks/README.md`). Verify: `rg -c 'retry-loop-stall' .skilled/hooks/README.md` prints 4.
- [ ] T015 Add the commented switch line inside the alphabetical per-concern block (`.skilled/hooks/hook-flags.env.example`). Verify: `rg -c 'SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/hook-flags.env.example` prints 1.
- [ ] T016 [P] Add the registration row to each runtime index (`.claude/hooks/README.md`, `.codex/hooks/README.md`, `.pi/extensions/README.md`, `.opencode/plugins/README.md`). Verify: `rg -l 'retry-loop-stall' .claude/hooks/README.md .codex/hooks/README.md .pi/extensions/README.md .opencode/plugins/README.md | wc -l` prints 4.
- [ ] T017 Record one subsection per runtime left without an adapter (`.skilled/hooks/coverage-rationale.md`). Verify: `rg -c 'retry-loop-stall' .skilled/hooks/coverage-rationale.md` prints the number of unwired runtimes, which is 0 when all five are wired.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T018 Run the new suite from the repository root (`.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs`). Verify: `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0`.
- [ ] T019 Run the hook library suites the tree names, to prove no concern was disturbed (`.skilled/hooks/shared/hook-flags.test.cjs`, `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs`). Verify: `node --test .skilled/hooks/shared/hook-flags.test.cjs .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints `fail 0`.
- [ ] T020 Run the suite that reads the coverage matrix, so a matrix row keeps the documented vocabulary (`.skilled/hooks/decision-capture/bin/runtime-refusal.test.mjs`). Verify: `node --test .skilled/hooks/decision-capture/bin/runtime-refusal.test.mjs` prints `fail 0`.
- [ ] T021 Run both registration checks (`.claude/settings.json`, `.codex/hooks.json`, `.pi/extensions/`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` each exit 0.
- [ ] T022 Prove the switch decision both ways (`.skilled/hooks/shared/hook-flags.cjs`). Verify: `node -e "const f=require('./.skilled/hooks/shared/hook-flags.cjs'); console.log(f.isHookEnabled('retry-loop-stall',{SYSTEM_RETRY_LOOP_STALL_DISABLED:'1'}), f.isHookEnabled('retry-loop-stall',{}))"` prints `false true`.
- [ ] T023 Prove both documents carry the concern (`.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`). Verify: `rg -l 'retry-loop-stall|SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/README.md .skilled/hooks/hook-flags.env.example | wc -l` prints 2.
- [ ] T024 Validate the packet under strict rules (`spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `goal.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` printed `fail 0` and `sync-hook-registrations.cjs --check` exited 0 in the same run
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is recorded with `[B]` and the reason beside it. A P0 task in that state blocks close.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Five runtime rows exist in the concern README and each names a settled failure marker: `rg -c 'UNKNOWN' .skilled/hooks/retry-loop-stall/README.md` prints 0.
- [ ] CHK-002 [P0] Requirements and scope recorded in `spec.md`, with REQ-001 through REQ-012 present: `rg -c '^\| REQ-' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector/spec.md` prints 12.
- [ ] CHK-003 [P1] The switch name arrives from the resolver, not from a new constant: `rg -c 'SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/shared/hook-flags.cjs` prints 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Every new JavaScript file passes a syntax check: `node --check` on each of the four `.cjs` and `.js` files exits 0.
- [ ] CHK-011 [P0] The core imports Node builtins only: `rg -n '^const .*require\(' .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs` lists `node:*` or a sibling in this tree, and no package.
- [ ] CHK-012 [P1] An adapter holds no state logic: `rg -c 'writeFileSync|readFileSync|createHash' .skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs` prints 0.
- [ ] CHK-013 [P1] An adapter imports its concern core and the shared resolver only: `rg -c "require\('\.\./" .skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs` prints 2.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] The threshold case runs: `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0` with a threshold test in the pass count.
- [ ] CHK-021 [P0] The reset case runs: a success between failures produces no advisory at the third total failure.
- [ ] CHK-022 [P0] The disabled case runs: `SYSTEM_RETRY_LOOP_STALL_DISABLED=1` writes no state file and prints nothing.
- [ ] CHK-023 [P1] The fail-open cases run: a corrupt state file and a payload with no session id each exit 0 and print nothing.
- [ ] CHK-024 [P1] The five payload mappings are covered by fixtures: `rg -c 'claude|codex|pi|opencode|vibe' .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints at least 5.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] The gap class is recorded in `plan.md` under affected surfaces, as a shared-policy and persistence change.
- [ ] CHK-FIX-002 [P0] The same-class producer inventory ran: `rg -n 'isHookEnabled\(' .skilled/hooks --glob '!*.test.*'` lists every adapter that resolves a switch, and the new one matches.
- [ ] CHK-FIX-003 [P0] The state consumer inventory ran: `rg -n "skills/\.state" .skilled/hooks --glob '!*.test.*'` lists every writer under the state tree.
- [ ] CHK-FIX-004 [P1] Matrix axes and row count are listed in `plan.md`: runtime, failure marker, streak position, switch state, state file state.
- [ ] CHK-FIX-005 [P1] The hostile global-state variant ran: `SYSTEM_HOOKS_DISABLED=1` silences the concern through the master switch.
- [ ] CHK-FIX-006 [P1] Evidence is pinned to this packet's diff range, not a moving branch-relative range.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No credential appears in the new files: `rg -n -i 'token|secret|password' .skilled/hooks/retry-loop-stall/` prints no assignment.
- [ ] CHK-031 [P0] The state file holds no command text, output or path: the write path passes only tool names, counters and one timestamp.
- [ ] CHK-032 [P1] The state filename is a digest: `rg -c 'createHash' .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs` prints 1.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` agree on the concern key and the switch name: `rg -c 'retry-loop-stall|SYSTEM_RETRY_LOOP_STALL_DISABLED' spec.md plan.md tasks.md` prints a count for each file.
- [ ] CHK-041 [P1] The concern README names the event and the failure marker per runtime: `rg -c 'post_tool|tool_result|PostToolUse|tool.execute.after' .skilled/hooks/retry-loop-stall/README.md` prints at least 4.
- [ ] CHK-042 [P2] The state README says what may delete the folder and what may not.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Runtime captures live under `scratch/` only: `rg -l 'payload' .skilled/hooks/retry-loop-stall/` prints no capture file.
- [ ] CHK-051 [P1] `scratch/` holds no state file the hook owns: `ls specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector/scratch` lists captures and `.gitkeep` only.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
