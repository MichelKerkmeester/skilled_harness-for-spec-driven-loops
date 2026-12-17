---
title: "Decision Record: Phase 3: quota-pool-registry-and-account-switch"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "003-quota-pool-registry-and-account-switch operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/003-quota-pool-registry-and-account-switch"
    last_updated_at: "2026-12-17T10:05:53.912Z"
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
# Decision Record: Phase 3: quota-pool-registry-and-account-switch

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Both OpenCode Go accounts live as data-home pools, the older account in go-a and the newer one in go-b, and the OPENCODE_API_KEY env key is not used by the pools. | Not stated. The email in the question is redacted because this repository is public. | None | T014 |
| Q002 | Pools cover opencode-go/deepseek-v4.1-flash and opencode-go/muse-ember-1.1; no 1214 variant exists in the model list, so the free-text addition was read as those same two models. | Not stated. | None | T014 |
| Q003 | The runner auto-loads a default pools file when a run's config names no quotaPools. | Not stated. | None | REQ-006 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:3b0a64dc-bc52-4df0-bb90-9a35799bc320:toolu_01GAvigd4epycP8yGd6P26VT:0 -->

Question:
```text
Your two OpenCode OAuth logins are separate accounts: the older one is [email redacted] and today's is the Barter account. Each quota pool needs exactly one account in its own data home. How should I set the pools up? Every option copies OAuth tokens into new 0600 files under ~/.local/share/opencode-pools/. You can undo that by deleting those folders.
```

Options:
```text
Both as data homes (Recommended)
Env key + go-b home
You log in yourself
```

Answer:
```text
Both as data homes (Recommended)
```

### Q002
<!-- source: claude:3b0a64dc-bc52-4df0-bb90-9a35799bc320:toolu_01GAvigd4epycP8yGd6P26VT:1 -->

Question:
```text
A pool covers one model, so each model you want covered gets its own go-a/go-b pair. Which OpenCode Go models should get pools?
```

Options:
```text
deepseek-v4.1-flash (Recommended)
muse-ember-1.1
deepseek-v4.1
```

Answer:
```text
deepseek-v4.1-flash (Recommended), muse-ember-1.1, deepseek 41 flash 1214 and muse ember 1-1
```

### Q003
<!-- source: claude:3b0a64dc-bc52-4df0-bb90-9a35799bc320:toolu_01GAvigd4epycP8yGd6P26VT:2 -->

Question:
```text
No persistent fan-out config exists, because each /deep run writes its own. Where should the quotaPools block live?
```

Options:
```text
Reusable file (Recommended)
Auto-load default
```

Answer:
```text
Auto-load default
```

<!-- /ANCHOR:operator-answers-verbatim -->
