---
title: "Decision Record: Phase 5: alignment-fixes"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "005-alignment-fixes operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/005-alignment-fixes"
    last_updated_at: "2026-12-16T16:42:13.427Z"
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
# Decision Record: Phase 5: alignment-fixes

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The three moderate Dependabot alerts on Skilled main were fixed in the same session by raising semver. | Not stated. | None | 437eadc4dc0 |
| Q002 | After closing the phase, record these decisions, fix the doctor Peekaboo routing and refresh the mcp-code-mode INSTALL-GUIDE table, each with its own Skilled push. | Not stated. | None | implementation-summary.md |
| Q003 | The figma-remote MCP server stays native rather than moving into Code Mode, and the advisory decline is recorded. | Not stated. | None | implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:70dd3d6b-e101-4709-926b-185b30d8c18c:toolu_01GsJmMo5PBS9Z5AEmmnQLNJ:1 -->

Question:
```text
GitHub reported 3 moderate Dependabot alerts on Skilled's default branch. This change touched no dependency, so they existed before it. What should happen with them?
```

Options:
```text
Fix them now (Recommended)
Look only, report back
Leave them
```

Answer:
```text
Fix them now (Recommended)
```

### Q002
<!-- source: claude:70dd3d6b-e101-4709-926b-185b30d8c18c:toolu_01BXYBx8CiZa5wUo99wwoKsr:0 -->

Question:
```text
Which of the open items should I take on now? Fixing the doctor Peekaboo routing (sk-code claims every "mcp" prompt) and refreshing the stale mcp-code-mode INSTALL-GUIDE table both mean new Skilled commits and pushes.
```

Options:
```text
Record decisions (Recommended)
Fix doctor routing
Refresh INSTALL-GUIDE table
Nothing now
```

Answer:
```text
Record decisions (Recommended), Fix doctor routing, Refresh INSTALL-GUIDE table
```

### Q003
<!-- source: claude:70dd3d6b-e101-4709-926b-185b30d8c18c:toolu_01BXYBx8CiZa5wUo99wwoKsr:1 -->

Question:
```text
The startup hook flagged the native figma-remote MCP server: the Code Mode figma manual already covers it, and a native server loads all of its tool schemas into every session. Should I move it into Code Mode?
```

Options:
```text
Keep it native
Move to Code Mode
Ask me later
```

Answer:
```text
Keep it native
```

<!-- /ANCHOR:operator-answers-verbatim -->
