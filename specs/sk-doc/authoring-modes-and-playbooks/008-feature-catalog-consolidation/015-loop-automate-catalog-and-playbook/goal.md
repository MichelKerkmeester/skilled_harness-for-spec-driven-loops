---
title: "Goal: Loop, automate the catalog and playbook"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook"
    last_updated_at: "2027-01-01T14:35:08Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the durable directive"
    next_safe_action: "Review and pin the loop contract"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-015-008"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Automate the catalog and playbook

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A writer only writes what a feature does or how a scenario is run, tools keep the rest of the catalogs and playbooks, and every gate and copy agrees.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 20 rounds. No-progress exit: the loop stops when one step failed 3 times, and the lead reports the open steps with their last output. |
| D2 | One entry point per skill: `sk-create-skill/scripts/catalog.py` for the catalogs and `sk-create-manual-testing-playbook/scripts/playbook.cjs` for the playbooks. A writer only writes what a feature does or how a scenario is run, and the tools keep the rest. Old script names keep working as thin calls, since HolyArrs, Moneybird, the Transcriber and the CI call them. |
| D3 | The benchmark skill merges into `sk-create-manual-testing-playbook` as the mode `sk-create-manual-testing-playbook-benchmark`. `/create:benchmark` stays with its options, as decided on 2027-01-01. The operator removed the command on 2027-01-02, see phase 016. |
| D4 | Mistral 5 Flash on high or max builds. The lead reviews, commits and lands. |
| D5 | The other playbooks wait for Michel's yes to the pilot, and nothing else waits for the rollout. |
| D6 | No session handover happens before this loop is pinned. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints `"stop":"done"`.
- [ ] `loop-state.jsonl` holds a `verify_review` row with verdict `pass` before its first work row.
- [ ] `implementation-summary.md` names each step that stayed open, or says none.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Words of Michel, 2027-01-01

- "Also deprecate sk create benchmark and integrate it into sk create playbook"
- "For feature catalog make sure its as automated and integrated as possible with tests, checks etc so it takes as little token usage or has a little drift / incocnistency possibilities as possible"
- "Same for update playbook skill"
- "Also update related commands, readme's etc"
- "Add this to goal(s), loop, state, etc. All our work is connected with a deep:loop"
- "Dont do in session handover untill this is properly written down, planned, specced, baked into loop"
- Round cap: 20 rounds (answer to a question). Workers: Mistral 5 Flash on high or max, the lead only orchestrates, checks and lands.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Loop contract | Drafted | `goal.md` and `loop.md` stand in this packet, and `loop.cjs check` runs once `check.py` lands |

### Deviations and findings

| Item | Note |
|------|------|
| Round cap | Michel chose "20 rounds (Recommended)" on 2027-01-01, see D1 |
| Board | Asked whether /design:board should always write an empty before and after part, Michel chose "No, leave it" on 2027-01-01. The command stays as it is |
| Early build | The catalog tool and the playbook tool are built in a second worktree before their step opens. They join this branch after the pin, so each baseline still sees the untouched state |
| Verify review 1 | A second worker found 8 flaws in 5 checks. They were repaired before the pin |
<!-- /ANCHOR:log -->
