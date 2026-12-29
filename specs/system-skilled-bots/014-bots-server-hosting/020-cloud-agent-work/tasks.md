---
title: "Tasks: Normal agent work on the server"
description: "The ordered tasks for agent work on the server, each with the check that proves it."
trigger_phrases:
  - "cloud agent work tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Normal agent work on the server

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. Every other short path lies in `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Get the yes for the build and the answers to the open questions (`goal.md`). Verify: the answers stand in the log. Evidence: the rows "Plan", "Freedom of an agent" and "Claude app".
- [x] T002 Try a background session on the server: close the connection, look again, restart the container and continue it (`scratch/session-trial.txt`). Verify: the file shows the state after each step. Evidence: `scratch/closed-connection.txt` for the closed connection, and the third part of `scratch/session-trial.txt` for the restart and the answer after it.
- [x] T003 Try a follow-up while a session works, and the trust question of a new folder (`scratch/session-trial.txt`). Verify: the file says whether the message queues and which setting answers the trust question without a screen. Evidence: the second part of `scratch/session-trial.txt`. A message does not queue, the call is refused and names `open`. The start writes the trust entry of the new folder, so no trial stopped at that question.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the container with its own folders and its own memory limit (`docker/compose.yaml`, `docker/compose.vault.yaml`, `docker/start-agents.sh`). Verify: `docker compose config` shows no port, no added capability and no bots folder for `agents`. Evidence: `backend/tests/docker-agents.vitest.ts` in `scratch/suites.txt`, and the wall check in `scratch/image-check.txt`.
- [x] T005 Make its folders and start it after an unlock (`backend/scripts/server-vault.sh`). Verify: the vault cases pass and a locked folder still refuses the start. Evidence: `backend/tests/server-vault.vitest.ts` in `scratch/suites.txt`, on the Mac and on Linux.
- [x] T006 Build `start` with the package, the copy and the session (`backend/lib/cloud.ts`). Verify: its cases pass, two starts at once give two copies. Evidence: `backend/tests/cloud.vitest.ts`, 97 cases passed, four starts at once among them.
- [x] T007 Build `list`, `show`, `tell`, `open` and `stop` (`backend/lib/cloud.ts`). Verify: its cases pass for each state. Evidence: `backend/tests/cloud.vitest.ts`, 97 cases passed.
- [x] T008 Build `fetch` and `remove` (`backend/lib/cloud.ts`). Verify: its cases pass, a cut package writes no ref and a job with work the Mac does not have stays. Evidence: `backend/tests/cloud.vitest.ts`, 97 cases passed, the cut package and the kept job among them.
- [x] T009 Add the verb and `cloud setup`, which checks the connection, the container and both logins (`.skilled/bin/bots.cjs`). Verify: `bots cloud setup --check` names each missing piece. Evidence: `scratch/server-setup.txt`, the missing container and both missing logins on the real server.
- [x] T018 Build the switch for the Claude app (`backend/lib/cloud.ts`). Verify: its cases pass, it is off after setup and `docker compose config` still shows no port. Evidence: `backend/tests/cloud.vitest.ts`, the cases of `cloud app`, and the wall check in `scratch/image-check.txt`.
- [x] T010 Create the mode, its command and every hub entry (`skilled-bot-cloud/`, `mode-registry.json`, `hub-router.json`, `ROUTER.md`). Verify: `parent-skill-check.cjs` with this hub as its argument exits 0. Evidence: `parent-skill-check.cjs` exits 0 with 0 warnings on commit 180a49624ce.
- [ ] T011 Write setup, daily use and removal, with a changelog entry (`INSTALL-GUIDE.md`, `USER-GUIDE.md`, `README.md`, `docker/README.md`). Verify: every command in the text was run as written.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Prove the wall in the image check (`docker/check-image.sh`). Verify: it exits 0, and it fails when the bots state is mounted into `agents` on purpose. Evidence: `scratch/image-check.txt`, third run, exit 0 with eleven parts ok, and the setup `state` is refused.
- [x] T013 Replay requests through both routing stages (`scratch/routing.txt`). Verify: requests for the server reach the new mode, bot requests keep theirs and unrelated ones reach none. Evidence: `scratch/routing.txt`, 20 requests on the joined copy. One request for the server reaches the mode at stage two only, and the bot requests answer as on main.
- [x] T014 Have a second model review the code (`scratch/review.md`). Verify: it ends with no open P0 and no open P1, after at most 3 rounds. Evidence: `scratch/review.md`, three rounds for each part, 0 open P0 and 0 open P1.
- [x] T015 Run the whole suites on the final commit (`scratch/suites.txt`). Verify: the Mac and the Linux run print 0 failed. Evidence: `scratch/suites.txt`, 6895 passed on the Mac and 6875 on Linux, 0 failed, on commit 180a49624ce.
- [x] T016 Run one real job from the Mac to landed commits (`scratch/live-job.txt`). Verify: the file shows start, closed connection, follow-up, fetch and the landed commit. Evidence: `scratch/live-job.txt`, the job `nightly-backup` with ten commits, landed as 979c86ff26d.
- [ ] T017 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [x] One real job came back from the server as commits on the Mac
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: `spec.md` section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: `plan.md` section 3
- [x] CHK-003 [P1] Both logins exist on the server. Evidence: `scratch/session-trial.txt`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check of `backend/` exits 0. Evidence: the type check ran first in the Linux run of `scratch/suites.txt`
- [x] CHK-011 [P0] Each new shell file passes `sh -n`. Evidence: `scratch/suites.txt`, last lines
- [x] CHK-012 [P1] Each refusal names its next step Evidence: the messages of `backend/lib/cloud.ts` read one by one, and the case that adds a next step to a server refusal, commit c08e682dab3
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Evidence: twelve rows read Met in `acceptance-criteria.md`
- [x] CHK-021 [P0] One live job done. Evidence: `scratch/live-job.txt`
- [x] CHK-022 [P1] Each edge case of `spec.md` has a case Evidence: `backend/tests/cloud.vitest.ts`, the cases of an empty task, a task over 200 KB, an unreachable server, nothing to fetch and a cut package
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No login, token or host address of the operator stands in a tracked file Evidence: `git grep` finds neither address of the server, and the token shapes it finds are made up for tests
- [x] CHK-031 [P0] A task with quotes, line breaks and `$(...)` arrives as text and runs nothing. Evidence: `backend/tests/cloud.vitest.ts`, the case with quotes, line breaks and a command lookalike
- [x] CHK-032 [P0] The container `agents` sees no folder of the bots. Evidence: `scratch/image-check.txt`, step agents wall
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree. Evidence: read side by side on 2026-12-29, the files in `spec.md` section 3 match the table in `implementation-summary.md`, and `plan.md` leaves the task state to `tasks.md`
- [x] CHK-041 [P1] README, screenshots, design system, skill and guides are updated or named as not touched. Evidence: `README.md` section 7, `INSTALL-GUIDE.md` section 3.17, `USER-GUIDE.md` section 4.7, `docker/README.md` and `skilled-bot-cloud/`. Screenshots and design system are not touched, because the terminal app has no screen for it
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files in scratch/ only. Evidence: `git status` shows no file of this phase outside its folder
- [x] CHK-051 [P1] scratch/ cleaned before completion. Evidence: `scratch/` holds trial records, reviews and the two small scripts in `trial-tools/` that repeat the trials
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 9 | 9/9 |
| P1 Items | 7 | 7/7 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-29
<!-- /ANCHOR:summary -->

