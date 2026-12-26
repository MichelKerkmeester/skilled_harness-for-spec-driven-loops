---
title: "Decision Record: Agent browser mode"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-agent-browser-mode operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/004-agent-browser-mode"
    last_updated_at: "2026-12-26T17:04:15.670Z"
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
# Decision Record: Agent browser mode

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | agent-browser and its update job are installed on this Mac as soon as the trials and the review pass. | Not stated. | None | tasks.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:6851126e-1914-4df4-be2e-b98ea7e49afd:toolu_01EZAJWMGN7ibEArE1z6KX6t:2 -->

Question:
```text
May I install `agent-browser` and its update job on this Mac once its container trials and review pass? The install test and each later update start Chrome without a window for some seconds, with a mock keychain and no mouse use. Undo: `auto-update.sh remove-job`, then `npm uninstall -g agent-browser`.
```

Options:
```text
Yes, but only when I say so (Recommended)
Yes, as soon as it passes
No install on this Mac
```

Answer:
```text
Yes, as soon as it passes
```

<!-- /ANCHOR:operator-answers-verbatim -->
