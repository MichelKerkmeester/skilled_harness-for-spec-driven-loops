---
title: "Implementation Summary"
description: "What this phase removed or rebuilt, how it was verified on the final tree, and what remains as follow-up."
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
| **Spec Folder** | 001-executor-runtime-code |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The deep-loop runtime, the bots, the advisor and the cli-dispatch hook now know five executor kinds, and none of them can route a run to cli-devin, cli-cursor or cli-deepseek-harness. A config that names a removed kind is refused as an unknown kind, so a dispatch never falls back to an executor the operator retired.

### Phase 1: executor-runtime-code

Each removed kind took its per-kind config, audit row, dispatch branch, stress suite, model allowlist and catalog page with it. The bots keep their own polling cursor, which is a resume value and not an executor. The advisor keeps its delegation scorer for the remaining kinds.

After the merge with main, deep-loop also had to follow main's removal of the llmgateway Pi provider. Its Pi fan-out default is now `opencode-go/deepseek-v4.1-flash`, and two synthesis fixtures gained the claim headings that main's closeout check requires.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/**`, `.skilled/commands/deep/assets/**` | Modify/Delete | Drops the three kinds from the registry, the dispatch path, the suites and the catalogs |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`, `scripts/fanout-run.cjs` | Modify | Moves the Pi fan-out default off the removed llmgateway provider |
| `.skilled/skills/system-skilled-bots/**` | Modify | Drops the three from the sandbox, stall and cost rules and the docs |
| `.skilled/skills/system-skilled-advisor/**` | Delete/Modify | Removes the dsh hook adapter and the three kinds from the delegation scorer, and records one captured divergence |
| `.skilled/hooks/cli-dispatch/**` | Delete/Modify | Removes three adapter folders, their audit rows and preflight rules |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The code changes shipped in `5cb83c7f013` and were merged with origin/main as `8e007264dca`. On 2026-12-14 the advisor routing regressions were closed, the six deep-loop failures that came in from main were fixed, and the `deep-loop`, `bots`, `advisor` and `cli-dispatch` suite gates were rerun on the final tree. The loop then recorded `deep-loop-executors` and `bots-advisor-dispatch` as verified.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A removed kind is refused, not mapped to `native` | A silent fallback would run work on an executor the operator never chose |
| rr-hub6-207 is recorded as a captured divergence | The native scorer reaches the gold answer after the removed keywords left. Tuning Python instead would have moved three pinned counts (Q019) |
| The Pi fan-out default is `opencode-go/deepseek-v4.1-flash` | Main removed llmgateway, and OpenScale's two-request cap would stall a wide fan-out (Q022) |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `residue-check.cjs --area deep-loop` and `--area bots-advisor-dispatch` | hits=0 |
| `suite-gate.cjs deep-loop` | passed=4174 failed=0 new_failures=0 |
| `suite-gate.cjs advisor` | passed=3592 failed=3 new_failures=0 (all three are baseline failures) |
| `suite-gate.cjs bots` | passed=2973 failed=0 new_failures=0 |
| `suite-gate.cjs cli-dispatch` | passed=65 failed=1 new_failures=0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Other llmgateway references remain.** The OpenCode fan-out default, the `glm-5.3-flash` provider mapping and the cli-pi provider docs still name llmgateway. They are recorded as a follow-up.
2. **One advisor run flaked under load.** The advisor gate showed one new failure while three suite lanes ran at once, and passed with none when run alone.
<!-- /ANCHOR:limitations -->

---
