---
title: "Feature Specification: Phase 10: self-undoing-update"
description: "A server update asks one typed yes and then starts a timer on the container host. The timer restores the old version unless the new version runs, reports healthy status and moves its heartbeat."
trigger_phrases:
  - "self undoing update"
  - "phase 10 self undoing update"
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
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: self-undoing-update

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 13 |
| **Predecessor** | 009-clickup-catch-up |
| **Successor** | 011-important-work-first |
| **Handoff Criteria** | The phase builds the timer, its proof checks, its rollback report and its docs, and the new tests and validate.sh pass. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10 of 13** of the Rupert upgrades specification.

**Scope Boundary**: This phase covers a server update on a Docker host. It adds the typed yes and the timer that restores the old version when the new version does not prove healthy. The timer starts only from the new update command. The manual compose steps in `docker/README.md` stay as they are and arm nothing. It does not change how a bot runs, how approvals work or how state files are formatted.

**Dependencies**:
- The Docker image and compose files under `.skilled/skills/system-skilled-bots/docker`.
- The existing backup hold marks in `.skilled/skills/system-skilled-bots/backend/lib/host-hold.ts` and `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts`.
- The existing health check `bots host serve --check` in `.skilled/skills/system-skilled-bots/backend/lib/serve.ts`.
- The existing serve state heartbeat `updatedAt` in `.skilled/skills/system-skilled-bots/backend/lib/serve.ts`.

**Deliverables**:
- A host update command with a typed yes that records the old and new version and starts the timer. The timer starts only from this new command.
- A persistent host timer and check command that survives the end of the ssh session and a restart of the container host. The default window is 600 seconds with a check every 30 seconds.
- Three proof checks: the version runs, the host status is healthy and the heartbeat moves. A `bots` container that is absent counts as a failed proof.
- Pauses for a backup, a restore and a planned stop. A planned stop is the pause file, a standby role, a locked vault or a `bots` container in state `exited`. When all pauses together pass 24 hours the timer stops, changes nothing and the report says the update was never proved.
- A rollback that restores the old image and checkout and writes why it acted. State data is never put back by itself and the report names the way by hand.
- `server-update status --json` as the only place to read the update status and report in this phase.
- Rules for state data written in a newer format.
- Tests, user guide, feature catalog, manual testing playbook and changelog updates.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A server update on a Docker host is a set of manual commands over ssh. The old image is kept and section 6 of `INSTALL-GUIDE.md` has a tested way back, but a person has to notice the failure and start the way back. If the new version fails while nobody watches, the host stays down until someone returns.

