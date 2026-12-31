# Review Iteration 004

## Dispatcher

Resolved route: mode=review; target_agent=@deep-review; execution=single_review_iteration; state_source=externalized_files; do_not_switch_mode=true

- Run: 2026-12-31T04:53:54Z
- Iteration: 4 of 5
- Focus: maintainability
- Status: complete

## Dimension

**maintainability** — pattern compliance, clarity, safe follow-on change cost and documentation quality across the progress board build (commit `6d280357935` plus `222cee88245` and `afdaf0adb6f`). No fix was implemented; every review target stayed read-only.

Operator review focus: judged only what the progress board build changed. Pre-existing files (`loop.cjs`, `detached-driver.cjs`, mode docs that existed before the build) were read through `git show 6d280357935 -- <file>` hunks, and new files were read as the build added them. Only defects reachable in normal use are reported, and the steps that reach them are named in the finding case. Known items were not reported: AC-018 open, damaged acceptance-table / adjacent-table parsing, self-hosted GitLab host matching, and research/review loops having no board. No findings ask for more layers, options or tests without a failing case.

## Files Reviewed

- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:1-807` — argument table, note forms, build pipeline, ownership checks, publish and status commands
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:1-431` — owner discovery, stored shape validation, atomic writes, lock, include checks, git exclude lines
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:1-963` — record parsing, phase status, loop/log combination, id assignment, ties
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:1-350` — scan rules, IP handling, page naming, link base, git ignore check, theme check
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:1-60` — part joining, theme tokens, JSON escaping
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:1-312` — browser discovery, static/fold/ring checks, job worker, time bound
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1034-1055,1088-1210,1325-1375,1581-1690,3125-3495` — changed hunks from `git show 6d280357935`
- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:239-245` — changed wake-prompt hunk
- `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html:1-23`, `parts/frame.html:45-64`, `parts/overview.html:46-80`, `parts/lists.html:36-70`, `parts/kanban.html:42-69`, `parts/roadmap.html:55-75`, `parts/panel.html:30-64`, `parts/decisions.html:16-49` — part scripts and shared globals
- `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json:1-125` — notes shape and descriptions
- `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md:1-109`, `DESIGN.md:1-140`, `README.md:1-95`, `ROUTER.md:1-120`, `references/progress-board.md:1-60`
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:647-700` — `parseLoop` error-collection behaviour checked for the `records.cjs` import

## Findings - New

### P0 Findings

None.

### P1 Findings

None.

### P2 Findings

1. **notes.schema.json says `published` holds the live address, while notes store only version and hash** -- .skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json:103 -- The `published` property describes itself as "The address and the content hash of the published live page", but the properties under it are only `version` and `hash` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json:105-106], and the only writer of `notes.published` stores `{ version, hash }` without an address [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:708]; the live address lives in `board.json` `answer.url` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:711]. A maintainer reading the schema to extend or validate the notes file looks for a URL field that is never written there. Finding class: instance-only. Scope proof: read of every `store.writeNotes` call site in `board.cjs` shows `published` is written only at board.cjs:708 (`{version, hash}`); `url` is written only into `board.json` at board.cjs:711 and read from `answer.url`. Affected surface hints: `assets/notes.schema.json` `published` description; `board.cjs` `publishedLocked`; `board.json` `answer.url`. Case: a maintainer opens assets/notes.schema.json to learn where the live page URL is stored, reads the `published` description that names the address, and expects a URL under `published`; the actual `board-notes.json` written by `board.cjs published` carries only `version` and `hash` and the URL is in `board.json`.
   - Recommendation: reword the `published` description to say it holds the version and content hash of the published live page (address lives in `board.json` `answer.url`), or add a `url` property and writer if the notes are meant to carry it.
   - Risk score: 1

Prior `R1-P2-001` (detached-driver prompt promise about known item ids) remains active and is not re-raised here.

## Traceability Checks

No named traceability protocol (`spec_code`, `checklist_evidence` or an overlay protocol) was run in this maintainability iteration; `results[]` is intentionally empty and those protocols remain recorded from iteration 3. This iteration's review was a maintainability pass over the changed scripts, page assets and mode docs.

## Integration Evidence

- **Loop runner → board**: `refreshBoard` is called after `start` (loop.cjs:3248), `rollback` (loop.cjs:3305), `record` (loop.cjs:3492) and a written final-verify row in `next` (loop.cjs:3142); it is spawned detached with a bounded timeout, output cap and process-group kill, and writes at most one stderr line (loop.cjs:1594-1690).
- **Board files ↔ loop digests/workspace**: `isBoardFile` (loop.cjs:1040-1053) is shared by scope listing, scope digest, workspace listing and `removeBoardFiles`; the page-name and temp-name patterns agree with `guard.pageNames` and `store.tempName` today.
- **Schema ↔ stored notes**: `assets/notes.schema.json` `published` description does not match the object `board.cjs:708` writes (finding R4-P2-001).
- **Mode contract ↔ CLI**: `SKILL.md:50-60` command list and exit codes (0 success, 1 refusal, 2 wrong use) match `USAGE` and the eight `COMMANDS` entries in `board.cjs:14,774-783`; `references/progress-board.md:25` `ask` output matches `cmdAsk`.

## Edge Cases

- Iteration number derived from the state log: three `type:"iteration"` records exist, so this run is iteration 4, matching the dispatch.
- The REFUTATION PASS block was checked: the dispatch is the ordinary remaining-dimension iteration (maintainability was the last unchecked dimension, 3/4 covered), with no refutation marker in the dispatch variables, so the canonical record omits `kind`.
- `assets/notes.schema.json` is a schema asset, not a feature-catalog or playbook page, so the iteration-3 traceability pass did not cover its descriptions; the drift is recorded as R4-P2-001 here.
- `records.readLoop` calls the runner's `parseLoop` without a try/catch; `parseLoop` collects errors into an `errors` array and returns an object rather than throwing (loop.cjs:647-690), so a broken `loop.md` still reads as unknown, matching the module contract.
- No scope violations; no out-of-scope writes were needed.

## Confirmed-Clean Surfaces

- `board.cjs` structure: per-command option table, one `NOTE_FORMS`/`NOTE_TEXT` validation path for every note form, one lock per writing command (`cmdSet`, `cmdNote`, `cmdPublished`), and write-temp then ownership check then rename in `cmdBuild`.
- `store.cjs`: atomic write path, lock wait/refusal lifecycle, include boundary check shared by `set` and re-reads, refusal messages that name the repair command and never repeat scanned text.
- `records.cjs`: single-pass build cache (`openBuild`), `record` containment inside the specs tree, `isWorkRow`/`readLog` consistency with rollback and start rows, grouped decider combination.
- `guard.cjs`, `page.cjs`, `check-page.cjs`: table-driven scan rules, one `joinPage` path with escaped JSON and function-form replacements, request-blocking headless check with bounded jobs and fault cap.
- `loop.cjs` hunks: `refreshBoard` after `printResult` so stdout/state/exit code are untouched, process-group kill, one-line stderr cap; `removeBoardFiles` before the workspace diff.
- `shell.html` and the seven part scripts share one global vocabulary (`groups`, `items`, `need`, `made`, `found`, `WORD`, `FLAG`, `h`) defined in `frame.html`, and each view reads only the data its `DESIGN.md` row names.
- Mode docs: `SKILL.md`, `README.md`, `ROUTER.md`, `DESIGN.md` and `references/progress-board.md` describe the existing CLI, resource layout and token set without contradicting the code.

## Ruled Out

- Board-file naming rule repeated in `guard.pageNames`, `store.addIgnoreLines`, `board.removeStaleTemps` and `loop.isBoardFile`: patterns agree today (same `board--<key>--<tab>.html` reach directly under specs, same `<file>.tmp-<pid>` temp form, same notes/lock/state names), so no normal-use failure is reachable; recorded as a follow-up candidate, not an active finding.
- `records.readLoop` importing `loop.cjs` `parseLoop` at module load: `parseLoop` is pure and returns an errors array instead of throwing, and a missing runner degrades loops to `folderUnknown` as documented [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:10-18].
- `refreshBoard` gaps for baseline/rebind/review rows: those rows are not work rows in `records.isWorkRow` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:529-531], so board state is unaffected (consistent with iteration 1).
- `cmdStatus` computing its live-data hash even for a `local` board: it returns early before `linkBase` when no published hash exists, and otherwise reuses the same `buildPageData` inputs as the live build, so `current`/`behind` stays consistent.
- `store.readNotes` shape validation: missing keys are filled and wrong kinds are refused by name before any write, so a hand-edited notes file cannot be silently overwritten.

## Next Focus

- Dimension: cross-reference (all four configured dimensions are covered)
- Focus area: cross-check the carried P2 findings (`R1-P2-001`, `R4-P2-001`) and prior iteration rulings across `board.cjs`, the five libraries and `loop.cjs` hunks before the final verdict
- Reason: maintainability completed in iteration 4; remaining iteration is the closing cross-reference/convergence pass
- Rotation status: 4 of 4 dimensions completed, none remaining
- Blocked/productive carry-forward: none blocked; two advisory P2 findings active
- Required evidence: file:line confirmation that no P0/P1 remains active and that the advisory findings are accurately described

## Verdict

PASS — no P0 or P1 findings this iteration; new advisory P2 `R4-P2-001` (notes schema description drift) and prior active P2 `R1-P2-001` remain active, so `hasAdvisories=true`.

Review verdict: PASS
