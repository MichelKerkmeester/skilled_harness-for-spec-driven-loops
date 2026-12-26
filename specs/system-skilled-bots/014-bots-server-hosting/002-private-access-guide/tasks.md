---
title: "Tasks: Private access guide"
description: "The ordered tasks of the phase private access guide, each with the check that proves it."
trigger_phrases:
  - "private access guide tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Private access guide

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

- [ ] T001 Read the current Tailscale and Mosh docs and note the pages used (`scratch/sources.md`). Verify: `rg -c 'https://' scratch/sources.md` prints 2 or more.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Open the terminal app through Mosh in a container and note what works (`scratch/mosh-check.md`). Verify: the file names version, colours, mouse, buttons and copying.
- [ ] T003 Write the Tailscale part (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n -i 'tailscale' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the part and its check.
- [ ] T004 Write the Mosh part from the trial (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n -i 'mosh' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the part and its limits.
- [ ] T005 Point there from the terminal app section (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n '3.12' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints the line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Follow the text from the top as a reader who knows neither tool (`scratch/`). Verify: every command in it exists and no step needs another page.
- [ ] T007 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Both parts are in section 3.12 and the Mosh part states what was tried
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
