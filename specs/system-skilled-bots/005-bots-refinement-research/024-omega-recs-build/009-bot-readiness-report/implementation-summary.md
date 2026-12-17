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
    last_updated_at: "2026-12-16T18:42:44Z"
    last_updated_by: "generate-context"
    recent_action: "Merged 024/009 into 679 (c53f6543c0e)"
    next_safe_action: "Rerun 020 and 021 merge-013 records"
    packet_purpose: "Purpose: One command answers \"can this bot run unattended now, and if not, what exactly is missing and which command fixes it\", for every bot of the checkout."
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/readiness.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts"
      - ".skilled/skills/system-skilled-bots/USER-GUIDE.md"
      - "specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/review/review.md"
    session_dedup:
      fingerprint: "sha256:5f264afea94579203e68ab6c958ad9998bc1232f5b03a8b5d7f9b4ac52c9b0fe"
      session_id: "scaffold-009-bot-readiness-report"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "7d58c14b-26b1-46df-9d9a-cd6ab20ec7c6"
      workspace: "/Users/michelkerkmeester/worktrees/public/679-bots-claude-code-dark-match"
      savedAt: "2026-12-16T18:42:44Z"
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
| **Spec Folder** | 009-bot-readiness-report |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots status --ready` now answers whether each bot of a repository can run unattended and names each missing item with the command that closes it. It joins the checks the runtime already owns into one read-only report, with one typed gap list per bot and a shared host list, and it never reads a secret value, calls an executor, sends anything or writes state.

### Phase 9: bot-readiness-report

The new runtime module `lib/readiness.ts` exposes `botReadiness` and `formatReadiness`. For every `bots/<id>/BOT.md` it reports `definition` when the file does not parse, its `id` disagrees with its folder, or its folder or the `bots/` root cannot be read, `secret` when a declared secret is absent from the vault index or lives in an unreadable keychain row, `approval` when `checkApproval` refuses the definition (every bot is checked, including manual-trigger bots a queued request can target), `executor-login` when the recorded `bots setup` proof does not name the bot's executor kind, `channel` when a delivery target has no channel config, an unlinked SMS number, an empty conversation address, an unreadable links file or an unready reply path, `schedule` when an enabled cron bot has no install, needs a reinstall, is held or its install check cannot read, and `host` once when a host check row is unsettled. Each adapter calls the existing check rather than repeating its rule.

The reply-path check is metadata-only: it reads the links file, channel config and whether the reply topic and answer-key names appear in the vault index, and never resolves a secret value or runs a keychain program. The install check runs lazily for enabled cron bots only and is guarded so an unreadable installs or agents folder becomes a typed `schedule-check-unreadable` gap instead of throwing. Plain output branches on each bot's `ready` field, so an open host gap prints `host-blocked` rather than `ready`.

### Review Round 1 Fixes

Round 1 review findings F-001 through F-009 were fixed with failing-then-passing regression tests. F-001 checks approval for manual-trigger bots; F-002 reports a folder/id mismatch as a `definition` gap; F-003 replaces value resolution in the ntfy reply-path check with vault-index name presence; F-004 names `channel-links-invalid` for unreadable links; F-005 turns an unreadable `bots/` root or bot folder into a typed `definition` gap and non-zero exit; F-006 guards the lazy install check and emits `schedule-check-unreadable`; F-007 reports `channel-conversation-missing` for an empty address; F-008 prints `host-blocked` in plain output; F-009 updates the doctor assets to label bots from their `ready` field and documents the host-blocked state.

### Review Round 2 Fixes

Round 2 review findings F-010 and F-011 were fixed with failing-then-passing regression tests, and the guide wording and known limitation were updated. F-010 wraps the approval check so an unreadable `bots/config.json` becomes one `approval-check-unreadable` approval gap carrying the error code (for example `EACCES`), never a thrown error, and the other bots stay reported. F-011 makes `--bot` with an unreadable `bots/` root report only the requested id with the `bots-unreadable` definition gap, and the CLI unknown-id refusal now matches the requested id, so an unknown id on a readable root still exits 2. The USER-GUIDE now says an empty checkout with an open host gap prints only the host lines and exits 1, documents the unreadable-root `--bot` behavior and `approval-check-unreadable`, and records the O-1/O-2 reply-path limitation: the reply path decides from the vault index names only, so a stored topic or answer key that is missing, unreadable or wrong is not caught by the report.

`bots status --ready` prints one line per ready bot or gap, `--json` prints `{version: 1, host, bots}` and `--bot <id>` limits the report. The exit is 0 when every reported bot is ready and no host gap is open, else 1; unknown bots and incompatible options are usage refusals at exit 2. The `/doctor:bots` workflows gained a fourth read-only readiness leg and the presentation contract shows its block without changing STATUS. The guide documents the option with one example per gap kind.

### Review Round 3 Fixes

Round 3 closed the CLI side of F-010 and observations O-7 and O-8 with failing-then-passing regression tests. On the `--ready` path only, an unreadable `bots/config.json` no longer exits 4 with an empty report: when identity resolves without the config (from a pinned identity or the origin remote), the CLI runs `botReadiness` with the default state root so approved bots carry `approval-check-unreadable`; when identity cannot resolve, it prints one report-level `config-unreadable` host gap naming the error code `EACCES` with fix `make bots/config.json readable`, in plain host-line form and in the JSON `host` array, and exits 1. Other status paths keep the exit 4 refusal. The `approval-check-unreadable` fix now reads `make bots/config.json readable, then run bots enable <id>` (O-8), and `spec.md` REQ-007 qualifies the unknown-id usage refusal with the readable-root condition and names the unreadable-root requested-id gap, matching the user guide and AC-022 (O-7). The user guide documents the unreadable-config behavior and the updated fix line.

### Review Round 4 Fixes

Round 4 fixed F-012 and F-013 with failing-then-passing regression tests. F-012 stops substituting `defaultRepoConfig()` for an unreadable config's state root: on `--ready` with `bots/config.json` unreadable, the CLI runs `botReadiness` only when `SKILLED_BOTS_STATE_ROOT` is pinned in the resolved environment and identity resolves, using that pinned root so each bot reports `approval-check-unreadable`; otherwise it runs no state-backed check, never falls back to the default state root, prints the single host `config-unreadable` gap with fix `make bots/config.json readable` in plain and JSON form, and exits 1. The existing pinned-root CLI test now approves under the configured root and writes a pinned job file; a new regression places an approval in the default root and asserts only the host gap prints. F-013 checks a requested `--bot` id against a readable `bots/` folder before the host-gap early return, refusing an absent id with the usage refusal `no bot named <id>` and exit 2 in plain and `--json` form while preserving the unreadable-root behavior. The user guide and `spec.md` REQ-007 describe the pinned-root condition, the single host gap and the unknown-id refusal on this path.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/readiness.ts` | Created | `Gap` types, the per-bot adapters, host leg, `botReadiness`, `formatReadiness` and `readinessExit`; round 2 guards the approval check and attaches an unreadable root gap to a requested id; round 3 updates the `approval-check-unreadable` fix line |
| `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts` | Modified | Exports `targetLinkedWhereRequired` with its body unchanged |
| `.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` | Modified | Adds `provenKinds`, the inverse of `provenDetail` |
| `.skilled/bin/bots.cjs` | Modified | Adds `--ready` and `--bot` to `status`, the flag tables and the status usage line; round 2 matches the unknown-id refusal to the requested id; round 3 keeps `--ready` reporting when `bots/config.json` is unreadable; round 4 confines the unreadable-config report to a pinned state root and refuses an unknown `--bot` id on that path when `bots/` is readable |
| `.skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts` | Created | Gap cases, edge cases, CLI cases, no-leak and no-write snapshot cases, plus round 1, round 2, round 3 and round 4 regression cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/setup-steps.vitest.ts` | Modified | Round-trip case for `provenKinds` |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | The `--help all` status usage line gains `--ready` and `--bot` |
| `.skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts` | Modified | Readiness asset regression case checks bots are labelled from their `ready` field |
| `.skilled/commands/doctor/assets/doctor-bots-auto.yaml` | Modified | Adds the readiness command leg and its output summary |
| `.skilled/commands/doctor/assets/doctor-bots-confirm.yaml` | Modified | Adds the same readiness leg after the listener leg |
| `.skilled/commands/doctor/assets/doctor-bots-presentation.txt` | Modified | Readiness Check block and wording |
| `.skilled/commands/doctor/bots.md` | Modified | Owned-assets row and workflow summary line |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 13 documents `bots status --ready` with examples of each gap kind, the round 2 wording, the reply-path known limitation, the round 3 unreadable-config behavior and fix line, and the round 4 pinned-root condition and unknown-id refusal on that path |
| `spec.md`, `plan.md`, `tasks.md`, `goal.md`, `acceptance-criteria.md`, `implementation-summary.md` | Modified | Phase state, evidence and closure |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The four targeted baseline files were run before any edit with a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`: `Tests 110 passed (110)`, 0 failed, exit 0. The new `tests/readiness.vitest.ts` was written next; its first run failed with `Cannot find module '../lib/readiness.js'`, then the `provenKinds` case failed with `provenKinds is not a function` before that export was added.

