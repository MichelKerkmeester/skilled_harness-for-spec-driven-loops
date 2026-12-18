---
title: "Implementation Summary"
description: "Eleven paths in the bots safety layers now fail closed: spent approvals stay spent, gateway spend stops at its cap, sandboxed runs stay off the host and fenced hosts stop writing."
trigger_phrases:
  - "safety layer fixes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/027-safety-layer-fixes"
    last_updated_at: "2026-12-18T06:34:55Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the eleven fixes and their gate evidence"
    next_safe_action: "Finish the branch through sk-git"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-027-safety-layer-fixes"
      parent_session_id: null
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
| **Spec Folder** | 027-safety-layer-fixes |
| **Completed** | 2026-12-18 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A spent approval now stays spent after an E2B or Daytona run, and gateway spend can no longer pass its cap. A sandboxed bot cannot fall back to the host, and a host that lost its lease or claim stops writing and opens no pull request.

### Phase 27: safety-layer-fixes

Three Codex review rounds reported paths that broke the safety promises of the bots runtime. This phase fixes the eleven that were confirmed against the code. Each fix has a test that failed against the old library file and passes with the fix.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/sandbox.ts` | Modified | Reports a remote command's start before it runs. Imports returned commits only as a fast-forward from the start commit, with the host still there |
| `runtime/lib/gateway.ts` | Modified | Counts settled spend in the room a hold may take. Charges a capped call with no usage figure the amount it held |
| `runtime/lib/dispatch.ts` | Modified | Takes the repository config from the runner and refuses an unreadable one |
| `runtime/lib/runner.ts` | Modified | Wires the start report, the approved config, lease loss, the abort signal, the first shared side write and the shared spend entries |
| `runtime/lib/run-context.ts` | Modified | Carries the abort signal into the run |
| `runtime/lib/bridge.ts` | Modified | Aborts a run whose claim is fenced. Refuses a manual run on a drifted checkout |
| `runtime/lib/definition.ts` | Modified | Refuses a gateway key named as a gateway bot's secret |
| `runtime/lib/spend-window.ts` | Modified | Adds other hosts' in-window spend and fails closed on an unreadable shared list |
| `runtime/tests/*.vitest.ts` | Modified | One regression test per fix in the bridge, definition, gateway, sandbox, shared-lease and spend-window suites |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Muse Ember 1.1 at max effort wrote the code and the tests from eight short briefs, four for the fixes and four for the tests. Claude reviewed each result against the code. Every regression test was then run against the old version of its library file to confirm it failed there, and against the fix to confirm it passed.

That check caught two tests that passed without their fix. The gateway settled-spend test used a body whose two estimates already passed the cap, so it now uses a 300-token body. The shared-lease lost test took the lease before the old runner's second fenced write, so it now waits for `lease-side.json` to carry the child's start token. A type error in the shared-lease proxy test was also fixed. After that the bots suite, the deep-loop suite and the typecheck ran from the final tree.

After the merge, an Astra test-architecture review (`review/astra-test-architecture.md`) found two of the new tests could pass without reaching their failure. The bridge fencing test returned early on an empty competing claim, so it now requires a non-null claim. The first-write refusal test now counts a granted lease and a refused write at its proxy. Refusing at acquire instead still gave the same outcome, and only the new counters failed it. The review's slimming findings are left to a separate packet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Charge a cut-off capped call its full hold | The real cost is unknown, so the safe figure is the most it could have cost. The `unreported` mark stays so the run record says it is an estimate |
| Import sandbox commits only as a fast-forward | Any other shape could overwrite host work. A rewritten history fails the run with the host untouched, which is the safe side |
| Keep the shared spend list under the run's lease key | It reuses the existing `getState` and `writeState` calls under the run's own fence, with no new service surface |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Eleven regression tests, run one at a time by name | PASS, 1 passed each |
| Each regression test against its old library file | FAIL there as intended, after the two test corrections above |
| Bots `npm test` | PASS: 148 files, 3531 passed, 1 skipped, exit 0. Baseline 3521 passed. The skip is the opt-in keychain test, which main has too |
| Deep-loop vitest | PASS: 4580 passed, 9 skipped, exit 0. Baseline 4580 passed |
| Bots `npm run typecheck` | PASS, exit 0 |
| Comment hygiene over the code diff | PASS, no requirement ids or spec paths |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The shared spend list is per spec folder.** It is stored under the run's lease key, which includes the spec folder, so runs of one bot under different spec folders keep separate lists. Give a bot one spec folder when its cap must hold across hosts.
2. **No test asserts that a fenced run skips its pull request.** The fixture bot delivers no pull request, so the skip branch in the runner's pull request step has no test. The lease-fenced end state that leads to it is tested.
<!-- /ANCHOR:limitations -->
