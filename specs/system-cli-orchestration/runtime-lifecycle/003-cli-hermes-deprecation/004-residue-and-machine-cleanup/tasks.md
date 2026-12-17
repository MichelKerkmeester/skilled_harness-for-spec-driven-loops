---
title: "Tasks: Phase 4: residue-and-machine-cleanup"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "residue and machine cleanup tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: residue-and-machine-cleanup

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Inventory Hermes in the repo and on the Mac. Verify: the sweep in spec.md lists every hit.
- [x] T002 Confirm nothing uses Hermes. Verify: `pgrep -f '\.hermes/'` exits 1 and `launchctl list | grep -ic hermes` prints 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Repoint `~/.local/bin/npm` and `npx` to nvm Node 26.13.0. Verify: `zsh -i -c 'npm --version'` prints 11.20.0.
- [x] T004 Delete the wrappers and `~/.hermes`. Verify: `ls -d ~/.hermes` fails and `command -v hermes` prints nothing.
- [x] T005 Remove the Hermes lines from `~/.profile` and `~/.zshrc`. Verify: `grep -ic hermes ~/.profile ~/.zshrc` prints 0 for both.
- [x] T006 Delete the dangling Barter `.hermes` folders, the Python cache and the recent-documents list. Verify: each path is gone and both Barter clones show no Hermes status line.
- [x] T007 Edit the manifest reason and the test fixture (`agents-md-manifest.json`, `capture-core.test.mjs`). Verify: neither file matches `hermes`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the manifest gate and agents-md suites. Verify: `--check` prints PASS and the three suites exit 0.
- [x] T009 Run the capture-core test before and after. Verify: 22 passed and 2 failed both times. The 2 failures are a missing `zod` for the `.opencode` adapter in the clone.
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
- **Parent**: See `../spec.md`
<!-- /ANCHOR:cross-refs -->

---