The implementation followed in small steps: the delivery export, `provenKinds`, `readiness.ts` (definition and secret adapters, then approval and executor login, then channel and schedule, then host and formatter), the CLI option and branch, the golden update, then the doctor assets and guide. Tests were kept on fakes only: a file-backed fake vault, temp checkouts and state roots, fake host probes, a spy prober and a launchctl intercept. The final verification ran the five targeted suites at `Tests 124 passed (124)`, 0 failed, exit 0, and `npm run typecheck` exited 0.

For review round 1, the regression tests for F-001 through F-009 were written first and the combined readiness and command-assets run failed with `Tests 9 failed | 21 passed (30)`, exit 1, one failure per finding. After the fixes, the eight named files printed `Test Files 8 passed (8)`, `Tests 166 passed (166)`, 0 failed, exit 0, with `HOME` and `SKILLED_BOTS_STATE_ROOT` pointed at a throwaway folder under `$TMPDIR` that was removed afterward, and `npm run typecheck` exited 0.

For review round 2, the regression tests for F-010 and F-011 were written first and the filtered readiness run printed `Test Files 1 failed (1)`, `Tests 2 failed | 19 skipped (21)`, exit 1: the unreadable-config case threw `EACCES` from `fileDigest` through `configDigest`, `changedSince` and `checkApproval`, and the unreadable-root `--bot` case failed with `expected [ 'bots' ] to deeply equal [ 'wanted' ]`. After the fixes the same filter printed `Test Files 1 passed (1)`, `Tests 2 passed | 19 skipped (21)`, exit 0, and the exact filters `approval-check-unreadable` and `requested id` each printed `Tests 1 passed | 20 skipped (21)`, exit 0. The final round 2 runs of the eight named files each passed with throwaway folders under `$TMPDIR` (readiness 21, cli-golden-output 1, delivery 36, setup-steps 20, status 54, command-assets 11, cli-setup 21, hub-routing 4; 168 total), `npm run typecheck` exited 0 with no diagnostic, and `validate.sh --strict` printed `RESULT: PASSED`.

