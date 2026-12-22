---
title: "Implementation Summary: Phase 5: seatbelt-nesting-spike"
description: "A gate-only bot kind can now be held to its roots by a macOS seatbelt wrapper, proven with stubs and the real sandbox-exec, and it ships off by default behind the seatbelt key."
trigger_phrases:
  - "seatbelt nesting spike implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-005-seatbelt-nesting-spike"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Which home paths do OpenCode and Pi get before required is set? The probe table names them."
    answered_questions:
      - "Does a seatbelt wrapper hold an agent CLI to its roots? Proven for stub children, including a real git commit in a linked worktree."
      - "Can a confined run in a linked worktree retarget the primary checkout? No: the shared HEAD and each worktree pointer are denied after every allow."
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
| **Spec Folder** | 005-seatbelt-nesting-spike |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot on cli-claude-code, cli-opencode, cli-devin or cli-pi can now write on macOS under a kernel boundary instead of on its tool gate's word alone. The wrapper ships off by default: with no `seatbelt` key in `bots/config.json`, every posture verdict and every spawned command line is what it was before.

### Phase 5: seatbelt-nesting-spike

Two halves, with a decision between them. The spike built `lib/seatbelt.ts` and proved its mechanics against stub executors, the real `/usr/bin/sandbox-exec` and real `git`, and wrote what the cases showed into `decision-record.md`. ADR-001 returned a ship verdict, so the ship half followed: a `seatbelt` key that reads `off` unless it is set to `required`, a posture admission for the four gate-only kinds on macOS only, and a wrap at the dispatch seam that puts the child under the profile.

`required` fails closed. Off macOS, or on a host with no `sandbox-exec`, a gate-only write posture is refused `seatbelt-unavailable` with no child started, never run unconfined. A child that applies a seatbelt of its own cannot start inside the wrapper, so the run ends `seatbelt-nested` in the environment class rather than being recorded as an unexplained crash.

Seatbelt takes the last matching rule, which is the whole design. The profile allows every read, denies every write, allows each run root and the three device paths a shell writes to, then denies the protected paths last so a git hook folder and a git config stay refused inside an allowed root. A run can therefore commit in a linked worktree while a hook file planted beside it fails.

### Review pass

An independent review returned one P0, two P1s and six P2s against the built child. Every one is closed here, and each names the case that now holds it.

| Finding | Severity | What changed | What holds it now |
|---------|----------|--------------|-------------------|
| R-001: a linked worktree's run could write the primary checkout's `HEAD` | P0 | `gitConfinement` denies `<common>/HEAD` and each `<common>/worktrees/*/gitdir` after every allow when the shared folder differs from the worktree's own, while `<common>/worktrees` and the refs a commit writes stay writable | `worktree git: a linked worktree run cannot retarget the primary HEAD or another worktree pointer, and still makes one of its own`, and the dispatch-level `seatbelt worktree git` case |
| R-002: a child that exited 0 with a final answer was recorded `seatbelt-nested` | P1 | The reclassification now runs only after the clean-exit branch has been passed, because `runnerExit` is the audited runner's status and never the child's | `seatbelt nested: a confined child that exits 0 while its stderr carries the marker still delivers its answer` |
| R-003: AC-008's record clause rested on a helper no production code calls | P1 | The helper is deleted, and the record contract is asserted through the writer and the reader | `carries the confinement a run was wrapped in, and reads a record written before the field as none` |
| R-004: an unreadable `.git` or `commondir` threw out of a dispatch | P2 | Both reads are guarded and return the empty confinement pair, which the doc comment already promised | `reads a git folder this process cannot open as no confinement rather than throwing` |
| R-005: the profile case could not fail the way its name claimed | P2 | It now builds the profile over the root list the dispatch seam builds, git roots and git denies included | the same case, under `profile` |
| R-006: no case covered dispatch's git wiring | P2 | A dispatch-level worktree run commits under the wrapper and reads the profile back from the intent receipt | `seatbelt worktree git: a confined worktree run commits, its hook and config writes fail, and it cannot retarget the primary HEAD` |
| R-007: `goal.md` still read Build `Pending` | P2 | The Build row reads `Done` and the operator probe row stayed `Pending` until the live run of 2026-12-21 | `goal.md` section 4 |
| R-008: no user-facing document named the `seatbelt` key | P2 | The user guide names it where the sandbox class is chosen, and the architecture note adds one line. The guide holds no config-key table, so the key sits in section 3.3 beside the class it changes | `USER-GUIDE.md` section 3.3, `ARCHITECTURE.md` |
| R-009: ADR-001 did not name the shared temp folder | P2 | ADR-001 now names `TMPDIR`, the refs a run may still move and the admin files it may still write | `decision-record.md`, ADR-001 Consequences |

