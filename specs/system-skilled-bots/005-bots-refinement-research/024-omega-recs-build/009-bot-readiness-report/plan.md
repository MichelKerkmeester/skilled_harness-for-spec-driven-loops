---
title: "Implementation Plan: Phase 9: bot-readiness-report"
description: "A read-only per-bot readiness join behind bots status --ready and a doctor:bots leg. Every gap calls a check bots already runs, so the report cannot drift from what a run refuses."
trigger_phrases:
  - "bot readiness report plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: bot-readiness-report

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the Node CLI `.skilled/bin/bots.cjs`, YAML and text doctor assets |
| **Framework** | The existing check functions in `secrets.ts`, `approval.ts`, `setup-steps.ts`, `channel.ts`, `channel-approval.ts`, `delivery.ts` and `installer.ts` |
| **Storage** | None new. Reads the state root, the vault index, the setup record, install records and links |
| **Testing** | vitest with a temp checkout and temp state root, a file-backed fake vault, a fake keychain program path, a spy login prober and a faked host check |

### Overview
`readiness.ts` lists the checkout's bots and, for each, calls the existing check for each gap kind and maps its refusal to a typed gap with a fix command. `bots status --ready` prints the result as lines or one JSON document and exits 1 while any gap is open. `/doctor:bots` gains one read-only leg that runs it. Tests prove each gap with fakes, prove no secret value leaves the vault, and prove nothing is written.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `022-cloud-hosting-build/004-linux-host-move` is merged into this branch. Check: `rg -n -i 'linger' .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts` prints at least one line.
- [ ] The host check's exported name and the baseline vitest count are written in `goal.md` section 4.

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met.
- [ ] `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/setup-steps.vitest.ts tests/delivery.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] The full suite is the coordinator's merge gate, not this builder's.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A read-only join over existing checks, one adapter per gap kind.

### Key Components
- **`readiness.ts`**: `botReadiness(input)` returns `{version: 1, host: Gap[], bots: BotReadiness[]}`. `formatReadiness(report)` returns plain lines. One small function per gap kind, each calling the existing check and nothing else.
- **`bots status --ready`**: Parses `--ready` and `--bot`, loads the module the way `statusVerb` loads `status` (`bots.cjs:3977`), prints, and returns the exit.
- **`/doctor:bots` readiness leg**: A fourth read-only leg after the listener leg (`doctor-bots-auto.yaml:43`).

### Data Flow
Checkout `bots/<id>/BOT.md` to `readDefinition`. Then per bot: vault index to the secret gap, approval file and BOT.md digest to the approval gap, setup record to the login gap, delivery targets plus channel config, links and reply path to the channel gap, install record plus install check to the schedule gap. The 022/004 host group gives the host list once. The report then goes to lines or JSON.

### Gap Adapters

| Kind | Existing check reused | Reason values | Fix |
|------|-----------------------|---------------|-----|
| `secret` | `listSecrets` (`secrets.ts:886`), `hostKeychainProgram` (`secrets.ts:239`) | `secret-missing`, `secret-unreadable`, `secret-store-unreadable` | `bots secret set <name>` |
| `approval` | `checkApproval` (`approval.ts:291`) with `digestOf` (`approval.ts:76`) | `definition-unapproved`, `definition-drifted` | `bots enable <id>` |
| `executor-login` | the recorded `executor-login` entry and the new `provenKinds` beside `provenDetail` (`setup-steps.ts:548`) | `login-unproven` | `bots setup` |
| `channel` | `parseTarget` (`delivery.ts:181`), `readChannelConfig` (`channel.ts:652`), `targetLinkedWhereRequired` (`delivery.ts:82`), `replyPathState` (`channel-approval.ts:587`) | `<channel>-not-set-up`, `channel-not-linked`, each `replyPathState` reason | `bots setup channel <channel>` or `bots channel link <channel>` |
| `schedule` | `readInstallRecord` (`installer.ts:944`), `checkInstallsFor` (`installer.ts:2030`) | `schedule-not-installed`, `schedule-needs-reinstall`, `schedule-held` | `bots schedule install <id>` or `bots enable <id>` |
| `host` | the 022/004 `host` group check, unsettled by the setup check's own rule | the host row's step id | the row's own fix line |
| `definition` | `readDefinition` | `definition-unreadable` | `/doctor:bots` |

The builder confirms each fix command against `bots --help` before writing it, and records any that differ in `goal.md`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the shared files this phase touches and who else touches them.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `lib/delivery.ts` | Delivery targets. 022/004 changes desktop resolution off macOS here, and 022/007 changed it for pull requests | update: one `export` keyword on `targetLinkedWhereRequired`, body unchanged | `(cd $R && npx vitest run tests/delivery.vitest.ts)` prints 0 failed |
| `lib/setup-steps.ts` | The setup walk. 022/002 added the login step here, 022/004 adds the `host` group | update: add `provenKinds` beside `provenDetail`, nothing else | `(cd $R && npx vitest run tests/setup-steps.vitest.ts)` prints 0 failed |
| `.skilled/bin/bots.cjs` | The CLI. 022/005, 022/006 and 022/014 plan edits here. 024 children 001 and 007 (status lines, still scaffolds) likely touch the status verb (INFERRED) | update: `STATUS_OPTIONS`, `FLAG_OPTIONS`, the usage line, a `--ready` branch in `statusVerb` | The golden and status suites print 0 failed |
| `status --json` payload | Read by the terminal screen crate `runtime/bots-tui` | unchanged | REQ-011's cases pass |
| `/doctor:bots` assets | Three read-only legs today | update: a fourth leg | `rg -n 'status --ready' .skilled/commands/doctor/assets/doctor-bots-auto.yaml` prints one line |
| `.opencode/commands/doctor/` | Shares the inode of `.skilled/commands/doctor/bots.md` | not a separate edit | `/doctor:runtime-mirrors` reports no drift |

Merge order: whichever of this child and another sibling lands second rebases on the first and reruns the targeted suites. No shared function signature changes, so the seams are additive.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms 022/004 merged, records the host check's name and the baseline, and builds the fake world. Implementation adds the two exports, `readiness.ts` one gap kind at a time, the CLI option, the golden update, the doctor leg and the guide section. Verification runs the no-leak and no-write cases, the targeted suites, typecheck and the diff checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/007, 024/008, 024/010, 024/011, 024/012 |
| `bots.cjs` | 024/003, 024/004, 024/007, 024/010, 024/012 |
| `cli-plain-output.txt` | 024/004, 024/012 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each gap adapter with its passing and failing fake, `provenKinds` round trip | vitest in `tests/readiness.vitest.ts`, `tests/setup-steps.vitest.ts` |
| Integration | `bots status --ready` and `--json` spawned against a temp checkout and state root, the exit codes and usage refusals | vitest using the `status-support.ts` world |
| Security | A stored fake secret value grepped for in every output, a state-root snapshot before and after | vitest |
| Golden | The `--help` usage line | `tests/cli-golden-output.vitest.ts`, regenerated once with `BOTS_GOLDEN_UPDATE=1` and the diff read line by line |

Every test uses fakes only: no paid API, no real credential, no real message, no real host. The login prober is a spy that fails the test if called.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 022/004 linux-host-move merged | Internal | Red: being built now | No host leg. With user approval the rest ships and REQ-006 is deferred |
| 022/002 login step | Internal | Green: in code at HEAD (`setup-steps.ts:590`) | None |
| New package | External | None needed | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: `bots status` or `bots status --json` without `--ready` changes, a secret value shows in any output, or the report writes a file.
- **Procedure**: `git revert <sha>` of the merge. The option is additive and nothing reads `--ready` except the doctor leg, which reverts with it.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 022/004 merged into this branch | Implementation |
| Implementation | The host check name and baseline in `goal.md` | Verification |
| Verification | Implementation | The coordinator's merge gate |
<!-- /ANCHOR:phase-deps -->

---
