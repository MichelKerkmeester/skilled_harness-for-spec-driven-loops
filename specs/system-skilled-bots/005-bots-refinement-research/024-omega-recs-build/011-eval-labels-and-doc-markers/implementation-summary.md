---
title: "Implementation Summary"
description: "Ten guide fences now carry deep-loop verified-by markers and the bots benchmark teaches a recording with a grader and an evidence class. The checker exports verifiedByErrors, so the rule is checked over a file list and every acceptance row is Met."
trigger_phrases:
  - "eval labels and doc markers implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers"
    last_updated_at: "2026-12-16T23:42:09Z"
    last_updated_by: "vibe-doc-worker"
    recent_action: "Recorded the conductor's verifiedByErrors export and the green re-runs"
    next_safe_action: "Run the whole bots suite for the T003 baseline, then close the packet"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts"
      - ".skilled/skills/system-skilled-bots/benchmark/README.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-011-eval-labels-and-doc-markers"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions:
      - "The deep-loop checker exports verifiedByErrors(paths, root), which runs the rule over a file list (added by the conductor during the build)"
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
| **Spec Folder** | 011-eval-labels-and-doc-markers |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Implemented. All seven acceptance rows are `Met`, and the one open task, T003's whole-suite baseline, is the conductor's to run |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Ten fences across the three bots guides now carry a `verified-by` marker naming a test that already runs the command the fence prints, and the benchmark README teaches a recording that names who judged it and whether the verdicts came from a stub or a live model. A reader can now tell a stub `PASS` from a live one, and every guide command a test actually exercises is named at the fence it belongs to.

The markers are checked by the deep-loop rule, not by a bots copy of it. That reuses the rule the deep-loop track owns and keeps the bots side to the markers and the call.

### Phase 11: eval-labels-and-doc-markers

The bots guides held no doc-truth marker at all, so a documented command could stop working and nothing failed. Each new marker sits on the line above its fence and names the test that runs that fence's script. The `README.md` marker names `doc-truth-markers.vitest.ts`, whose case runs `parent-skill-check.cjs` over this hub; the other nine name the existing suite files that run their fences. The counts are one in `README.md`, three in `INSTALL-GUIDE.md` and six in `USER-GUIDE.md`.

The benchmark README gains a "Recording a run" section that prints the shared recorder command with `--grader` and `--evidence-class`, defines `fake-executor` for a run on `runtime/tests/fixtures/stub-executor` and `live-provider` for a run that called a model, and says a replay that plays both kinds is recorded as two run folders rather than one blended row. Its fence carries its own marker, and the recording case extracts the fence's flag set and runs it through the shared recorder in a temp reports folder, so the flags the section prints are the ones the test proves.

One test file covers all of it. It counts markers through the checker's exported `scanMarkers`, hands the guides to the checker's marker rule, builds two broken markers in temp copies, reports a named guide path that is not a file, runs `parent-skill-check.cjs` over this hub, reads the recording fence and runs its flag set plus the recorder labels into temp reports folders, and checks the docs point at the labels.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/README.md` | Modified | One marker above the parent-skill-check fence, naming `doc-truth-markers.vitest.ts`, which runs the checker over this hub |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modified | Three markers, one above the `setup --check` fence and two above the definition-checker fences |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Six markers, four above definition-checker fences and two above recipe fences |
| `.skilled/skills/system-skilled-bots/benchmark/README.md` | Modified | A "Recording a run" section with the marked recorder fence, both label flags, both evidence classes and the two-folders rule |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modified | Line 12 now says a recording passes both flags and points at the benchmark section |
| `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts` | Created | Nine cases: marker count, the rule over the guides, two broken markers, a named guide path that is not a file, the parent-skill check, the recording fence's flag set, the recorder labels, the docs point |
| `.skilled/skills/system-skilled-bots/runtime/tests/README.md` | Modified | One row for the new test, in a new `### Documentation Truth` subsection |
| `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` | Modified, by the conductor | The exported `verifiedByErrors(paths, root)` wrapper, the per-file helper both rules now share, and an error for a named path that is missing or a directory. Outside this build's write set. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Written red first, then green, one group at a time. The failing-first log below is the evidence T005 and T007 ask `goal.md` to carry, recorded here because `goal.md` is outside this build's write set.

