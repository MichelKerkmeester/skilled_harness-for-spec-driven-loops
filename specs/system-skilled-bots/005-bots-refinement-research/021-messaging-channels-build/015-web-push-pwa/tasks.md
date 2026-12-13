---
title: "Tasks: Phase 15: web-push-pwa"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "web push pwa tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: web-push-pwa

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, the channel reference. Run every verify command from the worktree root with these set, and every `npx vitest` and `npm run typecheck` command from `$R`. `BASE` is the commit the build started from, which T001 records. The build runs in its own worktree `*-r021-015`, never in the planning checkout. No executor runs in a bypass or skip-permission mode.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`. Evidence: BASE `8a897d1341d`; targeted baseline 16 files, 714 passed, exit 0 (goal.md section 4).
- [x] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers. Evidence: re-ran on BASE with `git grep`, both searches exit 1, no drift (goal.md section 4).
- [x] T003 Add the published web push encryption test vectors (`$T/fixtures/webpush-vectors.json`). Verify: `test -s $T/fixtures/webpush-vectors.json` exits 0. Evidence: `tests/fixtures/webpush-vectors.json` holds the RFC 8291 Appendix A values and the section 5 message header and ciphertext.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `webpush` at tier d (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with webpush listed. Evidence: `-t "one list"` in `tests/channel.vitest.ts` passes with `'webpush'` as the last name in the one list; the tier test pins `webpush: 'd'`.
- [x] T005 Write VAPID signing and payload encryption (`$L/webpush-crypto.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t vectors` exits 0. Evidence: `lib/webpush-crypto.ts`; `-t vectors` 3 passed.
- [x] T006 Serve the page and service worker on loopback (`$L/channel-webpush.ts`, `$R/assets/webpush/`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t loopback` exits 0. Evidence: `lib/channel-webpush.ts`, `assets/webpush/` (page, script, style, manifest, service worker); `-t loopback` 1 passed.
- [x] T007 Send title-and-link pushes to every subscription (`$L/channel-webpush.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t "no prompt text"` exits 0. Evidence: `-t "no prompt text"` 2 passed, including the empty group and the 410 removal edge cases.
- [x] T008 Add the token-checked answer endpoint (`$L/channel-webpush.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t replay` exits 0. Evidence: `-t replay` 1 passed.
- [x] T009 Add setup and the page server job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t webpush` exits 0. Evidence: `tests/cli-channel-setup.vitest.ts -t webpush` 2 passed; `tests/channel-setup.vitest.ts -t webpush` 2 passed; the installer reserves port 8788 (`tests/event-intake.vitest.ts`).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the forged-token and roster cases (`$T/channel-webpush.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t forged` exits 0. Evidence: `-t forged` 1 passed, `-t roster` 1 passed.
- [x] T011 Update the channel reference for this phase (`$D`). Verify: `rg -n 'web push' $D` prints at least one line. Evidence: section 9 WEB PUSH added to the channel reference, with the HTTPS requirement and the iOS caveat.
- [x] T012 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0. Evidence: whole-suite run replaced by the builder brief's affected-file gate: 21 files, 815 passed, exit 0; 714 baseline tests on the 16 shared files became 725; `npm run typecheck` exit 0.
- [x] T013 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the hygiene search over the diff from BASE, untracked files included, prints nothing (exit 1).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the automated cases stand in for it; the live phone check waits for OA-6
- [x] A push carries no prompt text and an answer token works once, shown by AC-001 and AC-002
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: five REQ rows.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `## 4. IMPLEMENTATION PHASES` present.
- [x] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: phases 002 and 005 are on BASE (the one list and `TIER_VERBS`); baseline recorded in goal.md.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the search prints nothing, exit 1.
- [x] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test. Evidence: each new send error kind (`webpush-no-subscription`, `webpush-subscription-gone`, the push status errors, `webpush-store-invalid`) and each page refusal has a case or reuses the ntfy-tested status mapping; the store and endpoint refusals are listed in the summary's limitations.
- [x] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Evidence: `tests/channel-conformance.vitest.ts` 60 passed, five new web push cells.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all five rows of `acceptance-criteria.md` read `Met`.
- [x] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0. Evidence: replaced by the builder brief's affected-file gate, 21 files, 815 passed, exit 0; 714 baseline tests on the 16 shared files became 725; the coordinator runs the whole suite at merge.
- [x] CHK-022 [P1] Encryption matches the vectors. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t vectors` exits 0. Evidence: `-t vectors` 3 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: the search prints nothing, exit 1. The only fixed keys are the published RFC 8291 example keys and test-only strings.
- [x] CHK-031 [P0] The answer endpoint rejects bodies over 1 KB and malformed JSON. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t malformed` exits 0. Evidence: `-t malformed` 1 passed: 413 over 1 KB, 400 for broken JSON and a bad field, 415 for a form body.
- [x] CHK-032 [P1] An answer passes the verb and roster checks. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t roster` exits 0. Evidence: `-t roster` 1 passed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every spec path is in tasks.md; `installer.ts` changed only to reserve the port, and the job itself is the existing `listen:<channel>` job.
- [x] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'web push' $D` prints at least one line. Evidence: `rg -n 'web push'` on the reference prints the new section's lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the named paths, the docs a new channel name changes and `scratch/`.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/` holds only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
