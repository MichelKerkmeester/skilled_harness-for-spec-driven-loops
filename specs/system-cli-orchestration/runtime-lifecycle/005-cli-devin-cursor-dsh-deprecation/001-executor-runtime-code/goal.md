---
title: "Goal: Phase 1: executor-runtime-code"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "executor runtime code goal"
  - "phase 1 executor runtime code goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "001-executor-runtime-code"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: executor-runtime-code

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The cli-devin, cli-cursor and cli-deepseek-harness executor kinds leave the deep-loop, bots, advisor and cli-dispatch surfaces this phase owns, and every remaining kind behaves exactly as it does today.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The advisor's dsh hook adapter and its test leave with this phase: they serve the removed runtime and no other kind, and the advisor keeps one hook brief for the five remaining runtimes. |
| D2 | The `cursor`, `devin` and `dsh` adapter folders under `.skilled/hooks/cli-dispatch` leave with this phase, because D1 covers every hook that serves the removed runtimes; the remaining hook adapters and the tooling stay with phase 002. |
| D3 | The two compiled deep command contracts and the generated command-bridge JSON are rewritten by their generators, not by hand. Phase 004 rebuilds all three, so this phase records their lines in `scratch/residue-split.md` and leaves them stale until then. |
| D4 | The real-contract case in `tests/unit/check-contract-drift.vitest.ts` records the known-stale pair until phase 004 regenerates the two copies, so the deep-loop gate never reports it as a new failure. |
| D5 | The bots' `cursor: true` polling key, the `[CURSOR]` marker line, the `.cursor` field calls and terminal-name comments in `bots-tui/src`, and the prose that names Cursor as an editor stay: they are not executor references. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area deep-loop` prints `residue area=deep-loop hits=17`, and every kept line is in `.skilled/commands/deep/assets/compiled/`
- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area bots-advisor-dispatch` prints `residue area=bots-advisor-dispatch hits=21`, and every kept line is a polling cursor, a page cursor, a TUI text cursor, an editor name or the one generated command-bridge keyword
- [ ] The four suite gates print `new_failures=0`: `suite-gate.cjs deep-loop`, `bots`, `advisor` and `cli-dispatch`
- [ ] `sed -n 11,18p .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` lists six kinds, and `rg -n "cli-(devin|cursor|deepseek-harness)"` over the same file prints no line
- [ ] `ls .skilled/hooks/cli-dispatch` prints no `cursor`, `devin` or `dsh` folder
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code --strict --quiet` prints `RESULT: PASSED`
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
| Planning documents | Done | spec.md, plan.md, tasks.md, acceptance-criteria.md and goal.md authored |
| Parent baselines | Done | `scratch/baseline/deep-loop.json` passed=4145 failed=6, `cli-dispatch.json` passed=74 failed=1 |
| Bots baseline | Pending | T001 has not run |
| Residue counts and split | Pending | T002 and T003 have not run |
| Executor kind removal | Pending | T004 to T016 have not started |
| Verification sweep | Pending | T017 to T021 have not run |

### Deviations and findings

| Item | Note |
|------|------|
| Kept generated lines | The deep-loop area keeps 17 lines in the two compiled contracts and the bot area keeps 1 line in the generated command-bridge JSON; phase 004 rebuilds all three, and `scratch/residue-split.md` names each line so no one mistakes it for missed work |
| Kept cursor lines | The bots area keeps 20 lines that name a polling cursor, a page cursor, a TUI text cursor or an editor, never an executor |
| Contract drift | The deep-loop drift check reports the known-stale pair until phase 004 regenerates the two contracts; the API and CLI do not change |
<!-- /ANCHOR:log -->
