---
title: "Implementation Summary"
description: "Plain-language change-setting requests now reach /doctor:env: eight trigger and lead phrases were added to the doctor route, advisor bridges were regenerated, the doctor routing slice gained eight prompts, and docs explain the path."
trigger_phrases:
  - "doctor env change setting routing implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing"
    last_updated_at: "2026-12-15T22:50:00Z"
    last_updated_by: "doctor-env-change-setting-routing-author"
    recent_action: "Implemented and verified change-setting doctor routing"
    next_safe_action: "None, packet complete"
    blockers: []
    key_files:
      - ".skilled/commands/doctor/_routes.yaml"
      - ".skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json"
      - ".skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts"
      - ".skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py"
      - ".skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl"
      - ".skilled/skills/system-skilled-advisor/runtime/tests/doctor-command-bridges.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-doctor-env-change-setting-routing"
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
| **Spec Folder** | 015-doctor-env-change-setting-routing |
| **Completed** | 2026-12-15 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A repo user can now ask the AI to change a setting in plain words and reach `/doctor:env`. Eight change-setting phrases were added to the `/doctor:env` route as trigger and lead phrases, the advisor command bridges were regenerated, the doctor routing slice gained matching prompts, and the repo docs explain the plain-language path.

### Add natural-language change-setting triggers for /doctor:env

The route manifest previously admitted only inspection-oriented phrases, so "change a setting" returned no recommendation and "change session handover threshold" returned system-spec-kit and `/speckit:handoff`. The route now admits "change a setting", "change my setting", "change an environment variable", "change a config value", "change session handover threshold", "change my session handover threshold", "change a preference" and "change a skill setting", all as lead phrases so a passing skill does not outrank the doctor command on those requests.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/doctor/_routes.yaml` | Modified | Added eight change-setting trigger and lead phrases to the `/doctor:env` standalone route |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json` | Modified | Regenerated bridge projection carrying the new keywords and lead phrases |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Modified | Regenerated TypeScript scorer projection for the `/doctor:env` bridge |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Modified | Regenerated Python bridge lead phrases for `/doctor:env` |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl` | Modified | Added eight `B-env-change` routing prompts expecting `command-doctor-env` |
| `.skilled/skills/system-skilled-advisor/runtime/tests/doctor-command-bridges.vitest.ts` | Modified | Pinned the expanded `/doctor:env` lead-phrase list |
| `README.md` | Modified | States that asking the assistant to change a setting routes to `/doctor:env` and `/doctor:env <VARIABLE>` saves a confirmed preference |
| `.skilled/skills/system-skilled-doctor/README.md` | Modified | Documents the plain-language `/doctor:env` route and `/doctor:env <VARIABLE>` in the command table |
| `.skilled/commands/doctor/env.md` (hardlinked with `.opencode/commands/doctor/env.md`) | Modified | Documents the plain-language route and `/doctor:env <VARIABLE>` in the router introduction |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Captured the baseline prompts and route gates in `scratch/baseline-routing.txt`, edited `.skilled/commands/doctor/_routes.yaml`, ran `derive-command-bridges.cjs` to regenerate the bridge projections, and rebuilt the advisor runtime with `npm --prefix .skilled/skills/system-skilled-advisor/runtime run build`. Added the eight doctor routing prompts and updated the command-bridge test expectation, then updated the three repo docs. Verified route validation, phrase reach, bridge freshness, the doctor routing slice, the contract/edit tests, and live `advisor_recommend` output. No git commit was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep the phrases on the existing `/doctor:env` route | The intent is still to change a documented setting, and `/doctor:env` already owns validation, destination choice and confirmed writes |
| Make the new phrases lead phrases | Without leading, a passing skill such as system-spec-kit outranks the doctor bridge on "change session handover threshold"; the user asked for a setting change, so `/doctor:env` should lead |
| Put the prompts in a new `B-env-change` wave | The wave activates with the already-active `command-doctor-env` bridge and keeps the new coverage separate from the original wave A rows |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `bash .skilled/commands/doctor/scripts/route-validate.sh` | `OK: route-validate — 32 routes validated, 11 warnings` (exit 0) |
| `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` | `STATUS=OK phrases=280 bridges=36` (exit 0); all eight new phrases `PASS command-doctor-env top` |
| `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` | `status: fresh` (exit 0) |
| `npm --prefix .skilled/skills/system-skilled-advisor/runtime run build` | exited 0; dist attestation recorded |
| `npx vitest run tests/doctor-routing-slice.vitest.ts` (runtime dir) | 2 passed |
| `npx vitest run tests/doctor-command-bridges.vitest.ts tests/doctor-routing-slice.vitest.ts` (runtime dir) | 7 passed |
| `node --test .skilled/commands/doctor/scripts/tests/doctor-phrase-reach.test.cjs .skilled/commands/doctor/scripts/tests/doctor-helper-match.test.cjs` | 34 passed, 0 failed |
| `bash .skilled/commands/doctor/scripts/tests/route-validate.test.sh` | 23 passed, 0 failed |
| Live `advisor_recommend` prompts | `change a setting`, `change my setting`, `change session handover threshold`, `change my session handover threshold to 0.7`, `change an environment variable`, `change a config value`, `change a preference` and `change a skill setting` each list `command-doctor-env` with `/doctor:env list` first |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict --quiet` | `RESULT: PASSED (errors=0 warnings=0)` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One unrelated command-routing baseline row is stale.** `tests/command-routing-slice.vitest.ts` reports `nm-system-deep-loop-05` (prompt "release readiness review of the sk-doc skill"): the committed baseline has top `sk-doc`, while live scoring returns `system-deep-loop`, which matches the prompt's own `expected_top`. This packet does not touch that prompt or the deep-loop scorer and did not recapture the baseline.
2. **Environment-only settings stay print-only.** Settings such as `SESSION_HANDOVER_WINDOW_TOKENS` are not read from `hook-flags.env`; `/doctor:env` prints a shell-profile export rather than writing that file. This packet changes routing and documentation only.
<!-- /ANCHOR:limitations -->
