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

- [ ] T001 Write the failing cases (`.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/conversation.vitest.ts`). Verify: they fail on the code of today.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Move the join and use it in the shared check (`.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts`, `.skilled/skills/system-skilled-bots/runtime/factory/outgoing-text.ts`). Verify: the cases pass.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T003 Run the suites that use the check (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/secret-matcher.vitest.ts tests/factory-outgoing-text.vitest.ts tests/skill-proposal.vitest.ts tests/delivery.vitest.ts` prints no failed test.
- [ ] T004 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T005 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A stored value broken over lines is refused in an answer and in a conversation, and the secret suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
