---
title: "Goal: Phase 2: provider-reset-delay"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "provider reset delay goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/002-provider-reset-delay"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Ticked the open criteria on the closeout runs"
    next_safe_action: "None: the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-002"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: provider-reset-delay

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make a queued request whose provider stated a reset time wait until that checked time instead of retrying on a fixed ten-minute floor.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Carry the reset time only as one optional `resetAt` epoch-ms number on the `dispatch_failure` row, the provider-unavailable `DispatchOutcome` and the provider-unavailable failed `RunOutcome`. Add no queue field and do not change the run record shape. |
| D2 | A valid reset later than the ten-minute floor wins up to seven days (`PROVIDER_RESET_MAX_MS`). A missing, past, unparseable, non-integer, sooner-than-floor or more-than-seven-days reset yields the existing ten-minute `PROVIDER_WAIT_MIN_MS` floor. No in-memory timer is added because the existing `deferRequest` persists `notBefore`. |
| D3 | The parser lives in the deep-loop `executor-audit.ts`, reads the same filtered outage lines as `classifyExecutorUnavailable`, prefers a structured `resetsAt` or `resets_at` field on a JSON error or result event, falls back to strict same-local-day prose `try again at` or `resets at` with an explicit AM/PM time, and ignores tool-result and ordinary report prose. |
| D4 | The reset wait applies only to the `provider-unavailable` queue deferral. Spend caps still quarantine `cost-capped`, and the channel queue's `RETRY_AFTER_CEILING_MS` from 024/002 stays separate with no shared code path. |
| D5 | The deep-loop ledger schema, legacy upcaster and projection contract accept `resetAt` as an optional numeric field only, and old rows without it keep validating unchanged. No new dependency, config key or environment variable is added. |
| D6 | Every test uses a stub node child process and a temp state root only. No real model, provider, credential or network is reached. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/provider-reset-delay.vitest.ts)` prints 0 failed, and the same file failed against the code before the change. Evidence: 11 passed after, 11 failed before, both in section 4. The file also passed inside the whole run of 2026-12-21.
- [x] `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts tests/unit/executor-audit.vitest.ts tests/unit/executor-audit-async-parity.vitest.ts tests/unit/executor-audit-ledger-projection.vitest.ts tests/unit/deep-research-ledger-schema.vitest.ts tests/unit/dispatch-failure.vitest.ts tests/unit/check-projection-coverage.vitest.ts)` prints 0 failed, and the new file failed against the code before the change. Evidence: the seven files print 199 passed on 2026-12-21, and the new file printed 6 failed before the change.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed with the baseline passed count. Evidence: 3,521 passed on 2026-12-18 against a baseline of 3,510, and 3,558 passed, 0 failed on 2026-12-21.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0, and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck` and `npm --prefix .skilled/skills/system-deep-loop/runtime run typecheck:tests` exit 0. Evidence: all three exit 0 on 2026-12-22.
- [x] `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` exits 0 and `cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exits 0. Evidence: 1,198 passed and clippy exit 0 on 2026-12-18, 1,258 passed and clippy exit 0 on 2026-12-21.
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
| Phase planned | Done | Spec, plan, tasks, acceptance criteria and goal written 2026-12-17 against integration checkout HEAD `e783375b738`. No test was run for the plan. |
| Baseline | Done | The orchestrator ran the whole bots suite on the integration branch before this merge, with 001, 003 and 004 in: 147 files, 3510 passed, 1 skipped, 0 failed. After the merge it ran 148 files, 3521 passed, 1 skipped, 0 failed, the baseline plus the 11 new cases. Deep-loop whole suite after the merge: 4581 passed, 7 skipped, 0 failed. Cargo test 1198 passed, clippy exit 0 |
| Usage-limit shapes | Done | Codex prose `try again at 11:26 AM` from the research, Claude Code stream-json `Claude AI usage limit reached, resets at 5pm` at `fanout-claude-stream-json.vitest.ts:158`, and OpenCode's monthly-limit line with no reset time at `fanout-run.vitest.ts:7568`. |
| Failing first | Done | Against unchanged code: `npx vitest run tests/provider-reset-delay.vitest.ts` in the bots runtime printed `Tests 11 failed (11)` (missing `PROVIDER_RESET_MAX_MS`, missing `extractProviderResetAt`, missing `resetAt` carry and fixed 600000 ms wait). `npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts` in the deep-loop runtime printed `Tests 6 failed (6)` (missing extractor, row field and schema projection field). |
| Build | Done | Implemented T002 to T014 and T017 plus docs T012/T013; the builder did not run T001, T015 and T018 on the operator's instruction. The orchestrator ran all three, see the Baseline row. |
| Verification | Done | Bots single files passed: provider-reset-delay 11/11, provider-wait 7/7, request-queue 70/70, run-logic-review 10/10, runner 109/109, dispatch 55/55, runner-hardening 17/17, channel-queue-retry-ceiling 8/8. Deep-loop single files passed: executor-audit-provider-reset 6/6, executor-audit 96/96, executor-audit-async-parity 5/5, executor-audit-ledger-projection 18/18, deep-research-ledger-schema 64/64, dispatch-failure 2/2, check-projection-coverage 8/8. Bots and deep-loop `typecheck` exited 0; deep-loop `typecheck:tests` exited 2 on pre-existing `tests/unit/fanout-pool.vitest.ts` `pool` errors, which `../005-open-ends` fixed. The builder ran neither the whole bots suite nor cargo. The orchestrator's runs of 2026-12-18 are in the Baseline row. |

### Deviations and findings

| Item | Note |
|------|------|
| Line-number drift | The research cited `dispatch.ts:995-998` and `:1183-1184` on `main`. At integration checkout HEAD `e783375b738` the matched-marker-only read is at `dispatch.ts:1074-1101` and the provider return is at `:1409-1410`. The plan anchors edits to symbol names and cites the HEAD lines. |
| Files beyond the parent summary | The parent Files to Change lists `request-drain.ts`, `dispatch.ts`, `executor-audit.ts` and `request-queue.ts` for this phase. This child also names `runner.ts` to carry `resetAt` onto the failed `RunOutcome`, four deep-loop ledger schema files so the optional row field validates and projects, two new test files and the doc lines that describe the behavior and list the tests. |
| Executor reset formats | Claude Code's existing fixture states `resets at 5pm`, codex printed `try again at 11:26 AM` in the research, and OpenCode's existing fixture states no reset time. Any unrecognized or absent format omits `resetAt` and keeps the ten-minute floor. |
| Typecheck tests failure | `npm run -s typecheck:tests` in the deep-loop runtime fails on `tests/unit/fanout-pool.vitest.ts` lines 1691-1706 (`pool` is not in `PoolItem`), a file outside this phase's scope and untouched by this change. The orchestrator confirmed the same four errors on `main` and on the integration branch without this change, so they predate it. Fixing them would have widened scope, so `../005-open-ends` fixed them on 2026-12-18. Later test types broke the command again, and the open-ends closeout repaired them, so it exits 0 on 2026-12-22. |
<!-- /ANCHOR:log -->
