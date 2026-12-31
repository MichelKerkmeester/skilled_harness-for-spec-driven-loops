# Review Iteration 2 - Security

## Dispatcher
- Mode: review
- Target: progress board build
- Route: Resolved route: mode=review target_agent=deep-review
- Iteration: 2 of 5
- Session: 2026-12-31T04:53:54Z, generation 1, lineageMode new
- Focus: security (first unchecked dimension after correctness)
- Bindings:
  - BINDING: target=progress board build
  - BINDING: maxIterations=5
  - BINDING: convergence=0.1
  - BINDING: mode=review
  - BINDING: dimensions=correctness,security,traceability,maintainability
  - BINDING: specFolder=specs/system-speckit/spec-folder-tooling/008-progress-board/009-review-progress-board-build
- Operator focus addressed: only the progress board build files (all new in the build commits, plus the modified `loop.cjs` and `detached-driver.cjs` hunks) were reviewed; every security direction below was checked for a failure reachable in normal use, and no finding was filed without a reachable failure. No scratch reproduction was needed because no candidate defect survived the read.

## Files Reviewed
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:1-350` (full; scan rules, IPv6 embeddings, link base, git ignore, theme check)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:1-60` (full; JSON escaping, theme join)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:1-312` (full; lines 131-312 read for the first time this iteration)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:1-90,85-300,360-700,718-807` (mark/escape helpers, address helpers, note/build/published/todo/check/status)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:1-205,285-431` (stored-shape validation, atomic writes, lock, include boundary, ignore lines)
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:150-200,752-845,895-940` (relative paths, row fields, group/item assembly)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1160-1375,1594-1690` (workspace listing/removal, `refreshBoard` process handling)
- `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:236-245` (changed wake-prompt lines)
- `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html:1-23`, `parts/frame.html:45-64`, `parts/panel.html:25-64`, `assets/notes.schema.json:1-110`
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs:150-205,280-330`, `scripts/tests/board.test.cjs:784-900,1097-1240`
- Contract context: `specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/spec.md:113-121`, `001-plan-and-page-design/plan.md:165-190`, and feature-catalog `pages/privacy-scan.md`, `pages/live-page-and-address.md`, `pages/page-names-and-ignored-files.md`, `board-basics/ask-and-store-the-answer.md`
- All reads were read-only; nothing in the review target or product source was modified.

## Findings - New
Total: 0 (P0: 0, P1: 0, P2: 0)

### P0 Findings
None.

### P1 Findings
None.

### P2 Findings
None.

## Traceability Checks
No formal traceability protocol (`spec_code`, `checklist_evidence` or overlay protocols) was executed in this security iteration; `results[]` is intentionally empty and those protocols remain for the traceability pass. As context only, REQ-009 and AC-009 in `003-generator` and the privacy-scan feature file were compared with `guard.cjs` rules and the build gate; the behaviour described there matched the code read.

## Integration Evidence
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:596-629` runs the theme check, joins pages, then scans `localData`, `liveData` and every finished page before any write; `git` tracking check follows, then temp-write, ownership check and rename. Confirmed by direct read of `board.cjs` and `store.cjs`.
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1594-1686` runs `board.cjs build` with an argument array, detached process group, 10s limit and 1 MB output cap; board failure only writes one bounded stderr line. Confirmed by source read of the build diff.
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:239-310` launches a throwaway Playwright browser, routes every request (allowing only `file/data/blob/about`, aborting the rest) and reports `loads` faults. Confirmed by source read.
- `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:43-57` escapes `<`, U+2028 and U+2029 in the JSON data and inserts shell markers via functions; `parts/frame.html:47` builds DOM nodes with `createElement`, text nodes and `setAttribute`. Confirmed by source read.

## Edge Cases
- Partial coverage: the browser page check was reviewed statically and not executed this iteration; `check-page.cjs` lines 131-312 were read in full. Feature-catalog, playbook and spec docs were sampled for the security contract, not fully read; the traceability iteration owns their complete pass.
- Known open item AC-018 and the previously listed known issues were not re-reported.
- `todo` prints item titles and `note` stores text verbatim; neither writes a page, and `build` is the gate that scans data and finished pages before any write. Recorded as a checked surface, not a finding.
- No unresolved packet or lineage ambiguity; dispatch iteration 2 matches the JSONL-derived iteration 2.

## Confirmed-Clean Surfaces
- Privacy scan field coverage: `guard.scan` walks every rendered field of the page data (`title, purpose, now, at, kind, base`, group `id/title/path`, item `id/title/state/flag/note/proof/at/path`, other `title/kind/state/note/evidence/at`, need `title/group/detail/advice`, made `group/title/detail/at`, found `title/detail`), and `board.cjs` scans both data objects and finished page HTML before writing; faults name place and kind only (`guard.cjs:143-192`, `board.cjs:596-629`).
- Data-to-DOM path: JSON `<`, U+2028 and U+2029 escaped (`page.cjs:43-57`); DOM built with text nodes and attributes, not HTML strings (`frame.html:47-51`); script-tag case covered in `board.test.cjs:867-902`.
- Headless check: external requests blocked and reported (`check-page.cjs:249-254`), throwaway browser per run (`check-page.cjs:280-308`), folder links accept only `https` or `../` base and encode each path part (`panel.html:36-44`).
- Published address handling: `publishable` requires `https` with host and no user/pass (`board.cjs:108-121`), `safeAddress` strips userinfo/query/fragment and falls back to a scan-safe placeholder (`board.cjs:97-106`), and all printed addresses use it (`board.cjs:667,694,716,760`).
- Workspace copy and digest handling: `isBoardFile` excludes only board files under `specs`, and `removeBoardFiles` removes them before the index diff (`loop.cjs:1037-1055,1331-1345`); `refreshBoard` bounds process lifetime, output and stderr line (`loop.cjs:1594-1686`).
- Include boundary and writes: `checkInclude` realpath-confines includes to repo and specs (`store.cjs:349-375`), temp-write + ownership check + rename protects page targets (`board.cjs:645-657`), and theme values are restricted to plain colours and known tokens (`guard.cjs:321-348`).

## Ruled Out
- Unscanned rendered field or skipped privacy scan: every rendered data field is scanned, and the build scans local data, live data and every finished page before any write.
- Inline script or markup injection from note/title text: JSON `<`, U+2028 and U+2029 are escaped and the page renders text nodes and `setAttribute` values; the script-tag test covers the case.
- Headless page check loading external resources: `check-page.cjs` aborts every non-`file/data/blob/about` request before it leaves the browser and generated pages contain only local assets and text-rendered data.
- Credential/query exposure or non-https acceptance in published address handling: `publishable` rejects non-https and credentials, and `safeAddress` redacts userinfo, query and fragment in every printed address.

## Next Focus
- Dimension: traceability
- Focus area: core protocols `spec_code` and `checklist_evidence` over the phase specs, acceptance criteria and implementation summaries against the board code and docs; overlay protocols where the build touched commands, catalogs and playbooks
- Reason: correctness and security passes complete; traceability is the next unchecked dimension in config order
- Rotation status: 2 of 4 dimensions completed, traceability first unchecked
- Blocked/productive carry-forward: none
- Required evidence: file:line reads tying REQ/AC rows to `board.cjs`, the five libraries, loop/driver hunks, command assets and feature-catalog/playbook entries; AC-018 is already known open

Review verdict: PASS
