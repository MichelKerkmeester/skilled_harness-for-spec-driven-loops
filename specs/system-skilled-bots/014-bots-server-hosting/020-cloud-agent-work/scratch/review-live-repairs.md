# Review of the uncommitted change

## P1 — pi-bolt update can downgrade and can leave pi-bolt broken

- Where: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:182-187` (update/install at `:163-181`), versus the downgrade guard the other tools get at `:64-72` and `:127`.
- What goes wrong: `updatePiBolt` trusts pi-bolt's own updater completely. It only rejects `run.status !== 0 || after === null`. Any readable version that differs from `before` is logged as "moved" and returned as success, however old it is. Input, proven by running the real `updateAll` against a fake pi-bolt (`.git/tmp/pibolt-proof.cjs`): pi-bolt 2.0.0 installed, `pi-bolt update --self` exits 0 after installing 1.0.0 → log `pi-bolt moved from 2.0.0 to 1.0.0`, exit code 0. Second input, same run: the self-update exits 0 but replaces the command with content that prints no version → the log says "was not updated", yet the garbage file stays live at `~/.local/bin/pi-bolt`; the old working command was replaced in place with no backup, so pi-bolt is broken afterwards. The fresh-install path has the same hole: nothing compares the installed result with the release whose `install.sh` was fetched.
- Smallest repair: copy the existing command to a backup before running the installer/updater. Afterwards require `after === before || isNewer(after, before)` (fresh install: `after === release.version`); on any other outcome restore the backup (fresh install: remove the command) and throw. `isNewer` already exists at `:64-72`.

## P1 — a start from a held commit still waits on, and can fail in, another upload's final fsck

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:1307-1316` (project lock held across `git fsck`, allowed up to `CHECKOUT_TIMEOUT_MS` = 600 s at `:44` and `:1310`), against the 120 s project-lock wait at `:58` used by verbStart's shallow/ref surgery at `:1419-1422`.
- What goes wrong: the pack's final critical section does `addToShallowLocked`, `update-ref`, then a whole-repository `fsck --connectivity-only` while holding the project lock. A start from an already-held commit takes no upload lock (as required), but it does need this same project lock for `:1419-1422`. Input: a bare repository whose packs have accumulated (automatic cleanup is off, `:1196`) until one fsck takes longer than 120 s, while a second job is started from a held commit during that final phase → the start waits the full 120 s and then fails with "the shallow file stayed locked", although its commit is held and no upload is in progress any more. Shorter fsck runs still make the start wait for the upload's tail.
- Smallest repair: shrink the pack's critical section to the shallow line and the ref only; release the lock, run fsck outside it, and re-take the lock only to delete the ref and shallow line when fsck fails (that cleanup code already exists at `:1312-1313`).

## P2 — a failed producer can still read as success in `spawnStreaming`

- Where: `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts:390-402` (child-close snapshot), `:424-430` (producer outcome recorded only on `error`/`close`), `:369-378` (`done` kills the producer after the snapshot).
- What goes wrong: the success decision reads `producerStatus` at child-close time. A producer that exits nonzero but whose `close` event has not been processed yet still has status `null` there, so `code === 0` is returned unchanged. `done` then SIGKILLs the producer, and its later close event cannot change the settled result. Input: the early-answer pack path (server answers 0 without reading the pack, requirement 1) coinciding with the local `git pack-objects` producer exiting nonzero in the same event-loop batch as the ssh child's close → transport result status 0 despite the failed producer. Server-side pack validation limits the damage for `pack` today, but the transport result itself misreports the failure.
- Smallest repair: record the producer outcome on its `exit` event as well; in the child-close path, if the producer has not exited yet, kill it and await that exit, counting a nonzero exit that happened before the kill as a failure and only the kill-after-success case as ended-by-us.

## P2 — TERM to start-agents.sh leaves the updater's running work orphaned

