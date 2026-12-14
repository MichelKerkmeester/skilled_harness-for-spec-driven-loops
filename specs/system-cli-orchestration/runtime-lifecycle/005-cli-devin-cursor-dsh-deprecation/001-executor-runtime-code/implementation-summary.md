---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "executor runtime code implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code"
    last_updated_at: "2026-12-13T20:58:54Z"
    last_updated_by: "generate-context"
    recent_action: "Verified deep-loop-executors and reviewed bots and hooks work"
    next_safe_action: "Run gate receipts, then record the three code items"
    packet_purpose: "Purpose: Remove the three kinds from every executor table, dispatch rule and document, so the six remaining kinds carry the whole dispatch path and nothing scores, audits or documents an executor the operator never runs."
    blockers: []
    key_files:
      - "loop.md"
      - "goal.md"
      - "decision-record.md"
      - "scripts/residue-check.cjs"
      - "scripts/gate-receipt.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-executor-runtime-code"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4"
      workspace: "/Users/michelkerkmeester/worktrees/public/747-deprecate-devin-cursor-dsh"
      savedAt: "2026-12-13T20:58:54Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 40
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
| **Spec Folder** | 001-executor-runtime-code |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Pending. The phase has not run. When it does, no executor table, dispatch rule, adapter suite, bots rule or catalog page will name cli-devin, cli-cursor or cli-deepseek-harness.

### Phase 1: executor-runtime-code

The kind list drops from nine names to six, and each of the three removed names takes its per-kind config, audit row, dispatch branch, stress suite, scan shim, model allowlist and catalog page with it. A config that names a removed kind is refused as an unknown kind rather than falling back to `native`, so a dispatch never runs an executor the operator retired.

The bots keep their own polling cursor, which is a resume value and not an executor. The advisor keeps its delegation scorer for the six remaining kinds, and the cli-dispatch preflight rules keep one rule set per remaining kind.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/{lib/deep-loop,scripts,tests,feature-catalog}/**` | Modify/Delete | Pending. Removes the three kinds from the registry, the dispatch path, the suites and the catalogs |
| `.skilled/commands/deep/assets/*.yaml`, `*-presentation.txt`, `research.md`, `review.md` | Modify | Pending. Removes the three single-executor branches, allowlists and dry-run prose |
| `.skilled/skills/system-skilled-bots/{runtime,assets,USER-GUIDE.md}/**` | Modify | Pending. Removes the three from the sandbox, stall and cost rules and the docs |
| `.skilled/skills/system-skilled-advisor/**` | Delete/Modify | Pending. Removes the dsh hook adapter and the three from the delegation scorer |
| `.skilled/hooks/cli-dispatch/**` | Delete/Modify | Pending. Removes three adapter folders, the audit rows and the preflight rules |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Pending. The commands that will prove it are the `deep-loop` and `bots-advisor-dispatch` residue checks and the four suite gates named in `tasks.md`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Pending | The phase has not run. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Pending | The phase has not run. `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/suite-gate.cjs deep-loop` must print `new_failures=0` before this row reads PASS. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pending.** The phase has not run, so no limitation is known yet.
<!-- /ANCHOR:limitations -->

---
