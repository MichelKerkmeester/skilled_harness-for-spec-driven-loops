# Review Iteration 003

## Dispatcher

Resolved route: mode=review; target_agent=@deep-review; execution=single_review_iteration; state_source=externalized_files; do_not_switch_mode=true

- Run: 2026-12-31T04:53:54Z
- Iteration: 3 of 5
- Focus: traceability
- Status: complete

## Dimension

**traceability** — core protocols `spec_code` and `checklist_evidence`, plus overlay protocols `feature_catalog_code` and `playbook_capability` where the build touched commands, catalog and playbooks. `skill_agent` and `agent_cross_runtime` are recorded `notApplicable` because the build adds a design mode and command wiring, not an agent definition or a runtime mirror.

Operator review focus: judged only what the progress board build changed (commit `6d280357935` plus `222cee88245` and `afdaf0adb6f`), and only defects reachable in normal use. Known items were not reported: AC-018 open, damaged acceptance-table / adjacent-table parsing, self-hosted GitLab host matching, and research/review loops having no board. No fixes were implemented; the review target stayed read-only.

## Files Reviewed

- `specs/system-speckit/spec-folder-tooling/008-progress-board/spec.md:1-152` — scope, files to change, phase map
- `specs/system-speckit/spec-folder-tooling/008-progress-board/goal.md:1-132` — completion criteria and log
- All eight phase `acceptance-criteria.md` files (status + evidence columns): 24 rows Met, 1 row Unmet (`AC-018`)
- `specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19` — subcommand table
- `specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/loop-state.jsonl` — tail rows
- `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:1-109`, `DESIGN.md:87`, `references/progress-board.md:1-60`
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:14,225-270,348-511,567-760,774-806`
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:143,196-223,290-350`
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:161,391-392`
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:7,32-36`
- `.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/feature-catalog.md:1-194` and leaf pages `board-basics/notes-and-todo.md:14-26`, `pages/theme.md:14-26`, `pages/page-checks.md:14-26`, `pages/page-names-and-ignored-files.md:20`
- `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md:23-24`, `asking/no-artifact-tool.md:12`, `asking/normal-words.md:12,23`, `command-surfaces/auto-with-flag.md:21-23`, `updates/small-model.md:12`
- Command surfaces: `.skilled/commands/create/goal.md:21`, create-goal presentation:65 / yaml:130-152, deep-loop presentation:38, speckit plan/implement/complete presentations:86/56/84, `speckit/handoff.md`
- Routing: `.skilled/skills/sk-design/mode-registry.json:167,185-186`, `hub-router.json:11,47,53`, `leaf-manifest.json:168-169`, compiled-routing `registry-compiler.cjs` BOARD owner, activation `manifest.json:1`

## Findings - New

### P0 Findings

None.

### P1 Findings

None.

### P2 Findings

None new. Prior `R1-P2-001` (detached-driver prompt promise about known item ids) remains active from iteration 1; it is not re-raised here.

## Traceability Checks

| Protocol | Class | Status | Evidence | Summary |
|---|---|---|---|---|
| `spec_code` | core | pass | `board.cjs:235-243`, `guard.cjs:205-222`, `guard.cjs:333-348`, `store.cjs:391-392` | REQ-001..025 map to implemented commands, flags, naming, scan/theme and git-ignore paths |
| `checklist_evidence` | core | pass | `007-proof/acceptance-criteria.md:60`, `008-loop-board-build/check.cjs:7-19`, `002-mode-and-design-system/acceptance-criteria.md:54` | 24/25 rows Met; AC-018 is the known-open Unmet row; cited check subcommands and byte sizes match the tree |
| `feature_catalog_code` | overlay | pass | `feature-catalog/pages/page-names-and-ignored-files.md:20`, `board-basics/notes-and-todo.md:20`, `pages/theme.md:20`, `pages/page-checks.md:20` | Catalog claims matched code for page names, theme, todo, check and handover |
| `playbook_capability` | overlay | pass | `manual-testing-playbook/asking/new-loop.md:23-24`, `command-surfaces/auto-with-flag.md:21-23` | Scenarios reference only existing commands, flags and generated page names |
| `skill_agent` | overlay | notApplicable | `spec.md:76-97` | Build adds a mode and command wiring, no agent definition |
| `agent_cross_runtime` | overlay | notApplicable | `spec.md:76-97` | No runtime mirror or agent file in the declared review scope |

### spec_code — pass

The board CLI exposes the eight commands `ask|set|note|build|published|todo|check|status` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:14]. `ask` treats `--starting` as optional and only validates a provided value [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243], so the documented `board.cjs ask --packet <dir>` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md:25] works. `pageNames` produces `board--<packet>--<tab>.html` and adds a path-hash suffix for colliding folder shapes [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:205-222], matching REQ-012/AC-012. `checkTheme` refuses unknown tokens and non-plain colours [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:333-348]. `cmdTodo` prints `<id>: <title>` or `nothing to write` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:719-727], and `cmdCheck` exits 0/1/2 as the catalog describes [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:729-746]. Store ignore patterns cover pages, temp files, notes and lock [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:391-392].

### checklist_evidence — pass

