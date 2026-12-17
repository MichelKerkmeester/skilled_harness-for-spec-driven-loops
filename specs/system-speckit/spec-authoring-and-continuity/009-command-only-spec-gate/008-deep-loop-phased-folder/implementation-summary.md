---
title: "Implementation Summary"
description: "Every new /deep:research, /deep:review and /deep:loop run now lands in a child phase of a phase parent, and finishing it scaffolds the follow-up phases its conclusion calls for."
trigger_phrases:
  - "deep loop phased folder implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/008-deep-loop-phased-folder"
    last_updated_at: "2026-12-17T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Wrote the packet docs and reran every gate"
    next_safe_action: "Commit and push Skilled main, then re-pin Barter"
    packet_purpose: "Purpose: Every new deep-loop run writes into a child phase of a phase parent, and finishing the run scaffolds the follow-up phases its conclusion calls for as siblings under that parent."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs"
      - ".skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts"
      - ".skilled/commands/deep/assets/deep-research.yaml"
      - ".skilled/commands/deep/assets/deep-review.yaml"
      - ".skilled/commands/deep/assets/deep-loop.yaml"
    session_dedup:
      fingerprint: "sha256:14acf09db8b6847ba29e3c44908670c1f620f9f028dba55bdd685783393c19b4"
      session_id: "scaffold-008-deep-loop-phased-folder"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "680be1bb-9eb9-4964-b53e-3cd9fe9a8f4a"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T19:29:54Z"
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
| **Spec Folder** | 008-deep-loop-phased-folder |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A deep-loop run can no longer land in a plain packet. `/deep:research`, `/deep:review` and `/deep:loop` now place every new run in a child phase of a phase parent, and when the run finishes they add the follow-up phases its conclusion calls for beside it.

### Phase 8: deep-loop-phased-folder

With command-only mode on, nothing but the deep command decides where a run lives. You now answer one phased folder question: an existing phase parent, a new phase parent in a track, or a related phase child. One shared script turns the answer into a run child and creates it. The workflow re-checks the bound folder before its first write, and at completion it scaffolds up to four follow-up phases, such as the implementation work a research run recommends. A run already sitting in an older plain packet still resumes in place.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs` | Created | `resolve` decides and creates the run child, `followups` appends follow-up phases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts` | Created | Every decision, the real `create.sh` apply path and parity with the validator's phase-parent rule |
| `.skilled/commands/deep/research.md`, `review.md`, `loop.md` | Modified | Router contracts state the phased folder rule |
| `.skilled/commands/deep/assets/deep-research-presentation.txt`, `deep-review-presentation.txt`, `deep-loop-presentation.txt` | Modified | Phased folder question, resolve step and `--spec-folder` binding |
| `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`, `deep-loop.yaml` | Modified | Guard step first, follow-up step at completion |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, `deep-review.contract.markdown` | Regenerated | Compiled contracts follow their sources |
| `../spec.md`, `../graph-metadata.json` | Modified | Phase 8 rows in the parent map and the child in the parent's graph |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The resolver and its tests came first, then the command docs, presentations and workflows were edited with checked scripts and the two compiled contracts were regenerated. A second session took over through a handoff, reran every gate below on the working tree over `fd046819e7e` and wrote these docs. Commit, push and the Barter re-pin follow with the operator's go-ahead.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Refuse a plain packet instead of converting it | `phase-definitions.md` §4 says a standard packet may not gain phase children unless it meets both thresholds |
| A folder holding this mode's run state resolves to `use` | Runs started before this change must still resume or extend |
| A phase parent's own older run resumes only with `--resume` | Without the flag a new run goes in a child, so a stale parent-level run is never extended by accident |
| Fan-out lineages skip the guard and the follow-up step | A lineage writes inside its root run's folder, which the root already resolved |
| The Skilled and Barter v4.2.2.0 release tags stay on their published commits | The operator chose it. The tags mark what was released, and this change ships in a later release |
| One shared script for all three commands | The rule lives in one place instead of three prose copies that would drift |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run tests/unit/phased-folder.vitest.ts` | PASS, 14 of 14 |
| `resolve` on real packets, no `--apply` | PASS, `create-child`, `create-sibling`, `create-parent` twice, `refuse` exit 2, `needs-folder` exit 2 |
| `followups` with five phases | PASS, exit 64, nothing created |
| `check-contract-drift.cjs` | PASS, `[CONTRACT DRIFT] OK commands=2` |
| `run-all-drift-guards.sh` | PASS, `all 4 guards PASSED` |
| `sync-runtime-mirrors.cjs --check` | PASS, 124 mirrors across 4 trees in sync |
| Three workflow YAMLs | PASS, each parses and names the resolver three times |
| Full deep-loop runtime suite, `npx vitest run` | PASS, 253 files, 4573 passed, 0 failed, 9 skipped, exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A plain packet is refused, not converted.** To run a deep loop on work that lives in a plain packet, name its track for a new phase parent, or convert the packet by hand once it meets the phase thresholds.
2. **The follow-up phases are scaffolds.** Their goals are not written. When the parent has `goal.md`, the follow-up report names `/create:goal <parent> phase-add` to bind them.
<!-- /ANCHOR:limitations -->

---
