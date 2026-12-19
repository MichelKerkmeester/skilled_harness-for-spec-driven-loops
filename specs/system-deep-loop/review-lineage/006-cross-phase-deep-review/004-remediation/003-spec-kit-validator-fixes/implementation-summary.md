---
title: "Implementation Summary: Phase 3: spec-kit-validator-fixes"
description: "The env-reference drift guard now passes and catches a switch read only by a shell or JavaScript rule, and the parallel-task overlap check reads unquoted touched-files lists instead of dropping them."
trigger_phrases:
  - "spec kit validator fixes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/003-spec-kit-validator-fixes"
    last_updated_at: "2026-12-19T08:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Closed review findings"
    next_safe_action: "Repair derived metadata, validate and commit"
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md"
      - ".skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts"
      - ".skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-spec-kit-validator-fixes"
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
| **Spec Folder** | 003-spec-kit-validator-fixes |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The env-reference drift guard passes again, and a switch read only by a shell or JavaScript rule can no longer slip past it. The parallel-task overlap check now reads a touched-files list written without JSON quotes, so two `[P]` tasks claiming one file are run one after another instead of side by side.

### Phase 3: spec-kit-validator-fixes

`ENV-REFERENCE.md` gained 13 rows: the 11 switches `validate.sh`, `create.sh`, the evidence fingerprint rule and the phase-map rule read, plus the two canonical-save switches the review found in a `.cjs` rule. The guard used to scan only TypeScript. It now also reads every `.sh`, `.cjs`, `.mjs` and `.js` file under `cli/`, and keeps a short list of shell-internal tokens with the file that sets each one.

The overlap check used to hand the list to `JSON.parse` and drop any row it could not parse. It now falls back to a split that keeps commas inside braces and inside double quotes. A list it cannot read whole, such as an open brace, an open quote, a bracket glob or an empty item, still lands in `unchecked` rather than producing a truncated claim.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modified | 13 new §3 rows, two rows corrected after review, totals recounted to 215 and 219 |
| `.skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts` | Modified | `collectShellEnvTokens()` over shell and JavaScript under `cli/`, plus the `SHELL_INTERNAL` list |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` | Modified | `readUnquotedList` fallback when `JSON.parse` fails |
| `.skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts` | Modified | One malformed-list row changed and three new cases |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The failing guard and the empty overlap result were recorded on HEAD first. Each fix then landed with a case that fails when it is reverted: removing a new row fails the guard and names the token, and replacing the fallback with `null` fails the unquoted-list cases. A DeepSeek review of the diff returned one P1 and four P2. Each was checked against the code and fixed, and the guard and overlap suites were rerun after that. The last step was the overlap command on the 041/001 `tasks.md`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Refuse a list body holding `[` rather than parse it | The bracket scan ends at the first unquoted `]`, so a character class arrives cut short. A truncated claim would overlap the wrong files, while a refusal only leaves the row unchecked. |
| Document the canonical-save switches instead of exempting them | Both are operator overrides with defaults, like `SPECKIT_AC_CLOSURE_CUTOFF`, not test hooks. |
| Skip `cli/runtime` in the guard | It links to the compiled dist tree, whose reads mirror the TypeScript the guard already scans. |
| Recount the totals rather than add 13 to the old figure | The stated 216 was already stale. By the doc's own method HEAD counted 202. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Guard and overlap suites | PASS, `Test Files  2 passed (2)`, `Tests  25 passed (25)`, exit 0 |
| Revert checks | PASS, removing a new row fails the guard naming the token and read site, and removing the fallback or its quote and bracket handling fails the matching cases |
| Overlap command on 041/001 `tasks.md` | PASS, one `identical` group of severity `high` holding T023 and T024, nothing unchecked |
| `node --check` on the overlap script | PASS, exit 0 |
| Step 11 review | No P0. One P1 and four P2, all fixed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A touched-files list with a bracket glob is not parsed.** `src/[a-z].ts` in an unquoted list lands in `unchecked`, so its row is not checked for overlap. Quote the list as JSON when a bracket glob is needed.
<!-- /ANCHOR:limitations -->

---
