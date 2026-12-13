---
title: "Decision Record: Phase 18: auto-record-bound-packet"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "018-auto-record-bound-packet operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet"
    last_updated_at: "2026-12-13T07:53:54.303Z"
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
# Decision Record: Phase 18: auto-record-bound-packet

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Remove the three misfiled rows Q005 to Q007 from the deep-loop 008 decision record | They were this session's answers, filed in another session's packet by the Stop hook's tail check | None | T002 |
| Q002 | Trace the misfiling to its cause in the code now | The cause was still a guess, and every later Stop could misfile answers again | None | T001 |
| Q003 | Auto-record queued answers only when the transcript's one named folder is the packet the spec gate bound the session to | The tail shows where a session ended, not what each answer was about, and the gate's binding is the session's own record of where its work lives | None | REQ-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_01K4N9U2dB2mUJVsVTmtCFBz:0 -->

Question:
```text
The hook filed three of this session's answers ("Delete it", "Sync and push", "Back up, replace, push") as rows Q005 to Q007 in the deep-loop packet's 008 decision-record.md, which is another session's packet. These are uncommitted changes. What should happen to those rows?
```

Options:
```text
Remove from 008 (Recommended)
Move to 002
Leave them
```

Answer:
```text
Remove from 008 (Recommended)
```

### Q002
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_01K4N9U2dB2mUJVsVTmtCFBz:1 -->

Question:
```text
The decision capture likely filed this session's answers in whichever packet had a file touched most recently (008, during the sync). That cause is my guess and not yet confirmed in the code. Should I look into it now?
```

Options:
```text
Look into it now (Recommended)
Not now
```

Answer:
```text
Look into it now (Recommended)
```

### Q003
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_01A62bXRnE6YZ7PQskku3LE1:0 -->

Question:
```text
Claude's Stop hook files queued answers under whichever single spec folder the last 50 KiB of the transcript names, and never checks the session's bound packet. That is why three answers landed in the deep-loop 008 packet. How should this be fixed?
```

Options:
```text
Require a match (Recommended)
Stamp at capture
Leave it
```

Answer:
```text
Require a match (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
