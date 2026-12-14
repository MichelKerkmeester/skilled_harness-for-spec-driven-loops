---
title: "Goal: Phase 1: runtime-reads"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "runtime reads goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/001-runtime-reads"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and logged its evidence"
    next_safe_action: "Commit the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: runtime-reads

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give the screen and the operator one read for every bot and one read for one bot's whole history.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The new verbs are additive: every existing read and every installed job form keeps its exact output. |
| D2 | The timeline joins on item id, so a chat-origin question is drawn once. |
| D3 | Answered questions can be read back through `show --answered` and `--all` with `--with`. |
| D4 | `PAYLOAD_CONTRACT` stays 1 in this phase and moves to 2 in phase 007. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node $B list --json` on the fixture repo exits 0 and lists each bot once.
- [x] `npx vitest run tests/board.vitest.ts tests/timeline.vitest.ts` prints 0 failed.
- [x] The four old reads match their saved output byte for byte.
- [x] `cargo test --locked --no-fail-fast` and `npx vitest run --no-coverage` report 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Recorded | Before any edit on `746da901e5e`: runtime vitest 104 files, 1975 passed; cargo 1349 passed, 1 failed (`pty_smoke` paste test, run while vitest loaded the machine), 1 ignored |
| Fixture repo | Recorded | A `botWorld()` from `tests/runner-support.ts` kept on disk: fixture bots, identity `acme/tool`, one done run, one stopped run, one parked question, one answered item |
| Snapshot depth | Measured | No per-bot cap in `lib/status-index.ts`; retention keeps `indexRowsPerIdentity` 1000 run rows per identity (`lib/repo-config.ts`), shared by its bots; `show` keeps the newest 200 |
| Combined read time | Measured | `inbox --json --with status,activity,routines`: median of 7, 0.30 s |
| Board read time | Measured | `list --json`: median of 7, 0.31 s, 103% |
| Build | Done | `list` and `show` built; vitest 1990 passed, cargo 1354 passed 0 failed 1 ignored, fmt and clippy exit 0, old reads byte-identical |

### Deviations and findings

| Item | Note |
|------|------|
| `answer` on the inbox JSON | Already emitted for every row; only the `--with` refusal of `--all` was lifted |
| Extra test files | `cli-run.vitest.ts`, `command-assets.vitest.ts`, `import-closure.vitest.ts` and one literal in `attention.rs` changed, as `implementation-summary.md` lists |
| Run-record fallback | Not built: the depth is far above 20 runs |
<!-- /ANCHOR:log -->
