---
title: "Acceptance Criteria: Vibe shared keychain sign-in"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vibe native sign-in acceptance criteria"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Vibe shared keychain sign-in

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
| AC-001 | REQ-001 | Superseded by ADR-002: the runner once seeded both native sign-in files and set three file-store switches | Superseded by the shared keychain sign-in tests in AC-007 | Superseded | ADR-002 | 3df71d8cb50 |
| AC-002 | REQ-002 | Superseded by ADR-002: a Vibe run once copied a newer token back to the native home under a writer lock | The copy-back lock and helper are removed, covered by AC-007 | Superseded | ADR-002 | 3df71d8cb50 |
| AC-003 | REQ-003 | Superseded by ADR-002 and replaced by AC-008: a Vibe run with no sign-in must fail with an error ending `sign in with vibe --setup` | Superseded by the keychain missing-sign-in cases in AC-008 | Superseded | ADR-002 | 3df71d8cb50 |
| AC-004 | REQ-004 | Given a `vibeHome` pool entry or a Vibe lineage, When the pool registry loads, Then it refuses the entry and leaves the Vibe lineage in no pool | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts` passes | Met | - | 3df71d8cb50 |
| AC-005 | REQ-005 | Given a Vibe usage-limit export, When the run or lineage settles, Then a clear usage-limit message names no rotation and no `quota_reroute` or `quota_account_exhausted` row is written | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts` and `fanout-run.vitest.ts` usage-limit cases pass | Met | - | 3df71d8cb50 |
| AC-006 | REQ-006 | Given the cli-mistral-vibe and deep-loop docs and catalogs, When a reader searches for a retired Vibe pool route, Then no route describes a pool or a second Vibe account and the shared keychain sign-in is documented | Documentation check finds no Vibe pool guidance or file-token seeding instruction in the changed docs and packet validation passes | Met | - | 6eebe038db6 |
| AC-007 | REQ-008 | Given a Vibe dispatch, When the runner starts it in its own fresh temp `VIBE_HOME` with the repo config and rendered hooks, Then the child has no `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` or `MISTRAL_API_KEY`, no token file is seeded or copied back, and the run reads the shared keychain sign-in `ai.mistral.vibe.oidc` with no machine-wide lock | `.skilled/skills/system-deep-loop/runtime/tests/unit/vibe-account-home.vitest.ts` (9 passed), `quota-failover-run.vitest.ts` (16 passed), `fanout-run.vitest.ts` (257 passed), `dispatch-iteration.vitest.ts` (50 passed, 7 skipped) and `executor-audit.vitest.ts` (95 passed) pass | Met | - | 6eebe038db6 |
| AC-008 | REQ-009 | Given a machine with no keychain sign-in entry, When a Vibe run starts, Then the check runs `security find-generic-password -s ai.mistral.vibe.oidc` without printing the secret and fails with an error ending `sign in with vibe --setup`, while a usage limit ends the run with no rotation | `vibe-account-home.vitest.ts` keychain and missing-sign-in cases, `quota-failover-run.vitest.ts` missing-sign-in and usage-limit cases and `fanout-run.vitest.ts` missing-sign-in and usage-limit cases pass | Met | - | 6eebe038db6 |
| AC-009 | REQ-010 | Given a Vibe dispatch that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1`, When the shared rule engine evaluates it, Then the `shared-keychain-sign-in` rule blocks with a message saying to drop them and use the keychain sign-in, and an ordinary keychain dispatch passes | `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` reports tests 60, pass 60, fail 0 and the sidecar prints 8 rules including `shared-keychain-sign-in` | Met | - | 6eebe038db6 |
| AC-010 | REQ-011 | Given the cli-mistral-vibe docs, references, playbooks, feature catalogs, fallback-router catalog and playbook, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` and skill changelogs, When a reader searches for the Vibe sign-in, Then they describe the shared macOS Keychain sign-in across concurrent runs, the new rule and the patch-step changelog entries, with no private token-copy instruction | Doc validators pass, `check-documentation-drift.cjs` prints `"errors": []`, and `validate.sh --strict` prints `RESULT: PASSED` | Met | - | 6eebe038db6 |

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

Every criterion is Met or Superseded by ADR-002. One shared macOS Keychain sign-in serves every concurrent Vibe run, and the retired Vibe pool model is gone.
<!-- /ANCHOR:closure -->
