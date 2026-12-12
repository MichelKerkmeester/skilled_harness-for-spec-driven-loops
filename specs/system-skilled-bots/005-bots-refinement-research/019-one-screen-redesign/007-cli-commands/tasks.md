---
title: "Tasks: Phase 7: cli-commands"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cli commands tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: cli-commands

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the routing and suite baselines (`$R`, the advisor fixtures, the canary file). Verify: the vitest count, the regression metrics and the canary pass count are in `goal.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add the alias table with its notice and silences (`$B`). Verify: `node $B activity --json 2>&1 >/dev/null | wc -l` prints 0 and `node $B activity 2>&1 >/dev/null | wc -l` prints 1.
- [ ] T003 Fold `USAGE` into the short help and `bots help all` (`$B`). Verify: `node $B --help | wc -l` prints at most 40.
- [ ] T004 Open the screen on bare `bots` on a tty and print `bots list` otherwise (`$B`). Verify: `node $B | head -1` matches the first line of `node $B list`.
- [ ] T005 Add `bots setup channel <name>` and alias `channel setup` (`$B`). Verify: `node $B setup channel telegram --check --json` exits as `channel setup telegram --check --json` does.
- [ ] T006 Move `PAYLOAD_CONTRACT` to 2 (`$L/contract.ts`). Verify: `rg -n 'PAYLOAD_CONTRACT = 2' $L/contract.ts` prints one line and the `ui --download` contract test passes.
- [ ] T007 Re-point the four commands and their assets (`.skilled/commands/bots/`). Verify: `rg -n 'bots list|bots show' .skilled/commands/bots/status.md` prints at least one line.
- [ ] T008 Update the registry, router phrases, advisor fixtures and canaries (`mode-registry.json`, `hub-router.json`, the fixture files). Verify: `rg -n '"list"' .skilled/skills/system-skilled-bots/hub-router.json` prints nothing (no bare `list` anchor).
- [ ] T009 Add the playbook scenarios and catalog entries (`manual-testing-playbook/`, `feature-catalog/`). Verify: `python3 .skilled/skills/sk-doc/scripts/validate_document.py` on each changed file exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Replay the canaries and the advisor regression fixtures (the routing runners). Verify: no metric falls below the T001 baseline.
- [ ] T011 Rebuild the trigger index (`system-spec-kit` runtime). Verify: the rebuild command exits 0 and `lookup-trigger-index.mjs -- "bots list"` returns a bots row.
- [ ] T012 Run the whole gates (`$C`, `$R`). Verify: vitest prints 0 failed, `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, clippy exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `node $B --help` prints the short help and every old verb prints one stderr notice
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed.
- [ ] CHK-022 [P1] Job forms stay silent. Verify: the vitest case runs `run --schedule-index`, `drain --scheduled`, `channel listen`, `intake listen` and `enqueue --git-commit` and sees no notice.
- [ ] CHK-023 [P1] Routing holds. Verify: the canary run reports no regression.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value.
- [ ] CHK-031 [P0] Input validation: an unknown bot id or a bad flag exits 2 before any read. Verify: `node $B show nobody --json; echo $?` prints 2.
- [ ] CHK-032 [P1] Auth/authz: N/A, the reads touch no access path and the new verbs sit in `CHILD_REFUSED_VERBS` where they write.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P2] `.skilled/commands/README.txt` names the new verbs. Verify: `rg -n 'bots list' .skilled/commands/README.txt` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
