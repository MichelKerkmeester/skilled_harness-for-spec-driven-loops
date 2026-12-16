---
title: "Tasks: Phase 9: bot-readiness-report"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot readiness report tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: bot-readiness-report

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `C` is `.skilled/commands/doctor`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. The build runs in this phase's own numbered worktree off `worktrees/679-bots-claude-code-dark-match`, never in the coordinator's checkout. No task calls a paid API, a real credential, a real chat or a real host: the vault is file-backed in a temp state root, the login prober is a spy, and the host check is a fake.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm 022/004 merged and record its host check's exported name and signature (`$L/setup-steps.ts`, `goal.md`). Verify: `rg -n -i 'linger' $L/setup-steps.ts` prints at least one line, and `goal.md` section 4 names the function. Evidence: `HOST_STEP_IDS` and `hostCheckSteps(probes: HostProbes): SetupStep[]` are in `setup-steps.ts`; `goal.md` section 4 records them.
- [x] T002 Record the targeted baseline before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/status.vitest.ts tests/setup-steps.vitest.ts tests/delivery.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: printed `Test Files 4 passed (4)`, `Tests 110 passed (110)`, exit 0; recorded as Baseline in `goal.md` section 4.
- [x] T003 Write the failing cases first, one per REQ, on a temp checkout and state root built from `status-support.ts` (`$T/readiness.vitest.ts`). Verify: `(cd $R && npx vitest run tests/readiness.vitest.ts)` fails, and every case fails for the missing module or option, not for a fixture error. Evidence: the first run exited 1 with `Cannot find module '../lib/readiness.js'`; no fixture error appeared.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Export `targetLinkedWhereRequired`, body unchanged (`$L/delivery.ts`). Verify: `git diff -U0 $L/delivery.ts` shows one changed line, and `(cd $R && npx vitest run tests/delivery.vitest.ts)` prints 0 failed. Evidence: the diff shows only `function` to `export function` on line 85; delivery suite passed in the targeted five-file run (124 passed).
- [x] T005 Add `provenKinds(detail)`, the inverse of `provenDetail`, with a round-trip case (`$L/setup-steps.ts`, `$T/setup-steps.vitest.ts`). Verify: `(cd $R && npx vitest run tests/setup-steps.vitest.ts)` prints 0 failed. Evidence: the new case failed first with `provenKinds is not a function`; after the export the setup-steps suite passed in the targeted five-file run (124 passed overall).
- [x] T006 Create `readiness.ts` with the gap types, `botReadiness`, the `definition` and `secret` adapters (`$L/readiness.ts`). Verify: the REQ-001 and REQ-009 cases print 0 failed. Evidence: `-t "secret gap"` and `-t "definition gap"` each printed 1 passed and 12 skipped (13), exit 0.
- [x] T007 Add the `approval` and `executor-login` adapters (`$L/readiness.ts`). Verify: the REQ-002 and REQ-003 cases print 0 failed, and the spy prober's call count is 0. Evidence: `-t "approval gap"` and `-t "executor-login gap"` each printed 1 passed and 12 skipped (13), exit 0; the spy count assertion passed.
- [x] T008 Add the `channel` and `schedule` adapters (`$L/readiness.ts`). Verify: the REQ-004 and REQ-005 cases print 0 failed. Evidence: `-t "channel gap"` and `-t "schedule gap"` each printed 1 passed and 12 skipped (13), exit 0.
- [x] T009 Add the `host` list from the 022/004 check named in T001, and `formatReadiness` (`$L/readiness.ts`). Verify: the REQ-006 case prints 0 failed. Evidence: `-t "host leg"` printed 1 passed and 12 skipped (13), exit 0.
- [x] T010 Add `--ready` and `--bot` to `bots status`: `STATUS_OPTIONS`, `FLAG_OPTIONS`, the usage line and a `--ready` branch in `statusVerb` (`$B`). Verify: the REQ-007 cases print 0 failed. Evidence: `-t "cli"` printed 4 passed and 9 skipped (13), exit 0.
- [x] T011 Regenerate the plain golden once and read the diff (`$T/fixtures/golden/cli-plain-output.txt`). Verify: `(cd $R && BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` then `git diff $T/fixtures/golden/` shows only the `status` usage line changed, and a plain rerun prints 0 failed. Evidence: update run printed 1 passed, exit 0; `git diff` showed only the `status [--json] [--ready [--bot <id>]] [--rebuild] [--all] [--unregister <owner/name>]` line changed; the plain rerun passed in the targeted five-file run.
- [x] T012 [P] Add the readiness leg to the doctor route (`$C/assets/doctor-bots-auto.yaml`, `$C/assets/doctor-bots-confirm.yaml`, `$C/assets/doctor-bots-presentation.txt`, `$C/bots.md`). Verify: `rg -n 'status --ready' $C/assets/doctor-bots-auto.yaml $C/assets/doctor-bots-confirm.yaml` prints one line per file. Evidence: `rg` printed `doctor-bots-auto.yaml:45` and `doctor-bots-confirm.yaml:56`, one line per file, exit 0.
- [x] T013 [P] Document `bots status --ready` with one example line per gap kind (`$S/USER-GUIDE.md`). Verify: `rg -n -e 'status --ready' $S/USER-GUIDE.md` prints at least one line. Evidence: `rg -n 'status --ready'` printed the new section 13 lines at 3074, 3077, 3078 and 3079, exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run the no-leak and no-write cases (`$T/readiness.vitest.ts`). Verify: the REQ-008 cases print 0 failed. Evidence: `-t "no leak and no write"` printed 1 passed and 12 skipped (13), exit 0, including the state-root snapshot compare.
- [x] T015 Run the unchanged-status guard (`$T/status.vitest.ts`, `$T/cli-golden-output.vitest.ts`). Verify: the REQ-011 command in `acceptance-criteria.md` prints 0 failed. Evidence: `tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/readiness.vitest.ts -t "status unchanged"` printed 1 passed and 67 skipped (68), exit 0; both existing suites passed in the targeted five-file run.
- [x] T016 Run the targeted gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts tests/status.vitest.ts tests/setup-steps.vitest.ts tests/delivery.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: initial implementation ran the five-file set at `Test Files 5 passed (5)`, `Tests 124 passed (124)`, exit 0; round 1 re-ran the eight named files at `Test Files 8 passed (8)`, `Tests 166 passed (166)`, exit 0, and `npm run typecheck` exited 0 with no diagnostic.
- [x] T017 Check the whole diff for ephemeral labels, bypass flags and stray files (all changed files). Verify: the CHK-011, CHK-013 and CHK-050 commands in this file print nothing outside the named paths. Evidence: CHK-011 and CHK-013 `git diff` scans printed nothing (exit 1); the new files scanned with the same patterns printed nothing; `git status --short` listed only allowed paths and this phase folder; scratch holds only `.gitkeep`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:phase-4 -->
## Phase 4: Review Round 1 Fixes

