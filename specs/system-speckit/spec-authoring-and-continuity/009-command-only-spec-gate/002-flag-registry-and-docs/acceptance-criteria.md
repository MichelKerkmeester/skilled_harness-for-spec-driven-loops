---
title: "Acceptance Criteria: Phase 2: flag-registry-and-docs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "flag registry and docs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/002-flag-registry-and-docs"
    last_updated_at: "2026-12-16T07:57:44Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-flag-registry-and-docs"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: flag-registry-and-docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/002-flag-registry-and-docs`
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
| AC-001 | REQ-001 | Given `SYSTEM_SPEC_GATE_COMMAND_ONLY` is documented in the hooks hub, When `.skilled/hooks/README.md` is read at the non-concern paragraph, Then it names the switch with default off, truthy values `1`, `true`, `yes` or `on` in any case, environment-over-file resolution and the restart note for long-lived runtimes | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/README.md` prints the updated paragraph at line 213. Evidence: `.skilled/hooks/README.md:215` | Met | - |
| AC-002 | REQ-002 | Given the README non-concern paragraph, When read, Then it states the switch silences the asking side only, never implies `SYSTEM_SPEC_GATE_ENFORCE` is off, enforcement stays process-environment-only and `hook-flags.env` is agent-writable | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/README.md` prints the paragraph at line 213 with the enforcement boundary and agent-writable caveat. Evidence: `.skilled/hooks/README.md:215` | Met | - |
| AC-003 | REQ-003 | Given the tracked example file, When read near the spec-gate line, Then it holds one commented `SYSTEM_SPEC_GATE_COMMAND_ONLY` line adjacent to line 49 and no active assignment, so the source default stays off | `rg -n '^# SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints one line and `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing. Evidence: `.skilled/hooks/hook-flags.env.example:50` | Met | - |
| AC-004 | REQ-004 | Given `/doctor:env` parses the ENV-REFERENCE tables at invocation, When the Spec Gate table is read, Then it holds one five-cell row for `SYSTEM_SPEC_GATE_COMMAND_ONLY` with default `unset (off)`, truthy opt-in type, description covering the full truthy set, command-only behavior, enforcement boundary and agent-writable file, and source `hooks/lib/spec-gate/spec-gate-core.mjs` | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints one row under the modern header at line 252 with five cells and a unique variable name. Evidence: `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:256` | Met | - |
| AC-005 | REQ-005 | Given `isFlagOn('SYSTEM_SPEC_GATE_COMMAND_ONLY', env, config)`, When the file holds `1`, Then file-only is true, environment `0` or empty over file `1` is false, environment truthy is true and unset is false | `node --test .skilled/hooks/shared/hook-flags.test.cjs` passes the new CJS precedence test. Evidence: `.skilled/hooks/shared/hook-flags.test.cjs:426` | Met | - |
| AC-006 | REQ-006 | Given a temp `hook-flags.env` with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` and `HOOK_FLAGS_CONFIG` pointing at it, When bash runs `hook_flag_on SYSTEM_SPEC_GATE_COMMAND_ONLY` without env and with env `0`, empty or truthy, Then it prints on, off, off or on | `node --test .skilled/hooks/shared/hook-flags.test.cjs` passes the new shell mirror precedence test. Evidence: `.skilled/hooks/shared/hook-flags.test.cjs:435` | Met | - |
| AC-007 | REQ-007 | Given the resolver mirrors and the local config file, When the phase ends, Then `hook-flags.cjs`, `hook-flags.mjs` and `hook-flags.sh` show no diff, no `.ts` mirror exists and `.skilled/hooks/hook-flags.env` is untouched | `git diff --name-only -- .skilled/hooks/shared/hook-flags.cjs .skilled/hooks/shared/hook-flags.mjs .skilled/hooks/shared/hook-flags.sh` prints nothing, `ls .skilled/hooks/shared/hook-flags.*` lists only `hook-flags.cjs`, `hook-flags.mjs`, `hook-flags.sh` and `hook-flags.test.cjs`, and `git check-ignore -v .skilled/hooks/hook-flags.env` prints `.gitignore:391`. Evidence: `.skilled/hooks/shared/hook-flags.cjs:311` | Met | - |
| AC-008 | REQ-008 | Given the docs and tests are in place, When the handoff command runs from the repository root, Then it prints exactly four paths: hooks README, env example, resolver test and ENV-REFERENCE | `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints four lines. Evidence: `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:256` | Met | - |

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

Yes. Every row is Met. The resolver suite passed 34 of 34 and the handoff grep lists four files.
<!-- /ANCHOR:closure -->
