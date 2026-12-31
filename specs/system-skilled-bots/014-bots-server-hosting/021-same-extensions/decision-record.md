---
title: "Decision Record: Phase 21: same-extensions"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "021-same-extensions operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/021-same-extensions"
    last_updated_at: "2026-12-31T12:05:54.032Z"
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
# Decision Record: Phase 21: same-extensions

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The operator asked for a place inside Skilled, and later replies settled it as the .skilled/.bots folder. | Not stated. | None | goal.md, commit 12b0434de1e |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:b59283d8-4704-44e6-85a0-779597c47371:toolu_016rrQQRXkgceVqTUZYQ9nTY:0 -->

Question:
```text
Where should the two cloud files (setup script and throwaway list) live? Both options clear them out of the repo root. The difference: the skilled bots skill is copied whole into other projects such as Barter, and these two files describe what the Skilled repo itself needs. I would record the work in specs/system-skilled-bots/014-bots-server-hosting/021-same-extensions, which built them.
```

Options:
```text
bots/cloud/ (Recommended)
Inside the skilled bots skill
```

Answer:
```text
can /bots be placed inside the skilled bots skill folder?
```

<!-- /ANCHOR:operator-answers-verbatim -->
