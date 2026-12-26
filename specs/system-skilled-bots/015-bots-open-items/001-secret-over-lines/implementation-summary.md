---
title: "Implementation Summary: Secret over several lines"
description: "The state of the phase secret over lines: built and landed with the whole suite boxes open."
trigger_phrases:
  - "secret over lines implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/001-secret-over-lines"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the built parts with evidence"
    next_safe_action: "Run the whole suite once on macOS and once on Linux in the batch at the end"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-secret-over-lines"
      parent_session_id: null
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-secret-over-lines |
| **Completed** | 2026-12-26, whole suite boxes open |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The shared check now reads joined lines against stored values only. A stored value broken over lines is refused in the shared check and in an answer and in a conversation. The factory join moved to the shared matcher so one version serves both callers. Prefix patterns still read the original text only.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts` | Holds the shared `joinLines` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | The joined reading in `findSecretLiteral` after the prefix loop |
| `.skilled/skills/system-skilled-bots/runtime/factory/outgoing-text.ts` | Uses the shared check with no local join copy |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Names `joinLines` in the matcher row |
| `.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts` | The broken value case and the false alarm case |
| `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts` | One refusal case for an answer |
| `.skilled/skills/system-skilled-bots/runtime/tests/conversation.vitest.ts` | One refusal case for a conversation |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker wrote the failing cases first and moved the join and ran the secret suites. A second worker reviewed the tree and reran the suites and probed the corners. The review ended with p0=0 and p1=0. This closing pass read the landed code and ticked only the proven boxes.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Joined lines match stored values only | Harmless lines can join into a token shape by accident |
| Short joined values stay out | The plain pass already needs the minimum length for encoded forms |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Failing cases on the old code | Each required case failed by assertion on the code before the change |
| `dispatch.vitest.ts` and `answer.vitest.ts` and `conversation.vitest.ts` | 229 passed in the review rerun |
| `factory-outgoing-text.vitest.ts` | 44 passed with no case changed |
| `secret-matcher.vitest.ts` and `skill-proposal.vitest.ts` and `delivery.vitest.ts` | 21 passed with 1 skipped and 69 passed in the review rerun |
| Type check in the bots runtime | Exit 0 in the worker report and the review |
| Second review | `COUNTS p0=0 p1=0` |
| Whole suite on macOS and Linux | Open. The box stays open for the batch run at the end |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole suite boxes stay open.** No run on macOS and Linux has proved this phase at packet level.
2. **Visible character breaks still slip through.** The review names a break at a space or tab and a JSON escape form and a diff marker form as residual gaps outside the requirements of this phase.
3. **Joined pass cost.** The review measures about 28 ms per call at 200 vault values over 31k of text with no breakage seen.
<!-- /ANCHOR:limitations -->

---
