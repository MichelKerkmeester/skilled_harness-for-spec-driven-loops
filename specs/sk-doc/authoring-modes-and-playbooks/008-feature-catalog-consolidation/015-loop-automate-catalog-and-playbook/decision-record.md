---
title: "Decision Record: Phase 15: loop-automate-catalog-and-playbook"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "015-loop-automate-catalog-and-playbook operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook"
    last_updated_at: "2027-01-01T17:32:39.935Z"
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
# Decision Record: Phase 15: loop-automate-catalog-and-playbook

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The loop runs at most 20 rounds. | Not stated. | None | D1, goal.md |
| Q002 | The command /design:board stays as it is and keeps its before and after part empty unless asked. | Not stated. | None | goal.md |
| Q003 | The loop is pinned again with the corrected check.py. | The commit gate refused the old comments and the home folder path does not belong in a public repository. | None | check.py, loop-state.jsonl |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:49e39846-c143-4919-b0fc-c8e0dc09b6ee:toolu_016SUaziDXctrGtCXJUzXaiY:0 -->

Question:
```text
How many rounds may the new deep:loop run at most? It covers the rest of the reading layout, merging sk-create-benchmark into the playbook skill, automating the catalog and playbook skills, the commands and READMEs, and the Barter copies (about 16 steps). The loop also stops by itself when one step fails 3 times.
```

Options:
```text
20 rounds (Recommended)
30 rounds
12 rounds
```

Answer:
```text
20 rounds (Recommended)
```

### Q002
<!-- source: claude:49e39846-c143-4919-b0fc-c8e0dc09b6ee:toolu_017pViuVadF1QTFM1A6SfN7B:0 -->

Question:
```text
The command /design:board leaves the before and after part of a board empty unless someone asks what changed. Should it always write that part when it is empty?
```

Options:
```text
Yes, always (Recommended)
Only say it is empty
No, leave it
```

Answer:
```text
No, leave it
```

### Q003
<!-- source: claude:49e39846-c143-4919-b0fc-c8e0dc09b6ee:toolu_01LFhw6q4Jrk4DaGN8gPLfRh:0 -->

Question:
```text
May I pin the loop again with the corrected check script (check.py)? After the first pin I changed only wording in comments and two messages, and replaced your home folder path with a general one, because Skilled is public and the commit gate refused the old comments. No rule of the 18 checks changed, and an independent reviewer confirmed that.
```

Options:
```text
Yes, pin it again (Recommended)
No, keep the old script
```

Answer:
```text
Yes, pin it again (Recommended)
```

### Q004
<!-- source: claude:bac55450-4852-4d11-90bb-a53be2aa1ed6:toolu_01UXbG3dr5LqWuDSwCP8JtCe:0 -->

Question:
```text
The locked check for the two new commit gates can never pass, because of two mistakes in the check itself. It copies the Git hooks away from the script they need, and its test commit has a message your own commit rules refuse. It also times one commit right after a fresh clone, which measured 6.1 seconds where a normal one takes 3.7. May I repair these three spots and lock the check again? The 5 second limit and all other checks stay the same.
```

Options:
```text
Yes, repair it (Recommended)
No, leave it locked
```

Answer:
```text
Yes, repair it (Recommended)
```

### Q005
<!-- source: claude:bac55450-4852-4d11-90bb-a53be2aa1ed6:toolu_01UXbG3dr5LqWuDSwCP8JtCe:1 -->

Question:
```text
The command /create:benchmark shows an option --benchmark-id in its help. I found no text or script that reads it, so it does nothing today. What should happen with it?
```

Options:
```text
Remove it (Recommended)
Keep it
```

Answer:
```text
Remove it (Recommended)
```

### Q006
<!-- source: claude:bac55450-4852-4d11-90bb-a53be2aa1ed6:toolu_01646Z82pn7JiYHpdZR5Vj5w:0 -->

Question:
```text
May the other 56 playbooks get the same layout as the pilot, mcp-chrome-devtools? You can read the pilot before and after at a private page. The page went from 508 to 129 lines. One generated table lists all 31 scenarios with what each one checks, and the automatic comparison finds no lost number, command, link or rule.
```

Options:
```text
Yes, roll it out (Recommended)
No, change it first
```

Answer:
```text
Yes, roll it out (Recommended)
```

### Q007
<!-- source: claude:bac55450-4852-4d11-90bb-a53be2aa1ed6:toolu_01646Z82pn7JiYHpdZR5Vj5w:1 -->

Question:
```text
The locked check has two more mistakes that came up today. It calls 94 correct links missing, because it never opens playbooks of skills without their own catalog, and it counts some scripts and templates as catalogs because of their names. It also reports an error when a package needs no repair. May I repair these and lock the check again? A second worker reviewed the change and confirmed that a really missing link still fails.
```

Options:
```text
Yes, repair it (Recommended)
No, leave it locked
```

Answer:
```text
Yes, repair it (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
