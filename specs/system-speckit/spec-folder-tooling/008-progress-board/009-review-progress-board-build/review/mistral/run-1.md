# Review
## Files read
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` lines 1-807 (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` lines 1-431 (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` lines 1-963 (full, in three ranges)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` lines 1-350 (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs` lines 1-312 (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` lines 1-60 (full)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`: full diff of 6d280357935 (isBoardFile, digest filters, removeBoardFiles, refreshBoard, four call sites), plus current lines 1581-1695 (refreshBoard), 2570-2620 (signalGroup), 3115-3175, 3230-3310, 3473-3542 (call sites in context)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs`: full diff hunk (buildWakePrompt board note rule)
- Command diffs of 6d280357935: `create/goal.md`, `deep/loop.md`, `speckit/complete.md`, `speckit/handoff.md`, `speckit/implement.md`, `speckit/plan.md`, the six yaml assets, `deep-loop-presentation.txt` lines 35-40
- Mode docs full: `SKILL.md` 1-109, `README.md` 1-107, `ROUTER.md` 1-104, `DESIGN.md` 1-87, `references/progress-board.md` 1-43, `assets/notes.schema.json` 1-110, `assets/system/shell.html` 1-23, `assets/system/tokens.css` 1-12, all seven parts (frame 1-64, lists 1-70, panel 1-64, overview 1-80, roadmap 1-75, kanban 1-69, decisions 1-49)
- Feature catalog: `feature-catalog.md` 1-194 and all 13 leaf files in full
- Playbook: mode `manual-testing-playbook.md` 1-68, `asking/new-loop.md` in full, first 60 lines of parent-goal, no-board, no-artifact-tool, normal-words, first 50 of auto-with-flag, first 55 of resume; hub `progress-board/loop-request.md` 1-40, `gantt-goes-to-diagram.md` 1-45, `goal-and-packet-requests.md` 1-30
- Hub and routing diffs: sk-design SKILL.md/ROUTER.md/README.md, system-deep-loop SKILL.md, deep-loop/SKILL.md, loop-contract.md, system-spec-kit SKILL.md, sk-create-goal SKILL.md, hub playbook index, mode-registry.json, hub-router.json, leaf-manifest.json, description.json, graph-metadata.json, three command-metadata.json, canary-cases.v1.json, registry-compiler.cjs, three activation manifests, compiled-route-admission.test.cjs, skill-graph.json, durable-directory-manifest.json (all validated as parseable JSON where applicable)
- Packet: parent `spec.md` 1-152, `goal.md` 1-132, acceptance criteria of 003, 004, 007, 008 in full, first 50 lines of the 003 and 004 implementation summaries, `008-loop-board-build/loop.md` 1-35, plus git history of the acceptance files (79ffc29dba2, 30a62cecdbd)
- Tests executed: board/guard/records suites (114 tests, 112 pass, 2 skip), loop + detached suites (311 pass), compiled-route-admission (29 pass)
- Independent reproductions in mktemp folders: ask/set/note/build/status/todo flows, build refusal, privacy scan, XSS title, full loop-runner refresh with the real board.cjs, git ignore lines, set none, live/published/status, page-name collision, foreign page path, check with no pages, two-digit phase folder divergence

## Findings
### M1-P2-001
- Severity: P2
- Title: The store and the records library disagree on what a phase folder is, so the ask rule stays silent for goal packets with non-three-digit phase folders
- Dimension: correctness, with a traceability impact
- File: `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:55` (`/^\d{3}-/`) versus `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:260` (`/^\d+-.+/`)
- What a user does: creates a goal packet whose child phase folders use a numbering other than exactly three digits, for example `specs/goal2/01-alpha` and `specs/goal2/02-beta` each holding a `spec.md`, with `01-alpha/goal.md` present, then runs `node board.cjs ask --packet specs/goal2` or any command that runs it
- What happens: `ask` prints `ask: false` with the reason "no loop.md and no goal.md in sight", so the board question is never offered for this goal packet. Yet `set` plus `build` on the same packet reads `01-alpha` and `02-beta` as phase items and puts them on the board, so the two libraries of the same mode read different folder sets
- What should happen: the catalog (`feature-catalog/board-basics/ask-and-store-the-answer.md`) documents `ask: true` "when the owner has a child phase that holds a goal.md" with no digit-count condition, and the owner fallback in `findOwner` should see the same child phases the board reads
- How I proved it: reproduced in a mktemp folder. Two-digit folders with goal.md gave `ask: false`; the same packet with `001-alpha` gave `ask: true` with reason "a child phase of the owner holds a goal.md"; `build` on the two-digit packet listed items `01` and `02` on the page
- Counter evidence I looked for: whether three digits is a hard convention. `system-spec-kit/SKILL.md:18` says only "a numbered directory" and line 20 documents `02--track` (two digits) as valid nesting, while the create tooling pads new numbers to `%03d` (line 297) and every packet in this repository uses three digits. That is why this is P2 and not P1: the failure needs a naming pattern outside the repo's dominant convention. I also checked the reverse direction: records reads any-digit folders the store ignores, so a folder like `2024-review` holding a `spec.md` under the owner would appear as a phase item the ask rule never saw
- Smallest repair: make `store.cjs` `childPhaseDirs` use the same `/^\d+-.+/` test as `records.cjs` `childPhases` (or tighten records to three digits), so ask, the owner fallback and the board read one folder set

### M1-P2-002
- Severity: P2
- Title: Every phase acceptance-criteria file says "Nothing of this phase is built yet" under rows that all say Met
- Dimension: traceability
- File: `specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/acceptance-criteria.md` closure section, and the same closure block in 001, 002, 004, 005, 006, 007 and 008
- What a user does: recovers the packet state from its docs (the stated continuity path for this repository) or opens a phase's acceptance file to see whether the phase may close
- What happens: every criterion row reads `Met` with named evidence, but the closure statement reads "Closeable: No. Nothing of this phase is built yet.", and every `Verified-At` cell is `-` although the file's own rule says a Met row names the commit its evidence was observed at. The implementation summaries beside them say "Phase closed with evidence"
- What should happen: the closure statement and the Verified-At cells should match the Status column, as the parent spec's phase map (phases Complete) and goal.md already do
- How I proved it: read the files, then `git show 30a62cecdbd` ("close the board build with its proofs") which flipped the Status cells from Unmet to Met with evidence but left the closure text and Verified-At untouched; the first version (79ffc29dba2) had Unmet rows, so the Met marks are the later edit and the closure text is stale
- Counter evidence I looked for: whether any code path reads the closure statement. The board's records reader reads Status rows and boxes, not the closure prose, and the parent spec and goal carry the real state (AC-018 open is already known). No code effect, which is why this is P2
- Smallest repair: update the closure statement and the Verified-At cells in each phase's acceptance-criteria.md to match its rows

## Checked and fine
- XSS: inline JSON escapes `<` to `\u003c` and the page builds text nodes through `h()`; reproduced with a `<script>alert(1)</script>` title, no raw tag reached the page (AC-010)
- Privacy scan: a home path in a note is refused at build, the fault names the place without repeating the text, and the old pages stand unchanged (AC-009)
- Build refusal: a running item without a note exits 1, names the item with its repair command, and writes no page (AC-007)
- Loop refresh end to end with the real board.cjs in a mktemp git repo: `start` and `record` rebuild the pages; a refusing board costs exactly one stderr line capped at 300 characters and changes no exit code, stdout line or state row (AC-008); `status` never refreshes, so no recursion exists
- `published`: a second address is refused without `--replace`, credentials in the URL are refused with exit 2, and `status` reports current then behind after a note change (AC-014)
- `set --answer none` removes only pages carrying the board's mark and keeps the notes; `build` with none prints `board: none` and exits 0 (AC-004)
- Page names: the collision hash separates `specs/a/b` from `specs/a--b`; a foreign file at a page path is refused by name rather than overwritten (AC-012); `check` with no pages exits 2
- Git hygiene: ignore lines cover pages, temporary files, notes and the lock; `board.json` is deliberately not ignored, matching decision D6 and AC-013 wording; `isBoardFile` matches the loop-contract wording and correctly does not exclude the evidence file deep under `007-proof/evidence/`
- Tests and counts: board suites 112 pass and 2 skip, loop and detached suites 311 pass, compiled-route-admission 29 pass with LIVE_CORPUS_SIZE 99 matching the three new SD-011 to SD-013 scenarios
- DESIGN.md token table equals tokens.css exactly, and file sizes sit within the AC-019 limits
- The board question stands in the agreed words in the rule file, the deep-loop presentation and the shared lifecycle yaml; all five commands and their command-metadata carry the `--board` flag
- `refreshBoard`'s owner walk agrees with `store.findOwner`, including the specs-folder boundary and symlinked packets (covered by a passing test)

Review verdict: PASS
