---
title: "Tasks: Browser for bots"
description: "The ordered tasks of the browser for bots, each with the check that proves it."
trigger_phrases:
  - "browser for bots tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Browser for bots

<!-- SPECKIT_LEVEL: 2 -->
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

- [x] T001 Ask the operator for the build, with `chroot` and the package named. Verify: `goal.md` quotes the answer. Evidence: the row "Yes to the build".
- [x] T002 Start `agent-browser mcp` from each of the five AI tools in the image without a model call where the tool allows it (`scratch/way-in.txt`). Verify: the file names for each tool whether the server started, inside or outside the sandbox of its shell. Evidence: the block SECOND RUN in `scratch/way-in.txt`. Claude, OpenCode and Pi start it outside a sandbox, Codex and Vibe start nothing without a model call
- [x] T003 [P] Try `--content-boundaries`, `--max-output` and `--idle-timeout` (`scratch/flags.txt`). Verify: the file shows the output with and without each. Evidence: `scratch/flags.txt`, 2687 characters without and 267 with `--max-output 200`, markers only with `--content-boundaries`, the daemon gone after its idle timeout
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Write the start script (`runtime/browser/start-chromium.sh`). Verify: with `chroot` refused it exits non-zero and names the sandbox. Evidence: `scratch/image-refuse1.txt` names the sandbox, and the full image check starts it without `chroot` and gets exit 3, `scratch/image-check-mac.txt`
- [ ] T005 Write the closed browser with its forwarder (`runtime/lib/browser.ts`). Verify: its Vitest file passes, a killed run included.
- [ ] T006 Add `browser: true` (`runtime/lib/definition.ts`, `runtime/lib/dispatch.ts`). Verify: a bot without the field starts with the same arguments as before.
- [x] T007 Add the setup row (`runtime/lib/setup-steps.ts`). Verify: `bots setup` names the missing setting on a host without user spaces. Evidence: the cases "the browser host row" in `tests/setup-steps.vitest.ts`, in the run of four files with 189 passed and 1 skipped
- [ ] T008 Put the package, the policy and `chroot` into the image (`docker/`). Verify: the build refuses a wrong checksum, and the filter differs from the old one by `chroot` only.
- [ ] T009 Give the bot the skill of the mode. Verify: the run record names the digest of `mcp-browser-use/mcp-agent-browser`.
- [ ] T010 Write the guide and the template of the bot (`INSTALL-GUIDE.md`, `docker/README.md`, `sk-bots-create/`). Verify: each names the list of sites, the shared user and the way to switch it off.
- [ ] T011 Have a second model review the build (`scratch/review.md`). Verify: it ends with `COUNTS p0=0 p1=0`, at most 3 rounds.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Run every attack of `plan.md` in the shipped setting (`scratch/attacks.txt`). Verify: each line ends with `refused`.
- [ ] T013 Keep a login over a new container. Verify: the second run sees the signed-in page.
- [ ] T014 Click a drawn button by its place in a picture. Verify: the page title changes.
- [ ] T015 Run the image check with the browser part on arm64, and on amd64 through CI after an approved push. Verify: `docker/check-image.sh` exits 0 on both.
- [ ] T016 Validate this folder. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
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

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The operator approved the build. Evidence: the row "Yes to the build" in `goal.md`
- [x] CHK-002 [P0] The approach stands on measured facts. Evidence: `../scratch/browser-for-bots/net.txt`, `px.txt` and `pol.txt`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The type check and `shellcheck` print nothing
- [ ] CHK-011 [P1] The new code follows the file layout of `runtime/lib`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P1] The suite of the runtime passes on macOS and Linux
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No browser of a bot ever ran without its sandbox in a passing check
- [ ] CHK-031 [P0] The proxy token shows in no argument of a program
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guide names the limit of the shared user
- [ ] CHK-041 [P1] The parent phase map names the state of this phase
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trials and notes lie in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 2/6 |
| P1 Items | 5 | 0/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Open
<!-- /ANCHOR:summary -->