Each fix wrote its failing regression test first. The combined first run of `tests/readiness.vitest.ts` and `tests/command-assets.vitest.ts` printed `2 failed (2)`, `Tests 9 failed | 21 passed (30)`, exit 1, one failure per finding F-001 through F-009, before any production edit.

- [x] T018 Fix F-001: check approval for every bot, including manual-trigger bots a queued request can target (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "approval gap")` prints 0 failed. Evidence: the manual-bot case failed first with `[]` gaps where `definition-unapproved` was expected; after removing the manual skip it printed 1 passed and 18 skipped (19), exit 0.
- [x] T019 Fix F-002: report `definition-unreadable` with `id-mismatch` and stop other adapters when BOT.md `id` disagrees with its folder (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "id disagrees")` prints 0 failed. Evidence: failed first with `ready: true`; after the id check it printed 1 passed and 18 skipped (19), exit 0.
- [x] T020 Fix F-003: make the ntfy reply-path check metadata-only over vault index rows plus links and channel config, with no value resolution or keychain call (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "reads no value")` prints 0 failed. Evidence: failed first with `ntfy-reply-unset`; after switching to index-name presence for file and keychain rows it printed 1 passed and 18 skipped (19), exit 0.
- [x] T021 Fix F-004: inspect `readLinks` directly and report `channel-links-invalid` for SMS and reply-path targets when the links file cannot be read (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "unreadable links file")` prints 0 failed. Evidence: failed first with no ntfy gap and `channel-not-linked` for SMS; after the direct links check it printed 1 passed and 18 skipped (19), exit 0.
- [x] T022 Fix F-005: scan `bots/` and each bot folder for read errors so an unreadable root or folder becomes a typed `definition` gap and exit 1 (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "unreadable bots root")` prints 0 failed. Evidence: failed first with exit 0 and `bots: no bots defined`; after the scan it printed 1 passed and 18 skipped (19), exit 0, and the CLI printed a definition gap with exit 1.
- [x] T023 Fix F-006: call the install check only for enabled cron bots, wrap it in try/catch and turn an unreadable installs or agents folder into `schedule-check-unreadable` without throwing (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "unreadable installs or agents")` prints 0 failed. Evidence: failed first with an uncaught `EACCES` from `checkInstallsFor`; after the lazy guarded check it printed 1 passed and 18 skipped (19), exit 0.
- [x] T024 Fix F-007: report `channel-conversation-missing` with `edit bots/<id>/BOT.md` when a chat target has an empty conversation (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "empty channel address")` prints 0 failed. Evidence: failed first with no channel gap; after the empty-conversation check it printed 1 passed and 18 skipped (19), exit 0.
- [x] T025 Fix F-008: format unready bots with no own gaps as `host-blocked` instead of `ready` (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "host leg")` prints 0 failed. Evidence: failed first because plain output printed `host-bot\tready`; after branching on `bot.ready` it printed 1 passed and 18 skipped (19), exit 0.
- [x] T026 Fix F-009: update the doctor workflows, presentation contract and router to label bots from their `ready` field and added an asset regression case (`$C/assets/doctor-bots-auto.yaml`, `$C/assets/doctor-bots-confirm.yaml`, `$C/assets/doctor-bots-presentation.txt`, `$C/bots.md`, `$T/command-assets.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/command-assets.vitest.ts -t "labels bots from their ready field")` prints 0 failed. Evidence: failed first on the old "show each bot with no gap as ready" wording; after the asset edits it printed 1 passed and 10 skipped (11), exit 0.
<!-- /ANCHOR:phase-4 -->

---

<!-- ANCHOR:phase-5 -->
## Phase 5: Review Round 2 Fixes

Each fix wrote its failing regression test first. The combined first run of `tests/readiness.vitest.ts` with the `-t "approval-check-unreadable|--bot on an unreadable"` filter printed `Test Files 1 failed (1)`, `Tests 2 failed | 19 skipped (21)`, exit 1, one failure for F-010 and one for F-011, before any production edit.

- [x] T027 Fix F-010: wrap `checkApproval` in `approvalGaps` in a try/catch and emit one `approval-check-unreadable` approval gap with the error code so an unreadable `bots/config.json` never throws out of `botReadiness` and the other bots stay reported (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "approval-check-unreadable")` prints 0 failed. Evidence: the new case failed first with an uncaught `EACCES` from `fileDigest` through `configDigest`, `changedSince` and `checkApproval`; after the guarded call it printed `1 passed | 20 skipped (21)`, exit 0, and the full readiness suite printed 21 passed (21).
- [x] T028 Fix F-011: attach the `bots-unreadable` definition gap to the requested bot id when `--bot` is set and `bots/` cannot be read, and match the CLI unknown-id refusal against the requested id in `report.bots` so an unknown id on a readable root still exits 2 (`$L/readiness.ts`, `$B`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "requested id")` prints 0 failed. Evidence: the new case failed first with `expected [ 'bots' ] to deeply equal [ 'wanted' ]`; after the fixes it printed `1 passed | 20 skipped (21)`, exit 0, and the full readiness suite printed 21 passed (21).
- [x] T029 Fix O-3 and document O-1/O-2: correct the USER-GUIDE empty-checkout wording to say an open host gap prints only the host lines and exits 1, document the unreadable-root `--bot` behavior and `approval-check-unreadable`, and record the metadata-only reply-path limitation (the reply path decides from vault index names only, so a stored topic or answer key that is missing, unreadable or wrong is not caught) in the USER-GUIDE readiness section and `implementation-summary.md` (`$S/USER-GUIDE.md`, `implementation-summary.md`). Verify: `rg -n 'prints only the host lines|Known limitation|approval-check-unreadable|O-1 and O-2' $S/USER-GUIDE.md implementation-summary.md` prints lines from both files. Evidence: updated the section 13 wording and added the known-limitation paragraph in the USER-GUIDE and limitation 4 in the summary.
- [x] T030 Run the round 2 targeted gates and validation (`$R`). Verify: every named test file prints 0 failed, `npm run typecheck` exits 0, and `validate.sh --strict` prints `RESULT: PASSED`. Evidence: final round 2 runs with throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`: readiness 21 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed, all exit 0 (168 total); `npm run typecheck` exited 0 with no diagnostic; `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:phase-5 -->

---

<!-- ANCHOR:phase-6 -->
## Phase 6: Review Round 3 Fixes

The round 3 regression tests were written first. The filtered readiness run before the production edits printed `Test Files 1 failed (1)`, `Tests 2 failed | 21 skipped (23)`, exit 1: the direct `approval-check-unreadable` case failed on the old `bots enable approved-bot` fix line and the new CLI host-gap case failed with exit 4.

- [x] T031 Fix the CLI side of F-010: on `--ready` only, an unreadable `bots/config.json` resolves identity and state root with defaults when possible and runs `botReadiness` so approved bots get `approval-check-unreadable`; when identity cannot be resolved, print one report-level `config-unreadable` host gap naming the error code with fix `make bots/config.json readable` in plain host-line and JSON form, exit 1; other status paths keep the exit 4 refusal (`$B`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "config-unreadable host gap")` and `-t "identity resolves"` each print 0 failed. Evidence: before the fix the CLI host-gap case failed with `expected 4 to be 1`; after the fix the `config.json` filter printed `3 passed | 20 skipped (23)`, exit 0, and the host-gap filter printed `1 passed | 22 skipped (23)`, exit 0.
- [x] T032 Fix O-8: change the `approval-check-unreadable` fix line to `make bots/config.json readable, then run bots enable <id>` (`$L/readiness.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "approval-check-unreadable")` prints 0 failed. Evidence: the direct case failed first with `expected 'bots enable approved-bot' to be 'make bots/config.json readable, then run bots enable approved-bot'`; after the fix the filter printed `2 passed | 21 skipped (23)`, exit 0.
- [x] T033 Fix O-7: qualify `spec.md` REQ-007 so an unknown id is a usage refusal when `bots/` can be read while an unreadable `bots/` root reports the requested id with the `bots-unreadable` definition gap and exits 1, matching the USER-GUIDE and AC-022, and document the unreadable-config CLI behavior and updated fix line in the guide (`spec.md`, `$S/USER-GUIDE.md`). Verify: `rg -n "an unknown id is a usage refusal when" spec.md` prints the REQ-007 line. Evidence: printed the updated REQ-007 line; the guide documents the report-level `config-unreadable` gap and the `make bots/config.json readable, then run bots enable <id>` fix.
- [x] T034 Run the round 3 targeted gates and validation (`$R`). Verify: every named test file prints 0 failed, `npm run typecheck` exits 0, and `validate.sh --strict` prints `RESULT: PASSED`. Evidence: final round 3 runs with throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`: readiness 23 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed, all exit 0 (170 total); `npm run typecheck` exited 0 with no diagnostic; `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:phase-6 -->

---

<!-- ANCHOR:phase-7 -->
## Phase 7: Review Round 4 Fixes

The round 4 regression tests were written first. The filtered readiness run before the production edits printed `Test Files 1 failed (1)`, `Tests 3 failed | 1 passed | 22 skipped (26)`, exit 1: the two `--bot nosuch` unreadable-config cases exited 1 instead of 2, and the no-pinned-root case printed `approved-bot approval-check-unreadable` from the default root instead of the single host `config-unreadable` gap.

- [x] T035 Fix F-012: never substitute `defaultRepoConfig()` for an unreadable config's state root; on `--ready` with `bots/config.json` unreadable run `botReadiness` only when `SKILLED_BOTS_STATE_ROOT` is pinned in the resolved environment and identity resolves, using that pinned root, otherwise print the single host `config-unreadable` gap with fix `make bots/config.json readable` and exit 1 without selecting the default root. Update the pinned-root CLI test to approve under the configured root with a pinned job file, and add a no-pinned-root regression with a default-root approval canary (`$B`, `$T/readiness.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "state root is pinned|no pinned state root")` prints 0 failed. Evidence: before the fix the regression failed with `expected 'approved-bot\tapproval\tapproval-check-unreadable…' to be 'host\tconfig-unreadable…'`; after the fix the filter printed `Test Files 1 passed (1)`, `Tests 2 passed | 24 skipped (26)`, exit 0.
- [x] T036 Fix F-013: before the unreadable-config host-gap early return, when `--bot` is set check the id against `bots/` and return the usage refusal `no bot named <id>` with exit 2 when `bots/` can be read and has no `bots/<id>/BOT.md`, preserving the unreadable-root behavior; add plain and `--json` regressions for `--bot nosuch` on an unreadable config with unresolvable identity (`$B`, `$T/readiness.vitest.ts`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "unresolvable identity")` prints 0 failed. Evidence: before the fix both cases failed with `expected 1 to be 2`; after the fix the filter printed `Test Files 1 passed (1)`, `Tests 2 passed | 24 skipped (26)`, exit 0.
- [x] T037 Document the pinned-root unreadable-config behavior, the host-gap early return and the unknown `--bot` refusal on that path in the user guide and REQ-007 (`$S/USER-GUIDE.md`, `spec.md`). Verify: `rg -n 'pinned state root' $S/USER-GUIDE.md` and `rg -n 'cannot be read' spec.md` print matching lines. Evidence: guide line 3082 and spec.md REQ-007 name the pinned-root condition, the single host gap with fix `make bots/config.json readable`, and the unknown-id usage refusal when `bots/` can be read.
- [x] T038 Run the round 4 targeted gates and validation (`$R`). Verify: every named test file prints 0 failed, `npm run typecheck` exits 0, and `validate.sh --strict` prints `RESULT: PASSED`. Evidence: final round 4 runs each with a fresh throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`: readiness 26 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed, all exit 0 (173 total); `npm run typecheck` exited 0 with no diagnostic; `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:phase-7 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] `bots status --ready --json` on the fake world lists each gap kind once with its fix
- [x] Review findings F-001 through F-009 fixed with failing-then-passing regression tests
- [x] Review findings F-010 and F-011 fixed with failing-then-passing regression tests, O-3 wording corrected, and O-1/O-2 reply-path limitation documented
- [x] Review round 3: F-010 CLI `--ready` unreadable-config path fixed with report-level or per-bot gaps, O-8 fix line updated, and O-7 spec sentence qualified
- [x] Review round 4: F-012 pinned-root-only unreadable-config path and F-013 unknown `--bot` refusal on that path fixed with failing-then-passing regressions, guide and REQ-007 updated
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task names its blocker, and the phase cannot close until that blocker clears or the user approves a deferral recorded in `goal.md`.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 11. Evidence: spec.md holds REQ-001 through REQ-011.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^### Gap Adapters' plan.md` prints one line. Evidence: the Gap Adapters table names every adapter and check.
- [x] CHK-003 [P1] 022/004 has merged and the baseline is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line with a count. Evidence: `goal.md` section 4 records `Baseline` with `Tests 110 passed (110)` and names `hostCheckSteps(probes: HostProbes): SetupStep[]`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: `npm run typecheck` exited 0 with no diagnostic on the final code.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the command printed nothing (exit 1); the two new untracked files scanned with the same pattern also printed nothing.
- [x] CHK-012 [P1] No readiness rule is copied. Each adapter calls an existing check, except the direct links read and metadata reply-path helper that avoid resolving a value. Verify: code review of `$L/readiness.ts` names the called function for every gap reason. Evidence: `secretGaps` calls `listSecrets` and `hostKeychainProgram`; `approvalGaps` calls `checkApproval` and `digestOf`; `executorLoginGaps` calls `readSetupRecord` and `provenKinds`; `channelGapsForTarget` calls `parseTarget`, `splitChatThread`, `linkedChatTarget`, `readChannelConfig`, `readLinks`, `targetLinkedWhereRequired` and `replyPathGaps` over `listSecrets` index names only; `scheduleGaps` calls `readInstallRecord` and the lazy guarded `checkInstallsFor`; `hostRows` calls `hostCheckSteps` and `firstRunSettled`; `definitionGap` wraps `readDefinition`, `scanBotFolders` and the id-mismatch check.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: printed nothing (exit 1); new files scanned the same way printed nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 through AC-025 each read `Met` with observed results and `Closeable: Yes`.
- [x] CHK-021 [P0] The targeted suites pass. Verify: the T016 command prints 0 failed. Evidence: round 4 final runs of the eight named files each printed 0 failed and exit 0 (readiness 26 passed, cli-golden-output 1 passed, delivery 36 passed, setup-steps 20 passed, status 54 passed, command-assets 11 passed, cli-setup 21 passed, hub-routing 4 passed; 173 total); typecheck exited 0.
- [x] CHK-022 [P1] The four edge cases in spec.md each have a test, plus the round 1, round 2, round 3 and round 4 regression cases. Verify: `tests/readiness.vitest.ts` holds one case per edge case and prints 0 failed. Evidence: the no-bots CLI case prints `bots: no bots defined`; the 50-bot case prints one line per gap and exits 1; the `secret-store-unreadable` case keeps other bots unaffected; the desktop-off-macOS case carries `desktop unavailable on linux`; the readiness suite printed 26 passed (26), including the round 1 regression cases for F-001 through F-009, the round 2 cases for F-010 and F-011, the round 3 CLI unreadable-config cases, and the round 4 cases for F-012 and F-013.
- [x] CHK-023 [P1] No test touches a real account, network service or host. Verify: `rg -n -e 'https://' -e 'api\.' $T/readiness.vitest.ts` prints nothing a test calls. Evidence: the search printed nothing (exit 1).
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

