# Adversarial Review: 011-eval-labels-and-doc-markers

Reviewed `git diff cd900322f37..HEAD` (13 files) against `spec.md`, `acceptance-criteria.md` and `implementation-summary.md`, with the base side read through `git show cd900322f37:<path>`.

Commands run, from `.skilled/skills/system-skilled-bots/runtime`:

- `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 7 passed (7)`, exit 0 in 632 ms, which also satisfies NFR-P01's 10 s bound.
- `npm run typecheck` exited 0 with no diagnostics.

`git diff --name-only cd900322f37..HEAD -- .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/scripts .skilled/bin .skilled/skills/system-skilled-bots/mode-registry.json` printed nothing, so AC-003's scope half holds. Everything else here is a read of the files.

## The seven `Met` rows

"Fails with the change reverted" is the question that matters. At the base the test file does not exist at all, so every row fails there trivially.

| Row | Holds in code | Fails with the change reverted | Note |
|---|---|---|---|
| AC-001 | Yes | Yes, the counts read 0, 0 and 0 at the base | Counts 1, 3 and 6, read through the checker's `scanMarkers`. |
| AC-002 | Yes | Yes, on the missing export only | The rule returns `[]` whether the guides carry ten markers or none, so AC-001 is the guard for the markers and AC-002 guards the export. |
| AC-003 | Yes | n/a, no test | The guarded-path diff is empty and typecheck exits 0. |
| AC-004 | Yes | Yes | Both cases assert exactly one error carrying `USER-GUIDE.md:1:` and the marker's target. |
| AC-005 | Yes | Yes, `benchmark/README.md` names no recorder at the base | |
| AC-006 | Yes, as behavior | **No**, see F-001 | The base recorder already parses both label flags. |
| AC-007 | Yes | Yes, `manual-testing-playbook.md:12` holds neither flag at the base | Line 12 is still one line and still carries `PASS`, `FAIL` and `SKIP`. |

## Findings

### F-001

- **ID:** F-001
- **Severity:** P1
- **File:line:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:60`, contradicted by `implementation-summary.md:147` and `tasks.md:49`
- **Failure scenario:** AC-006 is `Met` on a red that never happened. Its Verification cell says "On the base the recorder rejects the unknown flags and the case fails", but the shared recorder at the review base already parses both flags, so the case would have passed there had the file existed. The packet's own summary says the opposite in two places: Known Limitations 3 reads "The recorder case is green on the base. The 010/011 merge already carries both label flags, so that case documents rather than guards", and T007 records the same deviation. The table's header rule is "Every named test must fail on the base, before this phase's edits, and pass after them", so the row cites evidence it does not have while the document that decides closure asserts it does. The case itself is not worthless, since it fails if a later change stops the recorder writing the two rows or the six-cell index row, but that guard is forward-looking and the cell sells it as a base red.
- **Fix:** Rewrite AC-006's Verification cell to say the case is green on the base because the label flags predate this phase, and that its guard is forward-looking, naming the two `source.md` rows and the six-cell index row, with the cross-reference to Known Limitations 3. A wording change is enough, since the behavior is correct. Do not remove the case.
- **REPRO:** `git show cd900322f37:.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs | grep -c -- --evidence-class` prints 2 at exit 0. A recorder that rejected the flag would print 0. Swap `--evidence-class` for `--grader` and it prints 2 as well.
- Fixed: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:60`

### F-002

