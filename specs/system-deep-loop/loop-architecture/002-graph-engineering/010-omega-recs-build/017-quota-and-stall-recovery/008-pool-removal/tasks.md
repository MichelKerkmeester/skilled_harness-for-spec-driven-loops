---
title: "Tasks: Phase 8: pool-removal"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "pool removal tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: pool-removal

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

- [x] T001 Find the leftover Vibe pool wording (`.skilled/skills/system-cli-orchestration/`). Verify: the search in `spec.md` Measured Behavior lists the lines to edit.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Remove the wording from the three packet docs (`.skilled/skills/system-cli-orchestration/cli-mistral-vibe/`). Verify: `git diff --stat` lists `SKILL.md`, `cli-reference.md` and `providers-and-models.md`.
- [x] T003 Remove the wording from the catalog entry (`mistral-vibe-dispatch-mode.md`). Verify: `rg -c 'rotates no account' <file>` prints nothing.
- [x] T004 Correct the registry comment (`quota-pool-registry.cjs`). Verify: `rg -i vibe <file>` prints nothing and `node --check <file>` exits 0.
- [x] T005 Move the retired pool files to the Trash (`~/.local/share/vibe-pools`). Verify: `ls ~/.local/share/vibe-pools` reports no such folder.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Rerun the search (`cli-mistral-vibe/`). Verify: it prints nothing and exits 1.
- [x] T007 Run the unit suites (`runtime/tests/unit/`). Verify: `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/vibe-account-home.vitest.ts` reports 50 passed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The search prints nothing and the suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



