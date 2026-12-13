---
title: "Acceptance Criteria: Phase 5: seatbelt-nesting-spike"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "seatbelt nesting spike acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike"
    last_updated_at: "2026-12-13T13:20:00Z"
    last_updated_by: "build-worker"
    recent_action: "Marked all ten criteria Met with the command and pass count that proved each one"
    next_safe_action: "Run the live per-kind probe and fill the four rows in decision-record.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-seatbelt-nesting-spike"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: seatbelt-nesting-spike

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-seatbelt-nesting-spike
**Level:** 2
**Status:** Implemented
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`$R` is `.skilled/skills/system-skilled-bots/runtime`. Every named case must fail on the code before the change: the seatbelt cases because `lib/seatbelt.ts` does not exist, the config case because `seatbelt` is not in `TOP_LEVEL_KEYS`, and the posture and dispatch cases because posture refuses `workspace-write` for a gate-only kind today. The operator's live probe (spec section 11) is not a criterion. AC-005 to AC-009 are waived by ADR-001 if its verdict is stop.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a stub executor and roots `[cwd, lineageDir, TMPDIR]` on macOS, When it runs through `wrapCommand`, Then its write inside `cwd` lands and its writes to an outside sibling folder and a fake state root fail `Operation not permitted` | `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "confines writes")` prints 0 failed and 0 skipped | Met | - |
| AC-002 | REQ-002 | Given a root named through `/tmp` and a root that does not exist, When the profile is built, Then the first admits a write inside it and the second is refused `seatbelt-root-missing` with no spawn | `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "resolves symlinked roots")` prints 0 failed | Met | - |
| AC-003 | REQ-003 | Given a stub that calls `sandbox-exec` itself, When it runs under the wrapper, Then it exits 71 with `sandbox_apply: Operation not permitted` and `isNestedSandboxFailure` returns true for that stderr | `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "nested seatbelt")` prints 0 failed | Met | - |
| AC-004 | REQ-004 | Given a built command with input, cwd and env, When it is wrapped, Then the command is `/usr/bin/sandbox-exec`, the args are `-p`, the profile, then the original command and args, the other fields are equal, and a stub printing `$$` prints the spawned pid | `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "adds no process")` prints 0 failed | Met | - |
| AC-005 | REQ-005 | Given no `seatbelt` key, `"off"`, and `"maybe"`, When the config parses and posture runs over every kind and sandbox class, Then the first two give today's verdicts and an unwrapped command, and the third is refused naming `seatbelt` | `(cd $R && npx vitest run tests/repo-config.vitest.ts tests/posture.vitest.ts tests/dispatch.vitest.ts -t "seatbelt off")` prints 0 failed | Met | - |
| AC-006 | REQ-006 | Given `"seatbelt": "required"`, When posture runs a `workspace-write` bot on darwin for each gate-only kind, on darwin for cli-codex, and on `linux` for cli-claude-code, Then the four are admitted with `confinement: 'seatbelt'`, cli-codex has no confinement, and the `linux` run is refused `seatbelt-unavailable` | `(cd $R && npx vitest run tests/posture.vitest.ts -t "seatbelt required")` prints 0 failed | Met | - |
| AC-007 | REQ-007 | Given a confined posture and an injected `sandbox-exec` path that does not exist, When `dispatchHeadless` runs, Then it returns `seatbelt-unavailable` with `dispatched: false` and the stub builder's command never starts | `(cd $R && npx vitest run tests/dispatch.vitest.ts -t "seatbelt unavailable")` prints 0 failed | Met | - |
| AC-008 | REQ-008 | Given a confined run whose stub prints the nested marker and exits 71, When the outcome is judged, Then the reason is `seatbelt-nested`, the class is `environment`, and the honored posture holds `confinement: 'seatbelt'`, while an older record without the field reads as none | `(cd $R && npx vitest run tests/dispatch.vitest.ts -t "seatbelt nested")` prints 0 failed | Met | - |
| AC-009 | REQ-009 | Given a temp repo with a worktree made by `git worktree add`, When a stub commits under the wrapper and then writes to the common `hooks/` and `config`, Then the commit lands and both writes fail `Operation not permitted`, and the same holds for `.git/hooks/` and `.git/config` in a shared checkout | `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "worktree git")` prints 0 failed | Met | - |
| AC-010 | REQ-010 | Given the spike cases have run, When ADR-001 is written, Then it holds a Status, each spike case's observed result, a ship or stop verdict and four `Pending` probe rows | `rg -n '^### ADR-001' decision-record.md` prints one line and `rg -c 'Pending' decision-record.md` prints at least 4. Before T008 the file does not exist, so the command fails | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Pending` | Not yet built or checked. Blocks closure like `Unmet`. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Unmet` or `Pending`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.

### Evidence

Every row was run from the worktree root on macOS with the real `/usr/bin/sandbox-exec`, a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`, and stub executors only. `$R` is `.skilled/skills/system-skilled-bots/runtime`. A `-t` filter skips the cases it does not name, so the `skipped` count below belongs to the filter. The whole-file run is the check that no darwin case is skipped: `(cd $R && npx vitest run tests/seatbelt.vitest.ts)` printed `Test Files 1 passed (1)`, `Tests 15 passed (15)`, no skipped line, exit 0.

- Row 001, `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "confines writes")`: `Tests 1 passed | 14 skipped (15)`, 0 failed, exit 0.
- Row 002, `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "resolves symlinked roots")`: `Tests 1 passed | 14 skipped (15)`, 0 failed, exit 0.
- Row 003, `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "nested seatbelt")`: `Tests 1 passed | 14 skipped (15)`, 0 failed, exit 0.
- Row 004, `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "adds no process")`: `Tests 1 passed | 14 skipped (15)`, 0 failed, exit 0.
- Row 005, `(cd $R && npx vitest run tests/repo-config.vitest.ts tests/posture.vitest.ts tests/dispatch.vitest.ts -t "seatbelt off")`: `Test Files 3 passed (3)`, `Tests 3 passed | 83 skipped (86)`, 0 failed, exit 0.
- Row 006, `(cd $R && npx vitest run tests/posture.vitest.ts -t "seatbelt required")`: `Tests 2 passed | 17 skipped (19)`, 0 failed, exit 0, over the darwin admissions and the `linux` refusal.
- Row 007, `(cd $R && npx vitest run tests/dispatch.vitest.ts -t "seatbelt unavailable")`: `Tests 1 passed | 45 skipped (46)`, 0 failed, exit 0.
- Row 008, `(cd $R && npx vitest run tests/dispatch.vitest.ts -t "seatbelt nested")`: `Tests 1 passed | 45 skipped (46)`, 0 failed, exit 0.
- Row 009, `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "worktree git")`: `Tests 2 passed | 13 skipped (15)`, 0 failed, exit 0.
- Row 010, `rg -n '^### ADR-001' decision-record.md` and `rg -c 'Pending' decision-record.md`: one heading line at line 35, and 5 `Pending` occurrences, four of them the probe rows.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All ten rows read `Met` with no waiver. ADR-001 records a ship verdict, so AC-005 to AC-009 were built rather than waived, and the wrapper ships off by default behind the `seatbelt` key. The live per-kind probe stays outside this gate: its four rows read `Pending` in `decision-record.md` and no criterion depends on them.
<!-- /ANCHOR:closure -->
