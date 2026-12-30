---
title: "Implementation Plan: Phase 10: self-undoing-update"
description: "Add one host script that asks a typed yes for a server update, writes a pending update record under the state root and runs a persistent systemd check that restores the old version unless three proofs hold."
trigger_phrases:
  - "self undoing update plan"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-010-self-undoing-update"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: self-undoing-update

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash host script, Node and TypeScript tests, systemd units |
| **Framework** | Docker Compose and systemd |
| **Storage** | Owner-only files under the state root |
| **Testing** | Vitest with stand-in docker, git and systemctl commands |

### Overview
Add one host script that owns the update timer and its state files under the state root. The timer starts only from the new update command. The manual compose steps stay as they are and arm nothing. The script records the old image and checkout commits before the update, then a persistent systemd timer runs its check every 30 seconds over a default window of 600 seconds. The check confirms the update only when the version runs, the host status is healthy and the heartbeat moves. Otherwise it restores the old image and checkout and writes why. A planned stop includes the pause file, a standby role, a locked vault and a `bots` container in state `exited`. The compose file uses `restart: unless-stopped` at `docker/compose.yaml` line 64, so a crashing container shows `restarting` and an exited one was stopped by a person. A container that is absent fails the version proof. When all pauses together pass 24 hours the timer stops, changes nothing and the report says that the update was never proved. State data is never put back by itself and the report names the way by hand. `server-update status --json` is the only place to read the update status and report in this phase. The checks reuse `checkServe` through the existing `bots host serve --check` command, read the existing `updatedAt` field in `serve-state.json`, read `HOST_HOLD_NAME_PATTERN` marks from `backend/lib/state-root.ts` and reuse the restore staging name from `isRestoreStagingName`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run .skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` exits 0 on macOS and on Linux
- [ ] Docs updated (spec/plan/tasks)

<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Host-script timer

### Key Components
- **`backend/scripts/server-update.sh`**: Owns the typed yes, the pending update record, the systemd timer units, the proof checks, the pauses, the 24 hour pause cap, the rollback and the report. It is the only writer of the update timer state. The timer starts only from its update command.
- **`backend/lib/state-root.ts`**: Defines the update record names and keeps them out of backups beside the existing `.lock` rule.
- **`backend/lib/host-backup.ts`**: Ignores the update records when it checks that a state root is empty for a restore.
- **Existing health and hold signals**: `serve-state.json` `updatedAt` from `backend/lib/serve.ts`, `bots host serve --check`, the `host-backup.<id>.lock` mark from `backend/lib/host-hold.ts`, the restore staging folder names and `host.json` role from `backend/lib/state-root.ts`, and the `restart: unless-stopped` policy of the `bots` container at `docker/compose.yaml` line 64.

### Data Flow
The operator runs `server-update apply` from the host checkout. It prints the exact compose, git and systemd commands, waits for the typed `yes`, tags the current image as `skilled-bots:before-upgrade`, records the old image and checkout commits in `host-update.lock` under the state root, enables the systemd check timer and runs the update. The timer starts only from this command. The manual compose steps stay as they are and arm nothing. The timer runs `server-update check` every 30 seconds over a default window of 600 seconds. The check reads `host-update.lock`, checks pauses, inspects the container and serve state, and either confirms the update, waits, stops without a change after 24 hours of total pause time or rolls back and writes `host-update-report.json`. A planned stop includes the pause file, a standby role, a locked vault and a `bots` container in state `exited`. A crashing container shows `restarting` and is no pause. A container that is absent fails the version proof. A rollback never puts state data back by itself and the report names the way by hand. `server-update status --json` is the only place to read the update status and report in this phase.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/scripts/server-update.sh` | New host script for the update command, timer and report | create | `rg -n "update-not-confirmed|host-update-report.json|OnBootSec" .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` |
| `backend/lib/state-root.ts` | Owns state file names and the backup exclusion rule | update | `rg -n "host-update|backupExcludedRelativePath" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` |
| `backend/lib/host-backup.ts` | Checks an empty state root before restore | update | `rg -n "host-update|firstBotDataPath" .skilled/skills/system-skilled-bots/backend/lib/host-backup.ts` |
| `backend/lib/host-hold.ts` | Writes the `host-backup.<id>.lock` hold marks | unchanged | `rg -n "HOST_HOLD_NAME_PATTERN|startHostHold" .skilled/skills/system-skilled-bots/backend/lib/host-hold.ts` |
| `backend/lib/host-deploy.ts` | Lists and reinstalls drifted bots after a pull | not a consumer | `rg -n "redeploy|listDriftedBots" .skilled/skills/system-skilled-bots/backend/lib/host-deploy.ts` |
| `backend/lib/serve.ts` | Writes `updatedAt` and serves `bots host serve --check` | unchanged | `rg -n "updatedAt: new Date|DEFAULT_STALE_STATE_MS" .skilled/skills/system-skilled-bots/backend/lib/serve.ts` |
| `docker/compose.yaml` | Runs the health check, sets the 180 second start period and uses `restart: unless-stopped` at line 64 | unchanged | `rg -n "restart: unless-stopped|host serve --check|start_period" .skilled/skills/system-skilled-bots/docker/compose.yaml` |
| `USER-GUIDE.md`, `INSTALL-GUIDE.md`, `docker/README.md` | Describe host status, backup and the manual update | update | `rg -n "self-undoing|server-update|host-update-report" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/docker/README.md` |
| `feature-catalog/`, `manual-testing-playbook/`, `changelog/` | Describe the current feature inventory, scenarios and releases | update | `rg -l "self-undoing|self undoing" .skilled/skills/system-skilled-bots/feature-catalog .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` |

