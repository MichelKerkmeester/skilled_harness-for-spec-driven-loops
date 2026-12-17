---
title: "Decision Record: Phase 5: retry-loop-stall-detector"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "005-retry-loop-stall-detector operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector"
    last_updated_at: "2026-12-17T07:19:04.552Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 5: retry-loop-stall-detector

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Keep D7 at five runtimes, and capture each runtime's failure marker before writing its adapter. | Not stated. | none | goal.md D7, tasks.md T001 and T002 |
| Q002 | Build phase 005 next, before fixing the env-reference drift. | Not stated. | none | tasks.md T001-T024, implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:fa5768b6-dd6e-41e2-b8b7-4306534f8a40:toolu_01R1RvemuBV7VNKBmxyJ91LU:2 -->

Question:
```text
Phase 005 decision D7 wires the retry-loop advisory into five runtimes, but only Vibe's failure marker was confirmed from a file. Should D7 change?
```

Options:
```text
Keep five, verify first (Recommended)
Amend to Vibe only
```

Answer:
```text
Keep five, verify first (Recommended)
```

### Q002
<!-- source: claude:79722012-7a54-40fa-b982-ac54bccbe5f1:toolu_01NcoGrTaQtcFEy9R1UsWTW6:1 -->

Question:
```text
What next for the 010-hapimatic-learnings parent, now that phase 004 is done?
```

Options:
```text
Build phase 005 (Recommended)
Fix env drift first
Stop here
```

Answer:
```text
Build phase 005 (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Codex ships no retry-loop-stall adapter

**Status:** Accepted
**Date:** 2026-12-17

### Decision
Codex gets no adapter, and AC-008 is Superseded for Codex alone. Claude Code, OpenCode, Pi and Vibe each ship one.

### Rationale
- D7 in `goal.md` already says a runtime whose payload carries no failure marker ships no adapter and is recorded in `.skilled/hooks/coverage-rationale.md`.
- A live codex 0.177 capture fired `PostToolUse` for a failed and a successful shell call, and both outputs read `Script completed`, because the shell runs as a code-mode `exec` script. No field told the two apart.

### Alternatives Considered
- Parse the command's own output for an exit code: rejected, because the output is free text and a parse would guess.
- Count every Codex call as a failure candidate: rejected, because it would advise on healthy sessions.

### Evidence
- `scratch/payloads/codex-exec-run.log` holds the capture.
- `.skilled/hooks/coverage-rationale.md` carries the `retry-loop-stall` subsection, and the hooks coverage matrix marks Codex `n/a`.
<!-- /ANCHOR:adr-001 -->
