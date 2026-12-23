---
title: "Decision Record: Vibe bots sign in on macOS without an exported Mistral key"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "012-vibe-bot-sign-in operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/012-vibe-bot-sign-in"
    last_updated_at: "2026-12-23T17:50:53.922Z"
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
# Decision Record: Vibe bots sign in on macOS without an exported Mistral key

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The Vibe key fix gets its own small packet. | Not stated. | None | spec.md |
| Q002 | One more short real Vibe run may prove the fix. | Not stated. | None | tasks.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:ee2539c5-6b08-4724-a52e-80c9fb47eed1:toolu_0198831a7sytgnkMVZAB7PE8:1 -->

Question:
```text
A Vibe bot failed its one real run with 'Invalid API key'. The bot passes on a MISTRAL_API_KEY from your shell, although our own Vibe instructions say never to do that and to use the signed-in account. That is the likely cause, not yet proven. Where should this be fixed?
```

Options:
```text
New small packet (Recommended)
In packet 010
Leave it
```

Answer:
```text
New small packet (Recommended)
```

### Q002
<!-- source: claude:ee2539c5-6b08-4724-a52e-80c9fb47eed1:toolu_0198831a7sytgnkMVZAB7PE8:2 -->

Question:
```text
After the Vibe key fix, may I start one more short real Vibe run to prove it? It uses your Vibe account.
```

Options:
```text
Yes, one run (Recommended)
No real run
```

Answer:
```text
Yes, one run (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