| Step | Command | Observed on the base |
|------|---------|----------------------|
| Marker count case only | `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts` | `Tests 1 failed (1)`, the diff `- 1, - 3, - 6` against `+ 0, + 0, + 0` |
| Recording fence case | the same file, before the benchmark section existed | `expected [] to have a length of 1` |
| Docs point case | the same file, before either doc edit | `expected '> **COMPLETION**: ...' to contain '--grader'` |
| Recorder labels case | the same file | Passed at the base. The 010/011 merge already carries both flags, so this case could not be red |
| Rule cases | the same file | Failed on `exports no verified-by rule over a file list` before the conductor's export, and passed once it landed |

Order of work: gate, then the failure list, then the test file, then the three guide markers, then the benchmark section, then the playbook line and the test README row, then the full runs.

The ten markers were audited against the rule's own criteria with a throwaway script outside the checkout while the rule was still uncallable. The script was removed afterwards, and the audit it stood in for is now done by the rule itself: `verifiedByErrors` over the three guides returns `[]`, and the marker counts read 1, 3 and 6.

The conductor made the one edit this build could not. It added `verifiedByErrors(paths, root = REPO_ROOT)` to `check-documentation-drift.cjs` and moved the rule's per-file body into `verifiedByFileErrors`, which `factsVerifiedByErrors(root)` now calls too. That is why `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` still prints `{"errors": []}` and the deep-loop checker's own tests still pass: the split changed which loop drives the rule, not what the rule decides. Nothing in this packet's own files implements or copies it.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Count markers through the checker's exported `scanMarkers` instead of a regex here | A second parser would drift from the rule it claims to check, and the deep-loop checker already owns what a marker is. |
| Fail loudly when the rule is unexported, rather than skip the case | A skipped case reads as green in every report and hides exactly the gap this phase exists to close. The failure message names the file, the missing export and the signature it expects. |
| Place each marker by its fence's command text, never by the plan's line number | Every planned line had moved (102 to 105, 595 to 622, 2083 to 2169, 2443 to 2535). Placing by line would have put markers over the wrong fences, which this file's own rule would then reject. |
| Do not call `runFacts(root)` over a fixture root to reach the rule | That route also runs the named-path and file-reference rules, which spec.md section 3 keeps out of scope because their first run over 3,889 guide lines would report drift nobody has measured. Filtering those errors out would have hidden them. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts` | `Tests 9 passed (9)` at exit 0 in 970 ms. Earlier in the build, before the conductor's export landed, the then seven-case file printed `Tests 3 failed, 4 passed (7)` at exit 1, each failure on the named-export message. |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "deep-loop rule"` | `Tests 1 passed, 8 skipped (9)` at exit 0 |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "broken marker"` | `Tests 2 passed, 7 skipped (9)` at exit 0, each case asserting one error that names `USER-GUIDE.md:1:` and the marker's target |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "marker count"` | `Tests 1 passed, 8 skipped (9)` at exit 0, after `Tests 1 failed (1)` before the markers |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "not a file"` | `Tests 1 passed, 8 skipped (9)` at exit 0, failing on a missing path before the checker returned a `not a file` error instead of throwing ENOENT |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "parent-skill check"` | `Tests 1 passed, 8 skipped (9)` at exit 0, running the checker over `.skilled/skills/system-skilled-bots` |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "recording fence"` | `Tests 1 passed, 8 skipped (9)` at exit 0, with the fence's flag set run through the recorder |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "recorder labels"` | `Tests 1 passed, 8 skipped (9)` at exit 0, on a real recorder run into a temp reports folder with a synthetic index |
| `npx vitest run --no-coverage tests/doc-truth-markers.vitest.ts -t "docs point"` | `Tests 1 passed, 8 skipped (9)` at exit 0 |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | Exit 0, no diagnostics |
| `npx vitest run --no-coverage tests/bot-check.vitest.ts tests/cli-setup.vitest.ts tests/recipe-gate.vitest.ts tests/doc-truth-markers.vitest.ts` | At the build's seven-case file: `Test Files 4 passed (4)`, `Tests 154 passed (154)` at exit 0, up from the three-file `Tests 147 passed (147)` |
| `npx vitest run --no-coverage tests/unit/check-documentation-drift.vitest.ts tests/unit/typo-flags.vitest.ts` | At the build: `Test Files 2 passed (2)`, `Tests 73 passed (73)` at exit 0, in the deep-loop runtime |
| `npx vitest run --no-coverage tests/unit/check-documentation-drift.vitest.ts` | `Test Files 1 passed (1)`, `Tests 54 passed (54)` at exit 0, after the named-path guard |
| `node -e "require(<checker>).verifiedByErrors([<the three guides>])"` | `errors: []`, count 0, at exit 0 |
| `node --test .skilled/commands/doctor/scripts/tests/parent-skill-check-invariants.test.cjs` | `tests 114`, `pass 114`, `fail 0` at exit 0 in 17.9 s |
| `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots` | `OK: parent-skill-check — all hard invariants passed, 0 warnings` at exit 0 |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` | `{"errors": []}` at exit 0, the same as the baseline taken before the first edit, so the split left the facts rule's verdict alone |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`, exports read | Nine names, including `verifiedByErrors` as a `function` |
| The new test at the build's seven-case file against the pre-build commit | `6 failed, 1 passed`, run by the conductor. Not rerun here, because checking out that commit is a state change this build may not make. |
| `node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder <this folder> --apply` | `inspected=1 repaired=1 failed=0` at exit 0, re-deriving `graph-metadata.json` after the build edits and again after the review edits |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict` | `RESULT: PASSED`, `Errors: 0  Warnings: 0` at exit 0 after the repair. Before each repair it read `RESULT: FAILED` with the same stale generated fields in `graph-metadata.json`: `SOURCE_FINGERPRINT_MISMATCH` and a `description` drift. No error was ever in a document. |
| `git status --short` | Under `.skilled/skills/system-skilled-bots`, six modified files and one new file, all seven on the plan; review edits updated the test README row within that set. The deep-loop checker shows modified for the conductor's export and the named-path guard. This packet shows its edited docs, the re-derived `graph-metadata.json` and the `review/` folder, and nothing else. Nothing under `runtime/lib`, `scripts`, `.skilled/bin` or `mode-registry.json` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The blocker cleared, and the fix is the conductor's.** The checker the deep-loop merges brought exported eight functions, none of which ran the marker rule over a file list, so AC-002 and AC-004 read `Unmet` and three of the seven cases were red. The conductor added `verifiedByErrors(paths, root = REPO_ROOT)` at `check-documentation-drift.cjs:748` and moved the rule's per-file body into `verifiedByFileErrors`, which `factsVerifiedByErrors(root)` calls too. The split changes which loop drives the rule, not what the rule decides: the export list now carries nine names, the rule returns `[]` over the three guides, every case is green and every acceptance row reads `Met`. That edit is the conductor's, and it sits outside this build's write set; the named-path guard added in review keeps a missing path or a directory as a `not a file` error instead of a throw.
2. **The whole-suite baseline was not taken.** T003 asks for the passed and failed counts of the full bots suite, which this build may not run. The deep-loop facts baseline was taken and matched, and the conductor's whole-suite run supplies the rest.
3. **The recorder case is green on the base.** The 010/011 merge already carries both label flags, so that case documents rather than guards. Its guard value comes from the fixture: the run must produce both rows and a six-cell index row, so a future change that stops writing them fails it.
4. **`<!-- n: key -->` count spans are absent.** The bots guides carry no counted span, because the deep-loop registry maps no bots counter and adding one is a widening of 010/012, which spec.md leaves to its open question 1.
5. **Strict validation needed one derived-metadata repair, and it was run.** The two errors it printed were stale fields in `graph-metadata.json`, a generated file, and both came from the packet docs changing under it. `node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder <this folder> --apply` re-derived it with `repaired=1 failed=0`, leaving every authored word alone, and the validation after it reads `RESULT: PASSED` with no errors and no warnings. The same repair was repeated after the review edits with the same result.
<!-- /ANCHOR:limitations -->