Required inventories:
- Same-class producers: `rg -n "host-backup\\.|host-update|backupExcludedRelativePath" .skilled/skills/system-skilled-bots/backend`.
- Consumers of changed symbols: `rg -n "backupExcludedRelativePath|firstBotDataPath|before-upgrade|host hold" .skilled/skills/system-skilled-bots/backend .skilled/skills/system-skilled-bots/docker`.
- Matrix axes: pending update present or absent, each of the three proofs present or absent, absent container, each pause present or absent including the `exited` container, the 24 hour pause cap, plain volume and vault form, macOS and Linux test host.
- Algorithm invariant: the rollback never writes inside an identity folder or a state data file and never puts state data back by itself. It only edits the update record and report beside `host.json`, retags one image and checks out the old commits. Every path taken from a state file stays under the state root, and the script refuses a record path outside it. The report names the way by hand to restore a pre-update state copy.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the host verbs, health check, heartbeat and hold marks. Implementation adds the script, the state names and the restore exclusion. Verification runs the new tests on macOS and Linux and checks the docs.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Typed yes, pending record, three proofs, absent container, pauses including the exited container, 24 hour pause cap, rollback report, corrupt record | Vitest with stand-in commands in a temp root |
| Integration | Plain and vault path resolution, systemd unit text, boot resume, backup and restore markers, exited and restarting container state, total pause time | Vitest script tests on macOS and Linux |
| Manual | Operator runs `server-update apply` on a throwaway host and reads the report | Manual testing playbook scenario |

Commands and output:
- `npx vitest run .skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` exits 0 with all cases passing on macOS and Linux.
- `bash -n .skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` exits 0.
- `rg -n "self-undoing update" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/docker/README.md` prints one line in each file.
- `rg -l "self-undoing|self undoing" .skilled/skills/system-skilled-bots/changelog` prints at least one path.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Docker and `docker compose` on the server | External | Green | The timer cannot inspect or restore the version. |
| `git` on the server | External | Green | The old checkout commits cannot be restored. |
| systemd on the server host | External | Green | The timer cannot survive an ssh exit or a host restart. |
| Node and npm for tests | Internal | Green | The new tests cannot run. |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The new script changes a host outside the named state root, writes a false rollback report or fails its own tests.
- **Procedure**: Revert the commit that added the script and docs. On a server that installed the timer, run `systemctl disable --now bots-update-check.timer`, remove `/etc/systemd/system/bots-update-check.service` and `/etc/systemd/system/bots-update-check.timer`, and remove `host-update.lock`, `host-update-pause.lock` and `host-update-report.json` from the state root. The old version of the server itself stays restorable by the existing `skilled-bots:before-upgrade` tag and checkout procedure in `INSTALL-GUIDE.md` section 6.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Completion |
<!-- /ANCHOR:phase-deps -->
