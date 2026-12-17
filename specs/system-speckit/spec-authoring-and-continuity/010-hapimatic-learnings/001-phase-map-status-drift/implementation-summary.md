---
title: "Implementation Summary"
description: "A validator rule now flags phase map rows whose status disagrees with the child's own spec.md, and /speckit:complete repairs the parent map at closeout."
trigger_phrases:
  - "phase map status drift implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift"
    last_updated_at: "2026-12-17T08:03:54Z"
    last_updated_by: "generate-context"
    recent_action: "Closed phase 001: review fixes landed, 24 tests pass, strict validate PASSED"
    next_safe_action: "Commit and push the phase 001 build, then plan phase 002"
    packet_purpose: "Purpose: A validator rule reports phase-map rows that disagree with the child's own status, and `/speckit:complete` repairs the map at the moment a child is marked complete, so no map is corrected by hand again."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh"
      - ".skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts"
      - ".skilled/commands/speckit/assets/speckit-complete.yaml"
    session_dedup:
      fingerprint: "sha256:92f074509199024a6d14e9419756740069e7fdf71f02a2d6993c6498fe3b60e2"
      session_id: "scaffold-001-phase-map-status-drift"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "6384882a-c9d5-412e-8d9f-08870c8cb23f"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T08:03:54Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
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
| **Spec Folder** | 001-phase-map-status-drift |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`validate.sh` now warns when a phase parent's map gives a child a status that the child's own `spec.md` contradicts, and it warns when the map cannot be fully read instead of calling it clean. `/speckit:complete` repairs the parent map in the same closeout that marks a phase child complete, so nobody edits a map row by hand.

### Phase 1: phase-map-status-drift

The rule asks the existing phase-map sync for its dry-run list and keeps only the rows whose map cell and child status fall in different status buckets, so `Done` against `Complete` is agreement and a scaffolded summary date never counts. It warns by default. With `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true`, a `--strict` run fails; with `=false` drift is an advisory pass. A stale or broken sync build warns with the rebuild command.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` | Created | The rule |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Modified | Registers `PHASE_MAP_STATUS_DRIFT`, 44 rules |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs` | Modified | Scoped freshness entry for the sync build |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/phase-map-status-drift.vitest.ts` | Created | 13 cases |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/` | Created | Drifted and clean fixture parents |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Modified | Step 12 runs the sync in write mode on a phase child's parent |
| `.skilled/commands/speckit/complete.md` | Modified | Names that closeout step |
| `.skilled/skills/system-spec-kit/README.md` | Modified | 43-rule claims become 44 |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/README.md` | Modified | Names the sync's two new callers |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The rule, registry row, dist entry and fixtures came first, checked by hand on both fixtures. The suite, the closeout call and the docs followed, then the whole-tree census. A DeepSeek Flash review through cli-mistral-vibe returned FAIL on one P1: a map the sync could not fully read passed as clean. That fix, four P2 fixes and three new suite cases landed before the final runs. Evidence is the diff against base `087a2cbcd33`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Delegate the comparison to the sync's dry run | The rule and the closeout repair then agree on which rows differ by construction |
| Compare status buckets, not words | The raw sync list over-reports scaffolded summaries and synonyms |
| Warn by default | 89 of 312 real parents carry bucket drift today; enforcing would turn `--strict` red across the tree |
| Warn on an unreadable map | Rows the sync skipped are unverified, and a clean pass would hide them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `tests/phase-map-status-drift.vitest.ts` | PASS, 13 of 13 |
| With `validator-registry-doc-count` and `sync-phase-map-status` suites | PASS, 3 files, 24 tests |
| Drifted fixture, switch unset / enforced under `--strict` | `warn` / `error` |
| Clean fixture, enforced under `--strict` | `pass` |
| Switch `false` / `maybe` | ADVISORY pass / warning naming `maybe` |
| Fixture digest across a `--strict` run | unchanged |
| Census after, real packets / unfiltered bucket drift | 89 of 312 / 134 of 509 |
| Code review (DeepSeek Flash, cli-mistral-vibe) | FAIL on one P1, fixed; P2s fixed or declined with reasons in goal.md |
| `validate.sh <packet> --strict` | `RESULT: PASSED`, Errors 0, Warnings 1 (DECISION_CARRIED_BY) |
| Recursive strict on the 010 parent | `RESULT: PASSED` on all six folders |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Enforcement stays off.** 89 real parents drift and 57 carry a map the sync cannot fully read. Set `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true` only after a sweep clears that backlog; `node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js <parent>` repairs one parent.
2. **The closeout repair rewrites every drifting row of the parent**, not only the completed child's. Read the reported changes before committing the parent.
<!-- /ANCHOR:limitations -->

---
