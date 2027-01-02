---
title: "Implementation Summary: 012-automate-the-feature-catalog"
description: "One tool checks, repairs and extends a feature catalog, and a gate and a CI job call the same command."
trigger_phrases:
  - "012-automate-the-feature-catalog implementation summary"
importance_tier: "normal"
contextType: "general"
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
      session_id: "feature-catalog-close-012"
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
| **Spec Folder** | 012-automate-the-feature-catalog |
| **Completed** | 2027-01-01 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

One entry point, `catalog.py`, checks, repairs and extends a feature catalog. A writer writes only what a feature does. The tool writes the counts, tables, links and lists that can be computed, and it never invents a sentence.

Six commands stand behind one help text. check prints at most one line when all is well and exits 1 with one line per fault that names file, line and the repair command. sync writes the computable parts and changes nothing on a second run. add writes a skeleton with Source rows typed from the paths. drift reports what moved after its section. facts lists what a rewrite lost against an old revision. convert runs the existing converters.

A pre-commit gate and a CI job call the same command. The load of `/create:feature-catalog` for an update measures 25430 bytes against a budget of 30720. The second-reader order stands as an asset of the skill, with the facts command as its first step.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` | Created | The one entry point with the six commands |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog_tool.py` | Created | Tests for the six commands on fixture packages |
| `.skilled/scripts/git-hooks/pre-commit` and `lib/gates.tsv` | Modified | The gate `catalog` with bypass SPECKIT_SKIP_CATALOG_CHECK |
| `.github/workflows/sk-doc-script-tests.yml` | Modified | The CI job that runs check --all and the tests |
| `.skilled/skills/sk-doc/sk-create-skill/assets/catalog/second-reader-order.md` | Created | The second-reader order, facts first |
| `.skilled/commands/create/assets/tests/test_command_options.py` | Created | The options and load budget test |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The tool landed on main as a30e34c0901 with 30 of 30 CI runs green. A pinned loop proved each step before the landing: the six commands on a broken copy, the gate on a planted fault commit, and the command load against its budget. The loop records stand in the loop packet's loop-state.jsonl. The close-out re-ran the fast proofs and read the rest.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The old script names stay and keep working | HolyArrs, Moneybird, the Transcriber and the CI call them |
| sync never invents a sentence | A new row gets an empty summary that check refuses until a writer fills it |
| The gate judges only the faults the staged change adds | A clean commit passes in under 5 seconds |
| The bypass variable is SPECKIT_SKIP_CATALOG_CHECK | The lead settled the name beside the playbook gate |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `catalog.py check --all` | exit 0, one line, no faults in 30 packages |
| `tests/test_catalog_tool.py` | exit 0, ends ALL PASS |
| loop step catalog-tool | exit 0, six planted faults each found, sync repairs what it may, a second sync changes nothing |
| loop step catalog-gate | exit 0, a planted fault commit is refused with a repair line, clean commits pass under 5 seconds |
| loop step catalog-command | exit 0, the command texts call the tool and load 25430 bytes against 30720 |
| `test_command_options.py` | ends OK, and fails at 96508 bytes when one load line is added in a temp copy |
| CI on a30e34c0901 | 30 of 30 runs success |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. The scripts README got its row for `catalog.py` after the landing, with the closing of this packet.
2. The old validator prints 3620 bytes today against the 3644 the spec recorded at authoring time. The note lines moved with later catalog edits. The script itself exits 0.
3. The gate proof stands in the loop records. It was not re-run during the close-out, because one run takes about a minute.
4. The close-out evidence was observed at the current main, one commit after the landing. The landing commit itself is a30e34c0901.
<!-- /ANCHOR:limitations -->
