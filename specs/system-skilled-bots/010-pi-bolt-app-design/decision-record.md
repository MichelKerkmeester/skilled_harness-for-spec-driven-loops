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
| Q004 | The fix of the second code review of phase 003 is reviewed by two `mistral-5-flash` workers through cli-vibe. | The operator's worker rule of the same day. | None | 003-pi-look/review.md |
| Q005 | One short real run each of Claude Code, Codex, Pi and Vibe may start once the rest of phase 004 is built. | Not stated. | None | 004-live-thoughts-and-text/spec.md |
| Q006 | The OpenCode Go fallback of the shared deep-loop code is changed in its own packet after this work. | Not stated. | None | specs/system-deep-loop/loop-architecture/011-loop-model-required/spec.md |
| Q007 | The finished branch is merged to main, pushed and its worktree removed. | Not stated. | None | goal.md |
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

### Q004
<!-- source: claude:8a63323f-fb08-4c37-a1b0-5d12b07879f1:AskUserQuestion:0 -->

Question:
```text
The second code review of the new Pi look found 1 serious bug: a plan item without text shifts the marks after it, so an unfinished item can look done. The command allows only two reviews and stops here. How should I check the fix before I close this part?
```

Options:
```text
Mistral reviewers (Recommended)
One more Claude review
Tests only
```

Answer:
```text
Mistral reviewers (Recommended)
```

### Q005
<!-- source: claude:8a63323f-fb08-4c37-a1b0-5d12b07879f1:AskUserQuestion:1 -->

Question:
```text
Live thoughts are the next part. The last proof needs one short real run each of Claude Code, Codex, Pi and Vibe, to see whether they send thoughts piece by piece. These use your accounts. May I start them once the rest is built?
```

Options:
```text
Yes, one short run each (Recommended)
Only Vibe
No real runs yet
```

Answer:
```text
Yes, one short run each (Recommended)
```

### Q006
<!-- source: claude:8a63323f-fb08-4c37-a1b0-5d12b07879f1:AskUserQuestion:2 -->

Question:
```text
The shared deep-loop code still falls back to an OpenCode Go model when an OpenCode or Pi run names no model. Should I change that too?
```

Options:
```text
Separate task (Recommended)
Leave it
Change it now
```

Answer:
```text
Separate task (Recommended)
```

### Q007
<!-- source: claude:ee2539c5-6b08-4724-a52e-80c9fb47eed1:toolu_0198831a7sytgnkMVZAB7PE8:0 -->

Question:
```text
The bots app work (branch worktrees/809-pi-bolt-app-design, packet 010) is complete: buttons, the look of Pi, live thoughts and live command output. All tests pass and it merges with main without conflicts. Implementation complete. What would you like to do?
```

Options:
```text
Merge to main (Recommended)
Pull request
Keep the branch
Discard
```

Answer:
```text
Merge to main (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
