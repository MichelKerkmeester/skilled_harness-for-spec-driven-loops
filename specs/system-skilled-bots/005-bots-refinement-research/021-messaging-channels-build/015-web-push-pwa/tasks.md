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

- [ ] T001 Record the baseline in `goal.md` before the first code change: the runtime suite's pass count and the commit it ran on (`goal.md`). Verify: `rg -n 'baseline' goal.md` prints the `npx vitest run --no-coverage` pass count and the HEAD hash, recorded as `BASE`.
- [ ] T002 Re-run the Measured Behavior commands in `spec.md` from `$R` and note any line drift (`spec.md`, `goal.md`). Verify: `rg -n 'measured' goal.md` prints the re-run date and either `no drift` or the new line numbers.
- [ ] T003 Add the published web push encryption test vectors (`$T/fixtures/webpush-vectors.json`). Verify: `test -s $T/fixtures/webpush-vectors.json` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add `webpush` at tier d (`$L/channel.ts`). Verify: `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 with webpush listed.
- [ ] T005 Write VAPID signing and payload encryption (`$L/webpush-crypto.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t vectors` exits 0.
- [ ] T006 Serve the page and service worker on loopback (`$L/channel-webpush.ts`, `$R/assets/webpush/`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t loopback` exits 0.
- [ ] T007 Send title-and-link pushes to every subscription (`$L/channel-webpush.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t "no prompt text"` exits 0.
- [ ] T008 Add the token-checked answer endpoint (`$L/channel-webpush.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t replay` exits 0.
- [ ] T009 Add setup and the page server job (`$B`, `$L/channel-setup.ts`, `$L/installer.ts`). Verify: `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t webpush` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Run the forged-token and roster cases (`$T/channel-webpush.vitest.ts`). Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t forged` exits 0.
- [ ] T011 Update the channel reference for this phase (`$D`). Verify: `rg -n 'web push' $D` prints at least one line.
- [ ] T012 Run the whole runtime suite and the type check (`$R`). Verify: `npx vitest run --no-coverage` exits 0 with a pass count at least the baseline plus the new tests, and `npm run typecheck` exits 0.
- [ ] T013 Check comment hygiene on the phase diff (`$L`, `$T`, `$B`). Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A push carries no prompt text and an answer token works once, shown by AC-001 and AC-002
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] Every phase this one depends on is merged and the baseline is recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The type check passes. Verify: `npm run typecheck` exits 0 in `$R`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 "$BASE" | rg -n '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] Every new failure path returns one of the transport's typed send errors and has a test. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] The channel contract still holds for every transport. Verify: `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole runtime suite passes. Verify: `npx vitest run --no-coverage` exits 0.
- [ ] CHK-022 [P1] Encryption matches the vectors. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t vectors` exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase adds a channel and fixes no reported defect.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff "$BASE" | rg -n -i '^\+.*(token|secret|password|apikey)\s*[:=]\s*[\x27"][A-Za-z0-9_-]{12,}'` prints nothing.
- [ ] CHK-031 [P0] The answer endpoint rejects bodies over 1 KB and malformed JSON. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t malformed` exits 0.
- [ ] CHK-032 [P1] An answer passes the verb and roster checks. Verify: `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t roster` exits 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] The channel reference describes this phase. Verify: `rg -n 'web push' $D` prints at least one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 8 | 0/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
