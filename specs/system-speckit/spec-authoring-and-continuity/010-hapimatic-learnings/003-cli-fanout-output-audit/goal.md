---
title: "Goal: Phase 3: cli-fanout-output-audit"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cli fanout output audit goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit"
    last_updated_at: "2026-12-17T06:18:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-cli-fanout-output-audit"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: cli-fanout-output-audit

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the cli fan-out path refuse a child's own record when that record fails its event's field rules or claims a lineage the runner did not dispatch.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | An acceptance point counts as validated only when a check rejects a bad record. A point that reads, counts, warns or defaults counts as unvalidated, whatever it logs. |
| D2 | Admission reuses the field rules the two mode ledger schemas already declare, inside the two read-path scripts. No new schema module, and no change to the child-side append gateway. |
| D3 | Identity is judged against the session id the runner minted for that lane (`fanout-run.cjs:5195`), never against a value the child supplies. A row that declares no identity is admitted only with a frame behind it in that lineage's ledger. |
| D4 | A rejection fails that one lane with a named reason and leaves sibling lanes running. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The inventory holds one row per acceptance point and `rg -c '^\| A[0-9]+ \|' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` prints 11, with every cited line opening to the symbol it names
- [ ] `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-record-admission.vitest.ts` exits 0 with the four rejection classes covered
- [ ] `rg -n ": 'succeeded'" .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints no match, so an unreported lineage is named rather than trusted
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit --strict` prints `RESULT: PASSED`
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
| Acceptance-point inventory | Done | 11 rows in `plan.md`, and `rg -c '^\| A[0-9]+ \|' plan.md` printed 11 |
| Admission specification | Done | Four edits, E1 to E4, in `plan.md` |
| Dry-run rejection count | Not measured | Needs the admission change first (task T014) |
| Admission implementation | Pending | Tasks T008 to T012 |
| Packet validation | In Progress | `validate.sh --strict` has not printed `RESULT: PASSED` yet |

### Deviations and findings

| Item | Note |
|------|------|
| `system-cli-orchestration/shared/` held no fan-out code | The scope named it as a starting point. It holds two reference documents, so the audit's code base is `.skilled/skills/system-deep-loop/runtime/` |
| The read path tolerates direct-written rows by design | `fanout-run.cjs:2110`-`2116` records that two executor models wrote every iteration twice, one copy through the gateway and one straight to the file. The stricter invariant the comment at `2239`-`2243` states, one ledger record behind every state row, is not the check that runs |
| Only the frame counter was read, not a frame | `fanout-run.cjs:2224` counts `*.frame` files. Whether a frame carries an event id that matches a state row is unproven, which shapes E2 |

Open question: does a ledger frame carry an event id that matches a state-log row? Resolve it by opening one frame under a lineage's `deep-research-ledger/frames` before implementing E2. If frames carry no id, per-row backing is frames-per-iteration, which E2 already allows.
<!-- /ANCHOR:log -->
