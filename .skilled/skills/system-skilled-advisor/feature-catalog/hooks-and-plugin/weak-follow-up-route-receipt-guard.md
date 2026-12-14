---
title: "Weak Follow-Up Route-Receipt Guard"
description: "Suppresses a confidence-floored route on a weak follow-up when it conflicts with a current session route receipt."
trigger_phrases:
  - "Weak Follow-Up Route-Receipt Guard"
  - "weak follow-up route receipt"
  - "session route receipt"
  - "confidence-floored follow-up"
version: 1.0.4.0
---

# Weak Follow-Up Route-Receipt Guard

## 1. OVERVIEW

The shared prompt handler holds back a confidence-floored route when a weak follow-up points to a different skill than the session's current route receipt. Claude runs the handler directly. The Vibe and Pi adapters run each turn through its compiled copy, so the guard reads the same receipt store on every runtime that passes a session id.

---

## 2. HOW IT WORKS

When receipt tracking is enabled and the session clock is available, the handler records a receipt for a brief with a recommendation not marked confidence-floored and a non-degraded result. The receipt stores the routed skill and the session lifecycle clock. It also stores the transcript size.

On a later turn, the handler suppresses a recommendation only when it is a floored work-intent route to a different skill and the prompt points back to earlier work. The saved receipt must still match the session clock, and a transcript smaller than the recorded size leaves the turn to deliver normally. A missing receipt or storage error also leaves the turn to deliver.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/lib/route-receipt.ts` | Shared | Stores session route receipts and decides when a weak follow-up is suppressed. |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Handler | The shared prompt handler. Checks follow-ups against receipts and prepares eligible receipt writes. |
| `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` | Adapter | Runs Vibe turns through the handler with its receipts held until the brief is delivered. |
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Adapter | Runs Pi turns through the handler. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Automated test | Guard decisions, lifecycle changes, transcript shrink and receipt storage. |

---

## 4. SOURCE METADATA

- Group: Hooks and plugin
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `hooks-and-plugin/weak-follow-up-route-receipt-guard.md`

Related references:

- [claude-hook.md](./claude-hook.md).
- [pi-prompt-advisor.md](./pi-prompt-advisor.md).
