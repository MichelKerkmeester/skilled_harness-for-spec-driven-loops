---
title: "Tasks: A resumed bot knows what was already done"
description: "The ordered tasks of this phase, each with its check."
trigger_phrases:
  - "resumed bot knows what was done tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: A resumed bot knows what was already done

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

- [ ] T001 Write the failing test for a cold Codex resume (`.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts`). Verify: the new test fails because `step 1 done` is missing.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Write the block function (`.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts`). Verify: `npx vitest run tests/resume.vitest.ts` exits 0.
- [ ] T003 Add the block to a cold start only (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: `npx vitest run tests/session-resume.vitest.ts` exits 0.
- [ ] T004 Drop the block first when the prompt is too long (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: the limit test exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T005 Run the whole backend suite on macOS and on Linux (`.skilled/skills/system-skilled-bots/backend`). Verify: `npx vitest run` exits 0 on both.
- [ ] T006 Update the user guide, the feature catalog and the playbook (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: each names the new behavior.
- [ ] T007 Write the changelog entry (`.skilled/skills/system-skilled-bots/changelog/`). Verify: the commit hook accepts it.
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