Two of the P2 items are coverage rather than behavior: the record contract and dispatch's git wiring both worked before the pass, so their cases pass on the old code too. They were checked for teeth instead, by restoring the old `lib/` files and by a mutation that dropped the git roots and the record field, and each failed the way the review predicted.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts` | Created | Profile builder over resolved roots, the trailing protected denies, the command wrapper, the nested-failure marker, the per-kind writable table and the git confinement reader. The review pass added the shared-folder denies for the primary `HEAD` and each worktree pointer, and made an unreadable git folder read as no confinement. |
| `.skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts` | Created | Seventeen cases: the profile text and its deny order, confinement and pid equality, the symlinked-root resolution, a nested seatbelt, three worktree and shared-checkout git cases, an unreadable git folder, a 200 KB prompt on argv, the refusal names and a timing bound. |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | Parses `seatbelt` as `off` or `required`, absent meaning `off`, any other value refused naming the key. |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts` | Modified | Admits `workspace-write` for the four gate-only kinds under `required` on darwin with `confinement: 'seatbelt'`, refuses `seatbelt-unavailable` elsewhere, and confines a capped `danger-full-access` request the same way. |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Wraps the built command after the session args, refuses a missing `sandbox-exec` before any spawn, and ends a nested failure `seatbelt-nested` only once the child has failed rather than finished. |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Passes the honored confinement into the dispatch input. |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Optional `confinement` on `HonoredPosture`, so an older record without the field reads as none. The review pass removed a reader helper no production code called, so the contract is pinned by the writer and the reader instead. |
| `.skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts` | Modified | The flag-off matrix over every kind and sandbox class, the flag-on admission, and the `linux` refusal. |
| `.skilled/skills/system-skilled-bots/runtime/tests/repo-config.vitest.ts` | Modified | The key parse and the refusal of a value that is neither `off` nor `required`. |
| `.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts` | Modified | The wrapped and unwrapped command lines, the missing binary refusal, the nested failure, a finished run that printed the marker, the profile's roots, and a worktree git run at the seam. |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-record.vitest.ts` | Modified | A written record carries the confinement it ran under, an older record reads as none, and a value the field cannot hold is refused. |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modified | The key, what it confines, what it leaves open, and that `required` is for a kind an operator has probed. |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | The key where the sandbox class is chosen, so a reader who never opens the install guide can find what admits a gate-only write. |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modified | One line on the seatbelt seam, the key and the fail-closed refusal. |
| `spec.md`, `tasks.md`, `acceptance-criteria.md`, `decision-record.md`, `goal.md`, `implementation-summary.md` | Created or Modified | This packet's own records. |
| `graph-metadata.json`, `description.json` | Modified by `repair-derived.cjs` | Re-derived after the document edits. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Setup recorded the baseline, which was 77 tests passed and 0 failed across the posture, dispatch and repo-config suites, and a typecheck exit of 0. The spike then landed `lib/seatbelt.ts` and its suite case by case, each one run against the real kernel before the next was written, and ADR-001 was written from what those runs printed. The ship half ran only after the verdict, and its own suite cases were written from the same pattern: a stub executor on a bare `PATH`, a throwaway `HOME` and `TMPDIR` inside the temp folder, and no vendor CLI, model or network anywhere.