Review round 1 findings F-001 through F-009, review round 2 findings F-010 and F-011, review round 3's remaining F-010 CLI path and observations O-7 and O-8, and review round 4 findings F-012 and F-013 are all fixed, each regression test failing before the production edit and passing after it; the round 2 observation O-3 wording is corrected and O-1/O-2 are recorded as a known limitation.

| Finding | Class | Status | Evidence |
|---------|-------|--------|----------|
| F-001 | P1 | Fixed | Manual-trigger bots call `checkApproval`; `approval gap` case 1 passed, 18 skipped (19), exit 0 |
| F-002 | P1 | Fixed | Folder/id disagreement reports one `definition` gap with `id-mismatch`; `id disagrees` case 1 passed, 18 skipped (19), exit 0 |
| F-003 | P1 | Fixed | ntfy reply path reads index row presence only for file and keychain backends, never values or keychain; `reads no value` case 1 passed, 18 skipped (19), exit 0 |
| F-004 | P2 | Fixed | Direct `readLinks` failure reports `channel-links-invalid` for ntfy and SMS targets; `unreadable links file` case 1 passed, 18 skipped (19), exit 0 |
| F-005 | P1 | Fixed | Unreadable `bots/` root or bot folder reports a `definition` gap and exit 1; `unreadable bots root` case 1 passed, 18 skipped (19), exit 0 |
| F-006 | P1 | Fixed | Lazy guarded install check turns unreadable installs or agents folder into `schedule-check-unreadable`, never throws, and is skipped when no cron bot exists; `unreadable installs or agents` case 1 passed, 18 skipped (19), exit 0 |
| F-007 | P2 | Fixed | Empty chat address reports `channel-conversation-missing` with `edit bots/<id>/BOT.md`; `empty channel address` case 1 passed, 18 skipped (19), exit 0 |
| F-008 | P1 | Fixed | `formatReadiness` branches on `bot.ready` and prints `host-blocked` under an open host gap; `host leg` case 1 passed, 18 skipped (19), exit 0 |
| F-009 | P2 | Fixed | Doctor YAML, presentation and router label bots from `ready: true`/`ready: false` and document host-blocked; command-assets readiness case 1 passed, 10 skipped (11), exit 0 |
| F-010 | P1 | Fixed | Guarded `checkApproval` turns unreadable `bots/config.json` into one `approval-check-unreadable` approval gap with the error code (`EACCES`), and the CLI `--ready` path exits 1 with per-bot `approval-check-unreadable` gaps when identity resolves or one host `config-unreadable` gap when it cannot; `config.json` filter 3 passed, 20 skipped (23), exit 0 |
| F-011 | P2 | Fixed | With `--bot` and an unreadable `bots/` root the report names only the requested id with the `bots-unreadable` gap; the CLI unknown-id refusal matches the requested id so a readable root still exits 2; `requested id` case 1 passed, 22 skipped (23), exit 0 |
| O-3 | Observation | Fixed | USER-GUIDE says an empty checkout with an open host gap prints only the host lines and exits 1, and names `approval-check-unreadable` and the unreadable-root `--bot` behavior; O-1/O-2 recorded as a known limitation in USER-GUIDE and `implementation-summary.md` |
| O-7 | Observation | Fixed | `spec.md` REQ-007 qualifies the unknown-id usage refusal with the readable-root condition and names the unreadable-root requested-id gap, matching the USER-GUIDE and AC-022 |
| O-8 | Observation | Fixed | `approval-check-unreadable` fix reads `make bots/config.json readable, then run bots enable <id>`; `approval-check-unreadable` filter 2 passed, 21 skipped (23), exit 0 |
| F-012 | P1 | Fixed | Unreadable-config `--ready` runs `botReadiness` only with a pinned `SKILLED_BOTS_STATE_ROOT` and resolved identity, else one host `config-unreadable` gap with no default-root read; `state root is pinned\|no pinned state root` filter 2 passed, 24 skipped (26), exit 0 |
| F-013 | P2 | Fixed | With a readable `bots/` folder and unreadable config, `--bot nosuch` is usage exit 2 in plain and JSON while an unreadable root keeps the host-gap behavior; `unresolvable identity` filter 2 passed, 24 skipped (26), exit 0 |
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing outside test fakes. Evidence: the command printed nothing (exit 1); the fake value in the new test is assigned to a helper parameter, not a secret literal on a changed line.
- [x] CHK-031 [P0] No secret value is read or shown. Verify: the REQ-008 leak case prints 0 failed, `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "reads no value")` prints 0 failed, and `rg -n 'resolveSecret|knownSecretValues' $L/readiness.ts` prints nothing. Evidence: the leak case passed; the metadata-only reply-path case passed for file and keychain index rows with no value files; the search printed nothing (exit 1).
- [x] CHK-032 [P0] The report writes nothing. Verify: the REQ-008 snapshot case prints 0 failed. Evidence: the file list, sizes and mtimes before and after the direct and CLI reads compared equal in the passing `no leak and no write` case.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or this file. Evidence: all eleven paths in spec.md's Files to Change are named in plan.md and this file; `tests/setup-steps.vitest.ts` is added by T005 inside the allowed tests folder.
- [x] CHK-041 [P1] The user guide and the doctor route describe the option. Verify: `rg -n 'status --ready' $S/USER-GUIDE.md $C/bots.md` prints a line in each file. Evidence: printed `USER-GUIDE.md:3074` and `bots.md:36`, exit 0; the guide and doctor assets also document the host-blocked line, metadata-only reply path, approval for manual bots, empty-address and unreadable-source gaps.
- [x] CHK-042 [P2] The doctor mirror stays in step. Verify: `/doctor:runtime-mirrors` reports no drift for `doctor/bots.md`. Evidence: `.opencode/commands/doctor` is a symlink to `.skilled/commands/doctor`; `stat -f '%i'` on both `doctor/bots.md` paths returned the same inode `1892940206`, so there is no separate mirrored copy to drift.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside spec.md's Files to Change and this folder. Evidence: `git status --short` listed only the eleven files named in spec.md's Files to Change, `tests/setup-steps.vitest.ts` from T005, and this phase folder; no temp file was created outside them.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: printed only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 8 | 8/8 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
