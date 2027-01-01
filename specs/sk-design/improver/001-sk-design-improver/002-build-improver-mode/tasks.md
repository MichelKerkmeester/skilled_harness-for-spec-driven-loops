---
title: "Tasks: Phase 2: build-improver-mode"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "build improver mode tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: build-improver-mode

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
`M` is `.skilled/skills/sk-design/sk-design-improver`. `H` is `.skilled/skills/sk-design`. `F` is `.skilled/skills/sk-code/sk-code-frontend/references`.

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

- [x] T001 Collect and review the four worker results against their briefs. Verify: every named rule id and path exists. Evidence: Every rule id named in the nine reference files exists in the scripts and 119 relative links resolve.
- [x] T002 Ask the operator for a worktree or the current branch. Verify: the answer is recorded in `implementation-summary.md`. Evidence: The operator answered "Git worktree (Recommended)".
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Assemble the mode (`M`). Verify: `find M -type f` lists the documents, references and scripts. Evidence: The changed files list shows every mode file as added, from SKILL.md to the test samples.
- [x] T004 Copy `detect.js`, `record.js` and `dom-probe.js` (`M/scripts/`). Verify: a diff against the source shows only comment lines. Evidence: The code is that of version 4.1.0 at commit cb36b17. Only issue numbers in comments were removed.
- [x] T005 Place the sign list in both skills and link it from H39 (`M/references/`, `F`). Verify: `cmp` exits 0. Evidence: The two sign lists are byte-identical and the router sync check prints 5/5.
- [x] T006 Register the mode on the hub (`H`). Verify: the parent hub gate passes. Evidence: The parent check for every hub exits 0 in the quick gates run.
- [x] T007 Move the improve phrases from `sk-code` to the hub (`.skilled/skills/sk-code/graph-metadata.json`). Verify: the routing replay in T010. Evidence: The routing replay confirmed the improve cases after the metadata change.
- [x] T008 Add `/design:improve`, the improve path in the design agent and all mirrors. Verify: each mirror check exits 0. Evidence: All nine mirror checks exit 0.
- [x] T009 Add changelog entries and a short manual playbook. Verify: the files exist. Evidence: The changed files list shows four changelog entries and two playbook files as added.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 REQ-001 and REQ-002: replay web, Expo, Swift, Android and code review requests. Verify: the first four return the mode and the last returns `sk-code`. Evidence: Web, Expo, SwiftUI, Compose and React Native requests gave sk-design-improver and "review the UI code of the login page" gave sk-code.
- [x] T011 REQ-003, REQ-004 and REQ-008: run the tests. Verify: `node --test M/scripts/tests/*.test.cjs` prints `fail 0`. Evidence: The 13 mode tests passed after both SKILL.md edits.
- [x] T012 REQ-005: check for Apple text. Verify: `git ls-files M | grep -c hig/` prints 0. Evidence: The command prints 0.
- [x] T013 REQ-006: run the probe in a Linux container. Verify: it reports the overflow of `probe-page.html`. Evidence: The probe gave pageOverflow 1208 with offender div.wide-box for probe-page.html and 0 for the clean page.
- [x] T014 REQ-007: read the reviewer brief (`M/references/fresh-eyes.md`). Verify: it names only the result, the product description and the criteria. Evidence: The brief holds only the result, the product line and the criteria.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every requirement in `spec.md` has observed output
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