Verification reran all four suites together, then each acceptance row's own command, then typecheck. Two things changed during this last pass and both are worth naming. First, the checklist named a 200 KB prompt case that no test held, so the case was added to the wrapper block and it passed on its first run against the existing code: the gap was coverage, not behavior. Second, ADR-001's probe table was headed at the same level as the ADR, so the criterion's own command printed two lines where it expects one; that table is now a subsection of the ADR and the command prints one. No production code was changed to make a check pass.

The document edits then left the derived metadata stale, so `repair-derived.cjs --apply` re-derived `graph-metadata.json` and `description.json`, and the validator was run again from the final state.

The review pass ran its own loop: write the case first, run it against the code as it stood, then change the code. Two cases were expected to fail and did, which is how the P0 and the first P1 were confirmed rather than assumed. The second P1 and two of the P2s turned out to be coverage, so those cases were checked for teeth instead, by restoring the old library files in a scratch copy and by mutating the one line each pin protects. One of them changed the shape of the fix: the first attempt gated the nested reclassification on `runnerExit !== 0`, and the case for a child that exits 71 then failed with `reason: crash`, because that value is the audited runner's status and never the child's. The check now sits after the clean-exit branch, where a finished run has already returned.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The key reads `off` unless it is set to `required`, and absent means `off` | An install that never writes the key keeps today's verdicts and today's command lines, so the wrapper can merge without changing any existing bot. |
| `required` refuses a gate-only write off macOS rather than running it unconfined | A flag whose failure mode is the unconfined run would be worse than no flag, because the operator would believe a boundary exists. |
| Only the four gate-only kinds may be wrapped | cli-codex, cli-cursor and cli-deepseek-harness each apply a preventive OS sandbox of their own, and a second seatbelt inside the first cannot start. cli-mistral-vibe accepts no write mode at all. |
| The profile puts every deny after every allow | Seatbelt takes the last matching rule, so a deny placed before the root allows is overridden by them. Trailing denies are what let a run commit inside an allowed folder while a hook planted in the same folder fails. |
| Roots are resolved with `realpath` before the profile is built | A root named through the `/tmp` symlink admits nothing once the kernel compares the real path, and a test on this host resolves `/tmp` to `/private/tmp`. |
| A root that does not exist refuses the profile instead of being dropped | Dropping it would run the child with a narrower boundary than the caller asked for and report success, so the refusal names the path before any spawn. |
| The per-kind home-path table ships empty | A home path is writable only from probe evidence, at the narrowest folder that satisfied the kind, and the build ran no real executor to produce any evidence. |
| A nested seatbelt ends the run instead of retrying unwrapped | A silent retry would hide that the executor turns on its own Bash sandbox, which is a posture a person has to see and decide about. |
| The nested reclassification is judged only after a finished run has returned | The dispatch's exit status is the audited runner's, not the child's, so gating on it reclassified nothing; the child's own failure row is what separates a failed run from a finished one, and a finished run keeps its answer. |
| A linked worktree's run may not write the shared `HEAD` or another worktree's pointer | The profile is the write boundary around the run's roots, and no commit writes either file, so denying them costs a run nothing while it closes a walk into the primary checkout. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, before any edit: `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` | `Test Files 3 passed (3)`, `Tests 77 passed (77)`, 0 failed, exit 0 |
| Baseline typecheck: `npm --prefix $R run typecheck` | Exit 0 on Node v26.13.0 |
| `(cd $R && npx vitest run tests/seatbelt.vitest.ts)` | `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, no skipped line, exit 0, after the review pass |
| `(cd $R && npx vitest run tests/seatbelt.vitest.ts tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` | `Test Files 4 passed (4)`, `Tests 106 passed (106)`, 0 failed, 0 skipped, exit 0 |
| `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts tests/run-record.vitest.ts tests/cli-golden-output.vitest.ts)` | `Test Files 5 passed (5)`, `Tests 111 passed (111)`, 0 failed, exit 0, against a 107-test baseline for the same five files |
| The pre-review `lib/seatbelt.ts`, `lib/dispatch.ts` and `lib/run-record.ts` restored in a scratch copy, with the new cases kept | `cannot retarget the primary HEAD` failed at its first assertion because `HEAD` was not denied, `exits 0 while its stderr carries the marker` failed with `clean: false, reason: seatbelt-nested`, and the dispatch-level worktree case printed `head-ok`. The record case passed, because it pins behavior that already worked |
| Mutation: the dispatch profile built from `[checkout, lineageDir]` with no protected paths | `names the run roots and no state root` and `seatbelt worktree git` both failed, so neither pin is decorative |
| Mutation: `writeRunRecord` dropping `posture.confinement` | `carries the confinement a run was wrapped in` failed on the read-back, so the record pin reads the written file rather than the validator alone |
| `npm --prefix $R run typecheck` | Exit 0, after the review pass |
| Each acceptance row's own command, AC-001 to AC-009 | Every row printed 0 failed and exit 0; the per-row counts are in `acceptance-criteria.md` under Evidence |
| `rg -n '^### ADR-001' decision-record.md` and the probe rows | One heading line and four probe rows, filled by the live run of 2026-12-21 |
| `git diff -U0 \| rg -n '^\+.*(024-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0\|ADR-0)'` | Printed nothing outside the packet folder, and the two new source files carry no such label |
| The CHK-013 bypass-flag command, `git diff -U0` filtered for an added bypass mode | One line, and it is the CHK-013 checklist row itself, whose Verify cell restates the pattern. No source file matched |
| The CHK-030 secrets command, `git diff` filtered for an added credential assignment | Printed nothing, exit 1 |
| `git diff --name-only \| rg 'system-deep-loop'` | Printed nothing, exit 1, and `git status --short` lists no deep-loop file |
| `rg -n -e 'claude ' -e 'opencode run' -e 'devin -p' -e 'https://' tests/seatbelt.vitest.ts` | Printed nothing, exit 1 |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <folder> --strict`, run from the final state | `RESULT: PASSED`, 0 errors, 0 warnings, exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **OpenCode and Pi do not start under the wrapper without their home paths.** The live run of 2026-12-21 showed that Claude Code, OpenCode and Pi start, do not nest and stay confined, and that OpenCode and Pi exit 1 until the paths in the `decision-record.md` probe table are writable. Devin was not probed, because its integration was removed. `required` is for a kind whose paths are set.
2. **What the wrapper does not do.** The profile starts from `(allow default)`, so it confines writes only. Reads, the Keychain and egress are untouched, and a run can still read anything the user can.
3. **A kind that writes under its own home at start-up will fail.** No home path is writable by default, and the per-kind table is still empty. It takes whole folders only, and the probe of 2026-12-21 named single files, so ADR-001 left them out rather than open a whole home folder.
4. **The wrapper is macOS only.** Off darwin the key admits nothing and refuses the write posture, so a Linux host gets a clear refusal rather than a boundary it cannot have.
5. **The temp folder is shared.** `TMPDIR` is one of the run's roots, because a shell and a CLI need it, so a confined run may write any file there that another process owns. ADR-001 records it as an operator decision rather than a case.
6. **The shared git folder keeps only what a commit writes.** A linked worktree's run cannot write the primary `HEAD`, `index`, `HEAD.lock`, `ORIG_HEAD` or `info` folder, another worktree's `gitdir` pointer, `HEAD` or `index`, while its own admin folder stays writable; the refs, objects and logs a commit writes stay writable, so a branch ref it moves stays moved. ADR-001 names this.
7. **The record write path is pinned at the record, not end to end.** No full `bots run` was executed: a confined run's record is asserted through `writeRunRecord` and `readRunRecord`, and the runner's hand-off of the honored posture is read in the code rather than exercised.
<!-- /ANCHOR:limitations -->

---
