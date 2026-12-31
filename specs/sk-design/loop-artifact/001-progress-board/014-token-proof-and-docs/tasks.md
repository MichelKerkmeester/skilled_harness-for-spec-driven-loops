---
title: "Tasks: Phase 14: token-proof-and-docs"
description: "The tasks of phase 14 in order, each with the command that proves it."
trigger_phrases:
  - "token proof and docs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: token-proof-and-docs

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

- [x] T001 Count the bytes per file on the way to a board (`scratch/token-count.md`). Verify: the total equals 39,649.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Shorten the skill, the routers and the references (`.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md`). Verify: the files for a plain question stay under 16,000 bytes.
- [x] T003 Update catalog, playbook, READMEs and pictures (`.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/`). Verify: every `sk-doc` validator exits 0.
- [x] T004 Add the size test (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs`). Verify: it fails with a command file of 2,100 bytes.
- [x] T005 Write the changelog and raise the version (`.skilled/skills/sk-design/sk-design-loop-artifact/changelog/`). Verify: the changelog check passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Let a fresh agent make a board of the test packet. Verify: at most 3,000 tokens and the state counts of phase 011.
- [x] T007 Run all tests and the repository gates. Verify: every one passes.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



