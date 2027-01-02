---
title: "Implementation Summary: 014-commands-readmes-and-copies"
description: "The three create commands call the two entry points and carry no rule of their own. Every README, text and copy says the same as the tools."
trigger_phrases:
  - "014-commands-readmes-and-copies implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/014-commands-readmes-and-copies"
    last_updated_at: "2027-01-01T23:30:00Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Closed the phase documents, three rows stay open for the lead"
    next_safe_action: "The lead regenerates description.json and graph-metadata.json and decides the open rows"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-commands-readmes-and-copies |
| **Completed** | 2027-01-01 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The three create commands became thin routers over the two entry points. /create:feature-catalog calls `catalog.py`. /create:manual-testing-playbook calls `playbook.cjs`. /create:benchmark calls `playbook.cjs benchmark`. No command text carries a rule that a tool checks. A test compares the options in the command texts with `--help` and fails when they differ. Every README, skill and agent text, the sk-doc catalog and playbook, and the changelogs were brought level with the tools. The work landed on Skilled main as a30e34c0901 with its CI green, and the pointer fix as 6ffb454a4a9.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/create/feature-catalog.md`, `manual-testing-playbook.md`, `benchmark.md` | Modified | The three routers call the entry points |
| The YAML and presentation assets of the three commands under `.skilled/commands/create/assets/` | Modified | No rule of their own that a tool checks |
| `.skilled/commands/create/assets/tests/test_command_options.py` | Created | Compares the command texts with `--help` and measures the load budgets |
| The READMEs of both skills, of `commands/`, of `commands/create/` and of the root | Modified | Name the entry point their skill owns |
| The SKILL.md files and the agent texts under `.skilled/agents/` | Modified | Say the same as the tools |
| `.skilled/skills/sk-doc/references/feature-catalog/` and `.skilled/skills/sk-doc/manual-testing-playbook/` | Modified | The sk-doc catalog and playbook name the tools |
| The changelog folders of the changed skills | Created | 57 new entries, one per changed skill |
| The pre-commit hook, its gate table and the CI workflows | Modified | The catalog and playbook gates run the same checks as the CI |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead and the loop workers rewrote the texts and landed them in one commit. The closing worker ran the checks again from the landed state and recorded the results in `tasks.md` and `acceptance-criteria.md`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The options test lives at `.skilled/commands/create/assets/tests/test_command_options.py` and the sk-doc CI runs it | Settled by the lead. One test guards all three commands |
| The old script names keep working as thin calls or stay | HolyArrs, Moneybird, the Transcriber and the CI call them. The sibling repositories need no change |
| The vendor state is the Skilled main commit that the land-tools step proved | Settled in the spec. Each system takes it with its own vendor script |
| /create:benchmark loses `--benchmark-id` | The commit message of a30e34c0901 records that nothing read it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

All results below were observed by the closing worker on 2027-01-01, from the landed state.

| Check | Result |
|-------|--------|
| `python3 .skilled/commands/create/assets/tests/test_command_options.py` | `Ran 6 tests in 1.091s`, `OK`, exit 0 |
| The same test on a temp copy with `--bogus-flag` added to feature-catalog.md | exit 1, names `feature-catalog.md` and `--bogus-flag` |
| `check.py catalog-command`, `playbook-command`, `docs`, `vendor`, `barter` | each exits 0 with no output |
| `check_changelog_shape.py` on the 57 entries a30e34c0901 adds | each exits 0, `SUMMARY files=1 pass=1 fail=0` |
| HolyArrs `bash fork/check-skills.sh` | exit 0, `OK: check-skills 4 skills` |
| Transcriber `bash sk-cli--skilled-transcriber/scripts/status.sh` | exit 0, no FAIL line |
| Moneybird `check-route-table.py`, `check-fragments.py`, `check-skill-words.py` | each exit 0 |
| Proton `check-structure.py`, `check-routing.py`, `privacy-check.py --self-test`, `--tree` | each exit 0 |
| `validate.sh --strict` on this folder | `RESULT: FAILED`, Errors: 2. Both errors sit in description.json and graph-metadata.json, see known limits |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. `command-rules.tsv` records what became of each old rule of the commands. It is a record and no tool reads it.
2. The Transcriber evidence is `status.sh`, its read-only setup check. It is the only check its AGENTS.md and README name. It checks the app and skill setup, not skill packages with a validator.
3. The vendored frontend entries v1.2.0.0 and v1.3.0.0 were taken into the Barter copy as published, past the layout check, by the answer of the operator. The closing worker did not rerun that layout check. `check.py barter` exits 0 over the copies as they stand.
<!-- /ANCHOR:limitations -->
