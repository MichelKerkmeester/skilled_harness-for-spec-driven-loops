---
title: "Tasks: Secret over several lines"
description: "The ordered tasks of the phase secret over lines, each with the check that proves it."
trigger_phrases:
  - "secret over lines tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Secret over several lines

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the failing cases (`.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/conversation.vitest.ts`). Verify: they fail on the code of today. Evidence: the worker report records one failed test by assertion for each case on the old code. The review rechecked the miss against commit `ea4ad581efd`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Move the join and use it in the shared check (`.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts`, `.skilled/skills/system-skilled-bots/runtime/factory/outgoing-text.ts`). Verify: the cases pass. Evidence: `joinLines` stands in `secret-matcher.ts` at line 258. The joined reading in `findSecretLiteral` runs after the prefix loop in `dispatch.ts`. The factory file holds no local join copy.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T003 Run the suites that use the check (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/secret-matcher.vitest.ts tests/factory-outgoing-text.vitest.ts tests/skill-proposal.vitest.ts tests/delivery.vitest.ts` prints no failed test. Evidence: the review reran `factory-outgoing-text.vitest.ts` with 44 passed and `secret-matcher.vitest.ts` with 21 passed and 1 skipped and `skill-proposal.vitest.ts` with `delivery.vitest.ts` at 69 passed. The review also reran `dispatch.vitest.ts` with `answer.vitest.ts` and `conversation.vitest.ts` at 229 passed.
- [x] T004 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: GitHub run 52014112671 on commit dd2a3cf713b passed all six vitest shards, three on macOS and three on Linux.
- [x] T005 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: this closing pass runs the strict check on this folder and the last lines stand in the closing report.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] A stored value broken over lines is refused in an answer and in a conversation, and the secret suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
