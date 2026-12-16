---
title: "Decision Record: Codex connectors and code_mode approval"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "007-codex-connectors-and-mcp-approval operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/dispatch-surface-maintenance/007-codex-connectors-and-mcp-approval"
    last_updated_at: "2026-12-16T17:57:17.769Z"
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
# Decision Record: Codex connectors and code_mode approval

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Retire it | The GPT subscription is ending, so a rule that keeps GPT models on that provider would go stale. | None | Not linked to a requirement yet. |
| Q002 | Fix the broken anchor, Test long-session compaction, Silence the DeepSeek metadata warning, Remove the multi_agent warning | Each follow-up was a known loose end from the Codex work, and all four were cheap to close. | None | Not linked to a requirement yet. |
| Q003 | Investigate first (Recommended) | The spec-gate hook crash had an unknown cause, so the cause came before any repair. | None | Not linked to a requirement yet. |
| Q004 | Reinstall now (Recommended) | The advisor runtime folder was empty, and a lockfile reinstall was the smallest fix. | None | Not linked to a requirement yet. |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:7d03c506-1bce-4776-a59b-0bdac9a2ae99:toolu_013fzd14o1d2oyKbb1MUz7fn:1 -->

Question:
```text
Your saved memory rule says GPT models run only on the GPT provider, never DevPass. It goes stale once the GPT subscription ends. What should happen to it?
```

Options:
```text
Rewrite to allow OpenCode Go (Recommended)
Retire it
Keep as is
```

Answer:
```text
Retire it
```

### Q002
<!-- source: claude:7d03c506-1bce-4776-a59b-0bdac9a2ae99:toolu_013fzd14o1d2oyKbb1MUz7fn:2 -->

Question:
```text
Which of the small follow-ups should I do now?
```

Options:
```text
Fix the broken anchor
Test long-session compaction
Silence the DeepSeek metadata warning
Remove the multi_agent warning
```

Answer:
```text
Fix the broken anchor, Test long-session compaction, Silence the DeepSeek metadata warning, Remove the multi_agent warning
```

### Q003
<!-- source: claude:7d03c506-1bce-4776-a59b-0bdac9a2ae99:toolu_01FzniozrKwj7h4yB6vAubXB:1 -->

Question:
```text
The spec-gate PreToolUse hook crashes on every Bash call because the skill advisor runtime can't find the better-sqlite3 package, so the spec gate isn't enforcing right now. Should I install it? That is an npm install in the advisor runtime, undone by removing the package again.
```

Options:
```text
Investigate first (Recommended)
Install it now
Leave it
```

Answer:
```text
Investigate first (Recommended)
```

### Q004
<!-- source: claude:7d03c506-1bce-4776-a59b-0bdac9a2ae99:toolu_01L6HWiQS3dBgxPSgRjQfxm7:0 -->

Question:
```text
The skill advisor runtime's node_modules folder in the Skilled checkout was emptied at 17:22 today (cause unknown), so the spec-gate PreToolUse hook crashes on every Bash call and enforces nothing. Should I reinstall it? The command is npm install in .skilled/skills/system-skilled-advisor/runtime. To undo, empty the folder again. The other session testing the advisor uses its own checkout, so it isn't affected.
```

Options:
```text
Reinstall now (Recommended)
Leave it for now
```

Answer:
```text
Reinstall now (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