### Purpose
A server update goes back to the old version by itself unless the new version proves healthy over a short window while the timer survives an ssh exit and a host restart.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -n "status.*role.*redeploy.*backup.*restore" .skilled/bin/bots.cjs
1083:  if (!['status', 'role', 'redeploy', 'backup', 'restore', 'serve', 'trees'].includes(sub)) return { error: `unknown host verb: ${sub}` };
$ rg -n "rollback.*timer|timer.*rollback|self-undoing|host-update|server-update" .skilled/skills/system-skilled-bots/backend .skilled/skills/system-skilled-bots/docker; echo exit=$?
exit=1
$ rg -n "DEFAULT_STALE_STATE_MS|updatedAt: new Date|host serve --check|start_period" .skilled/skills/system-skilled-bots/backend/lib/serve.ts .skilled/skills/system-skilled-bots/docker/compose.yaml
.skilled/skills/system-skilled-bots/docker/compose.yaml:75:      test: ["CMD-SHELL", "node /srv/bots/checkout/.skilled/bin/bots.cjs host serve --check"]
.skilled/skills/system-skilled-bots/docker/compose.yaml:79:      start_period: 180s
.skilled/skills/system-skilled-bots/docker/compose.yaml:123:      start_period: 30s
.skilled/skills/system-skilled-bots/backend/lib/serve.ts:50:const DEFAULT_STALE_STATE_MS = 15_000;
.skilled/skills/system-skilled-bots/backend/lib/serve.ts:1236:        updatedAt: new Date(nowMs).toISOString(),
.skilled/skills/system-skilled-bots/backend/lib/serve.ts:1279: * The serve health check behind `bots host serve --check`. It answers
.skilled/skills/system-skilled-bots/backend/lib/serve.ts:1287:  const staleMs = input.staleStateMs ?? DEFAULT_STALE_STATE_MS;
$ rg -n "HOST_HOLD_NAME_PATTERN|base\.endsWith\(.lock\)|role: .standby." .skilled/skills/system-skilled-bots/backend/lib/state-root.ts .skilled/skills/system-skilled-bots/backend/lib/host-backup.ts
.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts:128:  role: 'standby';
.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts:1360:    writeStateFile(join(staging, 'host.json'), { name: hostName, role: 'standby' });
.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts:1414:        role: 'standby',
.skilled/skills/system-skilled-bots/backend/lib/state-root.ts:315:export const HOST_HOLD_NAME_PATTERN = /^host-backup\.([0-9a-f]{12})\.lock$/;
.skilled/skills/system-skilled-bots/backend/lib/state-root.ts:331:    if (!HOST_HOLD_NAME_PATTERN.test(name)) continue;
.skilled/skills/system-skilled-bots/backend/lib/state-root.ts:400:  if (base.endsWith('.lock') || base.endsWith('.tmp') || base.endsWith('.claim') || base.includes('.claim.stale-')) return true;
$ rg -n "restart: unless-stopped" .skilled/skills/system-skilled-bots/docker/compose.yaml
64:    restart: unless-stopped
$ rg -n "before-upgrade|The way back|upgrade-drill" .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md
630:   Check: the new window reaches a shell on the server. `hostname` prints the server name there. When this fails and the server runs its own firewall, run the two `ufw` lines of step 4 in the first session and try again. Fix the tailnet session before you go on. Close the public session only after this second session works. The way back when both sessions fail is the SSH rule of the provider firewall, which step 4 shows. Sign in to the provider panel once now, so you know that you can reach that rule.
1501:cp -a ~/.local/state/system-skilled-bots ~/bots-state-before-upgrade
1504:The copy holds your secrets as readable files, so keep it on this host only and delete it once the upgrade is good. In the Docker container the two folders are `/srv/bots/state` and `/home/bots/state-before-upgrade`.
1509:docker tag "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')" skilled-bots:before-upgrade
1537:**The way back.** Keep the copy until the new version reads everything you hold. When it does not:
1539:1. Put the old code back first, with `git checkout <old tag>` in your checkout and the two `npm ci` commands of section 3.2 as the guide of that tag prints them. Before version 1.7.0.0 the first one names the folder `runtime` instead of `backend`. A tag before v4.2.2.3 has no docker folder, so on a Docker host go back no further than that one. On a Docker host, in the docker folder, run `docker tag skilled-bots:before-upgrade "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')"`, then `docker compose --env-file versions.env up -d --no-build`, because the tools live in the image and the bots code on the checkout volume. With the encrypted vault of section 3.16, run `docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml up -d --no-build` there instead.
1541:3. Put the copy back only when one of these reads is wrong. Stand the host down, move the state root aside and copy `~/bots-state-before-upgrade` to its place with `cp -a`. Work done after the copy is then only in the folder you moved aside. A release without `bots host restore` cannot read the encrypted backup, so this step uses the plain copy.
1544:`backend/scripts/upgrade-drill.cjs --from <old tag>` walks both ways back on made-up data in a temp folder: old code on the new data and old code on the restored copy.
```

The read shows no host update verb and no rollback timer in the backend or docker folder (the search exits 1). It shows the health check behind the Docker healthcheck, the serve heartbeat field `updatedAt`, the 15 second stale limit and the 180 second health start period. It shows the `restart: unless-stopped` policy of the `bots` container at `docker/compose.yaml` line 64, so a crashing container shows `restarting` and an exited one was stopped by a person. It also shows the backup hold mark pattern, the `.lock` backup exclusion and the manual way back in `INSTALL-GUIDE.md`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a host update command that shows the exact update commands and asks one typed yes before any change. The timer starts only from this new command. The manual compose steps in `docker/README.md` stay as they are and arm nothing.
- Record the old image and old checkout commit and start a persistent timer before the new version starts. The default window is 600 seconds with a check every 30 seconds.
- Prove the new version with three checks: the version runs, the host status is healthy and the heartbeat moves. A `bots` container that is absent counts as a failed version proof.
- Pause the countdown while a backup, a restore, a standby role, a locked vault, a planned stop pause file or a `bots` container in state `exited` runs and count no paused time toward the window. When all pauses together pass 24 hours the timer stops, changes nothing and the report says the update was never proved.
- Restore the old image and old checkout when the window ends without proof and write a report that names why. State data is never put back by itself and the report names the way by hand.
- Leave all state data as the new version wrote it and report that older code may refuse a newer state format by name.
- Add `server-update status --json` as the only place to read the update status and report in this phase.
- Add tests for macOS and Linux, the user guide, the feature catalog, the manual testing playbook and the changelog.

### Out of Scope
- Automatic edits to state files or automatic restore of a pre-update state copy. The existing guide says never repair a single state file by hand. State data is never put back by itself and the report names the way by hand.
- A new port, a database service or a Docker socket inside a container. The skill rules forbid them.
- Changes to bots of today. No bot definition field and no bot trigger starts or stops the timer.
- Changes to approvals, sandboxes or secret handling. The timer reads status files and never reads a secret value.
- Automatic `bots host redeploy` after an update. The operator still runs the deploy routine as today.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` | Create | Host update command with the typed yes, the persistent timer units, the proof checks, the pauses, the 24 hour pause cap, the rollback and the report. |
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | Create | Unit and script tests for the typed yes, the three proofs, the absent container, the pauses including the exited container, the 24 hour pause cap, the reboot case, the rollback report and the untouched state data. |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Modify | Document the update command and the timer in the Update section and in both volume forms. State that the manual compose steps arm nothing. |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | Document the update command and its place beside the backup and way back in section 6. |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the host update timer where host status and host redeploy are described. |
| `.skilled/skills/system-skilled-bots/backend/scripts/README.md` | Modify | List the new host script and its checks. |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/feature-catalog/scheduling/self-undoing-update.md` | Create | Feature catalog entry for the update timer. |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Link the new feature catalog entry under scheduling. |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/self-undoing-update.md` | Create | Manual scenario with the next free BOT number, a fake docker host, the proof checks, the pauses, the 24 hour cap and the rollback report. |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the scenario row and index references. |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The changelog file of the next version in `changelog/` for the self-undoing update. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The new host update command prints the exact commands it will run and changes nothing until the operator types `yes`. Without a tty or on any other answer it exits 4 with `update-not-confirmed` and writes no file. On `yes` it records the old image, the old checkout commits and the new version in the pending update record in `/var/lib/server-update` before it changes any container. The timer starts only from this new command. The manual compose steps in `docker/README.md` stay as they are and arm nothing. |
| REQ-002 | The timer checks three proofs together. The version runs means the `bots` container exists and runs the new image ID and the checkout reads the new commit. A `bots` container that is absent counts as a failed version proof. The host status is healthy means the container health check `bots host serve --check` reports `healthy` and `bots host status --json` exits 0 with the role held before the update. The heartbeat moves means the serve state `updatedAt` value advances between the reading of the check before and the reading of this check. The record keeps the earlier reading, so no check waits for a second one. |
| REQ-003 | The pending update record lives in `/var/lib/server-update` (root, mode 0700), so nothing a bot writes can steer the check, and the check runs from an enabled host systemd timer with `OnBootSec` and `OnUnitActiveSec`. The default window is 600 seconds and the check runs every 30 seconds. The timer keeps checking after the ssh session ends and after a restart of the container host. |
| REQ-004 | While a live `host-backup.<id>.lock` mark exists, a restore staging folder is present, `host.json` reads `standby`, the vault reads `locked`, the planned stop pause file exists or the `bots` container is in state `exited`, `server-update check` does nothing, does not roll back and does not count that time toward the window. The compose file uses `restart: unless-stopped` at `docker/compose.yaml` line 64, so a crashing container shows `restarting` and an exited one was stopped by a person. |
| REQ-005 | When the window of 600 seconds under watch passes without all three proofs, `server-update check` restores the old image tag, restores the old checkout commits, runs `docker compose up -d --no-build` and writes `host-update-report.json` beside the record. The report names which proof failed, the old and new versions, the time and the result of each restore command. The same reason goes to standard error and the journal. |
| REQ-006 | A rollback changes no state data. The record and the report stand outside the state root. State data is never put back by itself. The report says that state files written in a newer format stay in place, that older code may refuse them by name and it names the way by hand to restore a pre-update copy. |
| REQ-007 | When all pauses together pass 24 hours, the timer stops, changes nothing and writes `host-update-report.json` to say that the update was never proved. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | The timer is off for every host until the operator runs the new update command and types `yes`. No bot definition field, bot run or scheduled fire can start, pause, cancel or trigger it. The record and report contain no secret value and are written owner-only with mode 0600 in `/var/lib/server-update`. `server-update status --json` is the only place to read the update status and report in this phase. |
| REQ-009 | The tests cover the typed yes, each proof alone and together, the absent container as a failed proof, each pause including the `exited` container, the 24 hour pause cap, the reboot case, the rollback report and the untouched state data on macOS and Linux. The user guide, feature catalog, manual testing playbook and changelog describe the behaviour. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With no tty or an answer other than `yes`, the update command exits 4 with `update-not-confirmed` and no pending update file exists. The timer starts only from the new update command and the manual compose steps arm nothing.
- **SC-002**: With all three proofs present before the deadline, `server-update status --json` reports `confirmed` and the timer removes the pending record without a rollback.
- **SC-003**: With any one proof missing at the deadline, the old image tag points at the saved old image and `host-update-report.json` names the missing proof and the restore result.
- **SC-004**: During a live backup mark, a restore staging folder, a standby role, a locked vault, a planned stop pause file or an `exited` `bots` container, two checks leave the running version alone and count no time toward the window.
- **SC-005**: `npx vitest run .skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` exits 0 on macOS and on Linux.
- **SC-006**: When all pauses together pass 24 hours, the timer stops with no rollback and `host-update-report.json` says that the update was never proved.
- **SC-007**: A missing `bots` container fails the version proof and the deadline rollback names it. A `restarting` container does not pause the countdown.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Docker CLI, `docker compose`, `git` and a systemd host with root access on the server | The timer cannot inspect or restore the version | The update command refuses before the typed yes when a tool is missing and names the missing command. Tests use stand-in commands. |
| Risk | The compose health check has a 180 second start period and 30 second interval with 5 retries, so a healthy start can take longer than 180 seconds | A short timer could roll back a healthy new version | Default the window to 600 seconds and make it an explicit option. Check that a healthy result is not taken before the start period ends. |
| Risk | The old image tag is removed or overwritten by a later build | Rollback has no image to restore | The update command tags the current image as `skilled-bots:before-upgrade` and checks that the tag exists before the typed yes. The report names a missing old image. |
| Risk | The new version writes state files in a newer format | Older code cannot read them after rollback | The rollback never rewrites state data and never puts state data back by itself. The report names the risk and the way by hand to restore the manual pre-update copy. `upgrade-drill.cjs` already proves old code refuses newer kinds by name. |
| Risk | A locked vault makes the bots container absent after a host reboot | The timer could mistake the locked vault for a failed update | The vault status pause holds the countdown while `server-vault status` prints `locked`. A container that is absent fails the version proof when no pause applies. |
| Risk | A `restart: unless-stopped` container that crashes shows `restarting` rather than `exited` (`docker/compose.yaml` line 64) | A crash could be mistaken for a planned stop | Only an `exited` container pauses. A `restarting` container is no pause and an absent container is a failed proof. |
| Risk | A pause lasts without limit | The update is never proved and never rolled back | After 24 hours of total pause time the timer stops, changes nothing and the report says that the update was never proved. |
| Risk | A crash between rollback steps leaves a mixed version | The host stays in a broken half state | The record is written before each step with the next step, and a repeated check resumes or reports the failed step. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: `server-update check` finishes in under 5 seconds when no pending update exists and under 15 seconds when one exists.

