# Review of phase 022 by a second model, 2026-12-29 (muse-ember-1.1#max)

## Round one


Scope reviewed: `git diff` (7 files) plus untracked `docker/start-tool.sh`, against rules 1–6 in the dispatch. Docker, network and vitest were banned in this session; items depending on them are marked "read only".

## P1-1 — Documented rollback deletes the files of a running tool

- Severity: P1
- File:line: `.skilled/skills/system-skilled-bots/docker/README.md:139-142` (procedure), mechanism in `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:153-157` (release folder is the exe's home)
- Input: A new release breaks a bot (the stated reason for this rollback). The operator runs `stop tools` then `run --rm --entrypoint rm tools -rf /srv/bots-tools/.local` while a bot run (≤1 h) is executing the volume release. Nothing in the procedure stops the `bots` service or waits for runs.
- What goes wrong: `rm -rf /srv/bots-tools/.local` unlinks the release folder under the running process. The exec'd binary keeps its inode, but anything the tool loads later by exe-relative path fails ENOENT: Codex re-executes its bundled `codex-resources/bwrap` for sandbox commands, and a tool respawning itself via its resolved exe path (`/proc/self/exe`) finds `(deleted)` files. Later that same run loses its files, violating rule 2. New runs correctly fall back to the image; the running one is the casualty.
- Smallest repair: Stop `bots` before the `rm` (and start it again afterwards, `tools` still stopped): `docker compose --env-file versions.env stop bots` before line 141, `docker compose --env-file versions.env up -d bots` after it. A stopped/active-standby host with the run finished is the safe precondition. (Removing only `.local/bin/<tool>` links would also spare the running process, but stopping `bots` is clearer.)
- Proof: `.git/tmp/rollback-running.sh` → `.git/tmp/rollback-running.out`: fake tool resolves its real path, sleeps, reads a sibling resource — after `rm -rf .local` mid-run it prints `resource-MISSING exits 7`. Adapted temp prefixes; the deletion is the README command verbatim in shape.

## P1-2 — First-run step 9 promises the pinned versions; the tools service races it

- Severity: P1
- File:line: `.skilled/skills/system-skilled-bots/docker/README.md:61`, against `README.md:34-36` (`up -d` starts all services), `docker/compose.yaml:145-157` (tools looks at start), `docker/start-tool.sh:13-17` (volume release wins over image)
- Input: Follow steps 1–9 on a host where upstream has published any Claude Code/Codex/OpenCode release newer than `versions.env` (the normal state of a pinned file weeks after it was written). Step 5's `up -d` starts `tools`, whose first look downloads that release into the volume before step 9 prints versions.
- What goes wrong: `claude/codex/opencode --version` print the volume's newest version, not "the version its row holds in `versions.env`" as line 61 states; before the download lands they print the pinned one — the result depends on a race the text does not mention. An operator checking a fresh install sees a mismatch the guide calls impossible. The guide itself says the true thing later at `README.md:314` ("may be newer"), so the two statements contradict.
- Smallest repair: Change line 61 to match line 314: only Pi and Vibe must print their `versions.env` row; Claude Code, Codex and OpenCode may print a newer daily release.
- Proof: `.git/tmp/starter-signals.out` (newer volume tool answers under `/usr/local/bin`-equivalent starter path, image tool does not) + `.git/tmp/static-checks.out` (README:61 text). Timing of the `tools` download at `up -d` is read only (docker banned).

## P2-1 — Two updaters delete each other's staging and the just-linked folder

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:121-128` (`.new-` bypass), `:153-157` (same-version reinstall `rmSync(folder)` → rename → link); trigger: `README.md:150` (manual `exec agents node …`) overlapping `docker/start-agents.sh:188-201` (background updater, no lock)
- Input: The documented manual look in `agents` runs while the background updater is mid-download (e.g. operator runs the README command shortly after an `agents` start or a failed hourly retry). Both processes update the same home/volume with no lock. The same overlap is possible against the `tools` loop via `exec tools`.
- What goes wrong: (a) The updater that finishes first calls `removeOldReleases`, which deletes every `.new-*` entry unconditionally (line 126) — including the other updater's active staging folder — so the other fails unpacking/version-checking and reports a spurious failure. (b) Both target the same new version; whichever `rmSync(folder)` (line 155) runs after the other's rename+`pointLink` deletes the just-linked release and leaves the bin link dangling until its own rename lands; in that gap the starter falls back to the image version and a running same-version session's files are unlinked/replaced mid-run.
- Smallest repair: One lock per tool root for the whole `updateTool` (e.g. `fs.openSync(path.join(root, '.update-lock'), 'wx')` before download, removed in `finally`; a second updater for that tool logs "already updating" and moves on, others still run). With the lock, the `.new-` sweep and same-version reinstall are single-threaded.
- Proof: `.git/tmp/retention-and-races.cjs` → `.git/tmp/retention-and-races.out`, cases D (other updater's `.new-OTHER` staging deleted by real extracted `removeOldReleases`) and E2 (link target missing between `rmSync(folder)` and rename).

## P2-2 — Stopping/restarting `tools` SIGKILLs the updater mid-update; one kill window defeats the two-day restamp

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/compose.yaml:145-157` (loop `sh`, no trap, no `stop_grace_period` — default 10 s, cf. `README.md:301` claiming 30 s), `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:155-160` (link moved line 157, predecessor restamped only at line 160), `:121-128` (cleanup by folder mtime)
- Input: `docker compose restart tools` (the README's own "look at once", `README.md:149`) or any stop/host reboot while an update is downloading/unpacking — the common case, since downloads outlast 10 s. Also a kill between lines 157 and 160.
- What goes wrong: tini forwards TERM only to the loop `sh`; the `sh` has no trap forwarding it to `node`, so the container dies first and the updater is SIGKILLed (namespace teardown) wherever it is. The working release survives the common windows (staging is beside the release and the link rename is atomic — held, below), but: staging `.new-*`/partial archives are left until the next *successful transition* of that tool (if the link already moved, possibly days), and a kill after `pointLink` (157) but before the predecessor restamp (160) leaves that predecessor with its archive/extraction mtime. The next version transition then deletes it by mtime (line 126) although it was replaced <2 days ago by wall clock. Literal two-day stay (rule 2) broken; a running bot is only exposed if that next transition lands within its ≤1 h run (hourly retry + a fresh upstream release) — in `agents`, long sessions are shielded by `isInUse` in the same container.
- Smallest repair: (1) Restamp the predecessor *before* `pointLink` (move lines 159–160 above 157): a kill in the window then keeps the predecessor the full two days and merely redoes the new install next run. (2) Forward TERM in the loop shell to the child (trap + `kill`/`wait` around the `node` call) and set `stop_grace_period: 30s` on `tools` so README:301 becomes true; alternatively sweep stale `.new-*` at `updateTool` start (safe once P2-1's lock exists, or only entries older than one update's maximum duration).
- Proof: `.git/tmp/tools-loop-signal.sh` → `.git/tmp/tools-loop-signal.out` (`node received TERM: NO`, node still running after TERM to the loop sh; namespace SIGKILL itself is read only, docker banned). `.git/tmp/retention-and-races.out` cases A vs B (archive-mtime victim deleted, restamped victim kept) + `.git/tmp/static-checks.out` (line order 157 → 160, no `stop_grace_period` under `tools:`).

## P2-3 — A forward clock jump deletes releases replaced less than two days ago

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:126` (`Date.now() - fs.statSync(folder).mtimeMs < KEEP_REPLACED_MS`), `:36-38`
- Input: Host clock steps forward (manual date correction, VM snapshot restore/resume with wrong clock) by more than the remaining margin — e.g. +3 days while a release now twice-replaced was replaced 1 h ago in real time and a bot that started it is still running. The next successful transition in `tools` cannot see `bots` processes (`isInUse`, `:104-110`, reads only its own `/proc`), so the wall-clock age is the only guard for cross-container runs.
- What goes wrong: `Date.now() - mtime` exceeds two days although the real age is minutes-to-hours; `removeOldReleases` deletes the folder under the running bot. The keep-list (newest + immediate predecessor, `:164`) still protects the last two, so the victim is the older replaced release. A backward jump is safe (negative age keeps everything; only disk grows).
- Smallest repair: Persist a high-water cleanup time in the tool root (written at each `removeOldReleases`): also keep any folder whose mtime is after the previous cleanup's stored time, regardless of jumped wall age. That bounds deletion to folders already replaced before the previous look (>1 look interval ≈ >1 h, beyond any bot run).
- Proof: `.git/tmp/retention-and-races.out` case C (+3 d jump deletes the 1 h-old folder) and C2 (−30 d keeps). Real code text extracted from the file; `Date.now` patched in-process.

## P2-4 — Vault-form text promises a read-only root and no Docker log; `tools` has neither

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/README.md:224` and `:267`, against `docker/compose.vault.yaml` (no `tools` service block), `docker/compose.yaml:128-164` (`tools` logging `json-file`, root not read-only)
- Input: Any vault-form deployment following `README.md:208-229`.
- What goes wrong: The vault paragraph states for this form that "The root filesystem stays read only" and "Docker writes no log file in this form" — true for `bots`/`agents` (vault override sets `read_only` and `logging: none` for them) but false for `tools`, which keeps a writable root layer and a `json-file` log on the open disk. Likewise `down -v` is said to delete no data in vault form, but the `tools` named volume (outside the vault by design, `README.md:300`) is removed by it (only public programs; re-downloaded on next start). No bot login or bot data is in `tools`, so this is a truth-of-the-guide defect (rule 6), not a data leak.
- Smallest repair: Scope the two sentences to `bots` and `agents` and name the `tools` exception next to `README.md:300` (text-only; optionally also add a `tools` block to `compose.vault.yaml` with `read_only: true` and `logging: driver: none` if the stronger property is wanted — its staging lives in the volume, but that variant is unproven here).
- Proof: read only (docker banned): `.git/tmp/static-checks.out` — no `tools` service in `compose.vault.yaml`, `tools` logging at `compose.yaml:160-161`, `read_only` only under the vault `bots`/`agents` blocks.

## Tried and held

- Signals/exit codes/args through the starter (`start-tool.sh:14-17`): `exec` replaces the shell (same PID). `.git/tmp/starter-signals.out`: space-containing arg preserved, exit 42 passed through, TERM trapped by the tool exits 43 with marker. Held.
- Empty volume and dangling volume link: starter `[ -x "$newer" ]` follows the link; empty or pointing at a missing folder → image fallback (`starter-signals.out`, cases 3–4). The updater also repairs a dangling link (versionOf falls through PATH to the image version, then reinstalls and repoints; `update-agent-tools.cjs:133,150-157`). Held.
- First start of an empty `tools` volume: `Dockerfile:45-46` creates `/srv/bots-tools` and chowns it to `bots` (10001) in the same layer; nothing later in the build writes that path (final chown at `:234` omits it harmlessly), so Docker copy-up gives the volume a bots-owned mountpoint whichever service (`bots` ro or `tools` rw) mounts it first. Read only (docker banned).
- Pre-existing schedules (rule 4): pins resolve through `commandPath` to `/usr/local/bin/<tool>` (`backend/lib/installer.ts:2235-2240`); the starter copies keep that exact path/name (`Dockerfile:222-224`), `scheduledRunEnv` puts its folder first (`installer.ts:2251-2266`), and `SERVE_JOB_PATH` includes it (`backend/lib/serve.ts:464`). No library file needed a new path. Held by reading.
- Bots cannot write the volume (rule 1): `compose.yaml:55` mounts `tools:/srv/bots-tools:ro` in both forms (asserted in `backend/tests/docker-agents.vitest.ts:649-663`; read only, docker banned); `tools` service has `cap_drop: ALL`, no ports, only `tools-net`, same seccomp/AppArmor/no-new-privileges as the others (`compose.yaml:128-164`).
- Tool self-location/restart: starter exec sets argv0 to the absolute volume/image-tools symlink path (`.git/tmp/starter-signals.out` first line), basename intact, so a tool resolving its own path (symlink-resolved exe, e.g. Codex's sibling `codex-resources`) lands in the release folder whose tar layout the rename preserves (`update-agent-tools.cjs:156-157`, `Dockerfile:72,90,108`). Tools cannot have relied on the unresolved argv0 directory: before this change it was `/usr/local/bin`, which never held their resources. Linux `/proc/self/exe` behaviour itself is read only here (Darwin host, docker banned).
- One tool failing never stops the others and never removes the working release: checksum + version check before any link move (`update-agent-tools.cjs:144-152`), per-job catch continues (`:224-232`); unknown names exit 2 before any work (`:217-222`), and the compose loop names all exist (`static-checks.out`).
- Kill during download/unpack (single updater): staging sits beside the release (`:141`), the live link is untouched until the atomic rename in `pointLink` (`:112-118`); the next successful transition sweeps `.new-*` staging. Held apart from P2-1/P2-2 leftovers.
- `agents` unchanged apart from retention (rule 5): its PATH still leads with the home bin (`compose.yaml:88`), Pi-Bolt logic untouched (`update-agent-tools.cjs:169-205`), and absolute `/usr/local/bin/<tool>` in `agents` falls through the starter to the image binary exactly as the old symlink did (its `/srv/bots-tools` is the empty image dir). Two-day keeping only retains more; same-container sessions remain covered by `isInUse`. Held by reading.
- Backward clock jump: negative ages keep folders (`.git/tmp/retention-and-races.out` C2). Safe direction.
- `check-image.sh` new block (`:446-461`): fake volume tool answers through the starter with a space-containing argument, bots-side write attempt refused, volume emptied → pinned version again. Read only (docker banned); note it never starts the `tools` service itself, so the loop entrypoint is covered only statically (names check above).

OPEN: 0 P0, 2 P1, 4 P2

## What the lead did with round one

- P1-1, the way back deleted the files of a running tool: repaired, it removes the links only.
- P1-2, step 9 promised the pinned versions: repaired in the guide.
- P2-1, two updaters at the same time: repaired without a lock. A staging folder stays for an hour, and a release that already answers is never replaced.
- P2-2, a cut between the link and the time of the old release: repaired, the time is set first. A cut download may stay on disk until the next move, accepted.
- P2-3, a host clock that jumps forward by days: accepted. It needs a third release within the hour of a running bot as well.
- P2-4, the vault text spoke for all containers: repaired in the guide.

A new case covers the staging folder and the release that stays. The seven cases of the updater pass.

## Round two, on the repairs


Scope: only the repairs listed in the dispatch, against `git diff` (3 files). Docker, network (beyond loopback fake upstream in scripts), and vitest were banned; items depending on them are marked "read only".

## P2-1 residual — Two concurrent updaters can still move the link backward, or delete the just-linked folder

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:135-137` (current/latest read once at start), `:157-165` (folder check → `rmSync`/`renameSync` → restamp → `pointLink`, with no re-check of the link); overlap triggers at `docker/start-agents.sh:199-200` (background updater) + `docker/README.md:150` (documented manual `exec agents`), `docker/compose.yaml:153` (tools loop) + manual `exec tools`
- Input (a): U-old and U-new update codex at the same time. U-old fetches latest v2.0.0 and is still downloading when upstream publishes v3.0.0; U-new fetches v3.0.0, installs and links it; U-old then finishes last.
- Input (b): same-version overlap. U2's `versionOf(folder/binary)` on the still-missing folder returns null (decide to replace); before U2's `rmSync(folder)`, U1 renames its folder into place and links it; U2's stale `rmSync` then runs.
- What goes wrong: (a) U-old installs v2.0.0 beside v3.0.0 and moves the link backward 3.0.0 → 2.0.0. New starts run the older release until the next look (tools loop sleeps a day after a success, `compose.yaml:154`); the v3.0.0 folder stays on disk, so no running process loses its files. (b) U2's `rmSync` deletes the folder U1 just linked; in the gap until U2's rename the bin link dangles and the starter falls back to the image version, and a just-started run loading sibling files by path hits ENOENT in the gap. Both need the documented overlap plus timing (a release landing between the two fetches; a millisecond decide→rm window), so P2, not P1. The hour staging keep does not cover either: neither updater's staging is old, and neither re-reads the link.
- Smallest repair: hold one per-tool lock (`<root>/.update-lock`, `wx`) from before the download until after `removeOldReleases` at `:169`; a second updater for that tool logs "already updating" and moves on. That closes (a), (b) and the stat race below with one mechanism.
- Proof: `.git/tmp/review22b-concurrent.cjs` → `.git/tmp/review22b-concurrent.out` (real updater module, loopback fake upstream): "after U-new: link->…/3.0.0/…", "after U-old finishes last: link->…/2.0.0/…", "RESULT: LINK MOVED BACKWARD 3.0.0 -> 2.0.0 while 3.0.0 folder remains". For (b): `.git/tmp/review22b-toctou.cjs` → `.git/tmp/review22b-toctou.out` (simulation inserting U1's rename+link into the `:157-160` decide→rm window): "after U2 stale rmSync(folder): link target exists=false".

## P2 — A same-version folder that answers `--version` but is incomplete is linked and never healed

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:157-160` (skip gate is only `versionOf(folder/binary) === release.version`); the verified copy at `:151-154` proves the binary only, never the folder tree
- Input: Folder `2.0.0` was cut during a previous `rmSync(folder)` in the mismatch branch (e.g. `restart tools`, README:149, landing mid-update), leaving `bin/codex` intact and answering 2.0.0 but a sibling resource (Codex's `codex-resources/bwrap` shape) gone. The link is absent (cut before `pointLink`, or removed by the rollback). The next updater re-downloads 2.0.0, finds the folder answering, skips the replacement, and links the incomplete folder. The script deletes the sibling to reproduce that cut shape.
- What goes wrong: Every run that loads the missing sibling by exe-relative path fails ENOENT until upstream publishes a newer version and the link moves off this folder. The freshly downloaded verified tree in staging is deleted unlinked in the `finally` (`:166-168`) instead of healing the folder. Needs a cut inside the `rmSync` window → P2.
- Smallest repair: before skipping, compare the folder tree with the unpacked tree (names and sizes); on any mismatch take the existing `rmSync`+`renameSync` branch. An intact folder still skips replacement, so P2-1's just-linked protection is unchanged.
- Proof: `.git/tmp/review22b-partial.cjs` → `.git/tmp/review22b-partial.out` (real updater module, loopback fake upstream): after cut+unlink the binary still answers `codex 2.0.0` with `resource present=false`; second update exits 0, "binary inode unchanged (not replaced)=true", resource still absent; running the linked tool prints `resource-MISSING` and exits 7.

## P2 — Cleanup now stats every entry, so a staging folder deleted by the other updater throws after the link already moved

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs:127` (`fs.statSync(folder)` unconditional), `:124` (snapshot from `readdirSync`), `:169` (cleanup runs after `pointLink`, outside the try)
- Input: overlapping updaters as above; the other updater's `finally` (`:167`) deletes its `.new-*` staging between this updater's `readdirSync(root)` snapshot and its `statSync` of that entry. The old code never statted `.new-*` entries (short-circuit), so this window is new.
- What goes wrong: `statSync` throws ENOENT out of `updateTool` after the link has already moved correctly. `updateAll` catches per job, so other tools still run and no release is lost, but the tool logs "was not updated", the run exits 1, and the tools loop retries after an hour instead of a day (`compose.yaml:153-156`); the agents background updater likewise retries in an hour. False failure plus a day's look delayed. Window is one entry iteration → P2.
- Smallest repair: treat a vanished entry as already gone: `const mtime = fs.statSync(folder, { throwIfNoEntry: false })?.mtimeMs; if (mtime === undefined) continue;`
- Proof: `.git/tmp/review22b-staging-stat.cjs` → `.git/tmp/review22b-staging-stat.out` (real extracted `removeOldReleases`; interleaving simulated by deleting the staging entry right after the snapshot): "case2 vanishing staging: THROWS ENOENT … stat …/.new-vanish".

## P2-4 residual — Vault `down -v` text still promises files stay / no data deleted, but removes the `tools` volume

- Severity: P2
- File:line: `.skilled/skills/system-skilled-bots/docker/README.md:224` ("`down -v` removes the volume names only and the files stay in the vault"), `README.md:267` ("In the encrypted vault form this deletes no data"); against `docker/compose.yaml:177` (`tools:` plain named volume), `docker/compose.vault.yaml` (no `tools` service or volume block)
- Input: vault-form operator reads either sentence and runs `docker compose -f compose.yaml -f compose.vault.yaml down -v` expecting no data loss.
- What goes wrong: the vault bind volumes' files do stay, but the plain `tools` named volume is deleted with its downloaded releases; the next start re-downloads the newest public programs. No login or bot data is in that volume (rule 1 intact) — this is guide truth only (rule 6). The read-only and Docker-log sentences at `:224` are now correctly scoped to `bots`/`agents` (held below), but both `down -v` sentences sit outside that scoping — the `:224` one before the `tools` exception is even introduced.
- Smallest repair: add the exception to both sentences, e.g. at `:224` "…files stay in the vault; the `tools` volume is removed and its public programs download again", and at `:267` "…deletes no data except the `tools` volume's downloaded programs".
- Proof: read only for `down -v` itself (docker banned); static evidence `.git/tmp/review22b-static.out`: no `tools` block in `compose.vault.yaml`, `tools:` volume at compose.yaml:177, README:224/:267 text as quoted.

## Tried and held

- P1-1 links-only rollback (README:141,144): a running tool whose sibling load happens after `rm -rf …/.local/bin` mid-run still reads its resource and exits 0, the release folder remains, and the starter falls back to the image binary. `.git/tmp/review22b-rollback.sh` → `.git/tmp/review22b-rollback.out`. Held.
- P1-2 step-9 wording (README:61): the three daily tools may print pinned or newer, consistent with README:314; Pi/Vibe are image symlinks untouched by the tools loop (`compose.yaml:153` names only claude/codex/opencode; Dockerfile:126,150). Held by reading + `.git/tmp/review22b-static.out`. Timing of the `tools` download itself read only (docker banned).
- P2-2 restamp order: `utimesSync` at update-agent-tools.cjs:164 now precedes `pointLink` at :165 (`.git/tmp/review22b-static.out`); a cut between them leaves the predecessor restamped and the link unmoved, and the next run re-links the complete answering folder (skip path exercised in `.git/tmp/review22b-partial.out`). Cut-download staging leftovers are accepted per dispatch and not reported. Held for the stated repair.
- Hour staging keep, stationary case: fresh `.new-running` kept, 2 h-old `.new-cut` swept, via the real extracted `removeOldReleases` (KEEP_STAGING_MS=3600000). `.git/tmp/review22b-staging-stat.out` case 1. Held apart from the two concurrency findings above. One update's bounded durations (download ≤600 s, tar/version ≤120 s timeouts at :34-35) keep active staging under the hour by reading.
- Intact same-version folder is not replaced: re-link after rollback keeps the binary inode (`.git/tmp/review22b-partial.out`, first install + unchanged inode); repository test at `backend/tests/agent-tools-update.vitest.ts:134-151` covers the same shape (not run — vitest banned). Held for an intact folder.
- Vault read-only / no-Docker-log scoping (README:224): now stated for `bots` and `agents` only, with `tools` named as plain-form; vault override sets `read_only`/`logging: none` only under those two services and no `tools` block (`.git/tmp/review22b-static.out`). Held for those two claims.
- Rules 1, 4, 5 untouched by this diff: only README, the updater and its test changed; compose mounts, starter paths and `agents` behaviour are unchanged. Held by reading the diff.
- P2-3 clock jump: accepted in the dispatch, not re-reported.


## What the lead did with round two

- A cut removal could leave half a release that is linked later: repaired, the folder is moved away in one step.
- A staging folder that goes away during the clean-up stopped it with an error: repaired, it is skipped.
- `down -v` in the vault text: repaired in the guide.
- Two updaters whose looks fall around a new release can move the link back for a day: accepted. It needs a look by hand at that moment, and the next look moves it forward.

No third round ran. The two code repairs are three lines, and the seven cases of the updater ran again after them.

OPEN: 0 P0, 0 P1, 3 P2 accepted
