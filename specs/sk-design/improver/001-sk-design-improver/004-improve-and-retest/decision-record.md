---
title: "Decision Record: Phase 4: improve-and-retest"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-improve-and-retest operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-design/improver/001-sk-design-improver/004-improve-and-retest"
    last_updated_at: "2027-01-01T15:24:11.421Z"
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
# Decision Record: Phase 4: improve-and-retest

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The retest uses another page of the transcriber app. | Not stated. | None | evidence/contract.md |
| Q002 | /design:improve :auto never edits a heavy screen without a yes. | Not stated. | None | REQ-001, .skilled/commands/design/improve.md on the branch |
| Q003 | No decision yet. The operator asked what the taste repositories added to the mode. | Not stated. | None | None |
| Q004 | The mode gets one rule and About is run three times. It lands on main only when all three runs make zero edits. | Not stated. | None | evidence/contract-about.md |
| Q005 | Under :auto the steps end at the report for a decent screen and About is run three more times. | Not stated. | None | evidence/contract-about-2.md |
| Q006 | No choice yet. The operator asked for an analysis of both project code skills and of what to keep from the improver. | Not stated. | None | None |
| Q007 | The separate mode goes. Its useful parts move into sk-code-frontend as a new phase. | Not stated. | None | 005-move-into-frontend |
| Q008 | The sk-code skill of the transcriber app and of HolyArrs each becomes a parent hub with sk-code-frontend as a mode, easy to repin from Skilled. | Not stated. | None | 006-project-code-hubs |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:017123e5-8017-4853-af54-0c33d844ae3f:toolu_01WrBNxory8nuKKhFjABupkZ:0 -->

Question:
```text
Which clearly weak screen should the design improver be retested on? Your own websites do not fit: the archived ones lose their content offline and kerkmeester.com is still an empty starter page. Barter apps are left out because the workers use an outside model.
```

Options:
```text
Public open-source app (Recommended)
Another transcriber page
I name a screen
```

Answer:
```text
Another transcriber page
```

### Q002
<!-- source: claude:017123e5-8017-4853-af54-0c33d844ae3f:toolu_01WrBNxory8nuKKhFjABupkZ:1 -->

Question:
```text
What should /design:improve :auto do on a clearly weak (heavy) screen? Today it stops and only returns a proposed direction. With the new offer rule for decent screens, :auto would then never edit anything.
```

Options:
```text
Edit weak screens (Recommended)
Never edit without a yes
```

Answer:
```text
Never edit without a yes
```

### Q003
<!-- source: claude:017123e5-8017-4853-af54-0c33d844ae3f:toolu_01RdrL84dz5vuf6iDdYiGng4:0 -->

Question:
```text
The design improver passed three of its four test points and failed one, so it has not landed. On the weak screen (Shortcuts) all three blind judges now preferred it over plain sk-code. It lost no controls and the measured contrast is fine. On the good screen (About) it made three changes without offering them first. It misread a line in my test prompt, which gave a yes in advance only for a redesign. What should happen with it?
```

Options:
```text
Fix and retest About (Recommended)
Land it as it is
Land only the sign list
```

Answer:
```text
what about the 'Taste' additions, what did we add to skill mode
```

### Q004
<!-- source: claude:017123e5-8017-4853-af54-0c33d844ae3f:toolu_01D8oQUQhi2FNgYSiZDeChLQ:0 -->

Question:
```text
What should happen with the design improver? It passed three of four test points: all three blind judges preferred it on the weak screen (Shortcuts), the wiring check found nothing lost and the measured contrast is fine. It failed the fourth: it made three changes on the good screen (About) without offering them first. Nothing has landed.
```

Options:
```text
Fix and retest About (Recommended)
Land it as it is
Land only the sign list
```

Answer:
```text
Fix and retest About (Recommended)
```

### Q005
<!-- source: claude:6f8cc25f-e352-4db6-a229-6b2e0ef64a5c:toolu_01Q58jcmNYDmGAeRiBTCCf3j:0 -->

Question:
```text
The design improver failed its About retest: all three runs called the page light, yet edited it. All three reports give the same reason: the standard worker text ("gate pre-resolved", "do not stop to confirm") counted as permission. What should happen next?
```

Options:
```text
Fix and retest (Recommended)
Land with a known limit
Stop here
```

Answer:
```text
Fix and retest (Recommended)
```

### Q006
<!-- source: claude:6f8cc25f-e352-4db6-a229-6b2e0ef64a5c:toolu_014ouMD2GBy3h57XoFudfxri:0 -->

Question:
```text
The design improver's second About retest also failed: one run of three left the good page alone, two edited it. Run 3 quoted the new rule, then overrode it because my worker prompt says "complete only when files exist on disk" and "do not stop to confirm". The rule text alone does not hold against such a prompt. What next?
```

Options:
```text
Retest as real use (Recommended)
Add a lock in the script
Land with a known limit
Stop here
```

Answer:
```text
Analyze the sk code of transcriber app and holyarrs. As a lot of stuff regarding better design is in sk code frontend right? those repo's dont have it for example.

Also if we keep failing, what would we take from it to improve sk code front end and others instead
```

### Q007
<!-- source: claude:6f8cc25f-e352-4db6-a229-6b2e0ef64a5c:toolu_01FaCZRFoZrN6rL8rhvYKLQm:0 -->

Question:
```text
What should happen with the design improver, which failed its About test three times? My advice is to move its useful parts into sk-code-frontend: the generic design signs, the working order, the Swift, Expo and Android guides and the lost-control check. The separate mode, its command and the detector would go.
```

Options:
```text
Move into frontend (Recommended)
Keep the mode, retest
Stop here
```

Answer:
```text
Move into frontend (Recommended)
```

### Q008
<!-- source: claude:6f8cc25f-e352-4db6-a229-6b2e0ef64a5c:toolu_01FaCZRFoZrN6rL8rhvYKLQm:1 -->

Question:
```text
Should the sk-code skills of the transcriber app and HolyArrs also point to sk-code-frontend? Neither mentions it today, so its design guidance loads only when a request happens to use the right words.
```

Options:
```text
Yes, both (Recommended)
After the Skilled change
No
```

Answer:
```text
make their sk-code a parent hub, and add sk-code-frontend in there as a mode

We need to be able to easily repin from skilled sources tho for those repo's
```

<!-- /ANCHOR:operator-answers-verbatim -->