24 of 25 AC rows are Met; `AC-018` is the single Unmet row and is explicitly known open [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60]. Every `check.cjs` subcommand named in AC evidence cells (`parts`, `generator`, `loop-link`, `commands`, `catalog`, `mode`, `suites`, `looks`, `real-loop`, `talks`) exists [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19]. AC-019 cited byte sizes match the tree: SKILL.md 5,902; DESIGN.md 5,939; largest part `kanban.html` 7,151 bytes [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/acceptance-criteria.md:54]. The phase 008 `loop-state.jsonl` tail ends with a verified `proof-talks` row, consistent with AC-025 [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/acceptance-criteria.md:54]. The root goal completion list honestly leaves "Every acceptance row of every phase is Met with evidence" unchecked [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/goal.md:94].

### feature_catalog_code — pass

Catalog claims matched code: page names/tabs with the collision hash [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-names-and-ignored-files.md:20]; notes/todo format and build refusal [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/notes-and-todo.md:20]; stored-theme validation [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/theme.md:20]; check exit codes and `check: ok` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-checks.md:20].

### playbook_capability — pass

Scenarios reference only existing commands and flags (`ask`, `set --answer`, `note --item`, `build`, `check`, `--board=local`) and the real page pattern [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md:23-24] [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/auto-with-flag.md:21-23].

### REQ-023 question parity — pass

The agreed question is byte-identical in the rule file [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md:20] and all five presentation files: create-goal [SOURCE: .skilled/commands/create/assets/create-goal-presentation.txt:65], deep-loop [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:38], speckit-plan [SOURCE: .skilled/commands/speckit/assets/speckit-plan-presentation.txt:86], speckit-implement [SOURCE: .skilled/commands/speckit/assets/speckit-implement-presentation.txt:56], speckit-complete [SOURCE: .skilled/commands/speckit/assets/speckit-complete-presentation.txt:84]. All five commands document `--board` [SOURCE: .skilled/commands/create/goal.md:21].

### Routing — pass

The mode is registered in mode-registry [SOURCE: .skilled/skills/sk-design/mode-registry.json:167], hub-router [SOURCE: .skilled/skills/sk-design/hub-router.json:47], and leaf-manifest [SOURCE: .skilled/skills/sk-design/leaf-manifest.json:168]; the compiled-routing registry compiler maps `BOARD` to `sk-design-loop-artifact` [SOURCE: .skilled/bin/lib/compiled-routing/009-parent-hub-rollout/009-sk-design/lib/registry-compiler.cjs:38-43], and the activation manifests bumped their policy hash [SOURCE: .skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-design/manifest.json:1].

## Integration Evidence

- **Commands → board**: all five command surfaces carry the same question and `--board` flag; the speckit handoff template and instructions add the `Board: <packet>, <address or local>, <current or behind>` line only when a board is stored [SOURCE: .skilled/commands/speckit/handoff.md:128-160].
- **Loop runner → board**: unchanged from iterations 1–2 verification; refresh walks to the nearest `board.json`, rebuilds via `board.cjs build`, and keeps board files out of digests.
- **Rule reference → generator**: `references/progress-board.md:25` says `ask` prints `ask: true|false` with a reason and writes nothing; `cmdAsk` prints exactly those two lines [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243].
- **Skill → generator**: `SKILL.md` command list matches the eight CLI commands and the `--answer live|local|none` values [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:50-60].

## Edge Cases

- AC status extraction was initially mis-indexed by column; re-reading column 6 confirmed 24 Met + 1 Unmet (AC-018), consistent with the known-open note.
- `DESIGN.md` token regex diff showed `--packet` and `---`; these are prose artifacts (`board--packet--tab` and markdown/frontmatter rules), not CSS custom properties. All 43 tokens in `tokens.css` appear in `DESIGN.md`.
- `check.cjs` lives in the phase 008 packet folder, not `007-proof/evidence`; AC evidence cells name its subcommands and all exist.
- `todo` filters missing items to loop/phase items (`kind === 'item'`); the catalog wording ("done, running or in-review item without a note") matches that reach.
- No scope violations; no out-of-scope writes were needed.

## Confirmed-Clean Surfaces

- Question wording parity and `--board` documentation across the rule file and all five command presentations.
- AC evidence cells map to existing `check.cjs` subcommands and measured byte sizes (AC-019).
- Feature catalog claims for page names, theme, notes/todo, check exit codes and handover line.
- Playbook command/flag usage and generated-file expectations.
- Mode registration across mode-registry, hub-router, leaf-manifest and compiled routing.
- Token set parity between `tokens.css` and `DESIGN.md`.

## Ruled Out

- Question wording or command-flag drift across the rule file and five command presentations: identical wording and flags; `ask` accepts an omitted `--starting` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243].
- Feature catalog / playbook / checklist drift from code: claims matched code and evidence; AC-018 is the sole Unmet row and known open [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60].
- Missing `check.cjs` evidence subcommands: every cited subcommand exists [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19].
- Token drift between `DESIGN.md` and `tokens.css`: all 43 CSS tokens match; extra regex hits are prose.

## Next Focus

- Dimension: maintainability
- Focus area: pattern compliance, clarity and safe follow-on change cost across `board.cjs`, the five libraries, loop/driver hunks and the mode docs
- Reason: correctness, security and traceability complete; maintainability is the last unchecked dimension in config order
- Rotation status: 3 of 4 dimensions completed, maintainability last unchecked
- Blocked/productive carry-forward: none
- Required evidence: file:line reads of `board.cjs`, `lib/guard.cjs`, `lib/store.cjs`, `lib/records.cjs`, `lib/page.cjs`, `lib/check-page.cjs`, `loop.cjs` hunks and the mode docs; exclude known items

## Verdict

PASS — no P0 or P1 findings this iteration; prior active P2 `R1-P2-001` remains carried.

Review verdict: PASS
