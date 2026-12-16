---
title: "Decision Record: Natural executor mentions in the Pi dispatch gate"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-natural-executor-mentions operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/cli-dispatch/004-natural-executor-mentions"
    last_updated_at: "2026-12-16T09:21:31.612Z"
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
# Decision Record: Natural executor mentions in the Pi dispatch gate

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | A bare one-word executor name (claude, codex, opencode, pi, vibe) authorizes a Pi dispatch only right after an intent verb, with a broad verb list. | Not stated. | None | REQ-002, goal.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:f4fbcd2a-b2d4-4a4c-a7c4-e521d002a2e1:toolu_01EEgt8qVHVyhMngTSzFdLUe:2 -->

Question:
```text
How should bare one-word names (Pi, Claude, Codex) authorize a dispatch? Bare words show up in paths like .skilled/hooks/cli-dispatch/pi/ and in normal talk about these hooks.
```

Options:
```text
Only after an intent verb (Recommended)
Anywhere, like canonical names
Never
```

Answer:
```text
go for 1, but make sure we cover enough
```

<!-- /ANCHOR:operator-answers-verbatim -->
