---
title: "Decision Record: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-unified-local-alignment operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "commands/008-unified-local-alignment"
    last_updated_at: "2026-12-17T12:54:03.135Z"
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
# Decision Record: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Delete both deprecated alias commands, local-skilled-alignment and local-doc-alignment, with their runtime mirrors and references, keeping their asset folders. | Not stated. | None | implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:804dc005-f014-40d1-9c3f-76948b4f591e:toolu_01L3gsTE8s5ixKDDpmKXc8jg:0 -->

Question:
```text
Here is how I read "use that and delete old 2": run the check as `/local-alignment --change`, then delete both deprecated alias commands, `/local-skilled-alignment` and `/local-doc-alignment`. That means each command file in `.skilled/commands/`, its five runtime mirrors and the references to it. The asset folders `assets/local-skilled-alignment/` and `assets/local-doc-alignment/` stay, because `/local-alignment` runs its workflows from them. Is that right?
```

Options:
```text
Yes, both aliases (Recommended)
Only local-doc-alignment
Also move the asset folders
```

Answer:
```text
Yes, both aliases (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
