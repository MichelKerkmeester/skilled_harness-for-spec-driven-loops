# Review Iteration 1 - Correctness

## Dispatcher
- Mode: review
- Target: progress board build
- Route: Resolved route: mode=review target_agent=deep-review
- Iteration: 1 of 5
- Session: 2026-12-31T04:53:54Z, generation 1, lineageMode new
- Focus: correctness (first unchecked dimension)
- Bindings:
  - BINDING: target=progress board build
  - BINDING: maxIterations=5
  - BINDING: convergence=0.1
  - BINDING: mode=review
  - BINDING: dimensions=correctness,security,traceability,maintainability
  - BINDING: specFolder=specs/system-speckit/spec-folder-tooling/008-progress-board/009-review-progress-board-build

## Files Reviewed
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:1-807` (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:1-963` (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:1-431` (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:1-350` (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:1-60` (full)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:1-130` (partial; lines 131-312 not read)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` changed hunks for isBoardFile/scope/workspace cleanup/removeBoardFiles/refreshBoard and call sites (`git diff 6d280357935^..HEAD -- loop.cjs`)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:236-245` (changed buildWakePrompt lines)
- `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html:1` (inline `const D` shape)
- All reads were read-only; the only execution reproduction ran `board.cjs` against a scratch packet under `$TMPDIR`, never this repository.

## Findings - New
Total: 1 (P0: 0, P1: 0, P2: 1)

### P0 Findings
None.

### P1 Findings
None.

### P2 Findings
1. **Detached-driver prompt promises refused item ids list known ids, but board only hints substring matches** -- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:243` -- The new wake-prompt line says that when the board refuses an id it names the ones it knows. `board.cjs` builds its did-you-mean hint only from known ids that contain the input as a path segment ('/' + id + '/' includes '/' + input + '/'); any other wrong id is refused without listing known ids.
   Case: A detached loop lead runs `board.cjs note --packet <dir> --item nope --text hi` on a packet whose only item id is `001`; the refusal reads 'item nope does not exist on this board; write a note for a real item...' and names no known id, so the recovery information promised by the driver prompt is absent.
   Finding class: instance-only
   Scope proof: `rg -n "names the ones it knows"` matches only detached-driver.cjs:243; the refusal hint is constructed only at board.cjs:409 from substring-near matches.
   Affected surface hints: ["detached-driver wake prompt", "board.cjs note --item refusal"]
   Evidence: [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:243] and [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:409]; behaviour reproduced in a scratch `$TMPDIR` packet (`note_exit=1`, output had no `001`).
   Recommendation: Either include the known item ids (bounded) in the `note --item` refusal when no near match exists, or reword the driver prompt line to say only near ids are suggested.

## Traceability Checks
No named traceability protocol (spec_code, checklist_evidence or overlay protocols) was run in this correctness iteration; results[] is intentionally empty and those protocols remain for the traceability pass. A prompt-to-behaviour check was run for the changed driver prompt line against `board.cjs` (finding R1-P2-001).

## Integration Evidence
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1594` (`refreshBoard`) is invoked after `start` (line 3248), `rollback` (line 3305), `record` (line 3492) and a written final-verify row in `next` (line 3142). Confirmed by source read of the build diff; no end-to-end loop run was performed this iteration.
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1331-1368` removes board files created in a workspace copy before the diff; the isBoardFile filters cover scope digests and workspace listings. Confirmed by source read.
- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:242-243` adds the board note instruction and the refusal-list promise to `buildWakePrompt`; mismatch recorded as R1-P2-001.
- `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html:1` and `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:1-60` join the page; `board.cjs` dataOfPage/hashData reads the inline data back for `published` and `status`. Confirmed by direct read.

## Edge Cases
- Partial coverage: `check-page.cjs` read only lines 1-130 of 312; browser page checks were not fully reviewed and are carried into the security/follow-up focus. Feature-catalog and playbook docs were only keyword-sampled, not fully read.
- Baseline, rebind and review state rows do not trigger `refreshBoard`, but `records.readLog` treats only rows with `kind` undefined/null as work rows, so those rows do not change board item state; recorded as ruled out rather than a finding.
- Answer switching, track-flag changes and concurrent builds were considered but no normal-use failure could be established from the code read; no finding filed.
- No unresolved packet or lineage ambiguity; dispatch iteration 1 matches the JSONL-derived iteration 1.

## Confirmed-Clean Surfaces
- `board.cjs:1-807`: option parsing, note form validation, missing-note/theme/scan gating, atomic temp-write + ownership check + rename, page summary and status counts.
- `store.cjs:1-431`: owner resolution, stored-shape validation, lock wait, include boundary checks, git exclude lines and atomic writes.
- `guard.cjs:1-350`: privacy scan rules including IPv6 embeddings, page-name collision hashing, link base fallback, git ignore check and theme token/colour validation.
- `records.cjs:1-963`: phase status/boxes/verdict reading, loop log/rollback/stale combination, phase matching, tie handling and id assignment.
- `page.cjs:1-60`: token/theme join and data escaping; `loop.cjs` refresh, board-file filters and workspace cleanup changed hunks.
- Scratch `git rev-parse --abbrev-ref --symbolic-full-name HEAD '@{upstream}'` test with no upstream printed the branch name on stdout while exiting 128, so `linkBase` fallback to `origin/<branch>` is reachable.

## Ruled Out
- git upstream fallback: scratch repo test showed stdout still carries the branch name when `@{upstream}` fails (exit 128), so `guard.cjs:254-291` falls back to `origin/<branch>` as intended.
- Refresh gaps for baseline/rebind/review rows: those fields are not work rows in `records.cjs:529-531,594-597`, so board item state is unaffected.
- Board-file leakage into workspace copies/digests: `isBoardFile` excludes pages, answer, notes, temp files and lock from scope and workspace listings, and `removeBoardFiles` removes board files created in a copy before the index diff (`loop.cjs:1331-1368`).
- Page ownership and atomicity: the writeTemp/checkTarget/renameTemp sequence in `board.cjs` keeps old pages on refusal and refuses non-board targets before rename.
- Theme CSS injection or unknown token acceptance: `guard.checkTheme` (`guard.cjs:333-348`) rejects unknown tokens and non-plain-colour values before `page.joinPage` renders.

## Next Focus
- Dimension: security
- Focus area: guard.cjs scan/theme checks, page.cjs theme and data escaping, check-page.cjs browser checks (lines 131-312 still unread), privacy edges across note text and live links
- Reason: correctness pass complete; security is the next unchecked dimension in config order
- Rotation status: 1 of 4 dimensions completed, security first unchecked
- Blocked/productive carry-forward: none
- Required evidence: file:line reads on guard/page/check-page surfaces plus targeted reproduction in $TMPDIR if a security claim needs runtime proof

Review verdict: PASS
