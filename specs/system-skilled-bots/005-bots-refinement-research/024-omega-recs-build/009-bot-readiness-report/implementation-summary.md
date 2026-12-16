---
title: "Implementation Summary"
description: "A read-only per-bot readiness report joins the checks bots already owns into typed gaps behind `bots status --ready` and a doctor leg."
trigger_phrases:
  - "bot readiness report implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report"
    last_updated_at: "2026-12-16T15:45:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built and verified the phase; every acceptance criterion is Met"
    next_safe_action: "Commit the phase; the coordinator runs the merge gate"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/readiness.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-bot-readiness-report"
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
| **Spec Folder** | 009-bot-readiness-report |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots status --ready` now answers whether each bot of a repository can run unattended and names each missing item with the command that closes it. It joins the checks the runtime already owns into one read-only report, with one typed gap list per bot and a shared host list, and it never reads a secret value, calls an executor, sends anything or writes state.

### Phase 9: bot-readiness-report

The new runtime module `lib/readiness.ts` exposes `botReadiness` and `formatReadiness`. For every `bots/<id>/BOT.md` it reports `definition` when the file does not parse, `secret` when a declared secret is absent from the vault index or lives in an unreadable keychain row, `approval` when `checkApproval` refuses an unattended definition, `executor-login` when the recorded `bots setup` proof does not name the bot's executor kind, `channel` when a delivery target has no channel config, an unlinked SMS number or an unready reply path, `schedule` when an enabled cron bot has no install, needs a reinstall or is held, and `host` once when a host check row is unsettled. Each adapter calls the existing check rather than repeating its rule.

`bots status --ready` prints one line per ready bot or gap, `--json` prints `{version: 1, host, bots}` and `--bot <id>` limits the report. The exit is 0 when every reported bot is ready and no host gap is open, else 1; unknown bots and incompatible options are usage refusals at exit 2. The `/doctor:bots` workflows gained a fourth read-only readiness leg and the presentation contract shows its block without changing STATUS. The guide documents the option with one example per gap kind.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts` | Created | `Gap` types, the per-bot adapters, host leg, `botReadiness`, `formatReadiness` and `readinessExit` |
| `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts` | Modified | Exports `targetLinkedWhereRequired` with its body unchanged |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Modified | Adds `provenKinds`, the inverse of `provenDetail` |
| `.skilled/bin/bots.cjs` | Modified | Adds `--ready` and `--bot` to `status`, the flag tables and the status usage line |
| `.skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts` | Created | Gap cases, edge cases, CLI cases, no-leak and no-write snapshot cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/setup-steps.vitest.ts` | Modified | Round-trip case for `provenKinds` |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | The `--help all` status usage line gains `--ready` and `--bot` |
| `.skilled/commands/doctor/assets/doctor-bots-auto.yaml` | Modified | Adds the readiness command leg and its output summary |
| `.skilled/commands/doctor/assets/doctor-bots-confirm.yaml` | Modified | Adds the same readiness leg after the listener leg |
| `.skilled/commands/doctor/assets/doctor-bots-presentation.txt` | Modified | Readiness Check block and wording |
| `.skilled/commands/doctor/bots.md` | Modified | Owned-assets row and workflow summary line |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 13 documents `bots status --ready` with examples of each gap kind |
| `spec.md`, `plan.md`, `tasks.md`, `goal.md`, `acceptance-criteria.md`, `implementation-summary.md` | Modified | Phase state, evidence and closure |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The four targeted baseline files were run before any edit with a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`: `Tests 110 passed (110)`, 0 failed, exit 0. The new `tests/readiness.vitest.ts` was written next; its first run failed with `Cannot find module '../lib/readiness.js'`, then the `provenKinds` case failed with `provenKinds is not a function` before that export was added.

The implementation followed in small steps: the delivery export, `provenKinds`, `readiness.ts` (definition and secret adapters, then approval and executor login, then channel and schedule, then host and formatter), the CLI option and branch, the golden update, then the doctor assets and guide. Tests were kept on fakes only: a file-backed fake vault, temp checkouts and state roots, fake host probes, a spy prober and a launchctl intercept. The final verification ran the five targeted suites at `Tests 124 passed (124)`, 0 failed, exit 0, and `npm run typecheck` exited 0.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Reuse the existing checks and never copy their rules | A readiness report that repeats a rule would drift from what a run actually refuses; every gap adapter calls the same function the runtime already uses |
| Read the vault index only | A readiness report must never read or print a secret value, so the secret leg checks only the stored name, backend and keychain program |
| Treat host gaps as a report-level list | A host problem breaks every unattended run on that host, so one unsettled row makes every bot unready without repeating the gap per bot |
| Keep `--ready` in a separate JSON document | The terminal screen reads the existing `status --json` payload, so the new report does not change that contract |
| Read only and report the fix | The report names the command that closes each gap and never runs setup, enable, link, install or any probe |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/readiness.vitest.ts tests/cli-golden-output.vitest.ts tests/delivery.vitest.ts tests/setup-steps.vitest.ts tests/status.vitest.ts)` | `Test Files 5 passed (5)`, `Tests 124 passed (124)`, 0 failed, exit 0 (baseline 110 passed) |
| Readiness cases, one filter per requirement | `secret gap`, `approval gap`, `executor-login gap`, `channel gap`, `schedule gap`, `host leg`, `no leak and no write`, `definition gap` each printed 1 passed and 12 skipped (13), exit 0; `cli` printed 4 passed and 9 skipped (13), exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/readiness.vitest.ts -t "status unchanged")` | 1 passed and 67 skipped (68), 0 failed, exit 0 |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` (run from the runtime folder as `npm run typecheck`) | exit 0, no diagnostic |
| `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` and `git diff` on the golden | 1 passed, exit 0; diff shows only the `status` usage line changed |
| `rg -n 'status --ready' .skilled/commands/doctor/assets/doctor-bots-auto.yaml .skilled/commands/doctor/assets/doctor-bots-confirm.yaml` | one line per file (`:45` and `:56`), exit 0 |
| Coordinator check, wider set | Eight files (the five above plus `command-assets`, `cli-setup`, `hub-routing`) first failed 1: `command-assets` found `status --ready` and `--bot` declared by no `/bots:status` step. The readiness report is routed by `/doctor:bots`, so two waivers in `tests/command-assets.vitest.ts` record that, outside the listed files; `command-assets` then 10 passed (10). Typecheck exit 0 |
| No-leak and no-write snapshot | The stored fake value appears in no direct, plain or JSON output; state-root file list, sizes and mtimes are equal before and after |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report --strict` | Exit 0; `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The executor login leg reads recorded proof only.** It does not send a live model round trip, because that would spend an executor call; until `bots setup` records a proof naming the kind, a non-native bot reads `login-unproven`.
2. **The GitHub App and `postcheck` probes are out of scope.** The report leaves those to the existing checker and a later child, as the specification scopes them out.
3. **The host leg applies the host group as merged at this branch.** On hosts without that group the report's host list is empty; the group's own probe failures surface on Linux where the setup walk enables it.
<!-- /ANCHOR:limitations -->

---
