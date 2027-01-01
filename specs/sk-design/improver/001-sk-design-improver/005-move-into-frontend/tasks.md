---
title: "Tasks: Phase 5: move-into-frontend"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "move into frontend tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: move-into-frontend

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

**Variables**: `FE` is `.skilled/skills/sk-code/sk-code-frontend`. `HUB` is `.skilled/skills/sk-code`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the current route defers on a failing request (`.skilled/bin/compiled-route.cjs`). Verify: `node .skilled/bin/compiled-route.cjs --hub sk-code --prompt "improve the design of the About page in the app"` prints `"action":"defer"`. Evidence: The defer output was seen before the change and is quoted in spec.md. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:d6333b9604ff]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the two references (`$FE/references/improve-existing-screen.md` and `$FE/references/generic-design-signs.md`). Verify: `rg -n 'detector|scan|probe' $FE/references/improve-existing-screen.md $FE/references/generic-design-signs.md` prints nothing. Evidence: rg for the words detector, scan-rule and unslop over the five new references prints nothing. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:1b53864f7e64]
- [x] T003 Write the three mobile guides (`$FE/references/mobile-swift.md`, `$FE/references/mobile-react-native-expo.md` and `$FE/references/mobile-android.md`). Verify: `rg -n 'detector|scan' $FE/references/mobile-swift.md $FE/references/mobile-react-native-expo.md $FE/references/mobile-android.md` prints nothing. Evidence: rg for the words detector, scan-rule and unslop over the five new references prints nothing. The three mobile guides are among the five. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:982d95c8b33c]
- [x] T004 Write the lost-control script with its tests (`$FE/assets/scripts/check-lost-controls.cjs`). Verify: `node --test $FE/assets/scripts/tests/check-lost-controls.test.cjs` prints fail 0. Evidence: Script tests: tests 8, pass 8, fail 0. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:88c12313c78e]
- [x] T005 Add the four intents with their keywords in the three routing places (`$FE/ROUTER.md`, `$HUB/ROUTER.md` and `$HUB/hub-router.json`). Verify: `node $HUB/sk-code-skilled/assets/scripts/verify-router-sync.cjs` prints 5/5. Evidence: verify-router-sync.cjs: router-sync: 5/5 checks passed. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:a3aaa0aa7b0a]
- [x] T006 Update the prose, the versions and the changelogs (`$FE/SKILL.md`, `$FE/README.md` and `$FE/changelog/v1.4.0.0.md`). Verify: `ls $FE/changelog/v1.4.0.0.md` exits 0. Evidence: git diff --stat origin/main HEAD at commit 7dec652 lists SKILL.md, README.md and the references as modified and changelog/v1.4.0.0.md and changelog/v3.12.22.0.md as added. The two changelog entries were shortened for the changelog layout gate. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:3aefc6130642]
- [x] T007 Add the four playbook scenarios and register them (`$FE/manual-testing-playbook/frontend-surface/`). Verify: the playbook validator named in `$FE/SKILL.md` exits 0 and counts 15 scenarios. Evidence: Playbook validator: PASS, scenarios=15, violations=0, warnings=0. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:de90933e70f7]
- [x] T008 Regenerate the generated files with the repository generators (`leaf-manifest.json` and the derived files). Verify: `node .skilled/skills/sk-doc/sk-create-skill/scripts/generate-leaf-manifest.cjs` and `node .skilled/skills/sk-doc/sk-create-skill/scripts/regenerate-skill-derived.cjs` exit 0 when run per their usage notes. Evidence: git diff --stat origin/main HEAD at commit 7dec652 lists the generated files as modified: leaf-manifest.json, graph-metadata.json, mode-registry.json, description.json, the compiled routing manifests and skill-graph.json. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:ab0c557e397f]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the compiled route on the eight requests (`.skilled/bin/compiled-route.cjs`). Verify: the three requests that failed name sk-code-frontend with references/improve-existing-screen.md. The two that worked name sk-code-frontend with references/web-visual-hierarchy.md. The three unrelated requests name no sk-code-frontend target. Evidence: The compiled route sends the three requests that failed before to sk-code-frontend with improve-existing-screen.md. The two that worked still list web-visual-hierarchy.md. The three unrelated requests and "write the home page route handler in go" select nothing. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:b7d7f87814cb]
- [x] T010 Run the lost-control script on a real edit (`$FE/assets/scripts/check-lost-controls.cjs`). Verify: `node $FE/assets/scripts/check-lost-controls.cjs --base <ref>` exits 2 when a control is lost and exits 0 when a control only moved. Evidence: One script test covers exit 2 on a loss, others exit 0 on a move. On a real HolyArrs change the script compared 408 controls in 47 files, 0 lost. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:5278464cee43]
- [x] T011 Run the full advisor and doctor suites once before landing. Verify: both suites print fail 0. Evidence: Full run 1 on the merged state had failures: 7 advisor tests, 1 doctor test and the strict skill graph check. Causes: the local advisor build in the worktree was older than the merged source, and the compiled skill-graph.json lacked the new sk-code phrases. Repair: npm run build and skill_graph_compiler.py --export-json. Full run 2 in 11 parallel parts under heavy-run: 10 parts exit 0. The advisor part had 1 failure of 1365, T243-SA-022, because the local skill graph database was old. After skill_graph_scan --trusted, the scan CI also runs first, that test passes: 1 passed. Doctor suites: fail 0. Before the push the whole advisor suite ran again in three parts: 933, 1121 and 1365 tests, 0 failed. The drift checks, the link check, the name check and the index check exited 0. [VERIFIED_AT:b621f79d29891600393929b0818c92ee7d5e07bc:7c20567f3dc1]
- [x] T012 Land the change through sk-git finish. Verify: the sk-git finish command exits 0 and the change sits on main. Evidence: The change landed through sk-git finish. Main holds commit b621f79d29891600393929b0818c92ee7d5e07bc with the skill change, the packet and the rebuilt trigger index. [VERIFIED_AT:b621f79d29891600393929b0818c92ee7d5e07bc:d2faf8ce3235]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: Every task line in this file carries the [x] prefix now that T012 is ticked. [VERIFIED_AT:b621f79d29891600393929b0818c92ee7d5e07bc:a2b1cf7a6d8b]
- [x] No `[B]` blocked tasks remaining. Evidence: No task line in this file carries the [B] prefix. [VERIFIED_AT:7dec65295a7137c42f50a0dc9b58b05946522d86:4d9e1d0ebeac]
- [x] Manual verification passed. Evidence: The compiled route runs of T009 and the real HolyArrs run of T010 passed. [VERIFIED_AT:b621f79d29891600393929b0818c92ee7d5e07bc:8e17487e0ade]
- [x] The landing commit sits on main, so a project can pin it. Evidence: Main holds commit b621f79d29891600393929b0818c92ee7d5e07bc with the skill change, the packet and the rebuilt trigger index. [VERIFIED_AT:b621f79d29891600393929b0818c92ee7d5e07bc:e7b882ad99bb]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