- Where: `.skilled/skills/system-skilled-bots/docker/start-agents.sh:199-200` (updater launched plainly in the shell's process group) and `:93-96` (`terminate` kills only the node pid).
- What goes wrong: the updater spends its life in `spawnSync` children (version probes `:58`, tar `:139`, pi-bolt installer/update `:171-181` of `update-agent-tools.cjs`). TERM kills the node process, but those children keep running with nobody waiting for them. Proven under `/bin/dash` with the real script (`.git/tmp/st3/updater.cjs` stands in for a `spawnSync('sleep')` child): after TERM the script exits 0, the node pid is dead, and its child is still alive. In the container, teardown by tini eventually kills the orphan too, but the script's own TERM contract — and any run outside container teardown — leaves e.g. a pi-bolt installer writing after shutdown was requested.
- Smallest repair: launch the updater in its own process group exactly like the claude child at `:210-215` (the python3 `setpgrp` trick), and in `terminate` signal `-"$tools_pid"` with the plain pid as fallback, then wait as now.

## P2 — an installed tool whose version cannot be read is treated as not installed, and gets downgraded

- Where: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:57-65` (`versionOf` returns `null` for every failure: nonzero exit, timeout kill, or no semver in the output) with `:65` (`isNewer(candidate, null)` is always true) and `:125-127`.
- What goes wrong: "not installed" and "installed but currently unreadable" are indistinguishable. Input, proven with the real `updateAll` (`.git/tmp/null-current-proof.cjs`): codex 3.0.0 installed in the home volume whose `--version` exits 1, latest release 2.0.0 → log `codex moved from none to 2.0.0`, exit code 0, and the 3.0.0 folder removed by the cleanup at `:153`. A tool whose `--version` hangs past the 120 s timeout at `:58` reaches the same path. This bypasses the never-downgrade rule the readable-version path enforces.
- Smallest repair: make `versionOf` distinguish spawn `ENOENT` (command truly absent → `null`, install allowed) from found-but-failed (nonzero status, timeout, or no semver → throw, keeping the old tool). `spawnSync` already carries that distinction in `run.error.code`.

## P2 — two holes in the "never removes a release that runs" protection

- Where: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:145-148` (unconditional `rmSync` of the target version folder) and `:99-105` with `:116-121` (`isInUse` feeds `removeOldReleases`).
- What goes wrong: (a) Line 147 deletes `root/<release.version>` before the rename with no in-use or link-target check at all. It is reachable while that folder runs when the current probe fails (see the `versionOf` finding above): folder 2.0.0 running a session, `--version` failing, latest release 2.0.0 → the running folder is deleted and replaced underneath the session, then the link is repointed at the same path. (b) `isInUse` only matches `/proc/<pid>/exe`. A release whose entry point runs under an interpreter (shell/node script, or a launcher that does not `exec`) has its exe outside the folder and the script path only in its cmdline, so `removeOldReleases` deletes its folder while it runs; the process keeps an unlinked inode and fails on its next lazy file/module read.
- Smallest repair: at line 147, reuse the existing folder when the link resolves into it (or `isInUse` reports it) and its binary already answers `release.version` — just `pointLink` to it instead of replacing it. Extend `isInUse` to also match a cmdline containing the folder path (the pattern already used in `cloud-server.cjs` `appProcessRunning`), comparing against the realpath of the folder.

## P2 — a cleanup failure after the link has moved is reported as a failed update, and the cleanup is then never retried

- Where: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:149-154` (`pointLink` succeeds, then `removeOldReleases` runs outside the try) with the catch at `:201-207`.
- What goes wrong: any throw from `removeOldReleases` (e.g. `rmSync`/`readdirSync` failing on an old folder with a read-only subdirectory) propagates after the tool has already been upgraded and linked. `updateAll` logs "<tool> was not updated" and returns exit 1, so start-agents retries after one hour; on that retry the tool's version now equals the latest, so `updateTool` returns early at `:127` and never calls the cleanup again — old release folders leak until the next version update.
- Smallest repair: wrap the `removeOldReleases` call at `:153` in its own try/catch inside `updateTool`, note the cleanup failure in the returned string, and do not throw after a successful link move.

## P2 — "starting" is reported for any living job-lock holder, including a removal

- Where: `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs:796-810` (`jobLockIsHeld`/`withStartState` count any holder), with the shared lock taken by tell/stop/remove at `:813-818` and held for the whole removal at `:2061`.
- What goes wrong: the lock folder names only pid/start-time/random, not the verb. Input: a start that was cut (record phase `starting`, start process dead), then the operator runs `bots cloud remove <job>`; for the duration of the removal (stop-proof polling plus the fingerprint scan) `list` and `show` read phase `starting` plus a living holder, so they report `starting`, suppress the reason, and suppress all git reads of the copy (`jobData` at `:1536`, commits at `:1663`) — for a job whose start is dead and which is in fact being removed.
- Smallest repair: label job-lock holders with their purpose (thread a label through `acquireLock`'s holder name from `verbStart` versus the `withJobLock` callers) and let `jobLockIsHeld` count only start holders for `withStartState`.

OPEN: 0 P0, 2 P1, 6 P2


---

Answer of the lead, 2026-12-29. Both P1 are repaired: a failed Pi-Bolt update puts the build before it back, with a case,
and a start now waits eleven minutes for the project lock, longer than the longest check. The six P2 stay as they are:
the server checks each package itself, a stopped container ends every process, a tool that cannot name its version is
installed again on purpose, and the three native programs run from their own folder.

OPEN: 0 P0, 0 P1, 6 P2 accepted
