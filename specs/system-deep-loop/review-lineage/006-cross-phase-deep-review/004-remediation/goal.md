---
title: "Goal: Remediate the confirmed cross-phase deep review findings"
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
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation"
    last_updated_at: "2026-12-19T09:00:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "fcdbedce-dc30-4c9d-afe9-38ea54b4993c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Remediate the confirmed cross-phase deep review findings

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Fix and verify locally every confirmed finding of the cross-phase deep review synthesis, so a later review of the same range finds none of them.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The fixes are grouped by subsystem, one child per runtime: deep-loop scripts, skilled bots, the spec-kit validator, and the session-handover hook with the doc drift. |
| D2 | Each behavior fix ships with a test or check that fails when the fix is reverted. |
| D3 | The dropped worker findings of synthesis section 4 and the deep-loop round cap for list and graph loops stay out of this packet. The round cap gets its own packet. |
| D4 | A finding that turns out to predate the reviewed range is recorded as a known limitation in its child's implementation summary, not fixed here. |
| D5 | The commits stay local on main until the operator gives the push go-ahead. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-deep-loop-runtime-fixes | `001-deep-loop-runtime-fixes/goal.md` |
| 002-bots-runtime-fixes | `002-bots-runtime-fixes/goal.md` |
| 003-spec-kit-validator-fixes | `003-spec-kit-validator-fixes/goal.md` |
| 004-handover-and-doc-drift-fixes | `004-handover-and-doc-drift-fixes/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `validate.sh --strict` prints `RESULT: PASSED` for each of the four children `001-deep-loop-runtime-fixes`, `002-bots-runtime-fixes`, `003-spec-kit-validator-fixes` and `004-handover-and-doc-drift-fixes`.
- [ ] `rg -n '\| Unmet \|' */acceptance-criteria.md`, run from this packet, prints nothing.
- [ ] `validate.sh --strict --recursive` on this packet prints `RESULT: PASSED`.
- [ ] Each child's step 11 review left no P0 and no open P1, as its implementation summary's Verification table states.
- [ ] `git status --short` lists no uncommitted file under this packet or in the files its children changed.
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
| 001-deep-loop-runtime-fixes | Done | Committed and stamped; `validate.sh --strict` printed `RESULT: PASSED` |
| 002-bots-runtime-fixes | Done | `65c989dbeb5`, docs `9d92f91a6b3`, stamps `649823e609e`; `RESULT: PASSED` |
| 003-spec-kit-validator-fixes | Done | `d0045b1698f`, docs `9d92f91a6b3`, stamps `649823e609e`; `RESULT: PASSED` |
| 004-handover-and-doc-drift-fixes | Done | `3034f1e97ab`, docs `f27cd83bf06` and `3ac9faf41bf`, stamps `687b650c6c7`; `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| 002 rolling spend window | A dead host's renewed spend is missing from the rolling window. It predates the range, so per D4 it is Known Limitation 2 in child 002's implementation summary. |
<!-- /ANCHOR:log -->