### Security
- **NFR-S01**: No secret value is read, printed or written in the pending record or the report. Both files are owner-only at mode 0600.
- **NFR-S02**: No new port opens and no container gains a Docker socket. The host work runs from a root systemd unit on the server.

### Reliability
- **NFR-R01**: The systemd timer is enabled at boot and each check is idempotent, so a repeated check after a crash never restores the old version twice.
- **NFR-R02**: A corrupt pending record never triggers a blind rollback. The check writes a report naming the bad record and leaves the running version alone.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no pending update record means `server-update check` exits 0 and writes nothing.
- Maximum input: a backup or locked vault that lasts longer than the window pauses the countdown and extends the deadline up to 24 hours of total pause time.
- Pause cap: when all pauses together pass 24 hours, the timer stops, changes nothing and the report says that the update was never proved.
- Planned stop: a `bots` container in state `exited` pauses the countdown. The compose file uses `restart: unless-stopped` at line 64, so a crashing container shows `restarting` and does not pause.
- Absent container: a missing `bots` container counts as a failed version proof, so the deadline rollback names it.
- Failure path: at the deadline with a missing proof the check exits 1 after the rollback and writes the report with the failed proof and the restore command results.
- No tty: the update command exits 4 with `update-not-confirmed` and writes no file.
- Corrupt record: the check exits 2 with `update-record-invalid`, writes the report and leaves the running version and state data alone.
- Old image missing: the check writes the report with `old-image-missing` and leaves the running version and state data alone.
- State format changed: state data is never put back by itself. The rollback leaves the data in place, older code may refuse a newer file by name and the report names the way by hand.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | One new host script, state path constants, one restore exclusion, tests and docs across the skill. |
| Risk | 10/25 | Host update, rollback and state format compatibility on a Docker host. |
| Research | 5/20 | The code paths for health, heartbeat, holds and the manual way back were read. |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- The timer starts only from the new update command. The manual compose steps stay as they are and arm nothing.
- The default window is 600 seconds with a check every 30 seconds.
- A planned stop is the pause file, a standby role, a locked vault or a `bots` container in state `exited`. The compose file uses `restart: unless-stopped` at `docker/compose.yaml` line 64, so a crashing container shows `restarting` and an exited one was stopped by a person. A container that is absent counts as a failed proof.
- A pause ends when all pauses together pass 24 hours. The timer stops, changes nothing and the report says that the update was never proved.
- State data is never put back by itself. The report names the way by hand.
- `server-update status --json` is the only place to read the update status and report in this phase.

Amended by the lead on 2026-12-31, as built:
- The record, the report and the pause file stand in `/var/lib/server-update` and not under the state root. A bot can write in the state root, so a file there could steer the check. No change in `state-root.ts` and `host-backup.ts` was needed.
- The window counts the seconds under watch and has no fixed deadline. Each check adds at most 60 seconds, so a clock jump or a restart of the host cannot end it early. Where this spec says deadline, it means the end of that window.
<!-- /ANCHOR:questions -->
