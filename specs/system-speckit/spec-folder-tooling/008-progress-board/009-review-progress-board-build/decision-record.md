---
title: "Decision Record: Phase 9: review-progress-board-build"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "009-review-progress-board-build operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/009-review-progress-board-build"
    last_updated_at: "2026-12-31T06:51:55.790Z"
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
# Decision Record: Phase 9: review-progress-board-build

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The pinned checks of the generator are repaired and pinned again, test set-up only. | Three of 14 items were verified and nothing more could be recorded without the repair. | None | 578188b3466, ../008-loop-board-build/loop.md |
| Q002 | The generator contract says that todo leaves out open items. | The pinned check says open items are left out and the code already does that. | None | 578188b3466, ../003-generator/scratch/contract.md |
| Q003 | A deep review runs over all progress board work through OpenCode Go and not through Vibe. | Not stated. | None | T002, review/deep-review-config.json |
| Q004 | Only OpenCode runs the DeepSeek rounds. | Not stated. | None | T002, review/deep-review-config.json |
| Q005 | The two extra Mistral 5 Flash runs go through Vibe. | The Mistral API allowance is used up until 1 January, so only Vibe can run them. | None | T002, review/mistral/run-1.md, review/mistral/run-2.md |
| Q006 | The review closes without a last round, so the tool verdict stays FAIL on coverage age. | Not stated. | None | T004, review/review-report.md |
| Q007 | All four small points from the review are repaired. | Not stated. | None | 8f9fab168b9, T003 |
| Q008 | AC-018 gets new words that can be met. | SKILL.md itself points to two more files, so the old words could never be met. | None | 8f9fab168b9, ../007-proof/acceptance-criteria.md |
| Q009 | The three met goals in the pinned goal of phase 008 are ticked. | They are met, and the file may not change without approval. | None | 8f9fab168b9, ../008-loop-board-build/goal.md |
| Q010 | The nine board scripts get the required headers, sections, JSDoc and comment capitals, with no change in behaviour. | The module header is a hard blocker in the checklist, and JSDoc on exported functions is required. | None | ee460f69786 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01GVZ5yUpfe2WWitwtZyQvCD:0 -->

Question:
```text
May I repair the pinned checks of the progress board build and pin them again? Three of 14 items are verified, and nothing more can be recorded without this. The repair only changes the test set-up: a neutral git config, a test loop that is worked in table order, and one press to open a folded group before its link is read.
```

Options:
```text
Yes, repair and pin (Recommended)
No, leave the checks
```

Answer:
```text
Yes, repair and pin (Recommended)
```

### Q002
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01GVZ5yUpfe2WWitwtZyQvCD:1 -->

Question:
```text
May I correct one sentence in the pinned contract of the generator? It says the `todo` command lists every item without a note. The pinned check says open items are left out, and the code does that now.
```

Options:
```text
Correct the contract (Recommended)
List open items too
Change nothing
```

Answer:
```text
Correct the contract (Recommended)
```

### Q003
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_018ArjWvXeoNyajY6hE3Y8WE:0 -->

Question:
```text
Run a deep review loop on all progress board work (the code and docs on main from this build, 5 iterations per reviewer, DeepSeek Flash at max)?
```

Options:
```text
Run it (Recommended)
Step through setup first
No loop
```

Answer:
```text
Run it, opencode go , dont use vibe
```

### Q004
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_018ArjWvXeoNyajY6hE3Y8WE:1 -->

Question:
```text
Which reviewers should run? OpenCode has DeepSeek Flash 1214. Vibe only has the older 1017 build of DeepSeek Flash.
```

Options:
```text
OpenCode and Vibe (Recommended)
Only OpenCode
```

Answer:
```text
Only OpenCode
```

### Q005
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01MHqATuy4p1XgCD3uSbuNki:0 -->

Question:
```text
How should the 2 extra review runs with Mistral 5 Flash at max go? The Mistral API allowance is used up until 1 January, so OpenCode and Pi both refuse it. Only Vibe can run it today, and you said not to use Vibe for the review.
```

Options:
```text
Use Vibe for these 2 (Recommended)
Wait until 1 January
2 DeepSeek runs instead
```

Answer:
```text
Use Vibe for these 2 (Recommended)
```

### Q006
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01JHB9sAjCZacEJKFMNfJQR6:0 -->

Question:
```text
The review found no serious defects: 4 DeepSeek rounds and 2 Mistral runs gave 4 small points. The review tool still says FAIL, only because it wants one more round after all subjects are covered, and I stopped that round for the Mistral runs. Run one last round of about 5 minutes?
```

Options:
```text
Yes, one DeepSeek round (Recommended)
No, close it now
```

Answer:
```text
No, close it now
```

### Q007
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01JHB9sAjCZacEJKFMNfJQR6:1 -->

Question:
```text
Repair the 4 small points from the review? They are: 2 wrong sentences (detached loop instruction, notes.schema.json), old closing text in 7 finished phase files, and phase folders numbered with other than 3 digits that never get the board question.
```

Options:
```text
Repair all 4 (Recommended)
Only the 3 text points
Nothing for now
```

Answer:
```text
Repair all 4 (Recommended)
```

### Q008
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01JHB9sAjCZacEJKFMNfJQR6:2 -->

Question:
```text
Change the wording of the open criterion AC-018? It says a small model opens only SKILL.md, but SKILL.md itself points to two more files, so it can never be met as written.
```

Options:
```text
Yes, change it (Recommended)
No, leave it open
```

Answer:
```text
Yes, change it (Recommended)
```

### Q009
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_01JHB9sAjCZacEJKFMNfJQR6:3 -->

Question:
```text
Tick the three met goals in the locked goal file of phase 008 (008-loop-board-build/goal.md)? They are met, but the file is approved by you, so I may not change it without your yes.
```

Options:
```text
Yes, tick them (Recommended)
No
```

Answer:
```text
Yes, tick them (Recommended)
```

### Q010
<!-- source: claude:9f068a41-c929-43e5-abb4-5edc9afc4f94:toolu_013QqfpcJBAaig5Y99o2CUsc:0 -->

Question:
```text
The board scripts work and pass every automatic sk-code check, but they miss some written rules. Bring them in line? Missing in the 9 script files: the required MODULE header (a hard blocker in the checklist), numbered section dividers, JSDoc on the exported functions (required), and comments that start with a capital. Behaviour stays the same.
```

Options:
```text
Fix what is required (Recommended)
Only the headers
Leave it
```

Answer:
```text
Fix what is required (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
