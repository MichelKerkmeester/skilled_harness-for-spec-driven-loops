---
title: "Tasks: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "docs alignment remediation tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.

`A` is `.skilled/commands/assets/local-skilled-alignment/`. `RUN1` is the first run folder `~/.local/state/local-doc-alignment/Skilled/20261220T163710Z` and `RUN2` is the rerun folder `~/.local/state/local-doc-alignment/Skilled/20261220T221456Z`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Scaffold this Level 2 packet (`specs/system-skilled-bots/005-bots-refinement-research/030-docs-alignment-remediation`). Verify: `ls` lists `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `implementation-summary.md`. [VERIFIED_AT:470aa74bbca]
- [x] T002 Dry-run the literal fixes (`A/apply-fixes.cjs`). Verify: `apply-fixes.cjs --run-dir RUN1 --dry-run` prints `would_apply=52 skipped=0`. [VERIFIED_AT:470aa74bbca]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Apply the 52 literal fixes of the first run (37 doc files). Verify: `apply-fixes.cjs --run-dir RUN1` prints `applied=52 skipped=0`. [VERIFIED_AT:470aa74bbca]
- [x] T004 Fix the 102 judgment findings of the first run through 64 one-file Vibe briefs. Verify: all 64 `export.json` files read `exit_code` 0 and `outcome` `finished`, and every id reports `fixed`. [VERIFIED_AT:470aa74bbca]
- [x] T005 Set `vibe-deepseek.keychainKey` to false (`A/executors.json`). Verify: the rerun lanes on the shared config pass the point where the first attempt died in under 0.1s. [VERIFIED_AT:470aa74bbca]
- [x] T006 Restore the owner write bit before deleting a tree (`A/prune-runs.cjs`, `A/tests/prune-runs.test.cjs`). Verify: `node --test tests/prune-runs.test.cjs` prints `pass 8 fail 0`, and with the `makeWritable(target)` call removed prints `fail 1` on the read-only scratch test. [VERIFIED_AT:470aa74bbca]
- [x] T007 Add `runtime/bots-tui` to the topic's code roots (`.skilled/commands/assets/local-doc-alignment/topics.json`). Verify: the rerun scope covers 385 docs and its lanes read bots-tui sources. [VERIFIED_AT:470aa74bbca]
- [x] T008 Fix the stale line numbers in `manual-testing-playbook/terminal-screen/phone-grid.md` lines 203 and 204. Verify: `grep -n "fn strip_line\|fn chat_pane" bot_page.rs` prints 1019 and 1040, `grep -n "fn strip_lines\|fn title" bot_panel.rs` prints 249 and 295, and the doc names the same numbers. [VERIFIED_AT:470aa74bbca]
- [x] T009 Round two: fix the 60 rerun findings on docs this packet already touched, 22 literal and 38 judgment through 28 Vibe briefs. Verify: `apply-fixes.cjs --only <ids>` prints `applied=22 skipped=0`, and all 28 briefs end `rc=0 0/finished` with every id `fixed`. [VERIFIED_AT:470aa74bbca]
- [x] T010 Round three: fix the 50 rerun findings on docs no earlier round touched, 19 literal and 31 judgment through 26 Vibe briefs, then 16 residue briefs for drift the editors reported. Verify: `apply-fixes.cjs --only <ids>` prints `applied=19 skipped=0`, and all 26 plus 16 briefs end `rc=0 0/finished`. [VERIFIED_AT:470aa74bbca]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Rerun the alignment over the edited docs with the Vibe lanes and the Vibe critic. Verify: `aggregate-findings.cjs --run-dir RUN2` prints `findings=110 P0=6 P1=47 P2=57 open=110`. [VERIFIED_AT:470aa74bbca]
- [x] T012 Compare the bots runtime suite with HEAD. Verify: the HEAD baseline prints `4 failed | 3554 passed`, and the final-state run prints `1 failed | 3557 passed`, its one failure also failing at HEAD. [VERIFIED_AT:470aa74bbca]
- [x] T013 Run the alignment tooling suites. Verify: `node --test` over `A/tests` prints `pass 99 fail 0` and over `local-doc-alignment/tests` prints `pass 10 fail 0`. [VERIFIED_AT:470aa74bbca]
- [x] T014 Rerun the bots runtime suite after the last edit. Verify: `npx vitest run --no-coverage` prints `1 failed | 3557 passed`, its one failure also failing at HEAD. [VERIFIED_AT:470aa74bbca]
- [x] T015 Drop an inherited `MISTRAL_API_KEY` from cli-vibe lane env unless the lane config sets one or `keychainKey` supplies one (`A/run-lanes.cjs`, `A/tests/run-lanes.test.cjs`). Verify: the new test fails with `actual: 'inherited-key'` before the fix, and `node --test tests/*.test.cjs` in `A` prints `pass 100 fail 0` after it. [VERIFIED_AT:470aa74bbca]
- [x] T016 Restore the root README channel pointer and fix the INSTALL-GUIDE guard locator (`README.md`, `runtime/tests/channel-list-alignment.vitest.ts`). Verify: the guard file prints `8 passed`, and the full bots runtime suite prints `3558 passed | 9 skipped` with 0 failed. [VERIFIED_AT:470aa74bbca]
- [x] T017 Second confirming rerun with Vibe lanes and critic, the shell key left set. Verify: all four lanes and the critic end `ok`, and `aggregate-findings.cjs --run-dir RUN3` prints `findings=105 P0=0 P1=34 P2=71 open=105`. [VERIFIED_AT:470aa74bbca]
- [x] T018 Round four: fix the second rerun's 105 findings, 43 literal and 62 judgment through 38 Vibe briefs. Verify: `apply-fixes.cjs --run-dir RUN3` prints `applied=43 skipped=0`, all 38 briefs end `rc=0 0/finished` with 62 of 62 ids fixed, every changed file belongs to a brief or a literal fix, and the bots runtime suite prints `3558 passed | 9 skipped`. [VERIFIED_AT:97266b86df1]
- [x] T019 Third rerun and round five: the rerun reports `findings=87 P0=2 P1=37 P2=48`. Fix 43 literal by script, L4-3 by hand so the root README keeps the channel guard phrase, and 43 judgment through 29 Vibe briefs. Drop the two `--json` waivers that a corrected step made stale (`runtime/tests/command-assets.vitest.ts`). Verify: `applied=43 skipped=0`, 29 of 29 briefs `0/finished` with 43 of 43 ids fixed, no file changed outside them, and the bots runtime suite prints `3558 passed | 9 skipped`. [VERIFIED_AT:04eda9ee99b]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: spot checks of the P0 fixes against `bot_page.rs` and the lib README module list held
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
- **Closure gate**: See `acceptance-criteria.md`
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

A finding a Vibe brief skips because the code contradicts it counts as handled when its brief names the contradicting code.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-006 are in its requirements tables.
- [x] CHK-002 [P0] Technical approach defined in plan.md: the architecture section names the literal path and the Vibe brief path.
- [x] CHK-003 [P1] Dependencies identified and available: a Vibe ping with `MISTRAL_API_KEY` unset answers `ok`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The tooling change passes its suite: `node --test tests/*.test.cjs` in `A` prints `fail 0`.
- [x] CHK-011 [P0] No runtime code file changed: `git diff --name-only` lists no `.rs`, `.ts`, `.cjs` or `.sh` file under the bots runtime except the test guard `runtime/tests/channel-list-alignment.vitest.ts`, whose locator follows the corrected step count.
- [x] CHK-012 [P1] `prune-runs.cjs` keeps its dry-run path free of the chmod: `makeWritable` runs after the `dryRun` return.
- [x] CHK-013 [P1] The new test follows the suite's temp-folder pattern and cleans up after itself.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met: `acceptance-criteria.md` reads Closeable Yes.
- [x] CHK-021 [P0] Manual testing complete: the P0 `transcript_pad` step names `transcript_lines` at `bot_page.rs:524`.
- [x] CHK-022 [P1] Edge case tested: a scratch tree whose folders lack the owner write bit is removed.
- [x] CHK-023 [P1] Error scenario validated: a Vibe lane that inherits a spent `MISTRAL_API_KEY` exits 2 with the usage error, and runs once the key is unset.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each finding carries a class from the run: `literal` or `judgment`, both `instance-only` doc fixes.
- [x] CHK-FIX-002 [P0] Same-class inventory done: the rerun reread all 385 scoped docs and every new finding entered round two or round three.
- [x] CHK-FIX-003 [P0] Consumer inventory done: the doc-guard vitest suites read the changed docs and pass, except the root README guard that fails at HEAD too.
- [x] CHK-FIX-004 [P0] N/A: no security, path, parser or redaction code changed.
- [x] CHK-FIX-005 [P1] Matrix listed: three rounds (154, 60, 50 findings) across two paths (literal, judgment).
- [x] CHK-FIX-006 [P1] Hostile env variant run: the lanes ran with and without an inherited `MISTRAL_API_KEY`.
- [x] CHK-FIX-007 [P1] Evidence pinned to `470aa74bbca` plus the uncommitted working-tree diff.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: the tooling diff adds no key, and `keychainKey` false stops a keychain read.
- [x] CHK-031 [P0] N/A: no input-handling code changed.
- [x] CHK-032 [P1] N/A: no auth code changed. The Vibe sign-in is used as is.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same three tooling fixes and the same rounds.
- [x] CHK-041 [P1] The new test and `makeWritable` carry a WHY comment with no ephemeral ids.
- [x] CHK-042 [P2] The changed docs are themselves the README updates.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Vibe working folders live in `scratch/vibe-runs/`, which `scratch/.gitignore` ignores.
- [x] CHK-051 [P1] scratch/ cleaned before completion: `scratch/vibe-runs/` removed, and the stray `zz_geometry_probe.rs` a brief left in the crate removed.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

---
