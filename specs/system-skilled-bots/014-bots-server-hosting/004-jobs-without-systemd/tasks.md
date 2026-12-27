---
title: "Tasks: Jobs without systemd"
description: "The ordered tasks of the phase jobs without systemd, each with the check that proves it."
trigger_phrases:
  - "jobs without systemd tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Jobs without systemd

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

- [x] T001 Save one job document per kind and its systemd units (`.skilled/skills/system-skilled-bots/runtime/tests/fixtures/serve/`). Verify: `ls` lists ten documents. Evidence: `ls` of the fixtures folder lists ten `.plist` files from `bot.plist` to `tunnel-whatsapp.plist`.
- [x] T002 Get the next ten times of each calendar from `systemd-analyze calendar`, over both clock changes (`.skilled/skills/system-skilled-bots/runtime/tests/fixtures/serve/`). Verify: each calendar document has ten times beside it. Evidence: `tests/fixtures/serve/calendars.json:3` starts eight calendars and each one holds ten times.
- [x] T003 Reproduce the stuck lock: kill a container with a listener and give the old number to another process (`scratch/stuck-lock.md`). Verify: the file shows the refusal of the new listener, or shows that it does not happen. Evidence: `scratch/stuck-lock.md` shows the refusal on the old code and, in its last part, the free lock after a hard container kill with the number reused.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Write the time table and restart cases first (`.skilled/skills/system-skilled-bots/runtime/tests/serve.vitest.ts`). Verify: they fail because the module is missing. Evidence: the log of the build shows `serve.vitest.ts` written from 10:15:37 on 2026-12-26 and a run at 10:16:11 with 28 of 28 cases failed. `lib/serve-seams.ts` was first written at 10:16:14.
- [x] T005 Build the installer calls over files (`.skilled/skills/system-skilled-bots/runtime/lib/serve-seams.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts`). Verify: the install, hold and remove cases pass. Evidence: the ten kinds case at `tests/serve.vitest.ts:957` passes in `Bots-runtime-vitest-suites--macos-latest--1-.log:578`.
- [x] T006 Build the process (`.skilled/skills/system-skilled-bots/runtime/lib/serve.ts`). Verify: the time, restart and stop cases pass. Evidence: the catch up case at `tests/serve.vitest.ts:278` and the stop case at `tests/serve.vitest.ts:380` pass in the same log line.
- [x] T007 Write the case of a reused process number, then compare start times in both locks (`.skilled/skills/system-skilled-bots/runtime/lib/channel.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/chain.ts`). Verify: the case fails before the change and passes after it. Evidence: `scratch/stuck-lock.md:58` records the red and green runs and the reused case at `tests/channel.vitest.ts:335` passes in `Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1140`.
- [x] T008 Read the host settings file and the time zone (`.skilled/skills/system-skilled-bots/runtime/lib/serve.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/serve-seams.ts`). Verify: a job sees both and no other variable, and a metered key in the file refuses the install without `--metered`. Evidence: the environment case at `tests/serve.vitest.ts:302` and the metered case at `tests/serve.vitest.ts:1020` pass in the macOS serve log line 578.
- [x] T009 Add `bots host serve` and `--check` (`.skilled/bin/bots.cjs`). Verify: `--check` exits 1 with no process and 0 with one. Evidence: the check case at `tests/serve.vitest.ts:662` passes in the same log line and `.skilled/bin/bots.cjs:4068` returns 0 or 1 from the check result.
- [x] T010 Give the host check its rows for this form (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: in a container no row names `loginctl`. Evidence: the host check case at `tests/serve.vitest.ts:1048` passes in the same log line and the serve rows at `runtime/lib/setup-steps.ts:1087` name no loginctl row.
- [x] T011 Describe the third form (`.skilled/skills/system-skilled-bots/ARCHITECTURE.md`). Verify: `rg -n 'host serve' .skilled/skills/system-skilled-bots/ARCHITECTURE.md` prints the part. Evidence: the named `rg` check printed the serve paragraph at `ARCHITECTURE.md:637` in this closure.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Run a five minute bot for one hour with the stub executor (`scratch/`). Verify: twelve runs, each within its minute. Evidence: `scratch/hour.txt` ends with `RUNS 12 LATE 0`, each run started within 2 seconds of its minute. The install refuses a schedule below 15 minutes, so the calendar of the installed job was changed to 5 by hand.
- [x] T013 Kill a listener, then stop the container (`scratch/`). Verify: the listener comes back once and no job is left after the stop. Evidence: `scratch/serve-stop.txt`: the killed listener came back once with a new number, and after `docker stop` the container ended with exit 0 and no process.
- [x] T014 Kill the container hard and start it again, ten times (`scratch/`). Verify: every listener is back each time without a hand. Evidence: `scratch/hard-kills.txt`: ten of ten rounds have the listener back within two seconds.
- [x] T015 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1487` and five sibling shard logs report no failed test.
- [x] T016 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: no task line from T001 to T016 in this file carries `[B]`.
- [x] Manual verification passed Evidence: the container trials stand in `scratch/serve-stop.txt`, `scratch/hard-kills.txt`, `scratch/all-kinds-2.txt` and `scratch/hour.txt`.
- [x] All job kinds run under `bots host serve` in a plain container, and the systemd and launchd suites are unchanged and green Evidence: `scratch/all-kinds-2.txt` shows nine kinds started, with stand-ins for `signal-cli`, `cloudflared` and the factory program, and `scratch/all-kinds.txt` shows the drain job run with exit 0. The systemd and launchd suites pass in GitHub run 52014112671.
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
- [x] CHK-002 [P0] The setup trial or list is written before the first code Evidence: the log of the build shows the fixtures and the time table script of `scratch/` at 10:14:22 on 2026-12-26 and the first code at 10:16:14.
- [x] CHK-003 [P1] The phases this one needs are done Evidence: phase 001 is complete and no other phase is named as needed in `spec.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime. Evidence: `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325` runs the runtime typecheck step and the job continues past it under `bash -e`.
- [x] CHK-011 [P1] Comments say why and carry no packet, phase or task number Evidence: a search of the comments in the files of this phase finds no packet, phase or task number.
- [x] CHK-012 [P1] Every refusal has a named reason and says what to do Evidence: every refusal of `lib/serve.ts` and `lib/serve-seams.ts` was read on 2026-12-27. The three notes on a job document that cannot be read had no next step and got one, with a check in `tests/serve.vitest.ts`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: eleven of eleven rows are `Met`.
- [x] CHK-021 [P0] The whole suite passes on macOS and on Linux. Evidence: `Bots-runtime-vitest-suites--macos-latest--1-.log:1772` and `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1487` report passed totals with no failed tests.
- [x] CHK-022 [P1] The three edge cases of `spec.md` have a test. Evidence: the no job case at `tests/serve.vitest.ts:609` and the many jobs case at `tests/serve.vitest.ts:364` and the broken document case at `tests/serve.vitest.ts:592` pass in the serve log line.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The process hands no variable of its own to a job. Evidence: the environment case at `tests/serve.vitest.ts:302` passes and proves the process secret does not reach the job.
- [x] CHK-031 [P0] A bot run cannot start, stop or signal the process through a verb. Evidence: `.skilled/bin/bots.cjs:4051` refuses a bot child before the serve verb runs or checks.
- [x] CHK-032 [P1] The state and job files are owner only. Evidence: the owner only case at `tests/serve.vitest.ts:541` and the temp file case at `tests/serve.vitest.ts:801` pass in the serve log line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guide text matches what the commands print Evidence: the lines on `bots host serve` in the guide were read against `lib/serve.ts` and the trial records on 2026-12-27, the stop time and the exit codes included.
- [x] CHK-041 [P1] The next changelog note of the skill names the change Evidence: `changelog/v1.4.0.0.md` line 32 names `bots host serve` and its check.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only Evidence: every record of the trials lies in `scratch/` of this folder.
- [x] CHK-051 [P1] No container, volume or temp folder of the trials is left Evidence: `docker ps -a` and `docker volume ls` on 2026-12-27 show no container and no volume of the trials.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
