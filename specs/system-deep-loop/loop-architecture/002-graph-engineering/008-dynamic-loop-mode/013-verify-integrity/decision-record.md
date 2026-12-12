---
title: "Decision Record: Verify Integrity"
description: "The operator approval this phase rests on and the four rule choices the work packages left open."
trigger_phrases:
  - "verify integrity decisions"
  - "013-verify-integrity operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/013-verify-integrity"
    last_updated_at: "2026-12-12T00:00:00Z"
    last_updated_by: "vibe-worker"
    recent_action: "Recorded the operator approval and the four rule decisions"
    next_safe_action: "Build WP1 in tasks.md"
    blockers: []
    key_files:
      - "spec.md"
      - "acceptance-criteria.md"
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Verify Integrity

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Build the omega study's R1, R2, R3 and R4 next, as this packet, and keep going without further questions | The omega study rates R1 and R2 P0 and R3 and R4 P1, and the four rules close the ways a loop can record a pass it did not earn. The operator pre-resolved the route once so the build runs unattended. | None | REQ-001 to REQ-005, WP1 to WP4 in tasks.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:rule-decisions -->
## Rule Decisions

These are the choices `spec.md` records under `## Rule Decisions`. Each one is fixed here because a refusal message names its ADR id.

| ADR | Status | Decision | Why | Carried by |
|-----|--------|----------|-----|------------|
| ADR-013-002 | Accepted | A repaired row whose `new_cmd` differs from the declared verify is refused until the operator edits the `verify` cell and runs `rebind`, in `:auto` and in `:confirm` | The contract digest is already the approval mechanism, and a recorded approval token would be a second one beside it. The operator sees the edited `loop.md` at the rebind. | REQ-002, T012 |
| ADR-013-003 | Accepted | The baseline runs in `next` for the first ready mutating unit, and `record --run` captures it lazily when no baseline row exists | A command that runs after a writer touched the tree proves nothing, so the capture has to happen before dispatch. The lazy path keeps a hand-run record from skipping the guard. | REQ-004, T014, T017 |
| ADR-013-004 | Accepted | The failure cap counts `failed` rows for one unit, defaults to 3, and is read before the `blocked` check | A failed row still accepts records, so the cap has to report a stop that refuses writes. `repaired` rows are not failures. | REQ-005, T019 |
| ADR-013-005 | Accepted | A protected path resolves from the project root | That is the directory `record --run` runs the verify in, so one path names one file in both places. | REQ-001, T005 |
<!-- /ANCHOR:rule-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision.

### Q001
<!-- source: worker-brief:AI_SESSION_CHILD=1 -->

Question:
```text
Should the omega study's R1 to R4 become the next build, and may it run without a route approval per step?
```

Answer:
```text
The operator approved building the omega study's R1 to R4 and said to keep going without questions.
```

<!-- /ANCHOR:operator-answers-verbatim -->
