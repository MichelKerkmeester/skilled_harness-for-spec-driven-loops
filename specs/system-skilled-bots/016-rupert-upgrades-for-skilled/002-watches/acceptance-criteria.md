---
title: "Acceptance Criteria: Phase 2: watches"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "watches acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches"
    last_updated_at: "2026-12-30T09:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-watches"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: watches

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-watches
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a rule file and a temp state root, When `bots watch check <rule file>` runs, Then the state file sits at `<identity>/watches/<rule id>.json` with mode 0600 and an invalid rule exits 4 with `watch-rule-invalid` and no state write | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts tests/cli-watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-002 | REQ-002 | Given a rule with `direction: above`, When two readings are at or above `fire_at` and the second check is at or after `since` plus `lasting_seconds`, Then the state moves armed to lasting and fires. A reading between the thresholds keeps both the state and `since` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-003 | REQ-003 | Given `direction: below` and readings at exactly `fire_at` and exactly `clear_at`, When the checks run, Then `fire_at` fires and `clear_at` clears. A rule with `clear_at` on the wrong side exits 4 | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-004 | REQ-004 | Given a rule that fires, When the firing check and the next checks run, Then the first prints `watch <id> fired: <reading>` with no `[SILENT]`, the next prints `[SILENT]` in cooling and after cooling a still-high reading starts a new lasting period | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-005 | REQ-005 | Given a missing reading by non-zero exit, timeout or invalid JSON, When the check runs, Then it prints `[SILENT]`, exits 0 and leaves the state file bytes unchanged | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-006 | REQ-006 | Given a rule with `record: true` and a reading above `fire_at`, When three checks run, Then all three print `[SILENT]` and the state stays armed with `lastReading` and `observedAt` stored | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-007 | REQ-007 | Given a bot whose precheck is `bots watch check <rule file>`, When the check is quiet the run is refused `precheck-silent` and when it fires the run dispatches. A bot child calling the verb exits 2 with `bots: child-write-refused` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-008 | REQ-008 | Given a run with `SKILLED_BOTS_STATE_ROOT` or pinned job values set, When the watch precheck runs, Then the runner passes its resolved state root and identity under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY` only, with no secret and no other variable added, and the watch reads and writes the same state root and identity the runner resolved | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-watch.vitest.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-009 | REQ-009 | Given the finished change, When `git diff --name-only` runs over the scheduler files, Then no scheduler file changed and the 15-minute cron floor test still passes | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cron-translator.vitest.ts && git diff --name-only -- .skilled/skills/system-skilled-bots/backend/lib/installer.ts .skilled/skills/system-skilled-bots/backend/lib/plist-render.ts .skilled/skills/system-skilled-bots/backend/lib/cron-translator.ts`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-010 | REQ-010 | Given the watch recipe, When the recipe gate and smoke test run, Then the recipe takes the command as a required `watch_command` value the operator fills in, the gate prints `PASS: watch-check` and the smoke run passes in record-only setup | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: watch-check` and `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |
| AC-011 | REQ-011 | Given the finished change, When the docs checks and the backend suites run on macOS and Linux, Then the user guide, feature catalog, the manual playbook scenario under the next free BOT number and the changelog file of the next version hold the watch text and the suites exit 0 on both systems | `rg -n "watch" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/runs/watch-check.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog`. Passed on macOS and Linux in GitHub run 52888568263 | Met | - | 1424c0278ad |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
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

Every row is met.
<!-- /ANCHOR:closure -->
