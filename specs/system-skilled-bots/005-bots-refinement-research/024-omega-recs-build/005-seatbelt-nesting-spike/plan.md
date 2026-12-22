---
title: "Implementation Plan: Phase 5: seatbelt-nesting-spike"
description: "Prove with stub executors whether a seatbelt write-confining wrapper holds a gate-only bot run on macOS, record the verdict, and only then wire it behind an off-by-default config key at the bots dispatch seam."
trigger_phrases:
  - "seatbelt nesting spike plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: seatbelt-nesting-spike

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, macOS `/usr/bin/sandbox-exec` with an SBPL profile string |
| **Framework** | The bots posture matrix, the repo config parser and the dispatch seam before the audited spawn |
| **Storage** | None new. The run record gains one optional field |
| **Testing** | vitest, stub executor scripts on a temp `PATH`, the real `sandbox-exec`, darwin-only cases skipped by name elsewhere |

### Overview
The work has two halves with a decision between them. The spike builds `seatbelt.ts` and proves four mechanics against stubs: writes confined to resolved roots, a nested seatbelt failing by name, the wrapper adding no process, and worktree git working with hooks and config denied. ADR-001 records what the cases showed. Only if it says ship does the second half add the `seatbelt` config key, the posture admission and the dispatch wrap, all inert while the key is absent.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The build runs in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match`, never the coordinator's checkout. Evidence: goal log row `Build`.
- [x] `sw_vers -productName` prints `macOS` and `test -x /usr/bin/sandbox-exec` exits 0 on the build host. Evidence: the probe ran on macOS 27.2 through `sandbox-exec`.
- [x] The baseline `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` passed count and the typecheck exit are in `goal.md` section 4. Evidence: goal log row `Baseline`: 77 passed, typecheck exit 0.

### Definition of Done
- [x] `(cd $R && npx vitest run tests/seatbelt.vitest.ts)` prints 0 failed with no darwin case skipped. Evidence: 0 failed in the 2026-12-21 whole suite. The one skipped case is the timing case.
- [x] On ship: `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0. Evidence: the three files passed in the 2026-12-21 whole suite, `npm run typecheck` exit 0.
- [x] `decision-record.md` holds ADR-001 with a Status and a verdict. Evidence: ADR-001 reads Accepted with a ship verdict.
- [x] Every row of `acceptance-criteria.md` is Met, or Waived by ADR-001 on a stop verdict. Evidence: every row in `acceptance-criteria.md` reads Met.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Argv-rewriting wrapper at one seam.

### Key Components
- **`seatbelt.ts`** (new): `buildSeatbeltProfile(roots, protectedPaths)`, `wrapCommand(built, profile, sandboxExecPath)`, `isNestedSandboxFailure(stderr)` and `SEATBELT_KIND_WRITABLE_PATHS`, a per-kind table that starts empty. The profile is `(version 1)(allow default)(deny file-write*)`, then one `(allow file-write* (subpath ...))` per resolved root plus `/dev/null`, `/dev/tty` and `/dev/fd`, then `(deny file-write* ...)` for each protected path. SBPL takes the last matching rule, so the trailing denies win inside an allowed root.
- **The dispatch seam** (ship only): `dispatchInLineage` already rewrites the built command with `withSessionArgs` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1040] before it hands `built.command` and `built.args` to `runAuditedExecutorCommandAsync` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1048-1050]. The wrap goes between those two lines. The audited spawn at `executor-audit.ts:1845` then starts `sandbox-exec`, which execs the executor in the same pid, and the receipt records the wrapped command line through `buildReceiptFacts` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:800-806].
- **The posture gate** (ship only): `validatePosture` reads the new `seatbelt` key from the config it is already given [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:100-104], so the runner, installer and first-run setup callers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1884] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:888] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:579] agree with no change at their call sites. A platform argument defaults to `process.platform` so tests can pass `linux`.

### Data Flow
`bots/config.json` `seatbelt` to `validatePosture` to `HonoredPosture.confinement`. The runner passes that into `dispatchHeadless`. Dispatch resolves the roots (`cwd`, the lineage folder when the kind has one, the resolved `TMPDIR`, the worktree's common git subfolders, and the kind's table entries), builds the profile, wraps the command and runs it through the audited runner. Afterwards it reads stderr for the nested marker.

