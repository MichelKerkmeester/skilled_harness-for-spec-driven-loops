---
title: "Tasks: The public launch"
description: "The ordered tasks of the phase the public launch, each with the check that proves it."
trigger_phrases:
  - "bots public launch tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: The public launch

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. A path that starts with `backend/` lies in `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Ask the operator for name, account and version (`goal.md`). Verify: the answers stand in the log. Evidence: the row "Name and account" in `goal.md`.
- [x] T002 Show the operator the file list of the tree (`scratch/file-list.txt`). Verify: the answer stands in the log. Evidence: the row "File list" in `goal.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Create the private repository and push the first tree, after a yes for both (`goal.md`). Verify: `gh repo view` prints `PRIVATE`. Evidence: created and pushed on 2026-12-28 with 2077 files from Skilled commit c43b16660a7, and it printed `PRIVATE`.
- [x] T004 Run the jobs there (`scratch/first-jobs.txt`). Verify: each job is green. Evidence: `scratch/first-jobs.txt`, every job on commit 12eb438 is green, each part of the code scan too.
- [x] T005 Make it public, after its own yes (`goal.md`). Verify: `gh repo view` prints `PUBLIC`. Evidence: switched by the operator on 2026-12-28, it prints `PUBLIC`.
- [ ] T006 [B] Sign the app and publish the first release, after its own yes (`goal.md`). Verify: `gh release view` prints the version.
- [ ] T007 Write the way back and the release steps (`PUBLIC-RELEASE.md`). Verify: `rg -n "bots repository" PUBLIC-RELEASE.md` prints the section.
- [ ] T008 Name the repository (`README.md`, `.skilled/skills/system-skilled-bots/README.md`). Verify: the link opens.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Install the release as a stranger on Linux and on the Mac (`scratch/stranger.txt`). Verify: a stub bot completes on both.
- [ ] T010 Try the way back with one change (`scratch/way-back.txt`). Verify: the next export holds the change and its author.
- [ ] T011 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A stranger installs the first release from the public repository, and one outside change has come back into Skilled once as a trial
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Trial behind this plan**: See `../scratch/public-repo-trial.md`
<!-- /ANCHOR:cross-refs -->
