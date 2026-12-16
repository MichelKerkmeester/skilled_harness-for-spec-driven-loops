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
    last_updated_at: "2026-12-16T09:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Fixed review findings F-01 to F-07 across host file, redeploy and CLI"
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

`state-root.ts` names `host.json` under the user-level state root, never in a checkout or `bots/config.json`. It holds `{ name, role }` with roles `active` and `standby`, is written atomically at mode 0600 by `writeHost`/`setHostRole`, and `readHostResult` treats a missing file as `active` with the machine's hostname so existing hosts keep their behaviour. A file that does not parse, is empty, or has an unknown or wrong-typed role refuses scheduled fires and drains with `host-file-invalid`; `bots host status` reports the invalid file, and `bots host role` rewrites it. A host file whose path resolves inside the checkout is refused with `host-file-in-checkout` before writing.

`bots.cjs` gains the `host` verb in `VERB_SPECS` and the full usage help:

- `bots host status [--json]` prints the host name and role; `--json` prints `{ version, name, role }`, and an invalid host file exits 4 with `host-file-invalid`.
- `bots host role active|standby` writes the role and keeps the recorded name, or rewrites an invalid host file; a path inside the checkout is refused `host-file-in-checkout`.
- `bots host redeploy [--dry-run] [--json]` lists drifted bots and, unless `--dry-run`, reinstalls them under the resolved job environment.
- `host` is in `CHILD_REFUSED_VERBS`, so all three forms exit 2 `child-write-refused` inside a bot run. The `host` verb is recorded in the CLI-only list of `command-assets.vitest.ts`, and 11 `host` usage lines were added to the `bots help all` golden block.

### Drift listing and reinstall

`lib/host-deploy.ts` reads every `agent: bot` install record of the identity. `listDriftedBots` checks each bot's definition approval against the checkout, then its named skill pins against the install record's `skillDigests`; it lists the bot with the first differing reason (`definition-drifted`, `definition-unapproved`, `skill-changed`, and the corresponding missing/malformed definition reasons). `redeploy` runs `installSchedule` for exactly the listed bots, re-approving the definition and re-pinning the skills and references; it preserves the previous record's `fullAccess` and `metered` consent, passes a bot-scoped checker seam (`bot-check --bot <id>`) so another bot's findings do not block a valid bot, and reports a post-bootout failure with `leftState: old job stopped, new job not loaded` and the `bots schedule install <id>` restore command. A refused reinstall is reported with its reason and the rest still reinstall. Unchanged bots' install records are never rewritten.

### Standby gate

The host role is read before any lease or executor start:

- `runner.ts` refuses a non-manual request (`scheduled`, `queued`, `resume`) on a standby host with a run record carrying `host-not-active`, and an invalid host file with `host-file-invalid`; a manual run continues.
- `request-drain.ts` returns `{ ok: false, reason: 'host-not-active' }` or `host-file-invalid` before claiming or routing any request, and `routeOutcome` stops the pass if either refusal reaches it.
- `installer.ts`'s `scheduledDrain` returns `host-not-active` or `host-file-invalid` without opening a drain back-off, and the CLI drain shortcut checks the host file before an empty pass.
- `run-context.ts` adds `host-not-active` and `host-file-invalid` to the refusal taxonomy.

### Docs

`INSTALL-GUIDE.md` documents the post-pull deploy routine (`bots host redeploy --dry-run`, then `bots host redeploy`) in the upgrade section and the host role in the Linux VM section. `USER-GUIDE.md` section 5.8 names the one-active-host rule and the host verbs. `lib/README.md` and `tests/README.md` describe the new module and suite.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The failing tests were written first: `tests/host-deploy.vitest.ts` failed to import `../lib/host-deploy.js` before the initial implementation, and the review-finding cases failed 10 of 22 before the fixes and passed all 22 after. The implementation then landed in `state-root.ts`, `host-deploy.ts`, `run-context.ts`, `runner.ts`, `request-drain.ts`, `installer.ts`, `bots.cjs`, the two guides and the runtime READMEs.

