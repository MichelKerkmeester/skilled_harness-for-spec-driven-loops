---
title: "Implementation Summary: Phase 5: host-deploy-routine"
description: "A host file under the state root, the bots host status/role/redeploy verb, an approval-and-pin drift listing that reinstalls only drifted bots, and a standby gate that keeps a host from firing schedules or drains."
trigger_phrases:
  - "host deploy routine summary"
  - "host redeploy implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/005-host-deploy-routine"
    last_updated_at: "2026-12-16T08:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Built the host role, host file, deploy routine, standby gate and docs"
    next_safe_action: "Coordinator review, whole-suite gate and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/host-deploy.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/state-root.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts"
      - ".skilled/skills/system-skilled-bots/INSTALL-GUIDE.md"
      - ".skilled/skills/system-skilled-bots/USER-GUIDE.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-host-deploy-routine |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The phase keeps bots running after a pull on one host and keeps a second host from firing the same schedule.

### The host file and `bots host`

`state-root.ts` names `host.json` under the user-level state root, never in a checkout or `bots/config.json`. It holds `{ name, role }` with roles `active` and `standby`, is written atomically at mode 0600 by `writeHost`/`setHostRole`, and `readHost` treats a missing or unreadable file as `active` with the machine's hostname so existing hosts keep their behaviour.

`bots.cjs` gains the `host` verb in `VERB_SPECS` and the full usage help:

- `bots host status [--json]` prints the host name and role; `--json` prints `{ version, name, role }`.
- `bots host role active|standby` writes the role and keeps the recorded name.
- `bots host redeploy [--dry-run] [--json]` lists drifted bots and, unless `--dry-run`, reinstalls them.
- `host` is in `CHILD_REFUSED_VERBS`, so all three forms exit 2 `child-write-refused` inside a bot run. The `host` verb is recorded in the CLI-only list of `command-assets.vitest.ts`, and 11 `host` usage lines were added to the `bots help all` golden block.

### Drift listing and reinstall

`lib/host-deploy.ts` reads every `agent: bot` install record of the identity. `listDriftedBots` checks each bot's definition approval against the checkout, then its named skill pins against the install record's `skillDigests`; it lists the bot with the first differing reason (`definition-drifted`, `definition-unapproved`, `skill-changed`, and the corresponding missing/malformed definition reasons). `redeploy` runs `installSchedule` for exactly the listed bots, re-approving the definition and re-pinning the skills and references; a refused reinstall is reported with its reason and the rest still reinstall. Unchanged bots' install records are never rewritten.

### Standby gate

The host role is read before any lease or executor start:

- `runner.ts` refuses a non-manual request (`scheduled`, `queued`, `resume`) on a standby host with a run record carrying `host-not-active`; a manual run continues.
- `request-drain.ts` returns `{ ok: false, reason: 'host-not-active' }` before claiming or routing any request, and `routeOutcome` stops the pass if such a refusal reaches it.
- `installer.ts`'s `scheduledDrain` returns `host-not-active` without opening a drain back-off, and the CLI drain shortcut checks the role before an empty pass.
- `run-context.ts` adds `host-not-active` to the refusal taxonomy.

### Docs

`INSTALL-GUIDE.md` documents the post-pull deploy routine (`bots host redeploy --dry-run`, then `bots host redeploy`) in the upgrade section and the host role in the Linux VM section. `USER-GUIDE.md` section 5.8 names the one-active-host rule and the host verbs. `lib/README.md` and `tests/README.md` describe the new module and suite.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The failing test was written first: `tests/host-deploy.vitest.ts` failed to import `../lib/host-deploy.js` before any source edit. The implementation then landed in `state-root.ts`, `host-deploy.ts`, `run-context.ts`, `runner.ts`, `request-drain.ts`, `installer.ts`, `bots.cjs`, the two guides and the runtime READMEs.

