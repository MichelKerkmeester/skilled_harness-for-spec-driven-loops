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
    last_updated_at: "2026-12-17T08:45:00Z"
    last_updated_by: "planning-author"
    recent_action: "Authored the durable directive from research recommendation R1"
    next_safe_action: "Build the change in its worktree and run the verification gates"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-001"
      parent_session_id: null
    completion_pct: 0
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

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/chain.vitest.ts)` prints 0 failed, with the four new cases passing, the existing cases not below the T001 baseline, and the same new cases failed before the change.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed for the whole bots suite, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [ ] With the inbox folder read-only while the drain follows step one of an approved `pair` workflow, one drain returns the unchanged `ran` line plus one `chain step lost: pair/two (enqueue-rename-failed)` notice line, step two has no inbox file, progress `started` gains no `two`, the kept marker stays and a second drain returns no lines.
- [ ] `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 2, and the same search prints one line in `runtime/lib/README.md` and one line in `runtime/tests/README.md`.
- [ ] `git diff --name-only -- .skilled/skills/system-skilled-bots/runtime/bots-tui` prints nothing, so `cargo test` and `cargo clippy` are N/A for this child and stay parent handoff gates.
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
| Baseline | Pending | The builder records `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/chain.vitest.ts)` pass count here |
| Failing first | Pending | The builder records the four new case results against the unchanged code here |
| Build | Pending | `request-drain.ts` change, `chain.vitest.ts` cases, and the `USER-GUIDE.md`, `runtime/lib/README.md` and `runtime/tests/README.md` rows |
| Verification | Pending | The builder records the chain file, whole bots suite and typecheck results here |

### Deviations and findings

| Item | Note |
|------|------|
| Research line numbers | The research cited `request-drain.ts:565-566` and `:818-821` from its own checkout. At integration HEAD `87e681cf31f` the enqueue check is `:574-575`, and the done branch with the ignored `followChain` return and the `ran` push is `:830-840` with the return at `:835`. The plan cites the integration lines and the builder re-reads them at build start because the integration branch is still merging |
| Static counterexample | The research did not reproduce the rename failure at runtime. The four new cases are the first runtime reproduction and may expose another bound line or notice shape |
| No Rust work | This child changes no file under `runtime/bots-tui`, so `cargo test` and `cargo clippy` are N/A here and remain parent handoff gates |
<!-- /ANCHOR:log -->
