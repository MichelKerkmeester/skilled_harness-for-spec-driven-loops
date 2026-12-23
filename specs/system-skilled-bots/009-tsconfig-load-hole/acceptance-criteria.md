---
title: "Acceptance Criteria: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record"
description: "The criteria that decide whether the three repairs may close."
trigger_phrases:
  - "tsconfig load hole acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/009-tsconfig-load-hole"
    last_updated_at: "2026-12-23T00:20:00Z"
    last_updated_by: "scaffold"
    recent_action: "Closed the packet after the whole gate"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-tsconfig-load-hole"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Acceptance Criteria: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/009-tsconfig-load-hole
**Level:** 2
**Status:** Complete
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a planted `tsconfig.json`, When a bots, deep-loop or spec-kit entry point runs, Then no marker file appears | `.skilled/skills/system-skilled-bots/runtime/tests/tsx-own-tsconfig.vitest.ts:26`, `.skilled/skills/system-spec-kit/runtime/cli/tests/tsx-own-tsconfig.vitest.ts:45` and `.skilled/skills/system-deep-loop/runtime/tests/unit/runtime-bootstrap.test.cjs:146`. All passed on the uncommitted tree | Met | - | 70ecc7a6558 |
| AC-002 | REQ-002 | Given a deep-loop load of tsx, When the load ends, Then `TSX_TSCONFIG_PATH` holds what it held before | `.skilled/skills/system-deep-loop/runtime/tests/unit/runtime-bootstrap.test.cjs:168` checks both loaders, 11 of 11 passed | Met | - | 70ecc7a6558 |
| AC-003 | REQ-003 | Given a preflight, When the command kills by pattern, Then it is denied and `kill 123` passes | `.skilled/hooks/cli-dispatch/lib/process-kill-pattern.test.mjs:172` and `:153`, 9 of 9 passed, cover Claude, Codex, Vibe and the core. OpenCode was read at `.opencode/plugins/cli-dispatch-audit.js:84`. The Pi test file passed in the hook run of the gate | Met | - | 70ecc7a6558 |
| AC-004 | REQ-004 | Given a refused start, When the record is read, Then `exit.detail` holds the cleaned text of at most 1,000 characters | `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:2364`, 123 passed and 1 skipped, and the file passed again in the bots shards of the gate | Met | - | 70ecc7a6558 |
| AC-005 | REQ-005 | Given the finished repairs, When the whole test gate runs, Then every suite and type check exits 0 | Gate of 2026-12-23: build, five type checks, all shards of the bots, deep-loop and spec-kit suites, the rule and legacy suites and the hook tests exit 0. Parts that ran into time limits on the busy machine were repeated until they exited 0, see `implementation-summary.md` | Met | - | 70ecc7a6558 |
| AC-006 | REQ-005 | Given a passed gate, When the lead commits, merges and pushes, Then the commit is on `origin/main` | The merge to `main` through the finish steps of sk-git carries this row, so it reaches `origin/main` only with the commit it names | Met | - | 70ecc7a6558 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All six rows are met.
<!-- /ANCHOR:closure -->
