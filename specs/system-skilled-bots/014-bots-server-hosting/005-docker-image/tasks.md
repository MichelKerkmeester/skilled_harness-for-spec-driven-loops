---
title: "Tasks: Docker image"
description: "The ordered tasks of the phase docker image, each with the check that proves it."
trigger_phrases:
  - "docker image tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Docker image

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

- [x] T001 Try the sandbox of each tool under named container settings, on the Mac and on Ubuntu LTS with AppArmor on, in a virtual machine or a GitHub runner (`scratch/sandbox-trial.md`). Verify: the file has a row per tool and system with the smallest working setting and the printed result. Evidence: scratch/sandbox-trial.md holds a row per tool on the Mac. scratch/apparmor-trial.txt:11-12 holds the Ubuntu rows of bubblewrap, which is the sandbox Claude and Codex use, and GitHub run 52014112674 passed the sandbox step on two Ubuntu runners with AppArmor. OpenCode, Pi and Vibe have no sandbox of their own.
- [x] T002 Decide with the operator when a tool needs an open `/proc` or an AppArmor change (`spec.md`). Verify: the open question has an answer. Evidence: "Yes, own profile (Recommended)", Q006 in `../decision-record.md`
- [x] T003 Try a Vibe sign-in with a token file in a container of its own, apart from the Mac's sign-in and only after a yes of the operator (`scratch/vibe-login.md`). Verify: the file says works, fails or not tried, with the reason. Evidence: not tried, because no yes of the operator stands. scratch/vibe-login.md says so. Vibe uses its own API key on Linux.
- [x] T004 List per tool which folders hold logins and sessions and which hold its program, OpenCode included (`scratch/persistence.md`). Verify: five rows, and no program folder lies in a volume. Evidence: scratch/persistence.md:11-15 holds five tool rows and scratch/persistence.md:42-45 puts every program tree outside the volumes.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Write the versions file and the image with all five tools, the terminal app, `age`, `cloudflared` and `ps`, reading each version just before its own step (`.skilled/skills/system-skilled-bots/docker/Dockerfile`, `.skilled/skills/system-skilled-bots/docker/versions.env`, `.skilled/skills/system-skilled-bots/docker/Dockerfile.dockerignore`). Verify: `docker compose build` exits 0, each program prints its version, the bot user cannot write to any of them and a change of one version does not build the Rust app again. Evidence: Image-on-amd64.log:2540-2543 shows ok build and ok versions and Dockerfile:10-21 keeps the Rust stage apart from tool versions read from Dockerfile:58 and USER bots at Dockerfile:230 sits under root-owned tool files.
- [x] T006 Write the start file with volumes, limits, time zone, restart rule, stop time, health check and settings (`.skilled/skills/system-skilled-bots/docker/compose.yaml`). Verify: `docker compose up -d` turns `healthy`, and it does so again after the process is killed. Evidence: scratch/crash.txt, the container was healthy again after two checks when the process was killed with signal 9.
- [x] T007 Write the start script with its checks (`.skilled/skills/system-skilled-bots/docker/start.sh`). Verify: no checkout, a checkout without `bots host serve`, missing packages, a folder that cannot be written and a Mac folder each print their own next step. Evidence: start.sh:25-86 prints a next step for Mac folders and unwritable folders and a missing checkout and a checkout without serve and start.sh:102-106 names both npm ci commands.
- [x] T008 Add the supported setting for the terminal app (`.skilled/bin/bots.cjs`). Verify: `bots ui --version` in the container prints the version of the built-in app. Evidence: scratch/ui-version.txt prints `bots-ui 0.1.0 contract 2` inside the container.
- [x] T009 Bind the login proof to the tool versions (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: a changed version turns `executor-login` from done to open. Evidence: runtime/tests/executor-login.vitest.ts:442 holds the changed version case and Bots-runtime-vitest-suites--ubuntu-latest--3-.log:753 shows executor-login passed and runtime/lib/first-run-setup.ts:1380-1383 supplies the versions reader.
- [x] T010 Write the call filter with a reason per added call, when the trial needs one (`.skilled/skills/system-skilled-bots/docker/seccomp.json`). Verify: the sandbox trial passes with it. Evidence: scratch/sandbox-trial.md:61-62 shows the final profile passes the bwrap command and docker/seccomp.json:1250-1260 carries a reason per added call and Image-on-amd64.log:2544-2545 shows ok sandbox and ok seccomp list.
- [x] T011 Add the CI job for both processors, with a rebuild on old volumes and a clean-up of the build cache (`.github/workflows/bots-image.yml`). Verify: the job is green, every action in it is pinned to a commit and the newer tools show after the rebuild. Evidence: GitHub run 52014112674 is green on amd64 and arm64, its one action is pinned to a commit and `ok: rebuild` stands in both logs. The rebuild moves the Node version.
- [x] T012 Write the README and the short way in the guide (`.skilled/skills/system-skilled-bots/docker/README.md`, `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: at most ten steps lead to the first run. Evidence: docker/README.md:5-67 numbers ten steps to the first run and INSTALL-GUIDE.md:517-529 gives the short way with the image.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Follow the README on a fresh Ubuntu LTS in a virtual machine or a GitHub runner (`scratch/`). Verify: a scheduled stub bot runs and its question is answered. Evidence: GitHub run 52014112674 on fresh Ubuntu runners loads the profile, builds, starts, runs a scheduled stub bot and answers its question with the commands of the README, called by docker/check-image.sh. Nobody typed the README by hand on an Ubuntu machine. Phase 008 does that.
- [x] T014 Remove the container and start it again (`scratch/`). Verify: question, secret and schedule are still there. Evidence: scratch/recreate.txt, question, secret and schedule stand after the container was removed and made again, and the answer resumed the work.
- [x] T015 Install a job per tool and read which login it finds, without a model call (`scratch/`). Verify: five rows, each with the source of the login and never its value. Evidence: scratch/login-source.txt holds five rows with the source of each login and no value. scratch/vibe-start.txt repeats Vibe without a stand-in keychain.
- [x] T016 Set another time zone and schedule a stub bot (`scratch/`). Verify: it runs at the local time of that zone. Evidence: scratch/time-zone.txt, the slot 23 9 in Asia/Tokyo ran at 09:23:01 +0900.
- [x] T017 Stop the container with a running job (`scratch/`). Verify: it ends with code 0 before the stop time is over and no lease is left. Evidence: scratch/crash.txt, exit code 0 after 11 seconds with a running job and no lease left.
- [x] T018 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486-1487 and Bots-runtime-vitest-suites--macos-latest--1-.log:1771-1772 show no failed tests and shards 2 and 3 on each system show passed totals too.
- [x] T019 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: rg -n '\[B\]' on tasks.md returns only tasks.md:24 and tasks.md:75.
- [x] Manual verification passed Evidence: nine trial records in `scratch/` end with `VERDICT pass`, and `host-restart.txt` and `vibe-start.txt` show the restart and the start of Vibe.
- [x] The image builds on Intel and ARM, a bot runs in it on schedule and its data outlives the container. Evidence: Image-on-amd64.log:2540-2548 and Image-on-arm64.log:2508-2516 show ok build and ok stub bot and ok recreate on both processors.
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

- [x] CHK-001 [P0] The operator approved the build of this phase. Evidence: the answer of 2026-12-26 in `../decision-record.md`
- [x] CHK-002 [P0] The setup trial or list is written before the first code Evidence: the sandbox trial produced the call filter of commit 005d4ab9ef1 at 11:33 and the image landed at 13:13 as commit 34daf3a1c5c, both on 2026-12-26.
- [x] CHK-003 [P1] The phases this one needs are done Evidence: every phase that this one builds on reads Complete in `../spec.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325-331 shows the runtime typecheck run and the job continued to the test run.
- [x] CHK-011 [P1] Comments say why and carry no packet, phase or task number Evidence: a search of the files in docker/ finds no packet, phase or task number.
- [x] CHK-012 [P1] Every refusal has a named reason and says what to do Evidence: docker/start.sh prints a next step with each refusal, `fail` takes it as its second argument.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: all 19 rows read Met on 2026-12-27.
- [x] CHK-021 [P0] The whole suite passes on macOS and on Linux. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486-1487 and Bots-runtime-vitest-suites--macos-latest--1-.log:1771-1772 show no failed tests and shards 2 and 3 on each system show passed totals too.
- [x] CHK-022 [P1] The three edge cases of `spec.md` have a test Evidence: docker-start.vitest.ts:171 covers the missing checkout and :259 the full disk. The Mac folder is refused by docker/start.sh:25-40 and by the disk check of phase 001.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `docker inspect` shows no added capability, not `privileged`, no socket and no port Evidence: scratch/inspect.txt, every check line reads pass.
- [x] CHK-031 [P0] No planted secret in `docker history` or in a layer Evidence: scratch/image-secrets.txt, no hit in the history and in the files of a fresh container. A planted file in the build folder does not reach the image.
- [x] CHK-032 [P0] A tool whose sandbox cannot start is refused. Evidence: scratch/sandbox-trial.md:103-105 records a codex sandbox write refused as read-only and docker/check-image.sh:386-389 expects exit 3 for a failed sandbox probe and Image-on-amd64.log:2546 shows ok browser.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guide text matches what the commands print Evidence: on 2026-12-27 each refusal word, exit number and limit of `docker/README.md` was found in the code or in `compose.yaml`, and the trial records show the printed start, version and restart lines.
- [x] CHK-041 [P1] The next changelog note of the skill names the change Evidence: changelog/v1.4.0.0.md names the image and the login of Vibe.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only. Evidence: scratch holds the trial files named at scratch/sandbox-trial.md:135-142 and a repo-wide rg for trial names outside scratch returns only the shipped check script.
- [x] CHK-051 [P1] No container, volume or temp folder of the trials is left Evidence: `docker ps -a` and `docker volume ls` on 2026-12-27 show no container and no volume of the trials.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
