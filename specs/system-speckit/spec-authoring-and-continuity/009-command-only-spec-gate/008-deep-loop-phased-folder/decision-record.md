---
title: "Decision Record: Phase 8: deep-loop-phased-folder"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-deep-loop-phased-folder operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder"
    last_updated_at: "2026-12-17T19:29:54.796Z"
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
# Decision Record: Phase 8: deep-loop-phased-folder

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Every deep-loop run lives in a child phase of a phase parent, completion scaffolds follow-up phases from the conclusion, and runs can nest in existing parents. | Not stated. | None | REQ-001, REQ-004, REQ-005, REQ-006, `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs` |
| Q002 | The Skilled and Barter v4.2.2.0 release tags stay on their published commits. | Not stated. | None | `implementation-summary.md` |
| Q003 | The /create:goal phase-add for this phase ran in :auto mode. | Not stated. | None | goal.md |
| Q004 | Barter ai-speckit is re-pinned to the new Skilled head and pushed through the one-time ruleset disable, push and re-enable. | Not stated. | None | implementation-summary.md |
| Q005 | The native mobbin MCP entry is removed from ~/.claude.json so mobbin loads through Code Mode only. | Not stated. | None | 0ec588bd526 |
| Q006 | Barter ai-speckit is re-pinned to Skilled a3fe0e010b8. | Not stated. | None | implementation-summary.md |
| Q007 | Barter's release-update base is recorded at the a3fe0e010b8 pin. | Not stated. | None | implementation-summary.md |
| Q008 | The mobbin Code Mode manual in .utcp_config.json is turned on before the native entry is removed. | Not stated. Evidence: choice, option not_applicable, overlap high, imperative no, shift no. | None | 0ec588bd526 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:680be1bb-9eb9-4964-b53e-3cd9fe9a8f4a:toolu_01HBTZabjTjhwdziEATo8bMb:1 -->

Question:
```text
What should 'multi-phased spec' mean when /deep:research, /deep:review or /deep:loop starts?
```

Options:
```text
Phase parent + run child (Recommended)
Phase parent required, run at parent
Refuse only, no auto-create
```

Answer:
```text
Phase parent run child also make sure it creates new phases once done for implementation or whateber conclusion comes out of it but do support nesting it in existing parents
```

### Q002
<!-- source: claude:680be1bb-9eb9-4964-b53e-3cd9fe9a8f4a:toolu_01HBTZabjTjhwdziEATo8bMb:2 -->

Question:
```text
Should the two v4.2.2.0 release tags (Skilled and Barter) move to the newer heads (fd046819e7e and 4380ee4c44b) that carry the drift-guard fixes?
```

Options:
```text
Leave tags as they are (Recommended)
Move both tags
```

Answer:
```text
Leave tags as they are (Recommended)
```

### Q003
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_0155mVUGyUan31i8TjBYBzee:0 -->

Question:
```text
The 008 child has no goal.md yet and the 009 parent's goal binding table has no 008 row. /create:goal 009-command-only-spec-gate phase-add was given no mode suffix, so it has to ask. Which mode should it run in?
```

Options:
```text
:auto (Recommended)
:confirm
```

Answer:
```text
:auto (Recommended)
```

### Q004
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_0155mVUGyUan31i8TjBYBzee:2 -->

Question:
```text
After Skilled is pushed, should I re-pin barter/ai-speckit to the new head with /doctor:overlay repin, rebase any blocked overlay, regenerate its trigger index, run its checks, then commit and push Barter main through the one-time ruleset 12215787 disable, push and re-enable? Rollback is a revert commit plus repin to fd046819e7e.
```

Options:
```text
Re-pin and push (Recommended)
Re-pin, no push
Skip Barter
```

Answer:
```text
Re-pin and push (Recommended)
```

### Q005
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_0155mVUGyUan31i8TjBYBzee:3 -->

Question:
```text
A startup hook found the mobbin MCP server registered natively in ~/.claude.json, where it loads all its tool schemas into every session, and a Code Mode manual named mobbin already covers it. Move mobbin to Code Mode only by removing the native entry?
```

Options:
```text
Keep native for now (Recommended)
Remove native entry
Decline for good
```

Answer:
```text
Remove native entry
```

### Q006
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_01DYQaNgkfz1QBUWQmo1mnMq:0 -->

Question:
```text
Re-pin barter/ai-speckit to Skilled a3fe0e010b8 now? The staged run passed (RESULT: STAGED, 397 of 397 checks ok, nothing blocked, no upstream change lost). It copies 657 paths and deletes none. The live run backs up every touched path to overlays/repin-runs/ first, so a failure can be rolled back.
```

Options:
```text
yes
no
```

Answer:
```text
yes
```

### Q007
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:toolu_01B8G8eUmuxksj2SFTJ6Y7cs:0 -->

Question:
```text
Record Barter's release-update base at the new pin? The dry run of record-base --pin a3fe0e010b86d74a56616e74df6c6b487b504a02 would rewrite the gitignored .skilled/skills/.state/doctor-update/base.json in barter/ai-speckit. It would move the same 78 units (skills, commands, hooks, root and others) from fd046819e7e to a3fe0e010b8. verified is false because a pin skips the nearest-release check. Without it, /doctor:update would still read the tree as based on the old pin.
```

Options:
```text
yes
no
```

Answer:
```text
yes
```

### Q008
<!-- source: claude:bb9bff4c-9638-40c4-99c7-903017da2bf5:chat:c8a82937-65fc-41b1-9fc6-c1aa6b5c57e7:ffd4ce90-8291-8d4b-ab35-9ad368424a03 -->

Question:
```text
Your one open decision is still mobbin. Its Code Mode setup in `.utcp_config.json` is switched off, so removing the native mobbin entry from `~/.claude.json` now would leave you with no mobbin tools. Either turn the Code Mode setup on and then remove the native entry, or keep the native entry.
```

Options: none

Answer:
```text
Mobbinensble manusl yes
```

<!-- /ANCHOR:operator-answers-verbatim -->
