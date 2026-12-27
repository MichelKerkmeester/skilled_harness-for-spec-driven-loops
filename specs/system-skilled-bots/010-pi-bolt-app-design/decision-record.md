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
    recent_action: "Recorded Q008 to Q013"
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
| Q008 | Branch 820 with the research and the mock lands on main, and its worktree and branch are removed. | Not stated. | None | goal.md of phase 006 |
| Q009 | The build phases are written with a goal each and their order is shown before any app code changes. | Not stated. | None | goal.md |
| Q010 | The bots list opens on demand, old thoughts stay open, a running command stays folded, one question ends with a short send line and the colours are Orca. | Not stated. | None | 006-research-pi-chat-ux-parity/goal.md |
| Q011 | Seven build phases run in the order 007 to 013. The questionnaire and messages into a running bot are later work. | Not stated. | None | spec.md |
| Q012 | Planning and build happen in a new worktree. | Not stated. | None | spec.md |
| Q013 | All seven phases are built, with as much of the work as possible on `mistral-5-flash` at `max` through the Vibe CLI. | Not stated. | None | goal.md |
| Q014 | The design system folder of phase 018 is built now by Muse Ember workers and lands on local main only. | Not stated. | None | 018-design-system-folder/goal.md |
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

### Q008
<!-- source: claude:6df2b74e-6d0d-42d2-a1b0-48d866369b25:handoff-note -->

The question and the full option list stand in the session named above. The handoff note carries the answer and the text of the chosen option.

Chosen option:
```text
Through the sk-git finish steps, with a CI check afterwards. Its worktree and its branch on origin are then removed.
```

Answer:
```text
Yes, land it (Recommended)
```

### Q009
<!-- source: claude:6df2b74e-6d0d-42d2-a1b0-48d866369b25:handoff-note -->

The question and the full option list stand in the session named above. The handoff note carries the answer and the text of the chosen option.

Chosen option:
```text
I write the build phases with a goal each and show you the order before any app code changes. They include a warning for stored secrets under 8 characters, the small steps-view bug, a minimum wait before Enter approves and the older gaps where they fit.
```

Answer:
```text
Plan the phases first (Recommended)
```

### Q010
<!-- source: claude:6df2b74e-6d0d-42d2-a1b0-48d866369b25:handoff-note -->

The question and the full option list stand in the session named above. The handoff note carries the answer, one per choice.

Answer:
```text
List on demand (Recommended), Stay open (Recommended), Folded, as in Pi, Short send line (Recommended), Orca
```

### Q011
<!-- source: claude:57c6f503-1298-4312-ac01-34279dc99b96:AskUserQuestion:0 -->

Question:
```text
Is this the right order for the build phases of the bots app? 007 safe answers and small fixes, 008 full-page chat in Orca colours, 009 one transcript, 010 quiet tools, 011 working line, input and slash list, 012 questions and approvals, 013 whole-screen check. No app code changes from this answer: I first write each phase with its goal.
```

Options:
```text
Yes, these seven (Recommended)
Seven plus questionnaire
All, with live messages
Approvals earlier
```

Answer:
```text
Yes, these seven (Recommended)
```

### Q012
<!-- source: claude:57c6f503-1298-4312-ac01-34279dc99b96:AskUserQuestion:1 -->

Question:
```text
Where should I write the phase plans and later build them? Main is clean and level with GitHub, and worktree 820 is removed.
```

Options:
```text
A) New worktree (Recommended)
B) Current branch
```

Answer:
```text
A) New worktree (Recommended)
```

### Q013
<!-- source: claude:57c6f503-1298-4312-ac01-34279dc99b96:chat -->

Question:
```text
May I build all seven phases this way? I recommend yes.
```

Answer:
```text
Yes maximize cli vibe woth mistral 5 flash max
Buidl all
Go
```

### Q014
<!-- source: claude:353b8a7f-3302-45d6-8348-a35183563077:chat -->

Question:
```text
The design system folder for the bots terminal app is planned as phase 018 in specs/system-skilled-bots/010-pi-bolt-app-design. It copies the Transcriber layout: 35 parts in atoms, molecules and organisms, 13 app pages with pictures, guides, tokens, scripts and READMEs in the same form. There is no logo or icon files, because the app has none. May I build it now?
```

Answer:
```text
Yes, build it now (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
