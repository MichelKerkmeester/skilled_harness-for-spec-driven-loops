---
title: "Decision Record: Phase 13: review-redesign-build"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "013-review-redesign-build operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build"
    last_updated_at: "2026-12-19T10:00:51.281Z"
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
# Decision Record: Phase 13: review-redesign-build

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Show the mockup artifact again before choosing how to build mockup 3's preview. | Not stated. | None | spec.md scope |
| Q002 | Have Astra 6.3 medium compare mockup 3 with the current screen before the scope is chosen. | Not stated. | None | scratch/astra-mockup3-report.md |
| Q003 | Build mockup 3 with the page as the preview: an outcome block while the panel holds the keys, no separate preview view and no width tiers. | Not stated. | None | REQ-014, T020, T021, spec.md out of scope |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:2ae421d2-583e-4630-8b44-5c6cdbc57b81oolu_01XvGiHcYdUD8L5GUs3WfQEn:0 -->

Question:
```text
Mockup 3 (bots panel triage + preview) is marked Build, but in the TUI today ↑↓ in the bots panel already shows the selected bot on the page, so the page is the preview. How should the redesign build mockup 3's preview?
```

Options:
```text
Page as preview (Recommended)
Dedicated preview pane
Preview + responsive tiers
```

Answer:
```text
show mockup artifact first again
```

### Q002
<!-- source: claude:2ae421d2-583e-4630-8b44-5c6cdbc57b81oolu_01NZSt7oA1uawfcvk6C9UgEN:0 -->

Question:
```text
With mockup 3 open (bots panel triage + preview): today ↑↓ in the bots panel already shows the selected bot on the page. How should the redesign build mockup 3's preview?
```

Options:
```text
Page as preview (Recommended)
Dedicated preview pane
Preview + responsive tiers
```

Answer:
```text
ask astra 6.3 medium to revisit and look at mockup vs current reality
```

### Q003
<!-- source: claude:2ae421d2-583e-4630-8b44-5c6cdbc57b81oolu_01E1dSocm6hnGqQADRFWpsw5:0 -->

Question:
```text
Astra 6.3 (medium, read-only) compared mockup 3 with the code and recommends A. The page already previews the selected bot (↑↓ shows it), schedule and next run are already on the page, and `a` already drafts a question about a failed run. Missing pieces: an outcome block above the timeline, rows that repeat their group word, and the width tiers. The one cost of A is that browsing with ↑↓ still opens a tab per bot. Which do you want?
```

Options:
```text
A: page as preview (Recommended)
B: dedicated preview
C: B + width tiers
```

Answer:
```text
A: page as preview (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
