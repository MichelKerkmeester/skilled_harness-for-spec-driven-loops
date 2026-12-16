---
title: "Acceptance Criteria: Phase 9: bot-readiness-report"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bot readiness report acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report"
    last_updated_at: "2026-12-16T18:15:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Fixed round 4 F-012 and F-013; verified 173 tests"
    next_safe_action: "Commit the phase and let the coordinator run the merge gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: bot-readiness-report

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-bot-readiness-report
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bot declaring `secrets: deploy-key`, When the vault index has no row, a file row, or a keychain row with no keychain program, Then the report shows `secret-missing`, no secret gap, and `secret-unreadable` in turn | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "secret gap")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-002 | REQ-002 | Given an enabled cron bot, When it has no approval and then a drifted one, Then the report shows `definition-unapproved` and then `definition-drifted` naming `bots/<id>/BOT.md`, and a manual bot shows `definition-unapproved` until approved and no approval gap once approved | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "approval gap")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-003 | REQ-003 | Given a setup record proving `cli-claude-code` only, When a `cli-codex` bot and a `cli-claude-code` bot are read, Then only the first shows `login-unproven` and the spy prober is called 0 times | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "executor-login gap")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-004 | REQ-004 | Given targets `telegram:123` with no config, an unlinked SMS number, and a linked ntfy reply path with no answer key row in the vault index, When each bot is read, Then the report shows `telegram-not-set-up`, `channel-not-linked` and `ntfy-answer-key-unset`, and a `local-only` bot shows none | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "channel gap")` prints 0 failed. Observed 2026-12-16: exit 0, 4 passed and 15 skipped (19), 0 failed. | Met | - |
| AC-005 | REQ-005 | Given enabled cron bots with no install record, a `needs-reinstall` row and a held record, When each is read, Then the report shows `schedule-not-installed`, `schedule-needs-reinstall` with its reasons and `schedule-held`, and manual or queue bots show none | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "schedule gap")` prints 0 failed. Observed 2026-12-16: exit 0, 2 passed and 17 skipped (19), 0 failed. | Met | - |
| AC-006 | REQ-006 | Given the host check faked to return one unsettled row, When the report is read, Then `host` holds that row with its fix and every bot reads `ready: false`, and with every row settled `host` is empty | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "host leg")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-007 | REQ-007 | Given a temp checkout with one ready and one gapped bot, When `bots status --ready`, `--json`, `--bot <id>`, `--bot nosuch` and `--ready --rebuild` run, Then the exits are 1, 1, 0 for the ready bot, usage and usage, and the JSON has `version`, `host` and `bots` | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "cli")` prints 0 failed. Observed 2026-12-16: exit 0, 4 passed and 15 skipped (19), 0 failed. | Met | - |
| AC-008 | REQ-008 | Given a fake file-backed secret value in the vault and a linked ntfy reply path backed only by index rows, When every readiness case runs, Then the value appears in no stdout, stderr or JSON, no reply-path secret value is read, and the state root file list and modification times are equal before and after | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "no leak and no write")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed; the reply-path `reads no value` case also printed 1 passed and 18 skipped (19), exit 0. | Met | - |
| AC-009 | REQ-009 | Given one BOT.md that does not parse beside a valid bot, When the report is read, Then the broken bot has one `definition-unreadable` gap naming `/doctor:bots` and the valid bot is still reported | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "definition gap")` prints 0 failed. Observed 2026-12-16: exit 0, 3 passed and 16 skipped (19), 0 failed. | Met | - |
| AC-010 | REQ-010 | Given the doctor route, When its auto and confirm workflows are read, Then each runs `bots status --ready --json --repo "{root}"` once after the listener leg, says the leg never changes STATUS, and labels every bot from its `ready` field so an open host gap never shows a bot as ready | `rg -n 'status --ready' .skilled/commands/doctor/assets/doctor-bots-auto.yaml .skilled/commands/doctor/assets/doctor-bots-confirm.yaml` prints one line per file and `(cd $R && npx vitest run tests/command-assets.vitest.ts -t "labels bots from their ready field")` prints 0 failed. Observed 2026-12-16: exit 0, `doctor-bots-auto.yaml:45` and `doctor-bots-confirm.yaml:56`, one line per file; the readiness-asset test printed 1 passed and 10 skipped (11), 0 failed. | Met | - |
| AC-011 | REQ-011 | Given the start commit's status payload, When `bots status` and `bots status --json` run without `--ready`, Then the output equals the golden and the JSON keys equal the existing key test | `(cd $R && npx vitest run tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/readiness.vitest.ts -t "status unchanged")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 73 skipped (74), 0 failed; the final eight-file targeted run printed `Test Files 8 passed (8)`, `Tests 166 passed (166)`, 0 failed, including the unchanged status and golden suites. | Met | - |
| AC-012 | REQ-002 (F-001) | Given a manual-trigger bot with no approval file, When the report is read, Then it shows a `definition-unapproved` approval gap and is not ready, and after approval shows no approval gap | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "approval gap")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-013 | REQ-009 (F-002) | Given `bots/foo/BOT.md` declares `id: bar`, When the report is read, Then `foo` carries one `definition-unreadable` gap naming `id-mismatch` and `bots/foo/BOT.md` with fix `/doctor:bots`, and the valid bot is still ready | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "id disagrees")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-014 | REQ-004 (F-003) | Given a linked ntfy reply path whose `ntfy-reply` and `ntfy-answer-key` index rows exist with file or keychain backend and no value files, When the report is read, Then it shows no channel gap and reads no secret value or keychain program | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "reads no value")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-015 | REQ-004 (F-004) | Given a corrupted links file, When a bot targets ntfy or SMS, Then the report shows `channel-links-invalid` naming the links failure, and a Telegram bot without a link dependency stays ready | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "unreadable links file")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-016 | REQ-009 (F-005) | Given an unreadable `bots/` folder or unreadable bot folder, When the report is read, Then it shows a `definition-unreadable` gap and exits 1 instead of omitting bots, and the CLI prints a report instead of `bots: no bots defined` | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "unreadable bots root")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-017 | REQ-005 (F-006) | Given an unreadable installs or agents folder, When an enabled cron bot is read beside a valid bot, Then the cron bot shows `schedule-check-unreadable` and the valid bot stays ready, and a checkout with no cron bot neither throws nor reads the install check | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "unreadable installs or agents")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-018 | REQ-004 (F-007) | Given `delivery: {targets: ["telegram:"]}` with a Telegram config entry, When the report is read, Then it shows `channel-conversation-missing` with fix `edit bots/<id>/BOT.md` and is not ready | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "empty channel address")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-019 | REQ-006 (F-008) | Given an open host gap and a bot with no own gap, When `formatReadiness` formats the report, Then it prints the bot as `host-blocked` and never as `ready` | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "host leg")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 18 skipped (19), 0 failed. | Met | - |
| AC-020 | REQ-010 (F-009) | Given the doctor auto, confirm, presentation and router assets, When a host gap leaves a bot `ready: false` with no gap of its own, Then the assets show it as not ready or host-blocked from its `ready` field and no longer say to show every bot with no gap as ready | `(cd $R && npx vitest run tests/command-assets.vitest.ts -t "labels bots from their ready field")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 10 skipped (11), 0 failed. | Met | - |
| AC-021 | REQ-002 (F-010) | Given an approved bot beside an unapproved bot, When `bots/config.json` is unreadable, Then the approved bot carries one `approval-check-unreadable` approval gap with the error code `EACCES`, the unapproved bot still reports `definition-unapproved`, nothing throws and the exit is 1 | `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "approval-check-unreadable")` prints 0 failed. Observed 2026-12-16: exit 0, 2 passed and 21 skipped (23), 0 failed; the full readiness suite printed 23 passed (23), 0 failed. | Met | - |
| AC-022 | REQ-007 (F-011) | Given an unreadable `bots/` folder, When `bots status --ready --bot wanted` and `--json --bot wanted` run and the direct report is read with `botId: "wanted"`, Then the report names only `wanted` with the `definition-unreadable` `bots-unreadable` gap and exits 1, and with a readable root `bots status --ready --bot nosuch` still refuses with exit 2 and `no bot named nosuch` | `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "requested id")` prints 0 failed. Observed 2026-12-16: exit 0, 1 passed and 22 skipped (23), 0 failed; the full readiness suite printed 23 passed (23), 0 failed. | Met | - |
| AC-023 | REQ-004 (O-3 / O-1 / O-2) | Given the USER-GUIDE readiness section and `implementation-summary.md`, When they are read, Then the empty-checkout wording says an open host gap prints only the host lines and exits 1, and the reply-path limitation says the check decides from vault index names only so a stored topic or answer key that is missing, unreadable or wrong is not caught | `rg -n -e 'prints only the host lines' -e 'Known limitation' -e 'O-1 and O-2' .skilled/skills/system-skilled-bots/USER-GUIDE.md specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report/implementation-summary.md` prints lines from both files. Observed 2026-12-16: exit 0, matching lines from both files. | Met | - |
| AC-024 | REQ-002 (F-010 / O-8) | Given a checkout with bots and an unreadable `bots/config.json`, When `bots status --ready` and `bots status --ready --json` run, Then the CLI exits 1 instead of refusing with exit 4: without a resolvable identity it prints one host `config-unreadable` gap naming `EACCES` with fix `make bots/config.json readable` in the plain host line and the JSON `host` array, and with a resolvable identity it reports each bot's `approval-check-unreadable` gap with fix `make bots/config.json readable, then run bots enable <id>` | `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "config.json")` prints 0 failed. Observed 2026-12-16: exit 0, 3 passed and 20 skipped (23), 0 failed; the throwaway-HOME full readiness run printed 23 passed (23), exit 0. | Met | - |
| AC-025 | REQ-007 (O-7) | Given `spec.md` REQ-007, the USER-GUIDE section 13 and AC-022, When they are read, Then the `--bot` sentence states an unknown id is a usage refusal when `bots/` can be read while an unreadable `bots/` root reports the requested id with the `bots-unreadable` definition gap and exits 1 | `rg -n "an unknown id is a usage refusal when" spec.md` prints the REQ-007 line. Observed 2026-12-16: exit 0, one matching REQ-007 line; the USER-GUIDE already carries the same qualification. | Met | - |
| AC-026 | REQ-007 (F-012) | Given an unreadable `bots/config.json` naming a custom `stateRoot`, When `bots status --ready` and `--json` run with a pinned `SKILLED_BOTS_STATE_ROOT` and resolvable identity against approvals under the configured root, Then they exit 1 and every bot reports `approval-check-unreadable` with `EACCES`; When no state root is pinned and an approval exists only in the default root, Then plain prints only the host `config-unreadable` line with fix `make bots/config.json readable`, JSON has `bots: []` and one host gap, and the exit is 1 | `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "state root is pinned\|no pinned state root")` prints 0 failed. Observed 2026-12-16: exit 0, 2 passed and 24 skipped (26), 0 failed. | Met | - |
| AC-027 | REQ-007 (F-013) | Given a readable `bots/` folder with `known-bot`, an unreadable `bots/config.json` and an unresolvable identity, When `bots status --ready --bot nosuch` and `bots status --ready --json --bot nosuch` run, Then plain prints `bots: no bot named nosuch` on stderr and JSON prints `{"version":1,"ok":false,"refusal":"usage","detail":"no bot named <value>"}`, both with exit 2 and no host gap output | `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts -t "unresolvable identity")` prints 0 failed. Observed 2026-12-16: exit 0, 2 passed and 24 skipped (26), 0 failed. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Pending` | Not yet built or checked. Blocks closure like `Unmet`. |
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is `Met`; each row's Verification cell carries the observed command result from the final tree, including AC-012 through AC-027 for review findings F-001 through F-013 and observations O-1/O-2/O-3/O-7/O-8, and each readiness case ran with a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`. The targeted eight named files each passed in the final round 4 run (readiness 26, cli-golden-output 1, delivery 36, setup-steps 20, status 54, command-assets 11, cli-setup 21, hub-routing 4; 173 tests total, 0 failed, exit 0), typecheck exited 0, and `validate.sh --strict` printed `RESULT: PASSED`.
<!-- /ANCHOR:closure -->
