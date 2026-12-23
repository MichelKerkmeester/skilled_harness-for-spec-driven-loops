---
title: "Tasks: Phase 2: agents-md-rewrite"
description: "The ordered actions of this phase, each with the command that proves it."
trigger_phrases:
  - "agents md rewrite tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: agents-md-rewrite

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

`D` is `.skilled/commands/doctor/scripts`. `M` is `.skilled/commands/doctor/assets/agents-md-manifest.json`. `C` is `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm phase 001 is complete (`../001-checks-and-contract/acceptance-criteria.md`). Verify: every row reads `Met`.
- [ ] T002 Look for changes to the live file since the draft was made (`AGENTS.md`). Verify: `git diff --stat b3690e5e316 origin/main -- AGENTS.md` prints nothing, or the change is in the draft and the ledger.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Replace the text with the draft (`AGENTS.md`). Verify: `cmp AGENTS.md design/agents-md-draft.md` exits 0.
- [ ] T004 Edit the section list, the parents and the pins (`$M`). Verify: `node -e "const m=require('./.skilled/commands/doctor/assets/agents-md-manifest.json');console.log(m.sections.length,m.pins.length)"` prints `38 7`.
- [ ] T005 Remove the two retired headings from the clause list (`$C`). Verify: `node $C` exits 0 and names 18 required clauses.
- [ ] T006 Derive the bodies (`$M`). Verify: `node $D/agents-md-manifest.cjs --write` then `--check` exits 0.
- [ ] T007 Correct the comment about section order (`$D/agents-md-check.cjs`). Verify: `rg -n "fourth section before its third" $D/agents-md-check.cjs` exits 1. It finds line 283 before the edit.
- [ ] T008 Correct the two citations and search for others (`communication-handoff.md`, `delegation-and-orchestration.md`). Verify: `rg -n "AGENTS.md.{0,3} §10" .skilled .claude .codex .opencode .pi .vibe -g "!**/changelog/**"` and `rg -n "Operational Mandates" .skilled -g "!**/changelog/**" -g "!agents-md-manifest.json"` both exit 1.
- [ ] T009 Rebuild the reply-rule cards (`.skilled/repo-rules/`). Verify: `node .skilled/skills/sk-doc/sk-create-repo-rule/scripts/build-rule-cards.cjs --check` exits 0.
- [ ] T010 Update test expectations that count sections or name a retired one (`$D/tests/`, `check-rule-copies.test.sh`). Verify: all suites pass and each changed expectation is a count or a name, never a removed test.
- [ ] T011 Update the expected canary line (`sk-code-review/scripts/README.md`). Verify: it equals the first line `node $C` prints.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Run the four doctor suites and the canary suite (`$D/tests/`, `check-rule-copies.test.sh`). Verify: 0 failed and 0 skipped.
- [ ] T013 Run the source check (`$D/agents-md-check.cjs`). Verify: `STATUS=OK`, exit 0.
- [ ] T014 Update a project that holds the previous text (a temporary folder). Verify: embed writes the new text and an empty repository block, and names six retired sections.
- [ ] T015 Walk every ledger row (`design/rule-ledger.md`). Verify: each named place holds the rule. A row that fails is repaired in the text, not in the ledger.
- [ ] T016 Search for the retired headings (`.skilled`). Verify: `rg -n "VIOLATION RECOVERY|FINAL-STATE VERIFICATION|POST-EXECUTION GATES|Self-Check .before ANY|Operational Mandates" .skilled -g "!**/changelog/**"` prints only the manifest history and past examples.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `agents-md-check.cjs --source` prints `STATUS=OK` on the new text
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Phase 001 is complete
- [ ] CHK-002 [P0] The draft was compared with the live file on the day the phase starts
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Text, manifest, canary list and citations are one commit
- [ ] CHK-011 [P1] No test was removed to make a suite pass
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance row has observed evidence
- [ ] CHK-021 [P0] An updating project gets no retired section
- [ ] CHK-022 [P1] A reader who did not write the text walked the ledger
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The shipped text names no private repository
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The ledger describes the text that ships, not an earlier draft
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Test copies and run output live under `scratch/` or a temporary folder, never in the tracked tree
- [ ] CHK-051 [P1] `git status --short` lists only the files in the `spec.md` table when the phase closes
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 6 | 0/6 |
| P1 Items | 5 | 0/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not started
<!-- /ANCHOR:summary -->

---
