---
title: "Tasks: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "retire obsidian and webflow manuals tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`H` is `.skilled/skills/mcp-tooling`. `C` is `.skilled/skills/mcp-code-mode`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline route on a clean worktree of HEAD (`.skilled/bin/compiled-route.cjs`). Verify: the Obsidian prompt prints `"workflowMode":"mcp-obsidian"`.
- [x] T002 Record the baseline compiled-route test counts (`.skilled/bin/tests/`). Verify: `node --test` prints pass 133 and fail 6.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Remove the mode from the hub registry and router (`H/mode-registry.json`). Verify: the registry lists 5 modes.
- [x] T004 Remove the mode from the hub docs, catalog and playbook (`H/ROUTER.md`). Verify: `rg -n -i obsidian H/ROUTER.md` prints nothing.
- [x] T005 Delete the mode folder, changelog link and `.vibe` mirror (`H/mcp-obsidian/`). Verify: `ls H/mcp-obsidian` reports no such file.
- [x] T006 Repoint sibling references (`H/mcp-notion/references/migration-inventory.md`). Verify: `rg -n mcp-obsidian H/mcp-notion` prints only changelog lines.
- [x] T007 Remove the two manuals and their keys (`.utcp_config.json`). Verify: the config lists 14 manuals.
- [x] T008 Retarget CM-018 and add CM-030 (`C/manual-testing-playbook/third-party-via-cm/`). Verify: the folder lists `refero-search-sites.md` and `mobbin-list-collections.md`.
- [x] T009 Bump versions and write changelogs (`H/changelog/v1.10.4.0.md`). Verify: `check_changelog_shape.py` prints PASS for all three entries.
- [x] T010 Regenerate leaf manifests, intent signals and the skill graph (`H/graph-metadata.json`). Verify: `generate-router-intent-signals.cjs --write --hub mcp-tooling` prints RESULT: PASSED.
- [x] T011 Re-mint the compiled route and sync the authored copies (`.skilled/bin/lib/compiled-routing/`). Verify: `compiled-route-sync.cjs --check` prints all 63 served copies match.
- [x] T012 Update the corpus pin and README fixtures (`.skilled/bin/tests/compiled-route-admission.test.cjs`). Verify: the admission test passes 29 of 29.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Route the Obsidian prompt again (`.skilled/bin/compiled-route.cjs`). Verify: it prints `"action":"defer"`.
- [x] T014 Rerun the compiled-route suite (`.skilled/bin/tests/`). Verify: pass 134 and fail 5, the five failing on the baseline too.
- [x] T015 Validate both playbooks (`C/manual-testing-playbook`). Verify: `validate-playbook-package.cjs` exits 0 with 0 violations.
- [x] T016 Save the live run (`C/benchmark/reports/`). Verify: `record-playbook-run.cjs` prints 3 PASS, verdict PASS.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed, with the saved run under `C/benchmark/reports/2026-12-16--manual-testing-playbook--manual-inventory-final/`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task stays `[B]` with its reason, and the packet does not close.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Baseline route and test counts captured on a clean worktree
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Every edited JSON file parses, checked by the generators that read them
- [x] CHK-011 [P0] `compiled-route-guard.cjs` reports every hub fresh or excused
- [x] CHK-012 [P1] `sk-skill-check.cjs` findings match the baseline for both skills
- [x] CHK-013 [P1] Hand edits used exact-match replacements that failed on any miss
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] CM-001, CM-018 and CM-030 passed live
- [x] CHK-022 [P1] The overlay suite prints pass 602 and fail 1, the same as the baseline
- [x] CHK-023 [P1] `test_readme_verdict_parity.py` prints PARITY PASS
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret was written, and `.env.example` holds only empty keys
- [x] CHK-031 [P0] CM-030 tells the tester to leave private collection URLs out of evidence
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same five modes and 14 manuals
- [x] CHK-041 [P1] No code comment names a packet or task id
- [x] CHK-042 [P2] Root `README.md` and `.skilled/skills/README.txt` describe five modes
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files stayed in the session scratchpad
- [x] CHK-051 [P1] The baseline worktree is removed before commit
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
