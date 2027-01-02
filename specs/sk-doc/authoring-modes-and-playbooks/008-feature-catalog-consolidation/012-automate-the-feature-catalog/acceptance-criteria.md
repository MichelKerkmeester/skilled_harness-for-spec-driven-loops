---
title: "Acceptance Criteria: Phase 12: automate-the-feature-catalog"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "automate the feature catalog acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/012-automate-the-feature-catalog"
    last_updated_at: "2027-01-01T21:35:00Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Closed the phase"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-automate-the-feature-catalog"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: automate-the-feature-catalog

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-automate-the-feature-catalog
**Level:** 2
**Status:** Complete
**Date:** 2027-01-01
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the entry point exists, When `catalog.py check --all` runs on the current packages, Then it prints at most one line and exits 0, and a planted fault exits 1 with one line that names file, line and the repair command | `catalog.py check --all` run 2027-01-01 exits 0 with one line, `check: no faults in 30 package(s), 9 note(s) the package validator lists`; check.py catalog-tool plants faults and requires each found, exit 0 | Met | - | 2027-01-01 |
| AC-002 | REQ-002 | Given a package with computable drift, When `catalog.py sync <skill> --write` runs twice, Then the computable parts are written and the second run changes nothing, and no sentence is invented | the sync rounds of check.py catalog-tool run 2027-01-01 exit 0: computable faults are repaired, a second sync --write changes no file hash, and a fault that needs a writer stays for check | Met | - | 2027-01-01 |
| AC-003 | REQ-003 | Given a new feature, When `catalog.py add <skill> --category <name> --feature <name>` runs, Then a skeleton stands in the right place with Source rows typed from the paths, then sync runs | the add round of check.py catalog-tool run 2027-01-01 exits 0 and writes a skeleton with a Source row typed from the given path | Met | - | 2027-01-01 |
| AC-004 | REQ-004 | Given a package whose Source files changed, When `catalog.py drift <skill>` runs, Then it lists the feature and exits 0, and with `--strict` it exits 1 | the drift round of check.py catalog-tool run 2027-01-01 exits 0, lists the feature, and exits 1 with --strict | Met | - | 2027-01-01 |
| AC-005 | REQ-005 | Given a rewrite against an old revision, When `catalog.py facts <skill> --against <rev>` runs, Then it lists each lost command, path, option, number, link and exception sentence and exits 1 until each loss has a reason in the `--accepted` file | the facts round of check.py catalog-tool run 2027-01-01 exits 0: a deleted sentence exits 1 until the --accepted file lists it with a reason | Met | - | 2027-01-01 |
| AC-006 | REQ-006 | Given a package in the old layout, When `catalog.py convert <skill>` runs, Then the existing converters produce the consolidated and reading layout | the convert round of check.py catalog-tool run 2027-01-01 exits 0 on the current layout and on a copy in the old layout | Met | - | 2027-01-01 |
| AC-007 | REQ-007 | Given a commit with a planted catalog fault, When the pre-commit gate runs, Then it refuses the commit with a repair line in under 5 seconds, and the CI job runs the same command as the gate | loop-state.jsonl records catalog-gate verified 2027-01-01T18:53:08Z with check.py catalog-gate exit 0: a planted fault commit is refused naming gate, file and repair line, three clean commits pass under 5 seconds, and sk-doc-script-tests.yml runs `catalog.py check --all` | Met | - | 2027-01-01 |
| AC-008 | REQ-008 | Given the old script names, When HolyArrs, Moneybird, the Transcriber or the CI call them, Then they keep working as thin calls or stay, and the tool runs in a repository outside Skilled | `validate_catalog_package.py` run 2027-01-01 exits 0 and prints 3620 bytes, against 3644 when the spec was written; check.py catalog-tool runs check in a temp repo outside Skilled, exit 0 | Met | - | 2027-01-01 |
| AC-009 | REQ-009 | Given the command files, When the load test runs, Then the guide, templates and YAML that `/create:feature-catalog` loads for an update measure below 30 KB and the test fails above it | `test_command_options.py` run 2027-01-01 ends OK and prints `catalog-command: loads 25430 bytes in 2 files, budget 30720`; a temp copy with one added load line fails at 96508 bytes | Met | - | 2027-01-01 |
| AC-010 | REQ-010 | Given the second-reader order, When the asset is read, Then it stands at `assets/catalog/second-reader-order.md`, short, with the facts command as first step | `assets/catalog/second-reader-order.md` read 2027-01-01 stands at 26 lines with `catalog.py facts <skill> --against <rev>` as step 1 | Met | - | 2027-01-01 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

Every criterion is met.
<!-- /ANCHOR:closure -->
