---
title: "Implementation Summary: Jobs without systemd"
description: "The state of the phase jobs without systemd: complete."
trigger_phrases:
  - "jobs without systemd implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/004-jobs-without-systemd"
    last_updated_at: "2026-12-27T02:09:05Z"
    last_updated_by: "docs-closure-worker"
    recent_action: "Closed after the final batch"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-jobs-without-systemd"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-jobs-without-systemd |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A host without systemd now runs the installed jobs through one Node process.
Only the setting `SKILLED_BOTS_SCHEDULER=serve` on Linux picks this form.
The installer writes the same job document as it writes for the other forms.
File-backed seams answer the installer calls for install and enable and disable and remove.
The process runs jobs by calendar and by interval and by waiting queue folder and all the time.
A fire missed while the process was down leads to one catch-up run per calendar job.
Two serve processes cannot run on one account at the same time.
One job never runs twice at once.
On SIGTERM each running job is asked to stop and ends before the process ends.
When the wall clock stops advancing the process ends with an error.
The process prints the host time zone at start.
A zone that does not exist refuses the start.
A job starts with its document environment and the host settings file values and `TZ` and the fixed home and path only.
The host check for this form asks whether the serve process lives.
It names no `loginctl` row.
The listener lock and the chain lock now compare the start token of the pid process.
A reused pid with a different token reads as down and the lock can be taken again.

### Files Changed

| File | Change |
|------|--------|
| `runtime/lib/serve.ts` | New process for calendar and interval and queue and kept-alive jobs |
| `runtime/lib/serve-seams.ts` | New file-backed installer calls and owner-only writes |
| `runtime/lib/channel.ts` | Listener lease stores and compares the process start token |
| `runtime/lib/chain.ts` | Chain lock stores and compares the process start token |
| `runtime/lib/installer.ts` | Picks the serve form only for the named setting on Linux |
| `runtime/lib/setup-steps.ts` | Host rows for the serve form |
| `runtime/lib/readiness.ts` | Host probes carry the scheduler setting and the serve check |
| `runtime/lib/first-run-setup.ts` | First run probes carry the scheduler setting and the serve check |
| `.skilled/bin/bots.cjs` | The `host serve` verb and the `--check` answer |
| `runtime/tests/serve.vitest.ts` | Cases for times and restart and stop and seams and environment |
| `runtime/tests/fixtures/serve/` | Ten job documents and eight calendars with ten times each |
| `ARCHITECTURE.md` | The serve paragraph for a host without systemd |

<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A serve worker built the process and the seams.
A locks worker built the start token comparison in both locks.
A second model reviewed each part in three rounds.
The last review of each part counted no P0 and no P1.
The lead wired the readiness probes and the help line at landing.
The code landed on main in commit `203a460f5f0`.
A follow-up fix for the job home and path landed in commit `150f896ff95`.

<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Planned as its own phase | It can be built and tested and undone without the others |
| Only `SKILLED_BOTS_SCHEDULER=serve` on Linux picks this form | A guess could move a real server away from systemd with no warning |
| The job document stays the one contract | Install and enable and disable and remove stay one code path |
| Calendar times come from `systemd-analyze` fixtures | The serve times can be checked against systemd times case by case |
| The Linux start token is raw ticks plus the boot id | A reused pid does not fool the lock and a wall clock step does not move the token |
| Other hosts record the start text from `ps` | The same exact comparison works where no `/proc` file exists |
| A serve lock or state with no usable token fails closed | A pid alone proves nothing about the process behind it |

<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Serve cases at `tests/serve.vitest.ts:227` | Pass in `Bots-runtime-vitest-suites--macos-latest--1-.log:578` and in `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:536` |
| Channel cases at `tests/channel.vitest.ts:335` | Pass in `Bots-runtime-vitest-suites--macos-latest--3-.log:1283` and in `Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1140` |
| Chain cases at `tests/chain.vitest.ts:737` | Pass in `Bots-runtime-vitest-suites--macos-latest--3-.log:797` and in `Bots-runtime-vitest-suites--ubuntu-latest--3-.log:602` |
| Installer and systemd cases | Pass on macOS and on Ubuntu in shard 3 of both platforms |
| Host check cases | Pass in shard 1 of both platforms |
| Runtime typecheck step | Pass in `Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325` |
| Whole suite | Six shard logs report no failed test on macOS and on Ubuntu |
| `rg -n 'host serve' ARCHITECTURE.md` | Prints the serve paragraph at line 637 |
| One hour run with the stub executor | Twelve runs of a five minute schedule and none late, `scratch/hour.txt` |
| Ten hard kills of a container | The listener came back within 2 seconds after each of ten kills, `scratch/hard-kills.txt` |
| Stop of a container | `docker stop` ended every job and then the process with exit 0, `scratch/serve-stop.txt` |
| All ten job kinds | They run together in one plain container, `scratch/all-kinds-2.txt` |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
| Final batch | Commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The hour trial used a calendar changed by hand.** `schedule install` refuses a schedule below 15 minutes, so the installed job document was set to 5 minutes for the trial.
2. **Channel and tunnel programs were stand-ins.** The trial of the ten job kinds contacted no account. `signal-cli`, `cloudflared` and the factory program were programs that print a line and stay up.
3. **The user guide does not name this form.** `INSTALL-GUIDE.md` explains `bots host serve` for a host without systemd, and `USER-GUIDE.md` has no text on it.

<!-- /ANCHOR:limitations -->

---
