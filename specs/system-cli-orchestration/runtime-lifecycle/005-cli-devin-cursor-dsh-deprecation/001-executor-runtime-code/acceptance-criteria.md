---
title: "Acceptance Criteria: Phase 1: executor-runtime-code"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "executor runtime code acceptance criteria"
  - "phase 1 executor runtime code acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/001-executor-runtime-code"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Closed every criterion with observed evidence"
    next_safe_action: "None. Every criterion is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "001-executor-runtime-code"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: executor-runtime-code

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-executor-runtime-code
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
| AC-001 | REQ-001 | Given the deep-loop kind registry, When it is read, Then it lists six kinds and no table, branch, model allowlist or flag check names a removed kind | Observed 2026-12-14: an rg for the three quoted removed kind names in `executor-config.ts` exits 1 with no line, and `EXECUTOR_KINDS` lists native plus cli-codex, cli-claude-code, cli-opencode, cli-pi and cli-mistral-vibe. `../scratch/closeout-evidence.txt` | Met | - |
| AC-002 | REQ-002 | Given the bots, advisor and cli-dispatch surfaces, When they are searched, Then no path routes to, scores, audits or documents a removed kind, and no adapter folder for one remains | Observed 2026-12-14: `residue-check.cjs --area bots-advisor-dispatch` prints `hits=0`, and `ls .skilled/hooks/cli-dispatch` lists claude, codex, lib, opencode, pi and vibe only. `../scratch/closeout-evidence.txt` | Met | - |
| AC-003 | REQ-003 | Given the deep-loop and deep command sources, When they are searched, Then no test, fixture, golden default, catalog page or skill doc names a removed kind | Observed 2026-12-14: `residue-check.cjs --area deep-loop` prints `hits=0` and exits 0. `../scratch/closeout-evidence.txt` | Met | - |
| AC-004 | REQ-004 | Given the four recorded baselines, When each suite reruns, Then it reports no failure its baseline lacked and the six remaining kinds keep their dispatch behavior | Observed 2026-12-14: fresh receipts for deep-loop (4174 passed), bots (2973 passed), advisor (3595 passed) and cli-dispatch each report `new_failures=0`. `../scratch/receipts/` and `../scratch/closeout-evidence.txt` | Met | - |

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
