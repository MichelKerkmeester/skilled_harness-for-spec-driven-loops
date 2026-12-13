---
title: "Review: 005-seatbelt-nesting-spike"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "005-seatbelt-nesting-spike review"
importance_tier: "normal"
contextType: "general"
---

# Review: 005-seatbelt-nesting-spike

**Overall assessment**: REQUESTED_CHANGES. One P0 and two P1 findings block merge. The
spike half holds: the wrapper confines writes through the real `sandbox-exec`, the
profile order is right and every acceptance command passes. The P0 is a write path the
wrapper leaves open outside the run's own folders, proven with a probe, and the P1s are
a misclassification on a successful run and a record contract no test exercises.

**Baseline used**: sk-code (`sk-code-review`)
**Surface evidence used**: SKILLED
**Quality gate evidence**: absent

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| R-001 | P0 | `runtime/lib/seatbelt.ts:244` with `runtime/lib/dispatch.ts:1147` | `gitConfinement` makes the whole common git dir a writable root and protects only `hooks`, `config` and `config.worktree` inside it, so a run whose checkout is a linked worktree may write `<common>/HEAD` and every other worktree's admin files in the primary checkout | The profile is the write boundary around the run's roots, and no commit writes the primary `HEAD`. Probed: the run retargeted the primary `<common>/HEAD` to `ref: refs/heads/pwned` while `hooks` and `config` stayed refused. Refs inside the common dir are documented writable and stay so | Add `<common>/HEAD` and `<common>/worktrees/*/gitdir` to the trailing denies when `common !== gitDir`, or name the folders a commit writes instead of the whole common dir. Keep `<common>/worktrees` writable so a run can still make a worktree, and keep `HEAD` writable when the checkout is the primary, where a branch switch writes it |
| R-002 | P1 | `runtime/lib/dispatch.ts:1197` | The nested-sandbox check runs before the exit-status handling and reads only `stderr`, so a child that exits 0 with a final answer is recorded `seatbelt-nested` in class `environment` | A successful run whose stderr happens to carry `sandbox_apply: Operation not permitted`, for example one failed tool call inside an otherwise completed run, is recorded failed and its answer is dropped (`runner.ts:2579` turns every non-clean outcome into a failed result). Probed: exit 0, stdout `final-answer-ok`, outcome `clean: false, reason: seatbelt-nested` | Require `runnerExit !== 0` for the reclassification, or place the check after the clean-exit branch, and add a case for a child that exits 0 while printing the marker |
| R-003 | P1 | `runtime/tests/dispatch.vitest.ts:900` with `runtime/lib/run-record.ts:745` | AC-008's record clause is asserted only against `honoredConfinement`, which no production code calls and no test reads back from a record, so nothing pins that a confined run's honored posture carries `confinement: 'seatbelt'` | The field could be dropped from the record path and every suite would stay green. The behavior holds today only by reading the code: `runner.ts:1960` copies the posture into the seed and `runner.ts:552` writes it into the record | Assert the written record (or a `validateRunRecord` round trip) carries `confinement` for a confined run and none for an older record, then either wire the helper into an output path or delete it |
| R-004 | P2 | `runtime/lib/seatbelt.ts:246` and `:261` | `statSync(dotGit)` and `readFileSync(commondir)` can throw `EACCES` or `ELOOP`, although the doc comment promises both lists come back empty when the folder holds no checkout | An unreadable `.git` turns a dispatch into a thrown `runner-error` instead of the documented empty confinement | Wrap both reads and return the empty pair on a throw |
| R-005 | P2 | `runtime/tests/seatbelt.vitest.ts:151` | The "names no state root, home folder, ssh folder" case builds a profile from `[cwd]` alone, so it cannot fail the way its name claims | Dispatch's real root list at `dispatch.ts:1147` is never checked against the state root or the home folder, which is the case NFR-S02 asks for | Assert over a profile built from the dispatch root list, or call the dispatch seam and inspect the receipt profile |
| R-006 | P2 | `runtime/tests/seatbelt.vitest.ts:358` | Both worktree-git cases build their profile themselves, so dispatch's git wiring at `dispatch.ts:1145` to `:1150` has no case | Dropping `...git.roots` or `git.protectedPaths` from the dispatch call keeps every suite green while a confined worktree run stops committing | Add one dispatch-level case over a real `git worktree add` checkout |
| R-007 | P2 | `goal.md:82` | The Build row still reads `Pending` while `spec.md`, `tasks.md` and `implementation-summary.md` all read Implemented and Complete | The packet's own goal state contradicts its completion metadata for a conductor that reads `goal.md` | Mark Build Done with the ship half named, and leave the Operator probe row Pending |
| R-008 | P2 | `.skilled/skills/system-skilled-bots/USER-GUIDE.md` and `ARCHITECTURE.md` | Neither doc, nor `feature-catalog/repository-config-and-identity.md`, names the new `seatbelt` key, so only the install guide describes the config file's keys | A reader of the user guide cannot find a key that changes a security boundary | Add the key to the user guide's config table and one line to the architecture note. The spec scoped only the install guide, so this is a follow-up rather than a scope miss |
| R-009 | P2 | `runtime/lib/dispatch.ts:1147` | `TMPDIR` is a run root, so a confined run may write every other process's temp files | It is the widest part of the boundary and AC-001 pins it, so no code change is asked for. The ADR's "what the wrapper does not do" does not name it | Name the shared temp folder in ADR-001's limits so the operator can decide whether to narrow it later |

### Detail on the two findings that turn on measured behavior