- **ID:** F-002
- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/README.md:104` (marker), `:105-107` (fence), claim at `implementation-summary.md:52` and `:58`
- **Failure scenario:** The one marker whose named test does not run the documented command. The fence runs `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots`, and `parent-skill-check-invariants.test.cjs` builds temporary hubs and runs the checker on those. It never names the bots hub, so a hub defect that breaks the documented command leaves this marker green. The rule cannot see the gap because it only requires the named file to mention one of the fence's script basenames. The implementation summary claims each marker "names a test that already runs the command the fence prints", which is not true here. The risk is smaller than it first looks: `.github/workflows/routing-registry-drift.yml:190-197` runs the same checker over every `.opencode/skills/*` mirror, so a broken checker surfaces somewhere, but the mirrored hub is not the `.skilled` hub the guide prints and the marker names a test.
- **Fix:** Add a case to `doc-truth-markers.vitest.ts` that runs `parent-skill-check.cjs .skilled/skills/system-skilled-bots` with `process.execPath` and asserts exit 0, then repoint the marker at that test. Otherwise drop the marker and correct `implementation-summary.md:52` and `:58`. UNKNOWN: whether the checker exits 0 on this hub today, because running it is outside this review's two named commands, so confirm that before asserting it in a test.
- Fixed: `.skilled/skills/system-skilled-bots/README.md:104` and `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:175` (checker confirmed exit 0 on this hub)

### F-003

- **ID:** F-003
- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:177` and `:208`
- **Failure scenario:** The recorder fixture index is a copy of the live `benchmark/reports/README.md`, which holds exactly one run row, and the case then pins the total at two (`expect(rows).toHaveLength(2)`). That makes the case assert that the repository has recorded exactly one bots run, not that the recorder wrote a row. The first real recording made after this phase, which the new section 4 now teaches, leaves the copy with two rows and the run with three, so the bots suite goes red for a correct doc action. I could not reproduce this on the current HEAD, because it needs a recorded run and recording writes into the repository, hence P2.
- **Fix:** Write the fixture index in the test, a header plus one synthetic row with the same six columns, instead of copying the live file. Or capture the row count before the run and assert `after === before + 1` with the new row first.
- Fixed: `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:120` (synthetic index written at `:140`)

### F-004

- **ID:** F-004
- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:150-151`
- **Failure scenario:** The documented recording fence is never executed, and it is matched by unanchored substrings, so `--graderz` and `--evidence-classes` pass both assertions. The recorder rejects an unknown option with `unknown option: <arg>` and exit 2 (`record-playbook-run.cjs:114`, `:596-602`, `EXIT_USAGE = 2` at `:38`), so a misspelt flag in section 4 ships green while every reader who copy-pastes the fence gets a usage error. The same holds for a fence that drops a required argument, since only substrings are checked.
- **Fix:** Match each flag as a word, for example `/(^|\s)--grader(\s|$)/m` and the same for `--evidence-class`, and run the fence's flag set against the recorder in a temp reports folder so the section's own command is the one the case proves. The recorder already accepts `--reports`, so this stays inside the temp directory.
- Fixed: `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:232` (word-bounded flags) and `:240` (fence flag set run through the recorder)

### F-005

- **ID:** F-005
- **Severity:** P2
- **File:line:** `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:747-753` and `:759`
- **Failure scenario:** `verifiedByErrors` resolves each named path and hands it straight to `verifiedByFileErrors`, which calls `read(filePath)` with no existence check, so a guide that is renamed or deleted throws ENOENT out of the new export instead of returning the rule's own error. The bots suite then fails at the case with a raw filesystem stack rather than a line that names the missing guide, and any future caller of the export gets a throw where the rest of the rule returns errors. The file already has `isExistingFile` at `:575` for exactly this purpose.
- **Fix:** Resolve each path, and when `isExistingFile` is false push an error such as `<relative>: not a file` and continue, keeping the throw for faults inside the repository. A directory argument fails the same way today, through `read` on a folder.
- Fixed: `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:748` (error at `:754`; covered by `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts:208`)

### F-006

- **ID:** F-006
- **Severity:** P2
- **File:line:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:56` and `:58`
- **Failure scenario:** Two rows carry an unescaped pipe inside a code span, `Tests 1 passed | 6 skipped (7)` and `Tests 2 passed | 5 skipped (7)`. GFM splits a table row on `|` even inside backticks, so those two rows render with eight cells against a seven-cell header and the observed evidence lands under the wrong headings, in the document that decides closure. The same rows are the two with the most delicate base-failure claims.
- **Fix:** Escape the pipe as `\|`, or use the comma form the other five cells use.
- Fixed: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:56` and `:58` (comma form)

### F-007

- **ID:** F-007
- **Severity:** P2
- **File:line:** `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:56`
- **Failure scenario:** AC-002's cell gives two reasons for the base failure and one of them is backwards: "as there is no marker for the rule to check and no rule export before the merge". With no markers the rule returns `[]`, so the marker clause names a condition under which the case passes. Only the missing `verifiedByErrors` export makes it red, which is what the rest of the cell and Known Limitations 1 say.
- **Fix:** Drop the marker clause from AC-002's Verification cell and leave the missing export as the sole stated cause.
- Fixed: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/acceptance-criteria.md:56`

## Observations

- **Error prefix on non-facts docs:** every error from the shared helper starts with `facts: ` (`check-documentation-drift.cjs:761`), so a real bots guide failure reads `facts: .skilled/skills/system-skilled-bots/USER-GUIDE.md:105: ...`. It is readable and the tests assert only `USER-GUIDE.md:<line>:`, but the label now covers a second skill's guides.
- **Marker placement rests on a re-read:** four markers sit over a byte-identical `node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .` fence, and `fenceScriptBasenames` compares basenames only, so a marker moved to another copy of that fence still passes. REQ-001 asks for the basename, so this is the design, not a deviation, and T004's re-read is what pins the placement.
- **T004's recorded line numbers are stale:** it lists `INSTALL-GUIDE.md:777`, `USER-GUIDE.md:2169` and `:2531`, while those fences sit at 779, 2173 and 2536. T009 and T010 record the correct numbers, so only T004's evidence row is off.
- **The benchmark fence is a template, not a runnable command:** `--label system-skilled-bots--<variant>` and `--evidence-class <fake-executor|live-provider>` are placeholders, which is normal for a guide, but combined with F-004 it means no case executes the section as printed. The fence's marker also names the test that reads the fence, a self-reference.
- **Security and isolation check out by inspection:** the only child process is the recorder under `process.execPath` with `isolatedEnv()`, which sets `HOME` to a fresh temp folder, and the fixture holds `BOT-901,PASS` and `BOT-902,FAIL` with `--base deadbeef`. No credential, network call, bots verb or executor appears in the new file, and every temp folder goes through `cleanupTemp`.
- **Project matching:** `vitest.config.ts:74` includes `tests/**/*.vitest.ts` for the `process` project and excludes the explicit `LIGHT_FILES` list, which does not name the new file, so the new test belongs to exactly one project. `suite-shape.vitest.ts` was not run here.
- **The checker split is covered by tests outside this phase:** `tests/unit/check-documentation-drift.vitest.ts:557-680` drives six verified-by cases through `runFacts`, which is the path `factsVerifiedByErrors` still takes into the shared helper. I did not run that file.

## Left for the conductor

- T003's whole-suite baseline: pending: conductor runs the whole suite. No count for the full bots suite exists in this review or the packet.
- The deep-loop unit suite that covers the checker split: pending: conductor runs the deep-loop suite.
- `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict`: not run here. The packet records `RESULT: PASSED` before this change and F-006 touches two rows of `acceptance-criteria.md`.

Review status: clean
COUNTS p0=0 p1=0 p2=0