Every world is a temp folder under `$TMPDIR`; the scheduler is an in-memory `FakeScheduler`, the executor is the fixture stub, and no real host, schedule, executor, network or credential is touched.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The host file sits directly under the state root as `host.json` | The role belongs to the machine, not one repository identity, and a checkout or config write must not change which host may fire. |
| A missing or damaged host file reads as active with the hostname | Existing hosts keep the behaviour they had before a role was recorded, and a damaged file never silently disables every schedule. |
| Drift is listed from approval plus install-record skill pins | Those are the two gates an unattended run checks (`definition-drifted`/`definition-unapproved` and `skill-changed`); a clean bot's record stays byte-identical. |
| Reinstall runs through `installSchedule` | It re-approves the definition and re-pins skills/references through the same transaction install and enable use, so redeploy cannot drift from install. |
| Standby is refused at the runner, drain queue and scheduled drain entry | A scheduled fire reaches the runner before any lease, and a drain must claim nothing; both paths name `host-not-active` and start no executor, while a manual `bots run` is the operator's act. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` before any edit | 2 files passed, 11 passed, 0 failed, exit 0. Whole-suite baseline not run: the dispatched brief bars it. |
| First failing test: `npx vitest run --no-coverage tests/host-deploy.vitest.ts` before implementation | 1 file failed, 0 tests run, `Cannot find module '../lib/host-deploy.js'`, exit 1. |
| Final named gate: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/host-deploy.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` | 3 files passed, 20 passed, 0 failed, exit 0 (`host-deploy` 9, `command-assets` 10, `cli-golden-output` 1). |
| Golden update: `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | 1 passed, exit 0. Diff: 11 added lines in the `bots help all` block (`host status`, `host role`, `host redeploy`), no existing block changed. |
| `npm run typecheck` in runtime | exit 0, no output. |
| Edge cases: empty world dry run | JSON `{ "version": 1, "dryRun": true, "bots": [] }` and prose prints nothing, exit 0. |
| Edge cases: every installed bot drifted | `alpha` and `beta` both listed `definition-drifted`, both reinstalled and both next scheduled fires complete. |
| Edge cases: no host file | `readHost` returns `{ name: hostname(), role: 'active' }`; CLI status prints the same. |
| Reinstall failure | `bad-bot` refused `definition-malformed` and reported in its row; `good-bot` still reinstalled and its next scheduled fire completed. |
| Standby | Scheduled runner fire records `host-not-active` (record exit refusal cause asserted) and CLI fire exits 4; drain result and CLI drain return `host-not-active`, request stays in inbox, 0 stub executor runs; manual run completes with 1 stub run. |
| Git cleanliness | After `bots host role standby`, host file is at `<stateRoot>/host.json` mode 0600 outside the checkout and `git status --short` in the fixture checkout prints nothing. |
| Child refusal | `AI_SESSION_CHILD=1` CLI calls for `host role standby`, `host redeploy` and `host status` exit 2 with `child-write-refused` and write no host file. |
| Docs | `rg -n "host redeploy" .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 3 lines. |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/005-host-deploy-routine --strict` | `RESULT: PASSED`, 0 errors, 0 warnings after `repair-derived.cjs --apply` refreshed generated metadata. |
| Whole suite | Not run in this worktree per the dispatched brief; the coordinator runs it at merge. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole-suite gate deferred.** The builder brief forbids running the whole vitest suite; the named files and typecheck ran here, and the coordinator's merge runs the whole suite.
2. **Two extra lib files were touched.** The phase spec named `request-drain.ts` for the standby gate; the scheduled-fire path enters `runner.ts` and the scheduled drain path enters `installer.ts`'s `scheduledDrain`, so both carry the small gate and are recorded as a deviation in `goal.md` and `tasks.md`.
3. **Redeploy does not accept install flags.** It preserves the install record's hold and enabled state through `installSchedule`, but a bot installed with `--full-access` should be checked after redeploy because the verb takes only `--dry-run` and `--json`.
4. **Golden help output changed.** Only the full `bots help all` block gained the 11 `host` usage lines; existing verb output blocks are unchanged.
<!-- /ANCHOR:limitations -->
