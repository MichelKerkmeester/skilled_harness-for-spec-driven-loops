---
title: "Acceptance Criteria: Vibe native file-mode sign-in"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vibe native sign-in acceptance criteria"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Vibe native file-mode sign-in

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 017/007-vibe-native-sign-in
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Vibe dispatch, When the runner starts it, Then the fresh `VIBE_HOME` holds both native sign-in files and the child runs with the three file-store switches and no `MISTRAL_API_KEY` | `.skilled/skills/system-deep-loop/runtime/tests/unit/vibe-account-home.vitest.ts` and `quota-failover-run.vitest.ts` and `fanout-run.vitest.ts` pass | Met | - | 3df71d8cb50 |
| AC-002 | REQ-002 | Given a run that refreshed its token, When the run ends, Then the native home holds the later `expires_at` under the writer lock and an older token never replaces it | `.skilled/skills/system-deep-loop/runtime/tests/unit/vibe-account-home.vitest.ts` copy-back cases and `quota-failover-run.vitest.ts` copy-back case pass | Met | - | 3df71d8cb50 |
| AC-003 | REQ-003 | Given a machine with no native sign-in, When a Vibe run starts, Then it fails with `sign in with: VIBE_TOKEN_STORE=file vibe --setup` | `.skilled/skills/system-deep-loop/runtime/tests/unit/vibe-account-home.vitest.ts`, `quota-failover-run.vitest.ts` and `fanout-run.vitest.ts` missing-sign-in cases pass | Met | - | 3df71d8cb50 |
| AC-004 | REQ-004 | Given a `vibeHome` pool entry or a Vibe lineage, When the pool registry loads, Then it refuses the entry and leaves the Vibe lineage in no pool | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts` passes | Met | - | 3df71d8cb50 |
| AC-005 | REQ-005 | Given a Vibe usage-limit export, When the run or lineage settles, Then a clear usage-limit message names no rotation and no `quota_reroute` or `quota_account_exhausted` row is written | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts` and `fanout-run.vitest.ts` usage-limit cases pass | Met | - | 3df71d8cb50 |
| AC-006 | REQ-006 | Given the cli-mistral-vibe and deep-loop docs and catalogs, When a reader searches for a retired Vibe pool route, Then no route describes a pool or a second Vibe account and the native sign-in is documented | Documentation check finds no Vibe pool guidance in the changed docs and both packet validations pass | Met | - | 3df71d8cb50 |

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

Every criterion is Met. One native account replaces the retired Vibe pool model.
<!-- /ANCHOR:closure -->
