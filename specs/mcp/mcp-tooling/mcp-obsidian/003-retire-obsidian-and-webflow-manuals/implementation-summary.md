---
title: "Implementation Summary"
description: "The mcp-tooling hub drops its Obsidian mode and Skilled's Code Mode config drops the obsidian and webflow manuals. The Code Mode playbook now tests Refero and Mobbin."
trigger_phrases:
  - "retire obsidian and webflow manuals implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/mcp-obsidian/003-retire-obsidian-and-webflow-manuals"
    last_updated_at: "2026-12-16T21:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Retired the mode, removed both manuals and saved a passing Code Mode run"
    next_safe_action: "Re-pin mcp-code-mode in Product Owner after the Skilled push, then carry it into Barter"
    blockers: []
    key_files:
      - ".skilled/skills/mcp-tooling/mode-registry.json"
      - ".utcp_config.json"
      - ".skilled/skills/mcp-code-mode/manual-testing-playbook/third-party-via-cm/refero-search-sites.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "5ee9e9cb-fa3c-461b-bc1f-bcd86c35fae7"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-retire-obsidian-and-webflow-manuals |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An Obsidian request no longer routes anywhere. The hub defers it and asks which tool you mean. Skilled's Code Mode config ships 14 manuals, and its playbook tests Refero and Mobbin, the design sources the hub keeps.

### Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals

The hub now runs two workflow bridges, ClickUp and Notion, and three read-only design transports. CM-018 searches Refero sites and the new CM-030 lists Mobbin collections, so the third-party scenarios test manuals you actually run.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/mcp-tooling/mcp-obsidian/` | Deleted | The retired mode, 115 files |
| `.skilled/skills/mcp-tooling/` hub files | Modified | Five modes, version 1.10.4.0 |
| `.skilled/skills/mcp-tooling/manual-testing-playbook/` | Modified | MT-010 and MT-H07 deleted, 10 scenarios |
| `.utcp_config.json`, `.env.example` | Modified | 14 manuals, no obsidian or webflow keys |
| `.skilled/skills/mcp-code-mode/` | Modified | Install guide, catalog, CM-018, CM-030, version 1.0.25.0 |
| `.skilled/skills/mcp-tooling/mcp-notion/` | Modified | Migration docs repointed, version 0.1.6.0 |
| `.skilled/bin/` routing fixture, manifest and admission test | Modified | Canary case removed, route re-minted, corpus pin 93 |
| sk-doc, sk-git, cli-opencode and doctor references | Modified | Stale `mcp-obsidian` pointers removed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline route and test counts came from a clean worktree of HEAD first. The edits used exact-match scripts that failed on any miss. The generators then rebuilt the leaf manifests, intent signals, skill graph and compiled route. Last, the router, guard, test suites, validators and two live Code Mode calls ran against the final tree.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Delete MT-010 and MT-H07 instead of retargeting them | No surviving mode owns vault or knowledge-base intent, so a retarget would test a route that should not exist |
| Give Mobbin the new id CM-030 | CM-018 keeps its id for Refero, and 030 is the next free number |
| Remove only the deleted entries from the README verdict baseline | A full rebuild would re-score every README and pull in unrelated drift |
| Leave the five pre-existing compiled-route failures alone | They fail the same way on the unchanged tree and cover other hubs |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Obsidian prompt through `compiled-route.cjs` | PASS: `defer`, where the baseline routed to `mcp-obsidian` |
| `compiled-route*.test.cjs` | 134 pass, 5 fail, against a 133 and 6 baseline |
| Overlay engine and contract tests | 602 pass, 1 fail, the same as the baseline |
| Playbook validators | PASS: 0 violations on both packages |
| Live CM-001, CM-018 and CM-030 | PASS: 3 of 3, saved under `manual-inventory-final` |
| `test_readme_verdict_parity.py` | PASS: verdict diff is empty |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Refero and Mobbin ship disabled.** CM-018 and CM-030 need the manual enabled in `.utcp_config.json` and an OAuth sign-in first. Both scenarios say so in their preconditions.
<!-- /ANCHOR:limitations -->

---
