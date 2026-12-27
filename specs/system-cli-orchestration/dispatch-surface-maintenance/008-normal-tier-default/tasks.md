---
title: "Tasks: The fast service tier runs only on request in Codex, Pi and OpenCode"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "normal tier default tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: The fast service tier runs only on request in Codex, Pi and OpenCode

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

- [x] T001 Find every place that sets the fast tier (`.skilled/`, `.pi/`). Verify: `git grep -c service_tier` lists the files.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Change the cli-codex skill, templates and playbook (`cli-codex/`). Verify: `git grep 'service_tier="fast"'` shows only lines for an explicit request.
- [x] T003 Change the dispatch helper (`codex-dispatch.cjs`). Verify: `grep DEFAULT_TIER` prints `'default'`.
- [x] T004 Switch Pi Fast Mode off by default (`src/config.ts`). Verify: `tests/config.test.ts` expects `false`.
- [x] T005 Name the base slug as the one to dispatch in OpenCode (`providers-and-models.md`). Verify: `grep 'Dispatch the base slug'` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the Pi extension tests and the Codex adapter tests. Verify: vitest prints no failed test.
- [x] T007 Add the release text and the skill changelog. Verify: `check_changelog_shape.py` prints PASS for both.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Tests passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



