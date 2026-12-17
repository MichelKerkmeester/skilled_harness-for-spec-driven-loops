---
title: "Tasks: Phase 2: evidence-state-fingerprint"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "evidence state fingerprint tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: evidence-state-fingerprint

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

`C` is `.skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh`. `M` is `.skilled/skills/system-spec-kit/runtime/cli/validation/continuity-freshness.ts`. `R` is `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json`. `N` is `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts`. `D` is `.skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-state-fingerprint.js`. `T` is `.skilled/skills/system-spec-kit/templates`. `W` is `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/tasks.md`. `P` is `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the stale-row baseline and the missing marker (`$W`). Verify: `rg -c 'Amended' $W` prints 7, `rg -c '4b271f747ef' $W` prints 2 and `rg -c 'verified_at|VERIFIED_AT' $W` exits 1 with no output.
- [ ] T002 [P] Record that the completion checker reads no repository state (`$C`). Verify: `rg -c 'git ' $C` exits 1 with no output, and `rg -n 'count_checklist_items\(\)|line_has_evidence_marker\(\)|count_acceptance_rows\(\)' $C` prints lines 124, 235 and 278.
- [ ] T003 [P] Record the four pieces the rule copies from the model rule (`$M`). Verify: `rg -n 'buildContinuityFingerprint|GIT_NO_FSMONITOR|function isEnforceMode|function isOptedIn|function findGitRoot' $M` prints 5 lines.
- [ ] T004 [P] Record the registry entry shape and the resolution rule that decides what the entry can point at (`$R`). Verify: `jq -r '.[] | select(.rule_id=="CONTINUITY_FRESHNESS") | .strict_only' $R` prints `true` and `jq -r '.[] | select(.rule_id=="CONTINUITY_FRESHNESS") | .script_path' $R` prints `validation/continuity-freshness.ts`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Template contract
- [ ] T005 [P] Add the `Watch Set` subsection and its fill note after the `scope` anchor closes (`$T/core/spec.md.tmpl`). Verify: `rg -c 'ANCHOR:watch-set' $T/core/spec.md.tmpl` prints 2 and `rg -n 'Watch Set' $T/core/spec.md.tmpl` prints 1 line.
- [ ] T006 [P] Add `[VERIFIED_AT:<sha>]` to the task-format line and its fill note (`$T/core/tasks.md.tmpl`). Verify: `rg -n 'VERIFIED_AT' $T/core/tasks.md.tmpl` prints 1 line.
- [ ] T007 [P] Append the `Verified-At` column after `Waiver`, never before it (`$T/addons/acceptance-criteria.md.tmpl`). Verify: `rg -n '^\| AC-ID \|' $T/addons/acceptance-criteria.md.tmpl` prints one header row whose last cell is `Verified-At` and whose sixth cell is `Status`.

### Rule
- [ ] T008 Write the watch-set reader, the row reader and the git comparison, following the bridge output contract at `orchestrator.ts:300-318` (`$N`). Verify: `rg -c 'export function validateEvidenceStateFingerprint' $N` prints 1 and `rg -c 'GIT_NO_FSMONITOR' $N` prints 1.
- [ ] T009 Register `EVIDENCE_STATE_FINGERPRINT` immediately after the `CONTINUITY_FRESHNESS` entry with `severity: "error"`, `category: "operational_runtime"` and the two flags (`$R`). Verify: `jq -r '.[] | select(.rule_id=="EVIDENCE_STATE_FINGERPRINT") | "\(.script_path) \(.severity)"' $R` prints `validation/evidence-state-fingerprint.ts error`.
- [ ] T010 Build the compiled rule the orchestrator actually spawns, because `resolveRegistryRuleScript` maps the `.ts` name to this `.js` name (`$D`). Verify: `ls $D` prints the path and `node $D --help` exits 0.
- [ ] T011 Write the row-state matrix tests, four row states crossed with three declaration states (`runtime/cli/tests/evidence-state-fingerprint.vitest.ts`). Verify: `cd .skilled/skills/system-spec-kit && npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` exits 0 and reports 12 passing tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Prove a stale row warns rather than fails, on a fixture whose watched file moved past the row's commit (`$D`). Verify: `node $D --folder <fixture>` prints `status	warn` and `code	stale`, and exits 1.
- [ ] T013 Prove a fresh row passes, on the same fixture with the row's commit moved to `HEAD` (`$D`). Verify: `node $D --folder <fixture>` prints `status	pass` and `code	fresh`, and exits 0.
- [ ] T014 Prove an unrecorded row skips instead of failing (`$D`). Verify: `node $D --folder $P` prints `status	pass` and `code	missing_verified_at`, and exits 0.
- [ ] T015 Prove no packet's verdict moved, by running the full gate with the rule registered (`$R`, `$C`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
- [ ] T016 [P] List the rule in the directory tree and the responsibilities list (`runtime/cli/validation/README.md`). Verify: `rg -c 'evidence-state-fingerprint' .skilled/skills/system-spec-kit/runtime/cli/validation/README.md` prints 2.
- [ ] T017 [P] Record the marker in the task-line section of the authoring card (`.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md`). Verify: `rg -c 'VERIFIED_AT' .skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` prints 1.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: `node $D --folder $P` prints `status	pass` and `code	missing_verified_at`, because this packet declares a watch set and records no row commit yet
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
- **Directive**: See `goal.md`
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

A blocked task keeps the packet open. A P1 that a user approved deferring records the approval in `goal.md` section 4, because `tasks.md` `[B]` is not an approval.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^| REQ-00' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint/spec.md` prints 6.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -c '^### ' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint/plan.md` prints at least 3 section headings under the summary and architecture anchors.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `git --version` exits 0 and `ls .skilled/skills/system-spec-kit/runtime/cli/dist/validation/` lists `continuity-freshness.js`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The rule builds without a type error. Verify: `cd .skilled/skills/system-spec-kit && npm run build` exits 0 and `ls runtime/cli/dist/validation/evidence-state-fingerprint.js` prints the path.
- [ ] CHK-011 [P0] The rule prints `pass` only with exit 0 and `warn` only with exit 1, because a non-zero exit carrying `pass` becomes an error at `orchestrator.ts:374-382`. Verify: `rg -n 'status\\\\tpass|status\\\\twarn' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints the four call sites and the three matrix rows pass.
- [ ] CHK-012 [P1] Every git call carries the file-system monitor pin. Verify: `rg -c 'GIT_NO_FSMONITOR' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints 1 and every git invocation in the file uses it.
- [ ] CHK-013 [P1] Code follows the sibling rule's shape: numbered sections, an exported pure function, a guarded CLI entry. Verify: `rg -n '^// [0-9]\.' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints 6 section headers and `rg -n 'isMainModule' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints 1.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row in `acceptance-criteria.md` reads `Met`, or names an ADR that exists in `decision-record.md`.
- [ ] CHK-021 [P0] The twelve-row matrix runs and passes. Verify: `cd .skilled/skills/system-spec-kit && npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` exits 0 and reports 12 passing tests.
- [ ] CHK-022 [P1] Edge cases tested: no watch set, outside-repo path, unknown sha, zero fingerprint. Verify: `rg -c 'missing_watch_set|path_outside_repo|unknown_commit|zero_fingerprint' .skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts` prints 4.
- [ ] CHK-023 [P1] Error scenarios validated: no git on `PATH`, a non-repository folder, a malformed watch-set fence. Verify: `rg -c 'not_a_git_repo|malformed_watch_set' .skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts` prints 2.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`. The finding here is `cross-consumer`: two readers of one table with two parse rules.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep. Verify: `rg -n 'SPECKIT_[A-Z_]+_ENFORCE' .skilled/skills/system-spec-kit/runtime/cli/validation .skilled/skills/system-spec-kit/runtime/cli/rules` lists every opt-in/enforce pair, and the new rule follows the same shape.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for the changed table contract. Verify: `rg -n 'awk -F' .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh .skilled/skills/system-spec-kit/runtime/cli/rules/check-ac-closure.sh` proves one positional reader and one header-located reader.
- [ ] CHK-FIX-004 [P0] Adversarial cases covered for the path surface: outside-root, joined-input, no-op and fallback. Verify: `rg -c 'path_outside_repo|no_op|fallback' .skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts` prints 3.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed. Verify: `rg -n 'row state|declaration state|twelve' plan.md` prints the axes line and the row count.
- [ ] CHK-FIX-006 [P1] Hostile env variant executed: `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` and a malformed flag value. Verify: `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0 node .skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-state-fingerprint.js --folder <fixture>` prints `code	not_opted_in`, and a malformed value leaves the rule enabled.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a commit, not a moving branch-relative range. Verify: every `[x]` row in this file carries `[VERIFIED_AT:<sha>]`, which is the contract REQ-002 states.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `rg -c 'api[_-]?key|token|password' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` exits 1 with no output.
- [ ] CHK-031 [P0] Input validation implemented: every watch-set path is rejected when it is absolute or escapes the repository root before any git call runs. Verify: `rg -c 'isAbsolute|path_outside_repo' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints 2.
- [ ] CHK-032 [P1] No packet text reaches a shell. Verify: `rg -c 'execFileSync|spawnSync' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` prints 1 and `rg -c 'execSync|shell: true' .skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` exits 1 with no output.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized. Verify: `rg -c 'EVIDENCE_STATE_FINGERPRINT' spec.md plan.md tasks.md` prints one line per file.
- [ ] CHK-041 [P1] The workflow doc that authors task lines carries the marker. Verify: `rg -c 'VERIFIED_AT' .skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` prints 1.
- [ ] CHK-042 [P2] The validation README lists the rule twice, once in the tree and once in the responsibilities list. Verify: `rg -c 'evidence-state-fingerprint' .skilled/skills/system-spec-kit/runtime/cli/validation/README.md` prints 2.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp fixtures live under `scratch/` only. Verify: `git status --short` names no file outside the packet folder and the seven planned paths.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `ls scratch/` lists no fixture directory.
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


