---
title: "Implementation Summary: Phase 8: one-command-demo"
description: "Nothing is built yet. This packet holds the reviewed plan for a one-command demo that uses the operator's own logged-in AI tool, a temporary state root and one outbox file, and it waits for its turn in the build order."
trigger_phrases:
  - "one command demo implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-008-one-command-demo"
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
| **Spec Folder** | 008-one-command-demo |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. The packet holds the specification, plan, tasks and acceptance criteria for the demo phase and waits for its turn in the build order.

### Phase 8: one-command-demo

The planned command is `bots demo`. It will create one temporary world, use the operator's logged-in AI tool after a stated plan use and a typed yes, try installed AI tools in the runtime order and stop at the first that answers or use `--executor <kind>`, write every channel delivery to one outbox file and record the outbox path in each delivery entry so `bots ui` needs no app change. It removes only its own folder when it ends. A folder left by a kill is accepted, its path is printed at start and the next `bots demo` names old demo folders and deletes none.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None yet | Not started | The build phase changes the files listed in `spec.md` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. No code was written and no test was run for this phase. The packet was only specified and validated as a Draft.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Use the operator's own logged-in AI tool after a typed yes | The operator refused a pretend model, and the demo must show a real run |
| Try installed AI tools in the runtime order and stop at the first answer, with `--executor <kind>` to pick one | One short check reaches the first tool that works, and an option can skip the other probes |
| Every program in the program list carries its official install page, held by a test | The operator then sees where to get every missing program without a separate question |
| Keep all demo state in one guarded temporary folder | Ending the demo then removes only its own folder and never touches the real state root |
| Print the demo path at start and let the next `bots demo` name old folders and delete none | A killed run can leave a folder, and a later run must never remove an unrelated path |
| Pass an outbox sender for every channel through the existing delivery module and record its path in each delivery entry | Every channel notice lands in one file, `bots ui` reads the existing delivery entry and the app stays unchanged |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Strict packet validation | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo --strict` prints `RESULT: PASSED` for this Draft packet |
| Backend typecheck and tests | NOT RUN: nothing built yet. The planned command is `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` |
| Manual demo scenario under the next free BOT number | NOT RUN: nothing built yet. The planned artifact is `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/one-command-demo.md` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not built** The phase is a Draft spec and waits for its turn. No command or test from this packet exists yet.
<!-- /ANCHOR:limitations -->

---
