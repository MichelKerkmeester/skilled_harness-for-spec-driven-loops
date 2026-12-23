---
title: "Decision Record: Pi-Bolt design for the bots terminal app"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "010-pi-bolt-app-design operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design"
    last_updated_at: "2026-12-23T11:49:40.966Z"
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
# Decision Record: Pi-Bolt design for the bots terminal app

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Thoughts appear live through the hold-back rule, with stored secrets hidden as today. | Not stated. | None | 001-research-pi-bolt-terminal-design/research/research.md |
| Q002 | Every answer takes two clicks on real buttons: one chooses and a second one on Send sends. | Not stated. | None | 001-research-pi-bolt-terminal-design/research/research.md |
| Q003 | All four proposed parts are planned and built in the proposed order. | Not stated. | None | 001-research-pi-bolt-terminal-design/research/research.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:4490218f-932e-4bdc-9cf9-8bbdc99b4b6e:toolu_01MMfRZJ9mLXuSEVrqRjoSEm:0 -->

Question:
```text
How raw may a bot's live thought be in the bots terminal app? Today it appears only once it is complete, because stored secrets are removed from whole text. Claude Code and Codex only provide a summary of their thinking, whichever option you pick.
```

Options:
```text
Live, secrets hidden (Recommended)
Live and untouched
Only when complete
```

Answer:
```text
Live, secrets hidden (Recommended)
```

### Q002
<!-- source: claude:4490218f-932e-4bdc-9cf9-8bbdc99b4b6e:toolu_01MMfRZJ9mLXuSEVrqRjoSEm:1 -->

Question:
```text
How many clicks should send an answer on the new Yes and No buttons? In every option, Yes stays locked until the whole command was shown.
```

Options:
```text
One for No, two for Yes (Recommended)
One click for everything
Two clicks for everything
```

Answer:
```text
Two clicks for everything
```

### Q003
<!-- source: claude:4490218f-932e-4bdc-9cf9-8bbdc99b4b6e:toolu_01MMfRZJ9mLXuSEVrqRjoSEm:2 -->

Question:
```text
Which parts should I plan and build? The research proposes four parts: 1) real buttons with full mouse support, 2) Pi's look with whole thoughts and coloured tool boxes, 3) live thoughts, 4) live command output.
```

Options:
```text
All four, in that order (Recommended)
Buttons and Pi's look only
Plan only
```

Answer:
```text
All four, in that order (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
