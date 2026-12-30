---
title: "Tasks: Phase 1: lookup-reach"
description: "Make the printed history lookup work from any folder and for 24 hours after the claim."
trigger_phrases:
  - "lookup reach tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: lookup-reach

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baseline of the history engine and handover CLI suites (`scratch/baseline.txt`). Verify: `cat scratch/baseline.txt` prints the pass and fail counts.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Print the quoted absolute folder in the command (`.skilled/hooks/session-handover/history/lib/lookup-offer.ts`). Verify: a new test runs the printed command from a second repository and gets `"ok":true`.
- [ ] T003 Raise the lifetime to 24 hours (`.skilled/hooks/session-handover/history/lib/cli.ts`). Verify: `history-lookup-cli.vitest.ts` answers at 2 hours and prints `locator_stale` past 24 hours.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T004 Update `.skilled/hooks/session-handover/handoff-protocol.md`, `.skilled/hooks/session-handover/history/README.md`, `.skilled/skills/system-spec-kit/feature-catalog/` lookup pages. Verify: `rg` finds the new behavior and no old statement.
- [ ] T005 Run the history engine and handover CLI suites once. Verify: 0 failures against `scratch/baseline.txt`.
- [ ] T006 Validate the packet. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

