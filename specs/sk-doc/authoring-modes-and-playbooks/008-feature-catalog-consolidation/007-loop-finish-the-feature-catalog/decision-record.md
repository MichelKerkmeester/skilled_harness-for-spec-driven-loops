---
title: "Decision Record: Phase 7: loop-finish-the-feature-catalog"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "007-loop-finish-the-feature-catalog operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/007-loop-finish-the-feature-catalog"
    last_updated_at: "2026-12-31T16:04:23.316Z"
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
# Decision Record: Phase 7: loop-finish-the-feature-catalog

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The converted ClickUp pilot is approved, so the other 29 Skilled catalogs may be converted the same way. | Not stated. | None | 002-converter-and-clickup-pilot |
| Q002 | The loop contract gets one baseline skip line for the approval step. | The first measurement of the approval step ran after the recorded answer, so the loop refused to mark the step as done. | None | loop.md |
| Q003 | The loop contract gets one baseline skip line for the merge-mode step. | The first measurement ran after the merge was built. | None | loop.md |
| Q004 | The HolyArrs rules name two standards for a new skill, no longer three. | The separate catalog skill is gone. | None | 008-other-systems |
| Q005 | `approved-designs/` joins the list of own folders in the HolyArrs rules. | The HolyArrs session did this itself in commit db2aed065. | None | 008-other-systems |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:0d06f58b-0242-4244-b7af-cecb370ca49c:toolu_01KfGF2bT3szqiYhmzuL5WiA:0 -->

Question:
```text
Do you approve the converted ClickUp pilot, so the other 29 Skilled catalogs can be converted the same way?

Result: the ClickUp feature catalog went from 118 files to 16. It moved from its own folder into the skill's references folder. No text line, trigger phrase or link was lost, and all links work.

Example: dry-run.md used to be a separate file. It is now the heading "Dry-run preview" in feature-catalog-cupt-task-completion.md, next to the 3 other completion features:

## Dry-run preview
cupt done <id> --dry-run — show resolved status without writing.
### How It Works
### Implementation (table)
### Validation And Tests (table)
### Related: Mark complete, Complete with note

Trade-off: opening one feature now loads its whole group, at most 40 KB per file. Nothing has been pushed yet.
```

Options:
```text
Approve (Recommended)
Change the layout first
Stop here
```

Answer:
```text
Approve (Recommended)
```

### Q002
<!-- source: claude:0d06f58b-0242-4244-b7af-cecb370ca49c:toolu_01YFshm24uMMLhGxtiRGPEdT:0 -->

Question:
```text
May I add one line to the pinned loop contract (loop.md), so the loop accepts the approval you just gave?

The loop measures each step before and after the work. I started the approval step in the wrong order, so its "before" measurement ran after your answer and already passed. The loop now refuses to mark the step as done, and the five batches wait on it.

The line: baseline: skip approval because Michel's recorded answer is the evidence, and the first measurement ran after that answer.

Nothing else in the contract changes. The check that reads your answer still has to pass, and all other steps keep their before and after measurement.
```

Options:
```text
Yes, add the line (Recommended)
No, leave the contract
```

Answer:
```text
Yes, add the line (Recommended)
```

Question (2026-12-31, on the pinned check of step benchmark-move):
```text
May I change one rule in the pinned loop check (check.py, step benchmark-move)? Two of the files are code, not reports: sk-prompt's route_contract.py and sk-code's render-report.test.cjs. Each finds other files by counting folders upward, so after the move each needs one path line changed or it stops working.
```

Answer:
```text
Allow the two files (Recommended)
```

### Q003 to Q005, 2027-01-01
<!-- source: claude:217d7861-bf6e-4c5f-bd53-66f3ae763008 -->

- "May I add one line to the pinned loop contract (loop.md), so the loop accepts the finished merge of the catalog skill into sk-create-skill?" Answer: "Yes, add the line (Recommended)". Other option: "No, leave the contract".
- "May the HolyArrs rules (fork/AGENTS.md, CLAUDE.md and AGENTS.override.md) name two standards for a new skill where they name three now?" Answer: "Yes, change it (Recommended)". Other option: "No, keep the old text".
- "May I add `approved-designs/` to the list of our own folders in the HolyArrs rules (fork/AGENTS.md and CLAUDE.md)?" Answer: "Yes, add it (Recommended)". Other option: "No, leave it out".

### Q006 to Q008, 2027-01-01, later session
<!-- source: claude:bda4ddbb-35a3-449d-856a-fc622f2f3ae1 -->

- "May the loop check (check.py) keep two small exceptions?" They are six fixed wordings in the Transcriber catalogs and the generated Moneybird token count. Answer: "Keep both (Recommended)". Other options: "Remove both", "Keep only the wordings".
- "May I add one line to the loop contract (loop.md) that skips the stored baseline for the step other-tools?" Answer: "Add the line (Recommended)". Other option: "Do not add it".
- "Shall I make the file names in the feature catalog folders consistent?" Answer, typed: "features | subject file? features--{subject}". Options shown: "Always features.md (Recommended)", "Always subject names", "Leave it as it is". It is work after this loop.

<!-- /ANCHOR:operator-answers-verbatim -->
