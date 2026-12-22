---
title: "Goal: Phase 1: chain-step-loss-notice"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "chain step loss notice goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/001-chain-step-loss-notice"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Ticked the open criteria on the closeout runs"
    next_safe_action: "None: the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: chain-step-loss-notice

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Report a ready workflow chain step whose queue enqueue fails in one notice line beside the unchanged `ran` line instead of letting it vanish silently.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A ready step whose `enqueueRequest` result is not ok is reported in one extra `chain-step-lost` drain line and is not queued, not retried and not added to progress `started`. The reason is the `enqueueRequest` refusal reason. |
| D2 | The kept seen marker stays in place. The change never deletes a marker or changes duplicate handling, and a real duplicate stays quiet. |
| D3 | The existing `ran` line, `followChain`'s `string[]` return of queued ids, the chain progress file and the one-step-per-completion behavior stay unchanged. The notice is additive and `followChain` takes an optional fourth diagnostic collector. |
| D4 | The change lives in `request-drain.ts` only, at `queueReadySteps`, `followChain`, the outcome and formatter lines, and the drain done branch. No new dependency, no change to `chain.ts`, `request-queue.ts` or `.skilled/bin/bots.cjs`, and no Rust or bots-tui change. |
| D5 | Every case uses temp `botWorld` folders, a fake `completed` runner and `chmodSync` modes restored in `finally`: no real executor, no network, no real checkout state and no paid call. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/chain.vitest.ts)` prints 0 failed, with the four new cases passing, the existing cases not below the T001 baseline, and the same new cases failed before the change.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed for the whole bots suite, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, typecheck exit 0.
- [x] With the inbox folder read-only while the drain follows step one of an approved `pair` workflow, one drain returns the unchanged `ran` line plus one `chain step lost: pair/two (enqueue-rename-failed)` notice line, step two has no inbox file, progress `started` gains no `two`, the kept marker stays and a second drain returns no lines.
- [x] `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 2, and the same search prints one line in `runtime/lib/README.md` and one line in `runtime/tests/README.md`.
- [x] `git diff --name-only -- .skilled/skills/system-skilled-bots/runtime/bots-tui` prints nothing, so `cargo test` and `cargo clippy` are N/A for this child and stay parent handoff gates.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec, plan, tasks, acceptance criteria and goal written 2026-12-17 from research R1 against the integration branch at HEAD `87e681cf31f`. No test was run for this plan |
| Baseline | Done | `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/chain.vitest.ts)` before edits: 1 file passed, 26 passed, 0 failed |
| Failing first | Done | Against the unchanged runtime: 2 failed, 28 passed (30 tests). Both notice cases failed on line count (expected 2, got 1); the normal-enqueue and duplicate quiet cases passed at runtime. `npm run -s typecheck` exited 2 with `tests/chain.vitest.ts(26,29): error TS2305 ... no exported member 'ChainStepLoss'` and `tests/chain.vitest.ts(428,53): error TS2554: Expected 3 arguments, but got 4` |
| Build | Done | `request-drain.ts` change, `chain.vitest.ts` cases, and the `USER-GUIDE.md`, `runtime/lib/README.md` and `runtime/tests/README.md` rows |
| Verification | Done | `npm run -s typecheck` exit 0; `npx vitest run --no-coverage tests/chain.vitest.ts` exit 0: 30 passed, 0 failed (baseline 26); extra direct-importer single-file suites passed: request-queue 70, race 6, gateway 27, host-deploy 22. The builder did not run the whole bots suite, on the operator's instruction. The coordinator ran it on the integration branch on 2026-12-18 (`d6bbd981635`): 148 files, 3,521 passed, 1 skipped, 0 failed. Doc searches: USER-GUIDE 2, lib README 1, tests README 1; stale phrase 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Research line numbers | The research cited `request-drain.ts:565-566` and `:818-821` from its own checkout. At integration HEAD `87e681cf31f` the enqueue check is `:574-575`, and the done branch with the ignored `followChain` return and the `ran` push is `:830-840` with the return at `:835`. The plan cites the integration lines and the builder re-reads them at build start because the integration branch is still merging |
| Static counterexample | The research did not reproduce the rename failure at runtime. The four new cases are the first runtime reproduction and may expose another bound line or notice shape |
| No Rust work | This child changes no file under `runtime/bots-tui`, so `cargo test` and `cargo clippy` are N/A here and remain parent handoff gates |
| Operator test limit | The operator restricted verification to `tests/chain.vitest.ts`, `npm run -s typecheck` and single test files importing the changed module, so the builder did not run T010 and CHK-021 (whole bots suite). The coordinator's run of 2026-12-18 closed both |
| Diff budget | `git diff --numstat` on `request-drain.ts` shows 38 added / 13 removed against the plan target of under 50 added and 10 removed; the extra removed lines are the updated reason doc, return doc and lock-callback lines |
<!-- /ANCHOR:log -->
