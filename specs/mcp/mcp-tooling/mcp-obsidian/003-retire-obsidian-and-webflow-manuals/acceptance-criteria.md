---
title: "Acceptance Criteria: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "retire obsidian and webflow manuals acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/mcp-obsidian/003-retire-obsidian-and-webflow-manuals"
    last_updated_at: "2026-12-16T21:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its observed evidence"
    next_safe_action: "Commit and push the change, then re-pin Product Owner"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "5ee9e9cb-fa3c-461b-bc1f-bcd86c35fae7"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-retire-obsidian-and-webflow-manuals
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
| AC-001 | REQ-001 | Given the edited hub, When the Obsidian prompt is routed, Then the router defers | `compiled-route.cjs --hub mcp-tooling --prompt "create a note in my obsidian vault"` printed `{"action":"defer"}`, and the registry lists 5 modes | Met | - |
| AC-002 | REQ-002 | Given the shipped config, When its manuals are listed, Then 14 remain and neither removed name appears | The Python listing printed 14 names with no `obsidian` or `webflow` | Met | - |
| AC-003 | REQ-003 | Given the re-minted route, When the guard and the sync check run, Then both are clean | The guard printed "All hubs fresh or excused" and the sync check printed "all 63 served copies match their authored files" | Met | - |
| AC-004 | REQ-004 | Given the enabled Refero and Mobbin manuals, When CM-018 and CM-030 run live, Then both pass | `record-playbook-run.cjs` printed "3 PASS, verdict PASS" for CM-001, CM-018 and CM-030 | Met | - |
| AC-005 | REQ-005 | Given both playbooks, When the package validator runs, Then it reports 0 violations | `validate-playbook-package.cjs` exited 0 with violations=0 for both packages | Met | - |
| AC-006 | REQ-006 | Given the final tree, When `git grep -i mcp-obsidian` runs outside history files, Then only frozen fixtures and the benchmark history remain | The sweep listed the benchmark README history lines and sk-doc test fixtures only | Met | - |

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

Every criterion is Met with evidence observed in this session.
<!-- /ANCHOR:closure -->
