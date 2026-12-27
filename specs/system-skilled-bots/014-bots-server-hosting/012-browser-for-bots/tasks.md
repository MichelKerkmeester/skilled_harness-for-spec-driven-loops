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
- [x] T005 Write the closed browser with its forwarder (`runtime/lib/browser.ts`). Verify: its Vitest file passes, a killed run included. Evidence: the SIGKILL case stands at `tests/browser.vitest.ts:1335` and the file passed in `linux.log` and `scratch/browser-controls.txt:11` shows 16 programs before and 0 after a killed run.
- [x] T006 Add `browser: true` (`runtime/lib/definition.ts`, `runtime/lib/dispatch.ts`). Verify: a bot without the field starts with the same arguments as before. Evidence: `tests/browser-run.vitest.ts:658` runs a bot with no browser field and finds no browser start and no browser arguments and no browser environment.
- [x] T007 Add the setup row (`runtime/lib/setup-steps.ts`). Verify: `bots setup` names the missing setting on a host without user spaces. Evidence: the cases "the browser host row" in `tests/setup-steps.vitest.ts`, in the run of four files with 189 passed and 1 skipped
- [x] T008 Put the package, the policy and `chroot` into the image (`docker/`). Verify: the build refuses a wrong checksum, and the filter differs from the old one by `chroot` only. Evidence: `docker/Dockerfile:199` and `docker/Dockerfile:201` check both tarballs with `sha256sum -c -` under `set -eu` at `docker/Dockerfile:192` and the name lists in `scratch/image-seccomp-nochroot-names.txt` and `scratch/image-seccomp-allowlist.txt` differ by the chroot line only.
- [x] T009 Give the bot the skill of the mode. Verify: the run record names the digest of `mcp-browser-use/mcp-agent-browser`. Evidence: `tests/browser-run.vitest.ts:746` reads the run record and finds the skill ref with the digest of the mode file.
- [x] T010 Write the guide and the template of the bot (`INSTALL-GUIDE.md`, `docker/README.md`, `sk-bots-create/`). Verify: each names the list of sites, the shared user and the way to switch it off. Evidence: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:849` names the shared user and `.skilled/skills/system-skilled-bots/docker/README.md:150` names the same limit and `.skilled/skills/system-skilled-bots/assets/bot-template.txt:104` names the site need and the switch off.
- [x] T011 Have a second model review the build (`scratch/review.md`). Verify: it ends with `COUNTS p0=0 p1=0`, at most 3 rounds. Evidence: `scratch/review.md` ends with `COUNTS p0=0 p1=0` and the browser part took 3 rounds and each other part took at most 2 rounds.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run every attack of `plan.md` in the shipped setting (`scratch/attacks.txt`). Verify: each line ends with `refused`. Evidence: all 18 lines of `scratch/attacks.txt` end with `refused`, run on 2026-12-27 in the image of commit 7559e219c23. The controls of that run stand in `scratch/browser-controls.txt`.
- [x] T013 Keep a login over a new container. Verify: the second run sees the signed-in page. Evidence: the cookie check stands at `scratch/trial/browser-trials.mts:98` and `scratch/login.txt:7` to `:10` show the new container run with ALL PASSED.
- [x] T014 Click a drawn button by its place in a picture. Verify: the page title changes. Evidence: `scratch/browser-controls.txt:6` to `:9` show four drawn buttons clicked by place from the picture with the title pressed each time.
- [x] T015 Run the image check with the browser part on arm64, and on amd64 through CI after an approved push. Verify: `docker/check-image.sh` exits 0 on both. Evidence: `Image-on-amd64.log` and `Image-on-arm64.log` each print ok: browser and ok: stop from `docker/check-image.sh`.
- [x] T016 Validate this folder. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: a search for `- [B]` in `tasks.md` prints no line on 2026-12-27.
- [x] Manual verification passed. Evidence: `scratch/browser-controls.txt:12` and `scratch/login.txt:9` and `scratch/image-check-mac.txt:8` show the container trials passed.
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

- [x] CHK-010 [P0] The type check and `shellcheck` print nothing. Evidence: the typecheck step at `.github/workflows/bots-runtime.yml:117` ran with no diagnostics in `Bots-runtime-vitest-suites--ubuntu-latest--1-.log` and shellcheck exited 0 on both shell files in the image lead review.
- [x] CHK-011 [P1] The new code follows the file layout of `runtime/lib`. Evidence: the modules stand at `.skilled/skills/system-skilled-bots/runtime/lib/browser.ts:2` and `.skilled/skills/system-skilled-bots/runtime/lib/browser-run.ts:2`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: all rows of `acceptance-criteria.md` say Met, the last one since the Claude Code run in `scratch/live-runs.txt`.
- [x] CHK-021 [P1] The suite of the runtime passes on macOS and Linux. Evidence: the macOS shards `Bots-runtime-vitest-suites--macos-latest--1-.log` to `--3-.log` passed and `linux.log` ends with 206 files passed and 6501 tests passed and 0 failed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No browser of a bot ever ran without its sandbox in a passing check. Evidence: `scratch/browser-controls.txt:2` shows a sandbox filter on each page process and `scratch/browser-controls.txt:3` shows no Chromium process with the off switch.
- [x] CHK-031 [P0] The proxy token shows in no argument of a program. Evidence: `scratch/attacks.txt:18` shows 0 programs with the token in their arguments.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guide names the limit of the shared user. Evidence: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:849` states that all bots share one OS user and that one bot can reach the browser socket of another.
- [x] CHK-041 [P1] The parent phase map names the state of this phase. Evidence: the phase table at `specs/system-skilled-bots/014-bots-server-hosting/spec.md:124` names this phase with the state Draft.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only. Evidence: the trial scripts stand in `scratch/trial/browser-trials.mts:1` and the trial logs stand in `scratch/attacks.txt:1` and `scratch/login.txt:1`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 5 | 5/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
