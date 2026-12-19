---
title: "Decision Record: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-root-readme-user-value-rewrite operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/document-standards/008-root-readme-user-value-rewrite"
    last_updated_at: "2026-12-19T07:52:50.489Z"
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
# Decision Record: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Recorded automatically: Direct sk-doc rewrite (Recommended) | `/create:changelog` creates new entries, and this work only changes the voice of existing ones. | None | REQ-002 |
| Q002 | Recorded automatically: Show me first, then publish (Recommended) | A release body edit is public at once, so the operator reviews the diffs before either release changes. | None | REQ-001 |
| Q003 | Recorded automatically: Publish both (Recommended) | The operator reviewed the diffs, and both releases mirror their changelog files. | None | REQ-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:a93bd16a-30e5-4978-930a-6933870f9829:toolu_012EiG6BbYLRynkDu9fruBoP:0 -->

Question:
```text
How should I run the v4.2.2.0 changelog rewrites for Skilled and Barter? The skill advisor offers /create:changelog, but that command creates new entries. These are rewrites of the voice in existing entries.
```

Options:
```text
Direct sk-doc rewrite (Recommended)
/create:changelog
```

Answer:
```text
Direct sk-doc rewrite (Recommended)
```

### Q002
<!-- source: claude:a93bd16a-30e5-4978-930a-6933870f9829:toolu_012EiG6BbYLRynkDu9fruBoP:1 -->

Question:
```text
Can I update the two live GitHub releases (Skilled v4.2.2.0 and Barter-BV/ai-speckit v4.2.2.0) once the rewritten changelogs pass the HVR scan and the fact check? A release body edit shows up publicly at once. To undo it, I'd republish the old bodies, which are saved in the scratchpad.
```

Options:
```text
Show me first, then publish (Recommended)
Publish when checks pass
Files only, no release edit
```

Answer:
```text
Show me first, then publish (Recommended)
```

### Q003
<!-- source: claude:a93bd16a-30e5-4978-930a-6933870f9829:toolu_019aiHoFQjT6SYACD88njYBg:0 -->

Question:
```text
Publish the rewritten v4.2.2.0 notes to both live GitHub releases? The full diffs are at /private/tmp/claude-501/s/721252206060/scratchpad/skilled-release.diff and /private/tmp/claude-501/s/721252206060/scratchpad/barter-release.diff. Titles, headings, anchors, the breaking-changes block and every number and code name are unchanged. Only the prose voice changed, and each entry gained one 'why it matters' line. To undo, I republish the original bodies saved in the scratchpad.
```

Options:
```text
Publish both (Recommended)
Skilled only
Not yet
```

Answer:
```text
Publish both (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
