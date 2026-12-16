---
title: "Acceptance Criteria: Add natural-language change-setting triggers for /doctor:env"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "doctor env change setting routing acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing"
    last_updated_at: "2026-12-15T22:50:00Z"
    last_updated_by: "doctor-env-change-setting-routing-author"
    recent_action: "Implemented change-setting triggers and verified all criteria"
    next_safe_action: "None, packet complete"
    blockers: []
    key_files:
      - ".skilled/commands/doctor/_routes.yaml"
      - ".skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-doctor-env-change-setting-routing"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Add natural-language change-setting triggers for /doctor:env

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-doctor-env-change-setting-routing
**Level:** 2
**Status:** Complete
**Date:** 2026-12-15
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the `/doctor:env` route in `.skilled/commands/doctor/_routes.yaml`, When the trigger phrases are checked, Then they include three-or-more-word change-setting phrases and both `route-validate.sh` and `doctor-phrase-reach.cjs` exit 0 | Observed 2026-12-15: `.skilled/commands/doctor/_routes.yaml:840` and `.skilled/commands/doctor/_routes.yaml:850` hold the new trigger and lead phrases; `route-validate.sh` printed `OK: route-validate — 32 routes validated, 11 warnings` (exit 0); `doctor-phrase-reach.cjs` printed `STATUS=OK phrases=280 bridges=36` (exit 0) | Met | - |
| AC-002 | REQ-002 | Given plain-language prompts `change a setting`, `change my setting`, `change session handover threshold` and `change an environment variable`, When `advisor_recommend` scores them, Then each response lists `command-doctor-env` with runnable `/doctor:env list`, and `derive-command-bridges.cjs --check` exits 0 | Observed 2026-12-15: `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:147` and `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json:1196` carry the new keywords; advisor JSON listed `command-doctor-env command=/doctor:env list` first for all eight change-setting prompts; `derive-command-bridges.cjs --check` reported `status: fresh` (exit 0) | Met | - |
| AC-003 | REQ-003 | Given the doctor routing accuracy prompt set, When it runs after the route change, Then the new change-setting prompts are covered and no previously pinned doctor routing row is lost | Observed 2026-12-15: `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl:79` starts the eight `B-env-change` rows; `npx vitest run tests/doctor-routing-slice.vitest.ts` passed 2/2 tests and `npx vitest run tests/doctor-command-bridges.vitest.ts tests/doctor-routing-slice.vitest.ts` passed 7/7 tests | Met | - |
| AC-004 | REQ-004 | Given the repo user documentation, When a user reads the environment settings guidance, Then it says a user can ask the AI to change a setting and that `/doctor:env <VARIABLE>` shows and saves a confirmed preference | Observed 2026-12-15: `README.md:681`, `.skilled/skills/system-skilled-doctor/README.md:43` and `.skilled/commands/doctor/env.md:10` all carry the plain-language and `/doctor:env <VARIABLE>` wording | Met | - |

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

All four acceptance criteria are Met with observed evidence.
<!-- /ANCHOR:closure -->
