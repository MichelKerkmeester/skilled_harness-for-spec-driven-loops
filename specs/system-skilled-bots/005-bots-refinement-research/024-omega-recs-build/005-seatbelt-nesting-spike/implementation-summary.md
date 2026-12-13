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
    last_updated_at: "2026-12-13T13:25:00Z"
    last_updated_by: "build-worker"
    recent_action: "Verification and closure: four suites at 101 passed, typecheck exit 0, all ten criteria Met"
    next_safe_action: "Probe each gate-only kind live, then fill the four Pending rows"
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
      - "Does each real executor start and stay confined under the wrapper? The four probe rows stay Pending until an operator runs them."
    answered_questions:
      - "Does a seatbelt wrapper hold an agent CLI to its roots? Proven for stub children, including a real git commit in a linked worktree."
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

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts` | Created | Profile builder over resolved roots, the trailing protected denies, the command wrapper, the nested-failure marker, the per-kind writable table and the git confinement reader. |
| `.skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts` | Created | Fifteen cases: the profile text and its deny order, confinement and pid equality, the symlinked-root resolution, a nested seatbelt, worktree and shared-checkout git, a 200 KB prompt on argv, the refusal names and a timing bound. |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | Parses `seatbelt` as `off` or `required`, absent meaning `off`, any other value refused naming the key. |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts` | Modified | Admits `workspace-write` for the four gate-only kinds under `required` on darwin with `confinement: 'seatbelt'`, refuses `seatbelt-unavailable` elsewhere, and confines a capped `danger-full-access` request the same way. |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Wraps the built command after the session args, refuses a missing `sandbox-exec` before any spawn, and ends a nested failure `seatbelt-nested`. |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Passes the honored confinement into the dispatch input. |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Optional `confinement` on `HonoredPosture`, so an older record without the field reads as none. |
| `.skilled/skills/system-skilled-bots/runtime/tests/posture.vitest.ts` | Modified | The flag-off matrix over every kind and sandbox class, the flag-on admission, and the `linux` refusal. |
| `.skilled/skills/system-skilled-bots/runtime/tests/repo-config.vitest.ts` | Modified | The key parse and the refusal of a value that is neither `off` nor `required`. |
| `.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts` | Modified | The wrapped and unwrapped command lines, the missing binary refusal and the nested failure. |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modified | The key, what it confines, what it leaves open, and that `required` is for a kind an operator has probed. |
| `spec.md`, `tasks.md`, `acceptance-criteria.md`, `decision-record.md`, `goal.md`, `implementation-summary.md` | Created or Modified | This packet's own records. |
| `graph-metadata.json`, `description.json` | Modified by `repair-derived.cjs` | Re-derived after the document edits. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Setup recorded the baseline, which was 77 tests passed and 0 failed across the posture, dispatch and repo-config suites, and a typecheck exit of 0. The spike then landed `lib/seatbelt.ts` and its suite case by case, each one run against the real kernel before the next was written, and ADR-001 was written from what those runs printed. The ship half ran only after the verdict, and its own suite cases were written from the same pattern: a stub executor on a bare `PATH`, a throwaway `HOME` and `TMPDIR` inside the temp folder, and no vendor CLI, model or network anywhere.

Verification reran all four suites together, then each acceptance row's own command, then typecheck. Two things changed during this last pass and both are worth naming. First, the checklist named a 200 KB prompt case that no test held, so the case was added to the wrapper block and it passed on its first run against the existing code: the gap was coverage, not behavior. Second, ADR-001's probe table was headed at the same level as the ADR, so the criterion's own command printed two lines where it expects one; that table is now a subsection of the ADR and the command prints one. No production code was changed to make a check pass.

The document edits then left the derived metadata stale, so `repair-derived.cjs --apply` re-derived `graph-metadata.json` and `description.json`, and the validator was run again from the final state.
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
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, before any edit: `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` | `Test Files 3 passed (3)`, `Tests 77 passed (77)`, 0 failed, exit 0 |
| Baseline typecheck: `npm --prefix $R run typecheck` | Exit 0 on Node v26.13.0 |
| `(cd $R && npx vitest run tests/seatbelt.vitest.ts)` | `Test Files 1 passed (1)`, `Tests 15 passed (15)`, 0 failed, no skipped line, exit 0 |
| `(cd $R && npx vitest run tests/seatbelt.vitest.ts tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` | `Test Files 4 passed (4)`, `Tests 101 passed (101)`, 0 failed, 0 skipped, exit 0 |
| `npm --prefix $R run typecheck` | Exit 0 |
| Each acceptance row's own command, AC-001 to AC-009 | Every row printed 0 failed and exit 0; the per-row counts are in `acceptance-criteria.md` under Evidence |
| `rg -n '^### ADR-001' decision-record.md` and `rg -c 'Pending' decision-record.md` | One heading line and 5 `Pending` occurrences, four of them the probe rows |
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

1. **No real executor has run under the wrapper.** Every case used a stub, so whether cli-claude-code, cli-opencode, cli-devin and cli-pi start and stay confined is the operator's probe, and its four rows in `decision-record.md` read `Pending` at closure. Until a row is filled, `required` is for a kind an operator has probed.
2. **What the wrapper does not do.** The profile starts from `(allow default)`, so it confines writes only. Reads, the Keychain and egress are untouched, and a run can still read anything the user can.
3. **A kind that writes under its own home at start-up will fail.** No home path is writable by default, and the per-kind table stays empty until a probe names the narrowest folder that satisfied the kind.
4. **The wrapper is macOS only.** Off darwin the key admits nothing and refuses the write posture, so a Linux host gets a clear refusal rather than a boundary it cannot have.
<!-- /ANCHOR:limitations -->

---
