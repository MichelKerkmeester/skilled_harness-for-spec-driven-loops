---
title: "Implementation Summary: Phase 12: bots-ask-each-other"
description: "The spec for one bounded peer question between allowlisted bots is written and nothing is built yet. The asking bot uses a marker line and the runner parks the asking run on its own ask item before it queues one normal asked run."
trigger_phrases:
  - "bots ask each other implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "phase-012-spec"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-bots-ask-each-other"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 012-bots-ask-each-other |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. The spec waits for its turn. The planned build adds one bounded peer question between allowlisted bots through a marker line and the existing needs-you and request paths. The authored documents are `specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/spec.md`, `plan.md`, `tasks.md` and `acceptance-criteria.md`.

### Phase 12: bots-ask-each-other

This phase is not started. The five files in this folder hold the specification, plan, tasks and acceptance criteria for a later build.

### What Changed Against the Earlier Phase

The earlier conversation phase left peer hand-off out for chat routing at `specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:111`, and that exclusion stays. This phase drops the earlier `bots ask` verb and the child write door, drops the `peer_ask` key in `BOT.md`, routes the question through the `[ASK-BOT]` marker line and the normal queue, makes the ask its own item kind that is never an approval and adds the sandbox to the weaker rights rule.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None | None | Nothing is built yet |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. The spec waits for its turn.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Marker line and no child write door | A nested run inside the sandbox of the first bot would need its network, login and state folder, hold a lease and switch off two guards. The marker path reuses the existing park and resume flow |
| One question per job of the asking bot, resumed runs included, through the normal queue | Keeps the first build small and keeps state out of any server |
| `peerAsk.allow` in `bots/config.json` alone | The config approval covers the list through `configDigest` at `approval.ts:137-139`. No `BOT.md` key is needed |
| Weaker rights plus stricter sandbox | A peer answer must not borrow a stronger approval, secret, folder, network, browser or sandbox right |
| Ask item is its own kind, never an approval | The answer enters the resumed prompt escaped in a labelled data block with the approves-nothing sentence and cannot fill an approved action line |
| Refused marker ends the run with a named reason | The runner already fails an invalid decision block at `runner.ts:3704-3707`, and final-answer parsing has no go-on-once path |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Build and test | Not started |
| Packet validation | Draft spec written. No build to verify. `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other --strict` prints RESULT: PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No behaviour is built yet.** The spec waits for its turn. No question is open for the operator.
<!-- /ANCHOR:limitations -->

---
