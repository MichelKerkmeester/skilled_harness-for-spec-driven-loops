---
title: "Implementation Summary"
description: "The useful parts of the sk-design-improver mode moved into sk-code-frontend. A request to improve an existing screen now loads design guidance there. The change landed on main through sk-git finish at commit b621f79d29891600393929b0818c92ee7d5e07bc."
trigger_phrases:
  - "move into frontend implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/improver/001-sk-design-improver/005-move-into-frontend"
    last_updated_at: "2027-01-01T17:33:12Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase records after CI passed 22 of 22"
    next_safe_action: "Land the records together with phase 6"
    packet_purpose: "Purpose: Move the useful parts of the failed mode into sk-code-frontend so that a request to improve an existing screen loads design guidance."
    blockers: []
    key_files:
      - "spec.md"
      - "tasks.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:cec1a999f188479c6fb262f8169bb340bf2089b6f65c704dd43299ce06bcf2ef"
      session_id: "scaffold-005-move-into-frontend"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3057e134-f797-42fb-92af-f34313f05d1c"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2027-01-01T17:33:12Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-move-into-frontend |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A request to improve an existing screen now loads design guidance in sk-code-frontend. The compiled route sends the three requests that failed before to sk-code-frontend with improve-existing-screen.md. The two that worked still list web-visual-hierarchy.md. The useful parts of the failed sk-design-improver mode live in sk-code-frontend now.

### Phase 5: move-into-frontend

You gain design guidance when you ask to improve an existing screen. Before this phase the route answered defer for three such requests, so no guidance loaded. The phase adds two references and three mobile guides to sk-code-frontend. It adds a small lost-control script with its tests. It adds four router intents in the three places that must agree. It adds four playbook scenarios. It also updates the prose, the versions, the changelogs and the generated files.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-code/sk-code-frontend/references/` (`improve-existing-screen.md`, `generic-design-signs.md`, `mobile-swift.md`, `mobile-react-native-expo.md`, `mobile-android.md`) | Created | The two references and the three mobile guides that hold the design guidance |
| `.skilled/skills/sk-code/sk-code-frontend/assets/scripts/check-lost-controls.cjs` and `tests/check-lost-controls.test.cjs` | Created | The lost-control script with its tests |
| `.skilled/skills/sk-code/sk-code-frontend/ROUTER.md`, `.skilled/skills/sk-code/ROUTER.md` and `.skilled/skills/sk-code/hub-router.json` | Modified | The four new intents with their words in the three routing places |
| `.skilled/skills/sk-code/sk-code-frontend/SKILL.md`, `README.md`, `references/frontend-practice.md` and `references/web-visual-hierarchy.md` | Modified | The prose, the versions and the counts |
| `.skilled/skills/sk-code/sk-code-frontend/changelog/v1.4.0.0.md` and `.skilled/skills/sk-code/changelog/v3.12.22.0.md` | Created | The two changelog entries |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/` (four new scenarios in `frontend-surface/`, the updated `visual-hierarchy.md` and `manual-testing-playbook.md`) | Created and modified | The four playbook scenarios and their registration |
| `.skilled/skills/sk-code/SKILL.md` and the generated files (`description.json`, `graph-metadata.json`, `leaf-manifest.json`, `mode-registry.json`, the compiled routing manifests and `skill-graph.json`) | Modified | The hub version and the files the repository generators produce |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The checks ran in the worktree at commit 7dec65295a7137c42f50a0dc9b58b05946522d86. The compiled route ran on the requests. verify-router-sync.cjs printed 5/5. The playbook validator passed with 15 scenarios. The script tests printed 8 pass and 0 fail. A first full run on the merged state had failures: 7 advisor tests, 1 doctor test and the strict skill graph check. The causes were a local advisor build older than the merged source and a compiled skill-graph.json without the new sk-code phrases. The repair ran npm run build and skill_graph_compiler.py --export-json. A second full run followed in 11 parallel parts under heavy-run. 10 parts exited 0. The advisor part had 1 failure of 1365, T243-SA-022, because the local skill graph database was old. After skill_graph_scan --trusted, the scan CI also runs first, that test passes: 1 passed. The doctor suites printed fail 0. Before the push the whole advisor suite ran again in three parts: 933, 1121 and 1365 tests, 0 failed. The drift checks, the link check, the name check and the index check exited 0. The change landed through sk-git finish. Main holds commit b621f79d29891600393929b0818c92ee7d5e07bc with the skill change, the packet and the rebuilt trigger index. CI on that commit printed 22 runs: 22 passed, 0 failed and 0 unfinished. It exited 0. GitHub printed 10 rule violations while it accepted the push. The branch rules ask for signed commits and linear history among others.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The old record.js was replaced by an own small script | It cannot run without the 970 KB detector that was to go. |
| The two changelog entries were shortened | They must fit the changelog layout gate. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Compiled route on the requests | PASS. The three requests that failed before name sk-code-frontend with improve-existing-screen.md. The two that worked still list web-visual-hierarchy.md. The three unrelated requests and "write the home page route handler in go" select nothing. |
| verify-router-sync.cjs | PASS. router-sync: 5/5 checks passed. |
| Playbook validator | PASS, scenarios=15, violations=0, warnings=0. |
| Script tests | PASS. tests 8, pass 8, fail 0. One of them covers exit 2 on a loss, others exit 0 on a move. |
| Lost-control script on a real HolyArrs change | PASS. It compared 408 controls in 47 files, 0 lost. |
| rg for the words detector, scan-rule and unslop over the five new references | PASS. Prints nothing. |
| Full run 1 on the merged state | FAIL. 7 advisor tests, 1 doctor test and the strict skill graph check failed. Causes: the local advisor build in the worktree was older than the merged source, and the compiled skill-graph.json lacked the new sk-code phrases. Repair: npm run build and skill_graph_compiler.py --export-json. |
| Full run 2 in 11 parallel parts under heavy-run | 10 parts exit 0. The advisor part had 1 failure of 1365, T243-SA-022, because the local skill graph database was old. After skill_graph_scan --trusted, the scan CI also runs first, that test passes: 1 passed. Doctor suites: fail 0. |
| Final advisor run before the push | PASS. The whole advisor suite ran again in three parts: 933, 1121 and 1365 tests, 0 failed. The drift checks, the link check, the name check and the index check exited 0. |
| CI on the landing commit | PASS. node .skilled/bin/ci-report.cjs b621f79d29891600393929b0818c92ee7d5e07bc printed 22 runs: 22 passed, 0 failed and 0 unfinished. The command exited 0. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **"improve the design of our home page" selects nothing.** A screen with its own name such as "the Insights screen" can be missed too, because the trigger words were kept narrow on purpose.
2. **The guidance does not stop an agent from editing a good screen.** No benefit was measured.
3. **check-lost-controls.cjs reads text with patterns.** A renamed label shows as lost and a control built in another way is not seen.
<!-- /ANCHOR:limitations -->

---
