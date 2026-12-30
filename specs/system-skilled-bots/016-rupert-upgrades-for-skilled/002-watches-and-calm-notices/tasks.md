---
title: "Tasks: Watches and calm notices"
description: "The steps of this draft, open until the operator picks it."
trigger_phrases:
  - "watches and calm notices tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Watches and calm notices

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

- [ ] T001 Get the pick of the operator and the answers to the open questions (`spec.md`). Verify: section 7 of `spec.md` says None.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 State of one rule: armed, lasting, fired and cooling (`.skilled/skills/system-skilled-bots/backend/lib/watch-rule.ts`). Verify: `npx vitest run` in the backend folder exits 0 with the new tests.
- [ ] T003 Quiet window and repeat window (`.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`). Verify: `npx vitest run` in the backend folder exits 0 with the new tests.
- [ ] T004 Row for old secrets (`.skilled/skills/system-skilled-bots/backend/lib/readiness.ts`). Verify: `npx vitest run` in the backend folder exits 0 with the new tests.
- [ ] T005 The watch recipe (`.skilled/skills/system-skilled-bots/assets/recipes/`). Verify: `npx vitest run` in the backend folder exits 0 with the new tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Run the whole bots runtime suite on macOS and Linux. Verify: it exits 0 with no failed test.
- [ ] T007 Update the guide, the feature catalog and the changelog (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: strict validation prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Each requirement of `spec.md` has its evidence
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



