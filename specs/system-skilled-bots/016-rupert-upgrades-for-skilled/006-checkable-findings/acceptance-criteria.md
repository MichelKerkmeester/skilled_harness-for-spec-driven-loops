---
title: "Acceptance Criteria: Phase 6: checkable-findings"
description: "The checks this packet must satisfy before it may close."
trigger_phrases:
  - "checkable findings acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-checkable-findings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions:
      - "Outcome values are right, wrong and unclear. An unclear claim counts apart in the report and is not due again"
      - "One review item exists for each outcome. No batch review exists"
      - "Comparing each number with the run log stays out of scope and is a known limit"
      - "The claim-judge recipe runs daily by default with schedule 0 9 * * *"
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: checkable-findings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a `BOT.md` with `claims` absent, false, true or a string, When the definition checker reads it, Then absent and false read as off, true reads as on and a string is refused `definition.claims-invalid`. Given a run of a bot without `claims: true`, When its answer prints a claim marker, Then no claim item is created | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims-run.vitest.ts -t "claims key"` exits 0 and prints no `failed` | Unmet | - | - |
| AC-002 | REQ-002 | Given a confirmed claim for a bot, When the state root is read, Then `<state-root>/<identity>/claims/<botId>.json` exists at mode `600` in a `700` folder with `claim`, `evidence`, `refutes`, `due` and `measure` set and `outcome` set to `pending`. The only outcome values are `pending`, `right`, `wrong` and `unclear`. Given no file, When a read or due check runs, Then no folder or file is created. Given an unsafe bot id, Then the path call refuses `bot-id-invalid` | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts -t "claims file"` exits 0 and prints no `failed` | Unmet | - | - |
| AC-003 | REQ-003 | Given a completed opted-in run with a valid `[CLAIM]` line, When the runner ends the run, Then one `claim-proposal` item is written under `claim-proposals` with the proposing run id attached and confirm writes the claim once. Given a missing field, bad date, unknown run, failed run, secret literal or hidden character, Then a named post-run cause is recorded and no item or write exists. Given reject, Then no claim is written | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims-run.vitest.ts -t "claim marker"` exits 0 and prints no `failed` | Unmet | - | - |
| AC-004 | REQ-004 | Given a completed opted-in run with a valid `[CLAIM-OUTCOME]` line for a pending claim, When the operator confirms, Then the claim outcome changes to `right`, `wrong` or `unclear` once with `outcomeAt` and the note. One review item exists for each outcome and no batch review exists. Given reject, Then the claim stays `pending`. Given an unknown claim, a judged claim or a bad outcome, Then a named post-run cause is recorded and no item is created. Given an `unclear` outcome, Then the claim is final and is not due again | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims-run.vitest.ts -t "claim outcome"` exits 0 and prints no `failed` | Unmet | - | - |
| AC-005 | REQ-005 | Given no due claim or no claims file, When `node .skilled/bin/bots.cjs claim due <bot-id>` runs, Then it prints `[SILENT]` and exits 0 and creates no file. Given a due pending claim, Then it prints one line and exits 0. Given an unclear claim, Then `due` does not return it. Given one right and one wrong confirmed outcome, When `node .skilled/bin/bots.cjs claim report <bot-id>` runs, Then it prints `1 right of 2 judged (50%)`. Given one unclear claim, Then the report counts it apart from the judged count and the pending count. All three commands stay open inside a bot run | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims-run.vitest.ts -t "claim commands"` exits 0 and prints no `failed` | Unmet | - | - |
| AC-006 | REQ-006 | Given the recipe gallery, When `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` runs, Then it prints `PASS: claim-judge` and exits 0. When the recipe is checked, Then it has `claims: true`, required `bot_id` and `target_bot`, an optional `schedule` defaulting to `0 9 * * *` so the judge runs daily by default, a precheck using `node .skilled/bin/bots.cjs claim due` and an operator line with the report command | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: claim-judge` | Unmet | - | - |
| AC-007 | REQ-007 | Given a `claim-proposal` item, When an operator answers in a chat, Then only reject is offered and confirm is refused `approval-not-shown`. When a bot child calls any claim read command, Then it works. When a bot child calls a claim write form, Then no such form exists and the CLI exits 2 | `rg -n "claim-proposal" .skilled/skills/system-skilled-bots/backend/lib/channel-approval.ts` prints 1 line and `node .skilled/bin/bots.cjs claim add x` exits 2 | Unmet | - | - |
| AC-008 | REQ-008 | Given the docs, When they are searched, Then `USER-GUIDE.md` names the key, both markers, the review, the three read commands and the recipe. The feature catalog links the claims entry. The playbook lists the claims scenario under the next free BOT number. The recipe README lists `claim-judge`. The changelog file of the next version in `changelog/` has the new entry and `SKILL.md` carries its version. No shared doc names a model or provider | `rg -n "claim-proposal\|claim-judge\|bots claim" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/assets/recipes/README.md` prints at least 1 line in each file or folder and `rg -n "claim" .skilled/skills/system-skilled-bots/changelog` prints at least 1 line | Unmet | - | - |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 is unmet and the build of this phase has not started.
<!-- /ANCHOR:closure -->
