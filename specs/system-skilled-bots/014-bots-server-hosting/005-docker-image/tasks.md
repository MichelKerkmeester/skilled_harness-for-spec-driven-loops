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

- [ ] T001 Try the sandbox of each tool under named container settings, on the Mac and on Ubuntu LTS with AppArmor on, in a virtual machine or a GitHub runner (`scratch/sandbox-trial.md`). Verify: the file has a row per tool and system with the smallest working setting and the printed result.
- [x] T002 Decide with the operator when a tool needs an open `/proc` or an AppArmor change (`spec.md`). Verify: the open question has an answer. Evidence: "Yes, own profile (Recommended)", Q006 in `../decision-record.md`
- [ ] T003 Try a Vibe sign-in with a token file in a container of its own, apart from the Mac's sign-in and only after a yes of the operator (`scratch/vibe-login.md`). Verify: the file says works, fails or not tried, with the reason.
- [ ] T004 List per tool which folders hold logins and sessions and which hold its program, OpenCode included (`scratch/persistence.md`). Verify: five rows, and no program folder lies in a volume.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write the versions file and the image with all five tools, the terminal app, `age`, `cloudflared` and `ps`, reading each version just before its own step (`.skilled/skills/system-skilled-bots/docker/Dockerfile`, `.skilled/skills/system-skilled-bots/docker/versions.env`, `.skilled/skills/system-skilled-bots/docker/Dockerfile.dockerignore`). Verify: `docker compose build` exits 0, each program prints its version, the bot user cannot write to any of them and a change of one version does not build the Rust app again.
- [ ] T006 Write the start file with volumes, limits, time zone, restart rule, stop time, health check and settings (`.skilled/skills/system-skilled-bots/docker/compose.yaml`). Verify: `docker compose up -d` turns `healthy`, and it does so again after the process is killed.
- [ ] T007 Write the start script with its checks (`.skilled/skills/system-skilled-bots/docker/start.sh`). Verify: no checkout, a checkout without `bots host serve`, missing packages, a folder that cannot be written and a Mac folder each print their own next step.
- [ ] T008 Add the supported setting for the terminal app (`.skilled/bin/bots.cjs`). Verify: `bots ui --version` in the container prints the version of the built-in app.
- [ ] T009 Bind the login proof to the tool versions (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: a changed version turns `executor-login` from done to open.
- [ ] T010 Write the call filter with a reason per added call, when the trial needs one (`.skilled/skills/system-skilled-bots/docker/seccomp.json`). Verify: the sandbox trial passes with it.
- [ ] T011 Add the CI job for both processors, with a rebuild on old volumes and a clean-up of the build cache (`.github/workflows/bots-image.yml`). Verify: the job is green, every action in it is pinned to a commit and the newer tools show after the rebuild.
- [ ] T012 Write the README and the short way in the guide (`.skilled/skills/system-skilled-bots/docker/README.md`, `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: at most ten steps lead to the first run.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Follow the README on a fresh Ubuntu LTS in a virtual machine or a GitHub runner (`scratch/`). Verify: a scheduled stub bot runs and its question is answered.
- [ ] T014 Remove the container and start it again (`scratch/`). Verify: question, secret and schedule are still there.
- [ ] T015 Install a job per tool and read which login it finds, without a model call (`scratch/`). Verify: five rows, each with the source of the login and never its value.
- [ ] T016 Set another time zone and schedule a stub bot (`scratch/`). Verify: it runs at the local time of that zone.
- [ ] T017 Stop the container with a running job (`scratch/`). Verify: it ends with code 0 before the stop time is over and no lease is left.
- [ ] T018 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T019 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The image builds on Intel and ARM, a bot runs in it on schedule and its data outlives the container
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
- [ ] CHK-002 [P0] The setup trial or list is written before the first code
- [ ] CHK-003 [P1] The phases this one needs are done
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime
- [ ] CHK-011 [P1] Comments say why and carry no packet, phase or task number
- [ ] CHK-012 [P1] Every refusal has a named reason and says what to do
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole suite passes on macOS and on Linux
- [ ] CHK-022 [P1] The three edge cases of `spec.md` have a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] `docker inspect` shows no added capability, not `privileged`, no socket and no port
- [ ] CHK-031 [P0] No planted secret in `docker history` or in a layer
- [ ] CHK-032 [P0] A tool whose sandbox cannot start is refused
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guide text matches what the commands print
- [ ] CHK-041 [P1] The next changelog note of the skill names the change
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trials and notes lie in `scratch/` only
- [ ] CHK-051 [P1] No container, volume or temp folder of the trials is left
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 1/8 |
| P1 Items | 8 | 0/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
