---
title: "Tasks: Phase 4: linux-host-move"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "linux host move tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: linux-host-move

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-deep-loop/runtime`. Run every verify command from the worktree root with these set; a `npx vitest` command runs from `$R`, or from `$D` where the task names it. No task calls a real vendor account, a real GitHub App or a real VM: every external surface is a fake on loopback or a stub binary placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: the brief bars the whole suite in a builder worktree, so the baseline is the 18 targeted files at `3dde91c9091`: 738 passed, 0 failed. The first run overlapped the first edits and failed only the golden case on a help line this phase adds; `cli-golden-output` and `command-assets` rerun on the pristine CLI gave 11 passed. Written in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Resolve the desktop target by platform (`$L/delivery.ts`). Verify: `(cd $R && npx vitest run tests/delivery.vitest.ts)` prints 0 failed with the linux chat, linux local-only and darwin cases. Evidence: `tests/delivery.vitest.ts` passes with the three new cases (linux chat, linux local-only with an unreadable links file, darwin osascript) inside the 19-file run, 756 passed, 0 failed.
- [x] T003 Add the `tunnel:intake` job kind (`$L/installer.ts`). Verify: `(cd $R && npx vitest run tests/installer.vitest.ts)` prints 0 failed with a `tunnel:intake` install case. Evidence: `tests/installer.vitest.ts` passes with the `tunnel:intake` install, refusal and `--tunnel own` CLI cases in the same 19-file run.
- [x] T004 Render the intake tunnel for systemd and launchd and record the goldens (`$L/systemd-render.ts`, `$L/plist-render.ts`, `$T/fixtures/systemd/`). Verify: `(cd $R && npx vitest run tests/systemd-backend.vitest.ts)` prints 0 failed. Evidence: `tests/systemd-backend.vitest.ts` 18 passed, 0 failed, with the `tunnel-intake.service` golden and the install through the fake `systemctl` on port 48123.
- [x] T005 Add the `host` check group with fake loginctl and filesystem probes (`$L/setup-steps.ts`, `$T/host-check.vitest.ts`). Verify: `(cd $R && npx vitest run tests/host-check.vitest.ts)` prints 0 failed, a failing item exiting nonzero. Evidence: `tests/host-check.vitest.ts` 10 passed, 0 failed; each item fails on its own with its fix line and `checkExit` returns 1, and `checkFirstRun` on a linux stub with linger off exits 1.
- [x] T006 Write the Linux VM runbook with the soak, the drill and the Mac fallback (`$S/INSTALL-GUIDE.md`). Verify: the AC-005 command prints at least three lines. Evidence: the AC-005 command prints 8 lines.
- [x] T007 Name `tunnel:intake` in the schedule command doc (`.skilled/commands/bots/`). Verify: `rg -n "tunnel:intake" .skilled/commands/bots/` prints at least one line. Evidence: the command prints 15 lines across `schedule.md` and its three assets.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Check the golden timers keep catch-up (`$T/fixtures/systemd/`). Verify: `rg -c "Persistent=true" $T/fixtures/systemd/*.timer` prints a count for every calendar timer. Evidence: `bot.timer:1` and `both-days.timer:1`, the two calendar timers. `interval.timer` carries none on purpose, since systemd ignores it on an interval timer.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole suite not run, per the builder brief; the coordinator runs it at merge. The 19 targeted files gave 756 passed, 1 failed (the golden help block, expected), then `BOTS_GOLDEN_UPDATE=1` rewrote only the 4 help lines this phase adds and the golden case passed. `npm run typecheck` exit 0.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: both commands over `git diff -U0` print nothing, and the comment hygiene checker exits 0 on every changed code file.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] The runbook's steps each name the check that proves them
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: prints `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: 002 and 003 are merged into the integration head this worktree fast-forwarded to, and `goal.md` section 4 holds the `Baseline` row.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: prints nothing.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: the new refusals are `tunnel-kind-invalid` for a quick intake tunnel and for `--tunnel` on another id or kind, `intake-port-taken` for a service port, `tool-path-invalid` naming `install cloudflared`, and `tunnel-origin-invalid` in the renderer; each has a case in `installer.vitest.ts` or `systemd-backend.vitest.ts`.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all six rows read `Met`.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: the 19 targeted files print 0 failed after the golden rewrite; the whole suite is the coordinator's gate at merge.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: no linked chat on linux records local-only (delivery case), intake on `--port 48123` makes the tunnel target 48123 (installer and systemd cases), and a missing cloudflared is refused `tool-path-invalid` (installer case).
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: the command over the added lines finds nothing; every host read in the new tests is a fake.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: prints nothing.
- [x] CHK-031 [P0] No listener binds outside loopback. Verify: the host check case with a `0.0.0.0` bind fails and prints 0 failed for the test. Evidence: the `host:loopback` case with `0.0.0.0:47800` fails the row and the file prints 0 failed.
- [x] CHK-032 [P1] The tunnel is the only public side, and the runbook says zero inbound ports. Verify: `rg -n -i 'inbound ports' $S/INSTALL-GUIDE.md` prints at least one line. Evidence: prints 1 line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every path in the Files to Change table appears in `tasks.md`.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'Hosting on one Linux VM' $S/INSTALL-GUIDE.md` prints one heading line. Evidence: prints `453:### 3.11 Hosting on one Linux VM (optional)`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named paths plus the deviations `implementation-summary.md` records.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
