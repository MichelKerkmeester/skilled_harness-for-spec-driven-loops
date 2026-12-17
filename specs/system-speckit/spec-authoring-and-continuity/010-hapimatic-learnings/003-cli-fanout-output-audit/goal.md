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
| D2 | Admission judges each state-log iteration row through the ledger frame behind it, not the row itself, and reuses the field rules the two mode ledger schemas already declare, inside the two read-path scripts. No new schema module, and no change to the child-side append gateway. |
| D3 | Identity is judged against the session id the runner holds for that lane (`fanout-run.cjs:5439`), never against a value the child supplies. The state row's integer `run` counter is not an identity and is excluded. An iteration row is admitted only with a frame from that session behind it in that lineage's ledger. |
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
| Dry-run rejection count | Done | Over every `lineages/` dir under `specs/`: `rejections=632 lanes=1087 field_rules=0 foreign_session=197 missing_frame=435 skipped=162 unparseable=3`. Since the closeout fix (`DRY_RUN_SINCE=2026-11-27T14:04:00Z`): `rejections=104 lanes=251 field_rules=0 foreign_session=63 missing_frame=41`. Most rejections are historical: closeout rows that named the lane label (fixed in `6c903fc629d`) and lanes from before the gateway (`b9314f36890`). One real cross-lane case sits in `specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/lineages/pi-2` |
| Admission implementation | Done | Admission test 6/6, three fan-out suites 382/382 (baseline 382), `npm run typecheck` exit 0 |
| Packet validation | Done | `validate.sh --strict` printed `RESULT: PASSED` |
| Review | Done | DeepSeek Flash through Mistral Vibe print mode, `exit_code` 0, `outcome` finished, `NO FINDINGS` and `VERDICT: PASS` |
| Full runtime suite | Done | 250 files, 4,534 tests passed, 0 failed |
| Closeout session | Done | full suite 4534/0, Vibe review NO FINDINGS, 003 strict and 010 recursive strict PASSED |

### Deviations and findings

| Item | Note |
|------|------|
| `system-cli-orchestration/shared/` held no fan-out code | The scope named it as a starting point. It holds two reference documents, so the audit's code base is `.skilled/skills/system-deep-loop/runtime/` |
| The read path tolerates direct-written rows by design | `fanout-run.cjs:2110`-`2116` records that two executor models wrote every iteration twice, one copy through the gateway and one straight to the file. The stricter invariant the comment at `2239`-`2243` states, one ledger record behind every state row, is not the check that runs |
| Only the frame counter was read, not a frame | `fanout-run.cjs:2224` counts `*.frame` files. Whether a frame carries an event id that matches a state row is unproven, which shapes E2 |

| Line drift since the audit | Commit `946feae2e12` moved the runner, so every citation was re-pointed: the minted session id `5195` is now `5439`, the merge trust default `1641` is now `1658`, and the rest follow the map in `plan.md` |
| Frames, not rows | State-log rows are projections without the ledger field names. Admission therefore judges the ledger frame behind each iteration row, per operator decision Q001 in `decision-record.md` |
| `run` is excluded from identity | A state row's `run` field is an integer counter, not a session id, so comparing it would reject every compliant lane |
| Admission sits after the completion check | A lane that already fails on stop evidence keeps that sharper reason, such as a late-stamped terminal row |
| Review field naming falls back to `payload` | The review schema exports no mistyped-field finder, so a review frame failure names `payload` rather than one field |
| The completed-lineage test helper was rewritten | The old fixture wrote an empty frame, which admission now rejects. It writes a real iteration frame per row, built with each mode schema's payload builder and scoped to the lane session |
| Five more fixture files changed than planned | The full runtime suite showed 37 failures from the old fixtures: the stress adapters copied the helper into a temp folder where it cannot load the schemas, the bench stub still wrote an empty frame, and one merge case had no runner summary. All three now match the new contract. Two more failures were not from this change: a drift-check race when the scratch script was deleted mid-run, and a drift-check timeout under parallel load |

Resolved question: a ledger frame carries no event id matching a state-log row. A research frame carries `scope.iteration` and `scope.runId`, and a review frame carries `data.record` plus `scope.runId` and `scope.sessionId`. Per-row backing is therefore frames-per-iteration for the lane's session.
<!-- /ANCHOR:log -->