### Research correction
The research placed the edit in deep-loop's `executor-audit.ts` (section 2.16, iteration 8 finding 1). At this HEAD the bots seam above rewrites the command before the audited spawn, so the wrapper needs no cross-skill edit. The deep-loop track's phase 009 also records that the operator excluded the preventive OS sandbox for deep-loop, so a shared deep-loop module would cut across that decision.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists the shared files it reads or edits, and the in-flight work that touches the same files.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `executor-config.ts` (deep-loop) | `posture.ts` imports `EXECUTOR_ADAPTER_CAPABILITIES`, `EXECUTOR_KINDS`, `EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY`, `parseExecutorConfig` and `resolveSandboxMode` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:14-20] | unchanged here. Deep-loop `010-omega-recs-build/009-executor-guards-and-secrets` (Draft, worktree 726) adds `questionSurface` to every capability row and lineage schema fields. The seam is the two fields bots reads, `sandboxSurface` and the preventive boolean | After either merges, `(cd $R && npx vitest run tests/posture.vitest.ts)` prints 0 failed on the merged tree |
| `executor-audit.ts` (deep-loop) | Spawns the command at line 1845 and records it in the receipt | unchanged. The same deep-loop phase 009 masks receipt facts. The profile holds no secret, so masking keeps it | `rg -n 'sandbox-exec' .skilled/skills/system-deep-loop` prints nothing after this phase |
| `dispatch.ts` | Builds and hands off the command | update (ship only). Also planned by 022/010 credential gateway, 022/011 egress allowlist, 022/015 own-run sandboxes and 020/012 grants and secrets, all Draft, and possibly 024/008 output ceiling | The wrap is one call between lines 1040 and 1048. A later sibling rebases on it and the dispatch suite prints 0 failed |
| `repo-config.ts` | Parses `bots/config.json` with a strict key list [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:139-153] (`TOP_LEVEL_KEYS`) | update (ship only). 022/011 adds `egress` and 022/015 adds `sandbox`. This key is named `seatbelt` so it never collides with 022/015's `sandbox` block | The repo-config suite prints 0 failed |
| `posture.ts` | The matrix | update (ship only). No other Draft sibling names it | Flag-off matrix case pins today's verdicts |
| `runner.ts`, `run-record.ts` | Run flow and record shape | update (ship only), a few lines each. Many siblings edit `runner.ts` | Rebase onto whatever merged first. The touched lines are the `dispatchHeadless` call at line 2237 and `HonoredPosture` at lines 197-209 |
| 024/004 recipe smoke | May also shell out to `sandbox-exec` for its network-off run (research open question 5) | not a consumer. Two callers are not yet a pattern, so neither shares code with the other | Named in ADR-001 as a later merge candidate |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and the stub executors. The spike builds `seatbelt.ts` and its four mechanics cases, then writes ADR-001. The ship half runs only on a ship verdict: config key, posture, dispatch, runner and record, then the install guide. Verification reruns the targeted suites and typecheck.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `INSTALL-GUIDE.md` | 024/011 |
| `dispatch.ts` | 024/008 |
| `dispatch.vitest.ts` | 024/008 |
| `run-record.ts` | 024/001, 024/006, 024/007, 024/008 |
| `runner.ts` | 024/003, 024/004, 024/006, 024/007, 024/008, 024/010 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Profile text: resolved roots, rule order, protected denies, no env value and no state root inside it | vitest |
| Integration (darwin) | Stub executors under the real `sandbox-exec`: confine, realpath, nested exit 71, pid equality, worktree `git commit` with hooks and config denied | vitest, `git`, `/bin/sh` stubs on a temp `PATH` |
| Unit (ship) | Posture matrix flag off and on, `linux` refusal, preventive kinds never confined, config key parse | vitest |
| Integration (ship) | `dispatchHeadless` with an injected `buildCommand` stub: wrapped, unwrapped default, missing binary, nested failure reason | vitest |
| Manual (operator) | The live per-kind probe in spec section 11 | The operator's shell, real executors, not in any gate |

Each new case must fail on the code before the change. The seatbelt cases fail because the module does not exist. The ship cases fail because the key is refused as unknown and posture refuses `workspace-write` for a gate-only kind today.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `/usr/bin/sandbox-exec` on the build host | External, OS | Green, present on macOS 27.2.1 | Off macOS the darwin cases skip by name and the spike cannot conclude, so the build must run on a Mac |
| Deep-loop phase 009 `executor-config.ts` edits | Internal, cross-skill | Draft, not merged | None at build time. A renamed `sandboxSurface` field would break posture after its merge |
| Operator live probe | External, operator | Done 2026-12-21 | Adoption only. The flag stays off and the build still closes |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A bot repo with no `seatbelt` key sees any changed verdict or command line, or a wrapped run writes outside its roots in the operator probe.
- **Procedure**: Set `"seatbelt": "off"` or remove the key in `bots/config.json` to stop wrapping at once. For the code, `git revert <sha>` of this phase's commits. The new module has no other caller.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Spike ──► ADR-001 verdict ──► Ship (only on ship) ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing, starts at once | Spike |
| Spike | Setup baselines and stubs | ADR-001 verdict |
| Ship | ADR-001 says ship | Verification |
| Verification | Spike, and Ship when built | Closure and the operator probe |
<!-- /ANCHOR:phase-deps -->
