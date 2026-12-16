---
title: "Acceptance Criteria: Phase 3: agents-md-wording"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "agents md wording acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/003-agents-md-wording"
    last_updated_at: "2026-12-16T07:57:45Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-agents-md-wording"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: agents-md-wording

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/003-agents-md-wording`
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
| AC-001 | REQ-001 | Given `AGENTS.md` at line 73 to 85, When the Gate 3 block is edited, Then it carries the quoted command-only bullet after line 74, the qualified act-on-hook sentence at line 76 and all 12 spec-integrated command names, and `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` stay | `rg -n 'Command-only mode:\|except in command-only mode' AGENTS.md` prints three lines (76, 77 and 141, the last from the Memory Save Rule) and `node .skilled/commands/doctor/scripts/agents-md-check.cjs --source` reports A5 pins PASS. Evidence: `AGENTS.md:76` | Met | - |
| AC-002 | REQ-002 | Given the Consolidated Question Protocol body at line 99, When it is edited, Then it is the quoted target line with the flag-conditional setup-question sentence | `rg -n "the command's setup question goes first and ordinary turns ask none" AGENTS.md` prints one line. Evidence: `AGENTS.md:100` | Met | - |
| AC-003 | REQ-003 | Given the Violation Recovery body at line 102, When it is edited, Then it is the quoted target line with the command-only continuation clause | `rg -n 'In command-only mode with no command invoked, do not ask and continue' AGENTS.md` prints one line. Evidence: `AGENTS.md:103` | Met | - |
| AC-004 | REQ-004 | Given the Memory Save Rule bullets at lines 139 and 140, When they are edited, Then they are the quoted target lines for a command-bound folder and the command-only no-ask path | `rg -n "spec-integrated command's setup\|except in command-only mode with no command invoked" AGENTS.md` prints two lines. Evidence: `AGENTS.md:140` | Met | - |
| AC-005 | REQ-005 | Given the section 6 opening paragraph at line 235, When it is edited, Then it is the quoted target paragraph with the flag-conditional sentence and the other-exemptions wording | `rg -n 'With `SYSTEM_SPEC_GATE_COMMAND_ONLY` enabled and no spec-integrated command invoked' AGENTS.md` prints one line and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' AGENTS.md` prints 3. Evidence: `AGENTS.md:236` | Met | - |
| AC-006 | REQ-006 | Given the edited `AGENTS.md`, When the manifest is regenerated with `agents-md-manifest.cjs --write` under the identity environment, Then `--check` exits 0 with the PASS line | `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` prints `[agents-md-manifest] PASS: 43 sections, 27 pins, derived matches AGENTS.md` and exits 0. Evidence: `.skilled/commands/doctor/assets/agents-md-manifest.json:1` | Met | - |
| AC-007 | REQ-007 | Given the regenerated manifest pair, When the check engine runs in default and source-forced modes, Then both exit 0 with 12 rows, 0 findings and 0 unknown | `node .skilled/commands/doctor/scripts/agents-md-check.cjs` prints `STATUS=OK rows=12 findings=0 unknown=0`, and `--source` prints `A12 template purity: block empty and the derived copy is fresh   (PASS)`. Evidence: `.skilled/commands/doctor/scripts/agents-md-check.cjs:1` | Met | - |
| AC-008 | REQ-008 | Given the quoted wording, When the regenerated manifest is measured, Then the prefix ends at 16354 of 16384 bytes, the total is 28538 of 32768 bytes and all 27 pins hold | `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` prints `Budget: 16354 / 16384 bytes to the last anchor, 28538 / 32768 bytes total, 45 history bodies`, and `agents-md-check.cjs --source` reports A5 27/27 pins and A6 PASS. Evidence: `.skilled/commands/doctor/assets/agents-md-manifest.json:1` | Met | - |
| AC-009 | REQ-009 | Given the regenerated manifest, When `derived.history` is inspected, Then it holds 45 bodies and still contains the three older Gate 3 `ASKED FIRST` bodies | `node -p "[require('./.skilled/commands/doctor/assets/agents-md-manifest.json').derived.history.length, require('./.skilled/commands/doctor/assets/agents-md-manifest.json').derived.history.filter((x)=>x.body.startsWith('#### GATE 3:')).map((x)=>x.sha256.slice(0,12)).join(',')].join(' ')"` prints `45 bbfcdfd10759,df7bb3f223b9,8c891f2a582c`. Evidence: `.skilled/commands/doctor/assets/agents-md-manifest.json:1` | Met | - |
| AC-010 | REQ-010 | Given the phase scope, When the working tree is inspected, Then only `AGENTS.md` and the manifest change outside packet docs and the Barter overlay copy stays untouched | `git diff --name-only -- AGENTS.md .skilled/commands` prints `AGENTS.md` and `.skilled/commands/doctor/assets/agents-md-manifest.json` only, and `git diff --quiet -- barter/ai-speckit/overlays/root/AGENTS.md` exits 0. Evidence: `AGENTS.md:76` | Met | - |
| AC-011 | REQ-011 | Given the added lines in `AGENTS.md`, When they are checked, Then they contain no semicolon, em dash or serial comma and name the four folder-asking create commands | `git diff --word-diff=porcelain -- AGENTS.md \| rg '^\+[^+]' \| rg ';\|, and \|, or \|—'` prints no line, so the added words carry no semicolon, serial comma or em dash (a whole-line diff also shows two clause commas that were already in the replaced lines) and `rg -o '/create:(feature-catalog\|manual-testing-playbook\|sk-skill\|skill-parent)' AGENTS.md \| sort -u \| wc -l` prints 4. Evidence: `AGENTS.md:76` | Met | - |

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

Yes. Every row is Met. The manifest check passes at 16354 of 16384 bytes and the instruction check reports 12 rows with 0 findings.
<!-- /ANCHOR:closure -->
