---
title: "Acceptance Criteria: Phase 2: runtime-hosting-support"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "runtime hosting support acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "deepseek-v4-1-flash"
    recent_action: "Closed every criterion with observed evidence"
    next_safe_action: "None. Every criterion is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-runtime-hosting-support"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: runtime-hosting-support

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-runtime-hosting-support
**Level:** 2
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the hook tree, When `residue-check.cjs --area hooks` runs, Then it prints `residue area=hooks hits=0` and `find` over `.skilled/hooks` prints no cursor, devin or dsh folder outside cli-dispatch | Observed 2026-12-14: `residue-check.cjs --area hooks` prints `hits=0`, and a find over `.skilled/hooks` returns only `history-cursor-reconstruction.vitest.ts`, a history-cursor test file, not a runtime folder. `../scratch/closeout-evidence.txt` | Met | - |
| AC-002 | REQ-002 | Given the spec-kit runtime, When the two mirror checks run, Then `sync-hook-registrations.cjs --check` and `sync-runtime-mirrors.cjs --check` exit 0 and `ls runtime/hooks` lists no cursor, devin or dsh entry | Observed 2026-12-14: `sync-hook-registrations.cjs --check` prints PASS for the 34-hook registry and `sync-runtime-mirrors.cjs --check` prints PASS for 125 mirrors, both exit 0. `ls runtime/hooks` lists claude, codex, lib, opencode, pi and vibe. `../scratch/closeout-evidence.txt` | Met | - |
| AC-003 | REQ-003 | Given the tooling folders, When `residue-check.cjs --area tooling` runs, Then it prints `residue area=tooling hits=0` and exits 0 | Observed 2026-12-14: `residue-check.cjs --area tooling` prints `hits=0` and exits 0. `../scratch/closeout-evidence.txt` | Met | - |
| AC-004 | REQ-004 | Given each touched suite, When it reruns, Then it reports no failure outside the T002 baseline minus the deleted cases | Observed 2026-12-14: fresh receipts for hooks, speckit, doctor, git-hooks and sk-git-hooks each report `new_failures=0`. `../scratch/receipts/` and `../scratch/closeout-evidence.txt` | Met | - |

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

Every criterion is Met with evidence observed on the final tree on 2026-12-14.
<!-- /ANCHOR:closure -->