For review round 3, the regression assertions for the CLI path, O-8 and the identity-resolving path were written first. The filtered readiness run before the production edits printed `Test Files 1 failed (1)`, `Tests 2 failed | 21 skipped (23)`, exit 1: the direct case failed on the old `bots enable approved-bot` fix line and the host-gap CLI case failed with exit 4 instead of 1. After routing the `--ready` unreadable-config path through `resolveIdentity` and `botReadiness` (or the report-level host gap) and updating the fix line, the `config.json` filter printed `3 passed | 20 skipped (23)`, exit 0, and the host-gap filter printed `1 passed | 22 skipped (23)`, exit 0. The final round 3 runs of the eight named files each passed with throwaway folders under `$TMPDIR` (readiness 23, cli-golden-output 1, delivery 36, setup-steps 20, status 54, command-assets 11, cli-setup 21, hub-routing 4; 170 total), `npm run typecheck` exited 0 with no diagnostic, and `validate.sh --strict` printed `RESULT: PASSED`.

For review round 4, the regression assertions for F-012 and F-013 were written first. The filtered readiness run before the production edits printed `Test Files 1 failed (1)`, `Tests 3 failed | 1 passed | 22 skipped (26)`, exit 1: both `--bot nosuch` unreadable-config cases exited 1 instead of 2, and the no-pinned-root case printed `approved-bot approval-check-unreadable` from the default root instead of the single host `config-unreadable` gap. After the fixes, the exact filters `state root is pinned|no pinned state root` and `unresolvable identity` each printed `Test Files 1 passed (1)`, `Tests 2 passed | 24 skipped (26)`, exit 0. The final round 4 runs of the eight named files each passed with a fresh throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR` (readiness 26, cli-golden-output 1, delivery 36, setup-steps 20, status 54, command-assets 11, cli-setup 21, hub-routing 4; 173 total, all exit 0), `npm run typecheck` exited 0 with no diagnostic, and `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Reuse the existing checks and never copy their rules | A readiness report that repeats a rule would drift from what a run actually refuses; every gap adapter calls the same function the runtime already uses |
| Read the vault index only | A readiness report must never read or print a secret value, so the secret leg checks only the stored name, backend and keychain program |
| Check reply-path secret references by index row presence | Resolving the ntfy reply topic or answer key would read a value and could call the keychain, so readiness checks only whether both names exist in the vault index |
| Check approval for every bot | A queued request can target a manual-trigger bot, so omitting its approval check would report ready while a queued run refuses it |
| Turn unreadable sources into typed gaps | An unreadable bots root, bot folder, links file, installs folder, agents folder or `bots/config.json` must appear as a named gap with exit 1, never vanish or throw out of the report |
| Emit `approval-check-unreadable` from the guarded approval check | An unreadable `bots/config.json` is another unreadable source that must become a typed gap for the approved bots it concerns, never abort the report and hide the other bots |
| Keep the `--ready` report whole when the config cannot be read | When `bots/config.json` is unreadable, resolving identity decides whether each bot still gets its approval gap or the report carries one host `config-unreadable` gap with exit 1, while other status paths keep the exit 4 refusal |
| Read state under an unreadable config only from a pinned root | The unreadable config hides its configured state root, so substituting defaults could read the wrong root and report wrong gaps; when no installed job pins `SKILLED_BOTS_STATE_ROOT`, the config gap is the whole report and no state-backed check runs |
| Refuse an unknown `--bot` id before the unreadable-config host gap | A readable `bots/` folder answers whether the requested id exists even when identity cannot resolve, so an absent id keeps the exit 2 usage refusal while an unreadable root keeps the existing host-gap path |
| Attach the unreadable-root gap to the requested id | With `--bot` the report must name only that id even when `bots/` cannot be read, while a readable root still refuses an unknown id at exit 2 |
| Display bots from their `ready` field | A host gap makes every bot unready, so plain output and the doctor assets must never label a bot with no own gap as ready while the host has an open gap |
| Treat host gaps as a report-level list | A host problem breaks every unattended run on that host, so one unsettled row makes every bot unready without repeating the gap per bot |
| Keep `--ready` in a separate JSON document | The terminal screen reads the existing `status --json` payload, so the new report does not change that contract |
| Read only and report the fix | The report names the command that closes each gap and never runs setup, enable, link, install or any probe |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMP/home SKILLED_BOTS_STATE_ROOT=$TMP/state npx vitest run --no-coverage tests/readiness.vitest.ts tests/cli-golden-output.vitest.ts tests/delivery.vitest.ts tests/setup-steps.vitest.ts tests/status.vitest.ts tests/command-assets.vitest.ts tests/cli-setup.vitest.ts tests/hub-routing.vitest.ts)` | Round 4 final named files each run with a fresh throwaway folder: readiness 26 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed; 0 failed, exit 0, 173 tests total |
| Round 4 filtered readiness run before fixes (`-t "unresolvable identity\|state root is pinned\|no pinned state root"`) | `Test Files 1 failed (1)`, `Tests 3 failed | 1 passed | 22 skipped (26)`, exit 1: two `--bot nosuch` cases exited 1 instead of 2 and the no-pinned-root case printed a bot gap from the default root |
| Round 4 exact filters after fixes: `-t "state root is pinned\|no pinned state root"` and `-t "unresolvable identity"` | Each `Test Files 1 passed (1)`, `Tests 2 passed | 24 skipped (26)`, 0 failed, exit 0 |
| Round 1 final named files | `Test Files 8 passed (8)`, `Tests 166 passed (166)`, 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/readiness.vitest.ts tests/command-assets.vitest.ts)` before round 1 fixes | `Test Files 2 failed (2)`, `Tests 9 failed | 21 passed (30)`, exit 1, one failure per F-001 through F-009 |
| `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMP/home SKILLED_BOTS_STATE_ROOT=$TMP/state npx vitest run --no-coverage tests/readiness.vitest.ts -t "unreadable bots/config.json")` before round 3 fixes | `Test Files 1 failed (1)`, `Tests 2 failed | 21 skipped (23)`, exit 1: direct fix line mismatch and CLI host-gap case received exit 4 |
| Round 3 `-t "config.json"` after fixes | `Test Files 1 passed (1)`, `Tests 3 passed | 20 skipped (23)`, 0 failed, exit 0 |
| Round 3 `-t "config-unreadable host gap"` after fixes | `Test Files 1 passed (1)`, `Tests 1 passed | 22 skipped (23)`, 0 failed, exit 0 |
| Round 3 `-t "approval-check-unreadable"` after fixes | `Test Files 1 passed (1)`, `Tests 2 passed | 21 skipped (23)`, 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMP/home SKILLED_BOTS_STATE_ROOT=$TMP/state npx vitest run --no-coverage tests/readiness.vitest.ts -t "approval-check-unreadable|--bot on an unreadable")` before round 2 fixes | `Test Files 1 failed (1)`, `Tests 2 failed | 19 skipped (21)`, exit 1, one failure per F-010 and F-011 |
| Same round 2 filter after fixes | `Test Files 1 passed (1)`, `Tests 2 passed | 19 skipped (21)`, 0 failed, exit 0 |
| Round 2 exact filters `-t "approval-check-unreadable"` and `-t "requested id"` | Each `Test Files 1 passed (1)`, `Tests 1 passed | 20 skipped (21)`, 0 failed, exit 0 |
| Round 2 final named files, each with a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR` | readiness 21 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed; 0 failed in each, all exit 0 (168 tests total) |
| Readiness filter cases | `secret gap`, `approval gap`, `executor-login gap`, `host leg`, `no leak and no write` each 1 passed and 18 skipped (19); `channel gap` 4 passed and 15 skipped (19); `schedule gap` 2 passed and 17 skipped (19); `definition gap` 3 passed and 16 skipped (19); `cli` 4 passed and 15 skipped (19); review-specific filters `id disagrees`, `reads no value`, `unreadable links file`, `empty channel address`, `unreadable bots root`, `unreadable installs or agents` each 1 passed and 18 skipped (19), all exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/command-assets.vitest.ts -t "labels bots from their ready field")` | 1 passed and 10 skipped (11), 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/readiness.vitest.ts -t "status unchanged")` | 1 passed and 73 skipped (74), 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck)` | exit 0, no diagnostic |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report --strict` | Round 4 final: Exit 0; `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The executor login leg reads recorded proof only.** It does not send a live model round trip, because that would spend an executor call; until `bots setup` records a proof naming the kind, a non-native bot reads `login-unproven`.
2. **The GitHub App and `postcheck` probes are out of scope.** The report leaves those to the existing checker and a later child, as the specification scopes them out.
3. **The host leg applies the host group as merged at this branch.** On hosts without that group the report's host list is empty; the group's own probe failures surface on Linux where the setup walk enables it.
4. **The reply-path check is metadata-only (O-1 and O-2 known limitation).** The reply path decides only from the vault index names, so a stored topic or answer key that is missing, unreadable or wrong is not caught by the report: it checks that a link exists and that rows named `<secret>-reply` and `<secret>-answer-key` exist, and never resolves their values or runs the keychain program. So a stored reply topic that is missing, unreadable, wrong or different from the linked chat id, a keychain-backed row on a host without the keychain program, and an answer key that is missing, unreadable, wrong or shorter than `ANSWER_KEY_MIN` are not caught, even though a real reply refuses them.
<!-- /ANCHOR:limitations -->

---
