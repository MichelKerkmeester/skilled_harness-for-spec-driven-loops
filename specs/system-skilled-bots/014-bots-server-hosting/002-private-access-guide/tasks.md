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

- [x] T001 Read the current Tailscale and Mosh docs and note the pages used (`scratch/sources.md`). Verify: `rg -c 'https://' scratch/sources.md` prints 2 or more. Evidence: scratch/sources.md:5 to 17 list six https pages and the count command printed 6.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Open the terminal app through Mosh in a container and note what works (`scratch/mosh-check.md`). Verify: the file names version, colours, mouse, buttons and copying. Evidence: scratch/mosh-check.md:59 to 67 name the version and colours and mouse and button and copying from the container trial.
- [x] T003 Write the Tailscale part (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n -i 'tailscale' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the part and its check. Evidence: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:595 starts the Tailscale part and lines 630 to 636 hold the outside check.
- [x] T004 Write the Mosh part from the trial (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n -i 'mosh' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the part and its limits. Evidence: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:640 starts the Mosh part and lines 718 to 725 state the trial limits.
- [x] T005 Point there from the terminal app section (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n '3.12' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints the line. Evidence: .skilled/skills/system-skilled-bots/USER-GUIDE.md:1338 holds the pointer in section 6.1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Follow the text from the top as a reader who knows neither tool (`scratch/`). Verify: every command in it exists and no step needs another page. Evidence: scratch/read-through.md:52 to 54 give the verdict for every command in the two parts.
- [x] T007 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining Evidence: tasks.md:34 to 54 hold no task line with `[B]`.
- [x] Manual verification passed Evidence: scratch/read-through.md:3 to 54 hold the manual read-through command by command.
- [x] Both parts are in section 3.12 and the Mosh part states what was tried Evidence: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:595 and 640 sit between the section 3.12 heading at line 513 and the section 3.13 heading at line 727.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
