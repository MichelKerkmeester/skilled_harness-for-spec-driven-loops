---
title: "Implementation Summary"
description: "A cloud bot opens one vendor task per start, and a long ClickUp poll no longer blocks the listener."
trigger_phrases:
  - "cloud run and poll repairs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/011-cloud-run-and-poll-repairs"
    last_updated_at: "2026-12-23T11:06:05Z"
    last_updated_by: "generate-context"
    recent_action: "Merged to main and read CI, all runs passed"
    next_safe_action: "Review a live cloud run when paid runs are allowed"
    packet_purpose: "Purpose: One start of a cloud bot opens one vendor task, and a long ClickUp poll leaves the listener free to answer webhooks."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts"
    session_dedup:
      fingerprint: "sha256:afb5c0c632a594b2102068d15ab3995a5eb4c50868547053c86f7d1b12efdeb5"
      session_id: "scaffold-011-cloud-run-and-poll-repairs"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4490218f-932e-4bdc-9cf9-8bbdc99b4b6e"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/811-cloud-run-and-poll-repairs"
      savedAt: "2026-12-23T11:06:05Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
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
| **Spec Folder** | 011-cloud-run-and-poll-repairs |
| **Completed** | 2026-12-23 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

One start of a cloud bot now opens one vendor task. A finished Codex task no longer triggers local checks, continuations or chain steps, and a queued start with an unknown end waits for you in quarantine. A long ClickUp poll lets webhooks through between two entries.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/runner.ts` | Modified | One skip rule for all clean delegated runs, plus the unknown-start flag |
| `runtime/lib/request-drain.ts` | Modified | Quarantine as `started-unknown` |
| `runtime/lib/event-intake.ts` | Modified | Async reconcile that yields |
| `.github/workflows/bots-runtime.yml` | Modified | Runs the amend and rebase harness |
| `ci-router-vocabulary-reach.cjs` | Modified | Sets the exit code and lets the report drain |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each fix started with a test that failed on the old code. The affected suites, the type check and the shell harness ran after the change.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Skip the checks instead of refusing the settings together | A bot keeps working without an edit, and its `until_check` still documents the goal |
| Keep the reason `handed-off` for a finished task | Readers and chains already know it, and the record still says `finished` as the vendor state |
| Work in a separate worktree | The operator answered "A) Create a git worktree (Recommended)" on 2026-12-23 |
| Hold the fixes in this packet | The operator answered "B) specs/system-skilled-bots/011-cloud-run-and-poll-repairs (Recommended)" |
| Repair the report script here too | The operator answered "Yes, repair it (Recommended)" for `ci-router-vocabulary-reach.cjs` |
| Yield before every entry instead of every group | One entry takes about 13 ms, so the listener never waits longer than that for this pass |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Whole bots suite, three parts | 6,034 passed, 10 skipped, exit 0 each |
| Seven affected bots suites | 245 passed |
| Type check | exit 0 |
| `post-rewrite-leg.test.sh` | 38 passed, 0 failed |
| Report suite | 4 passed, and the new test fails without the fix |
| Affected suites after the merge with main | 312 passed, 1 skipped, exit 0 |
| CI on main, commit `b93a135c96e` | 20 of 20 runs passed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live cloud run.** The vendor states come from stand-in programs. Paid runs wait for the operator.
2. **A pass is not faster.** It takes as long as before and only shares the process.
<!-- /ANCHOR:limitations -->

---