Every world is a temp folder under `$TMPDIR`; the scheduler is an in-memory `FakeScheduler`, the executor is the fixture stub, and no real host, schedule, executor, network or credential is touched.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The host file sits directly under the state root as `host.json` | The role belongs to the machine, not one repository identity, and a checkout or config write must not change which host may fire. |
| A missing host file reads as active; an invalid file refuses `host-file-invalid` | Existing hosts keep the behaviour they had before a role was recorded, while a damaged or hand-edited file never fails open to active. |
| Drift is listed from approval plus install-record skill pins | Those are the two gates an unattended run checks (`definition-drifted`/`definition-unapproved` and `skill-changed`); a clean bot's record stays byte-identical. |
| Reinstall runs through `installSchedule` | It re-approves the definition and re-pins skills/references through the same transaction install and enable use, so redeploy cannot drift from install. |
| Redeploy restores recorded grants and scopes the checker per bot | The record carries `fullAccess` and metered consent, and each reinstall checks only its own bot so one malformed bot does not block the rest. |
| A failed post-bootout reinstall reports its left state and restore command | The install transaction is unchanged, so the row names `old job stopped, new job not loaded` and the CLI prints `bots schedule install <id>`. |
| Standby is refused at the runner, drain queue and scheduled drain entry | A scheduled fire reaches the runner before any lease, and a drain must claim nothing; both paths name `host-not-active` and start no executor, while a manual `bots run` is the operator's act. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` before any edit | 2 files passed, 11 passed, 0 failed, exit 0. Whole-suite baseline not run: the dispatched brief bars it. |
| First failing test: `npx vitest run --no-coverage tests/host-deploy.vitest.ts` before implementation | 1 file failed, 0 tests run, `Cannot find module '../lib/host-deploy.js'`, exit 1. |
| Final named gate: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/host-deploy.vitest.ts tests/request-queue.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` | 4 files passed, 100 tests passed, 0 failed, exit 0. `tests/install.vitest.ts` was named by the brief but does not exist (the runtime has `tests/installer.vitest.ts`); it was not run. |
| `npm run typecheck` in runtime | exit 0, no output. |
| Edge cases: empty world dry run | JSON `{ "version": 1, "dryRun": true, "bots": [] }` and prose prints nothing, exit 0. |
| Edge cases: every installed bot drifted | `alpha` and `beta` both listed `definition-drifted`, both reinstalled and both next scheduled fires complete. |
| Edge cases: no host file | `readHost` returns `{ name: hostname(), role: 'active' }`; CLI status prints the same. |
| Reinstall failure | `bad-bot` refused `definition-malformed` and reported in its row while `good-bot` still reinstalled with the checker scoped per bot; a bootstrap failure left `old job stopped, new job not loaded` in the row and the CLI printed `bots schedule install half-bot`. |
| Standby | Scheduled runner fire records `host-not-active` (record exit refusal cause asserted) and CLI fire exits 4; direct drain, CLI drain and `drain --scheduled` return `host-not-active` with no backoff window, a claimed recovery request stays in `claimed/`, chat/listener and intake requests stay in inbox, 0 stub executor runs and no lease/executor side files exist; manual run completes with 1 stub run. |
| Host file edge cases | Missing file reads active; malformed JSON, empty file, unknown role and wrong-typed role refuse `host-file-invalid` for scheduled fires and drains, status reports invalid, role rewrites it; config or env-pinned state roots inside the checkout refuse `host-file-in-checkout` and write nothing. |
| Grant preservation | Cron `--full-access`, non-cron recorded-only full-access and metered consent survive redeploy in the install record and rendered job. |
| CLI redeploy environment | A non-dry-run `bots host redeploy` under a pinned job state root different from the shell default reinstalls under the pinned root and the next scheduled fire completes. |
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
3. **Redeploy restores recorded grants without new flags.** The install record now carries `fullAccess` and metered consent, so `bots host redeploy` needs no `--full-access` or `--metered` flag; changing a grant still uses `bots schedule install` with the flag.
4. **Golden help output changed.** The full `bots help all` block gained the 11 `host` usage lines and the `host-file-invalid` mention on the host role line; existing verb output blocks are unchanged.
<!-- /ANCHOR:limitations -->