**R-001.** Probe: a temp repo with `git worktree add`, the profile built exactly as
`dispatch.ts:1147` builds it, then a stub that writes `$COMMON/HEAD`,
`$COMMON/refs/heads/main`, `$COMMON/hooks/p.sh` and `$COMMON/config`. Observed
`head-ok` and `main-ref-ok` on stdout, `Operation not permitted` for the hook and the
config, and afterwards `HEAD` read `ref: refs/heads/pwned` with `refs/heads/main`
reading `deadbeef`. The hook and config denies work, so the fix is a narrower allow
list for two paths a commit never needs, `<common>/HEAD` and another worktree's
`gitdir`, and not a new profile order. Rewriting a branch ref stays possible because a
commit writes refs, which the install guide states, so ADR-001 should name that as a
limit next to the `HEAD` fix.

**R-002.** Probe: `dispatchHeadless` with `confinement: 'seatbelt'` and a stub that
prints the marker to stderr and exits 0 after printing `final-answer-ok`. Observed
`{"clean":false,"reason":"seatbelt-nested","class":"environment","dispatched":true,
"stdout":"final-answer-ok\n"}`. `runner.ts:2579` then records `result.kind='failed'` for
any non-clean outcome, so the answer is not delivered and the request is retried as an
environment failure. REQ-008 says "a wrapped run that fails", and this run did not fail.

## What I verified and how

1. Read the packet's `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`,
   `implementation-summary.md` and `decision-record.md`, then the full
   `git diff 76778e179c3..HEAD`: 18 files, 1397 insertions. Read `lib/seatbelt.ts` in
   full, the `posture`, `repo-config`, `dispatch`, `run-record` and `runner` hunks in
   full with their surrounding code, and every new test case.
2. `(cd $R && npx vitest run tests/seatbelt.vitest.ts)`: `Test Files 1 passed (1)`,
   `Tests 15 passed (15)`, no skipped line, exit 0.
3. `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts
   tests/repo-config.vitest.ts)`: `Test Files 3 passed (3)`, `Tests 86 passed (86)`,
   exit 0. That is the 77-test baseline plus the 9 new cases, which matches `goal.md`.
4. `(cd $R && npx vitest run tests/cli-golden-output.vitest.ts)`: 1 passed, exit 0.
5. `npm --prefix $R run typecheck`: exit 0, no diagnostics.
6. Re-ran every acceptance row's `-t` filter: `seatbelt off` 3 passed, `seatbelt
   required` 2, `seatbelt unavailable` 1, `seatbelt nested` 1, `confines writes` 1,
   `resolves symlinked roots` 1, `nested seatbelt` 1, `adds no process` 1, `worktree
   git` 2. Every count matches the Evidence block in `acceptance-criteria.md`.
7. Revert probe, in a clone of the tree with `posture.ts`, `repo-config.ts` and
   `dispatch.ts` restored from `76778e179c3` and the new tests kept: `posture` fails 2,
   `repo-config` fails 1, and dispatch's `seatbelt wrapped`, `seatbelt unavailable` and
   `seatbelt nested` fail with `expected '/bin/sh' to be '/usr/bin/sandbox-exec'`,
   `clean: true` on a run that should have been refused, and reason `crash` instead of
   `seatbelt-nested`. The `seatbelt off` cases pass on the old code, which is what a
   compatibility pin should do. The base commit has no `lib/seatbelt.ts` and no
   `seatbelt` token in `posture.ts` or `repo-config.ts`, so the new suite cannot even
   import before the change.
8. `git diff --name-only 76778e179c3..HEAD | rg system-deep-loop` prints nothing, exit 1,
   so D2 holds.
9. `rg -n '^### ADR-001' decision-record.md` prints one line and `rg -c 'Pending'`
   prints 5, four of them the probe rows, so AC-010 and the completion criterion hold.
10. Comment hygiene, bypass flags and secret shapes over the added lines in
    `.skilled/skills`: no spec path, phase number, task id or ADR id in a comment, no
    `dangerously`/`bypassPermissions`/`skip-permissions` flag, no credential-shaped
    assignment. The profile carries resolved paths only, no environment value.
11. Host claims in ADR-001 check out: `sw_vers` reports macOS 27.2.1 and `node
    --version` reports v26.13.0 with `/usr/bin/sandbox-exec` executable.
12. Every probe and test run used a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT`
    under `$TMPDIR`. The real state root's mtime is unchanged (`Nov 28`), so no live
    bots state was touched, and no test spawns a vendor CLI or reaches the network.

## Acceptance rows

| Row | Reading |
|-----|---------|
| AC-001 | Met. Confinement probed by me in the whole-file run |
| AC-002 | Met. Symlinked root resolved, missing root refused before spawn |
| AC-003 | Met. Exit 71 and the marker matcher pinned |
| AC-004 | Met. Command shape, surviving fields and pid equality pinned |
| AC-005 | Met. Flag-off matrix, parse and refusal all pass |
| AC-006 | Met. Four kinds admitted, preventive kinds unwrapped, Linux refused |
| AC-007 | Met. `dispatched: false` and no child started |
| AC-008 | Met on reason and class. The record clause rests on R-003's untested helper |
| AC-009 | Met at module level. The dispatch seam is R-006 |
| AC-010 | Met. One heading, four Pending probe rows, ship verdict |

## Next steps

1. Narrow the common git dir allow list and add the trailing denies (R-001).
2. Gate the nested reclassification on a non-zero exit and add the exit-0 case (R-002).
3. Assert the record contract and either wire or delete the helper (R-003).
4. Take the six P2 items as cheap follow-ups, the dispatch-level git case (R-006)
   first because it covers the seam the P0 fix touches.

Not checked: a live executor under the wrapper, which D1 leaves to the operator's probe.
No full `bots run` was executed, so the record write path is judged by reading
`runner.ts:1960` and `:552` rather than by a written record. Non-darwin behavior was
exercised only through the injected `platform` parameter, never on a Linux host.

COUNTS p0=1 p1=2
