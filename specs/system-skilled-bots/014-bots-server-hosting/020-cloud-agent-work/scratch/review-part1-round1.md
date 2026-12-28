# Review: agents container (last commit aa7210f)

Scope reviewed: `docker/compose.yaml`, `docker/compose.vault.yaml`,
`docker/start-agents.sh`, `docker/Dockerfile`, `docker/check-image.sh`,
`backend/scripts/server-vault.sh` in `.skilled/skills/system-skilled-bots`,
plus `backend/tests/docker-agents.vitest.ts` and the new cases in
`server-vault.vitest.ts`, judged against spec 020 and its build contract.
No container or image was started (banned). Proofs are stand-in scripts run
under `.git/review/` (dash, the image `/bin/sh`), static parses, and real
lines extracted from the shipped scripts. Probe outputs are kept next to
the scripts (`proof-*.out`, `proof-static.out`).

**P0: none found.** No path was found by which an agents session can read
bots state/checkout/logins through files: no bots volume, socket, port or
added capability reaches `agents` in either form (see Checked right).

## P1-1 Shared project network: agents is not closed off from bots

- Where: `docker/compose.yaml:8,80` (no `networks:` on either service, no
  top-level `networks:`), same in `compose.vault.yaml`.
- What happens: with no network keys, Compose attaches both services to
  the same default project network. An agents session can resolve and
  reach the `bots` container by name/IP and scan its ports, contrary to
  the spec's "closed off from it" (spec.md:40,47) and REQ-001 (spec.md:129);
  spec.md:164 says what stays reachable is internet, its own logins and
  repo copies — not the bots container. Mitigation found today: every
  backend listener I grep-checked binds `127.0.0.1` or a unix socket, so
  no direct read was proven. But bot work inside the bots container can
  bind `0.0.0.0` (any dev server), and that then answers agents traffic.
- Proof: `proof-compose-static.py` → `bots.networks: None`,
  `agents.networks: None`, top-level `None`, in both files. The wall
  check inspects only `NetworkSettings.Ports` (check-image.sh:144), so it
  passes with the network shared.
- Smallest fix: give each service its own bridge network (egress NAT
  stays, containers cannot reach each other), e.g. `bots` → `bots-net`,
  `agents` → `agents-net`, both declared top-level. Nothing needs
  container-to-container traffic (`docker exec` is used). This recreates
  both containers once on upgrade; volumes are untouched.

## P1-2 Upgrade transitions: same image tag + `--no-build` unlock

- Where: `docker/compose.yaml:9,81` tag `skilled-bots:1.0.0` unchanged;
  `docker/Dockerfile:219` now copies `start-agents.sh` (absent in the old
  image); `backend/scripts/server-vault.sh:226` `compose up -d --no-build`,
  image check by tag only (lines 218-224).
- What happens: (a) New binary, old image (operator pulls new compose
  files and unlocks before rebuilding, the normal Mac unlock path):
  inspect by tag passes, `agents` starts on the old image, entrypoint
  `/opt/bots/start-agents.sh` does not exist → crash-loop, while unlock
  still prints `unlocked` (`compose up` exit 0 ≠ healthy; bots unaffected).
  (b) Old installed `server-vault` binary + new compose files: the old
  code captures two image lines into one variable and `docker image
  inspect` fails → return 3, bots do not start after a reboot until the
  installed script is replaced. No data loss in either state; (a) fails
  silently, which is the bad part.
- Proof: `proof-compose-static.py` → tag `skilled-bots:1.0.0` at HEAD~1
  and HEAD; `HEAD~1 Dockerfile has start-agents.sh COPY: False`.
- Smallest fix: bump the image tag in this commit (both services) so a
  stale image fails the existing inspect check loudly with exit 3
  ("image not built yet") instead of crash-looping; and install the new
  `server-vault.sh` to `/usr/local/sbin` before the new compose files go
  live (update instructions, part 4).

## P1-3 Grandchildren survive switch-off (no process-group signalling)

- Where: `docker/start-agents.sh:53-69` (`stop_child` signals only
  `$child_pid`), `:123-127` (child started without a new process group).
- What happens: `claude remote-control` manages spawned session
  processes. On switch-off (or TERM), only the remote-control pid gets
  TERM, then KILL after ~5 s. Its children are never signalled: they keep
  running inside the container, still writing to `jobs/app`, and the next
  bridge start runs a second bridge over the same copy — REQ-012 switch
  off does not stop the work, REQ-004 (one folder per job) is undermined
  for the `app` job. Container stop eventually cleans up via PID 1 death,
  but switch-off inside a running container does not.
- Proof: `proof-grandchild.sh` (fake claude ignoring TERM, spawning a
  `sleep 30` grandchild, start-agents under dash): direct child dead
  after 5 s (KILL fallback works), script exits 0 on TERM, and
  `RESULT: grandchild … STILL ALIVE after switch-off and script stop`.
- Smallest fix: start the child as a process-group leader (`setsid`, from
  Debian util-linux in the base image) and signal the group:
  `kill -TERM -- -$child_pid`, wait, then `kill -KILL -- -$child_pid`.

## P2-4 app.log grows unbounded while the child runs

- Where: `docker/start-agents.sh:95-108` rotation, only call site `:122`
  at child start; `docker/compose.vault.yaml:76-81` container.log rotation
  only at container start.
- What happens: a long-lived, chatty remote-control pushes `app.log` past
  10 MiB and nothing rotates it until that child exits and a new one
  starts. In vault form the file sits in the fixed-size LUKS vault shared
  with the bots checkout/state, so a verbose weeks-long child can fill
  the vault and break bots writes (ENOSPC), not just its own log.
- Proof: `proof-log-rotation.sh` → `app_log_size=11500000
  limit=10485760 child_alive=yes rotated_while_running=no`.
- Smallest fix: in the alive-child branch, check the size periodically
  (e.g. every ~60 s); past the limit, stop the child — the existing
  rotation at next start then moves the file.

## P2-5 Idle loop forks ~5 sleeps/sec forever (+ unvalidated delay)

- Where: `docker/start-agents.sh:84-89` (`sleep` external per nap),
  `:130` (nap while child alive), `:142` (nap while switch off — the
  default steady state, REQ-012).
- What happens: one fork+exec of `/bin/sleep` every 0.2 s, 24/7,
  ~12.1M processes per 30 days measured by extrapolation, for the whole
  container life even when idle. Related: `AGENTS_RESTART_DELAY` garbage
  (`:13,111`, awk `int()` of non-numeric = 0 → 1 tick = 0.2 s) turns an
  instantly-exiting claude into a 5 starts/sec spin instead of the
  intended 30 s spacing.
- Proof: `proof-idle-cost.sh` → `sleep_invocations_in_3s=14`,
  `extrapolated_per_minute=280`, `per_30days=12096000`.
- Smallest fix: nap 1 s (60/min, switch latency ≤1 s, TERM still
  responsive via `terminate`), and validate the delay: non-numeric or
  <1 falls back to 30.

## P2-6 Symlinks at app.log / app-on are followed

- Where: `docker/start-agents.sh:95-108` (`: >>` and `chmod 600` follow
  symlinks), `:91-93` (`[ -e "$APP_ON" ]` accepts a symlink to anything),
  `:126` (child stdout `>>` follows).
- What happens: `app.log` → target file: remote-control output is
  appended to the target and the target is chmodded 600 (proven below);
  `app.log` → FIFO hangs `: >>` in `rotate_log`. Impact is contained —
  everything in the container is uid 10001, so an agents session already
  owns its HOME/work files; this corrupts config or hangs the bridge, it
  does not cross into bots data. Still a real integrity/availability bug
  an agent-written symlink can trigger.
- Proof: `proof-symlink.sh` → victim HOME file (was 644) gained
  `remote-control-output-line` and `victim_mode_now=600`.
- Smallest fix: in `rotate_log`, unlink a symlink at `app.log` before
  touching it; in `app_wanted`, require a regular non-symlink file for
  `app-on` (`[ -f ] && [ ! -L ]`).

## P2-7 mount_vault never repairs an existing folder's owner/mode

- Where: `backend/scripts/server-vault.sh:192-196` (`[[ -d ]] && continue`
  skips the `chown` below), umask at `:20`.
- What happens: freshly created folders are correct (mkdir under
  `umask 077` → 0700, then chown 10001). A folder that already exists
  with wrong owner/mode — e.g. created root-owned by a manual
  `compose up` while the vault was open, before an unlock — is left
  as-is forever; the agents write probe then fails and the container
  crash-loops (the error does name the folder and next step).
- Proof: `proof-mountvault-skip.sh` executes the real extracted
  `mount_vault` with a stub chown: chown ran only for the created
  folder; pre-existing folder mode stayed 500.
- Smallest fix: always `chown 10001:10001` the folder itself (non-
  recursive) after the exists-or-create branch.

## P2-8 Empty image list passes the new start_bots guard

- Where: `backend/scripts/server-vault.sh:218-225`.
- What happens: `pipefail` IS on (line 19) and a failing
  `compose config` is correctly caught (proof). But exit-0-with-no-lines
  yields `images=""`, the loop inspects nothing, and execution proceeds
  to `compose up` — the old code inspected `""` and refused with 3. Only
  reachable with a broken/empty compose config (shipped files always
  list the tag), hence P2.
- Proof: `proof-server-vault-pipe.sh` runs the extracted real lines:
  fail → `probe_exit=3`; empty → `PROBE-SURVIVED images=[]` with zero
  inspect calls; dup → 1 inspect; two different → 2 inspects (both
  correct).
- Smallest fix: after the loop, `[[ -n "$images" ]] || return 3` with the
  existing "cannot be read" message. Also note the test stub
  (`server-vault.vitest.ts:152`) always exits 0 for `config`, so the
  failing-config path this pipe was added for cannot be tested as-is.

## P2-9 Wall check blind spots (check-image.sh)

- Where: `check-image.sh:125-201` (wall), `:562`, `:588-597`.
- What passes incorrectly: (1) no check of network sharing (P1-1),
  `Privileged`, container user, or vault `read_only` — an agents running
  as root on the bots network passes. (2) Line 131's emptiness test
  conflates unreadable with empty (proof-wall-ls.sh: a mode-000 dir
  holding a marker "passes" exactly like an empty dir); the mount-count
  check still catches straightforward swaps, so this is defense-depth,
  not a standalone bypass. (3) The function expects exactly 2 mounts, so
  it falsely fails a vault-form agents (5 mounts) despite the comment at
  :124 offering it for "another agents container". (4) After rebuild
  only `bots` is waited healthy (:562) and the wall is not re-run; the
  stop test asserts only the bots exit code (:588-597), never agents'
  TERM handling.
- Proof: `proof-wall-ls.sh` output (PASS for empty, locked-with-marker,
  and missing dirs alike); static reads for (1),(3),(4).
- Smallest fix: test marker existence (`test -e …/check-marker.txt`)
  instead of `ls` emptiness; assert user/privileged/network membership;
  parametrize expected mounts for plain vs vault; re-run wall +
  `wait_healthy agents` after rebuild and assert agents exit code on
  stop. Cleanup itself is fine in a normal run (`down -v` plus explicit
  rm of the 5 plain volumes, :63-65) — only silenced `|| true` failures
  or SIGKILL can leave volumes behind.

## P2-10 Tests that pass without proving their claim

- `docker-agents.vitest.ts:331` asserts the compose-file env keys are
  exactly HOME/TZ, but the effective container env also inherits image
  ENV (`Dockerfile:50-56`: `SKILLED_BOTS_STATE_ROOT=/srv/bots/state`,
  `SKILLED_BOTS_SCHEDULER=serve`, …). No secret leaks, but agents
  processes run with bots-layout variables pointing at an empty
  directory; the test cannot see it. Fix: override those keys empty in
  the agents service (or assert effective env in check-image).
- `docker-agents.vitest.ts:348-357` checks vault targets/devices but not
  `read_only: true`, logging `driver: none`, `ulimits.core: 0` or the
  log-redirect entrypoint — deleting `read_only` would pass while
  breaking the encrypted-form claim. Fix: assert those merged keys.
- `docker-agents.vitest.ts:59-66` fake claude cooperates on TERM; no
  TERM-ignoring, grandchild, symlink, or log-growth-while-running case
  (P1-3/P2-4/P2-6 all live here). `server-vault.vitest.ts:899-924`
  proves the five folder *names* appear on an old vault but asserts
  nothing about owner/mode (P2-7); `:152` stub cannot fail `config`
  (P2-8).

## Checked and found right

- Walls that hold: agents mounts only `agents-home`/`agents-work` (plain)
  or the five `agents-*` vault binds (vault, devices under
  `/srv/bots-vault/agents-*`); no bots volume name or target in either
  form, no Docker socket, no ports/expose, `cap_drop: ALL`, no
  `cap_add`, seccomp + apparmor + no-new-privileges retained
  (`proof-compose-static.py`). The Dockerfile declares no `VOLUME`, so
  no anonymous volume carries bots data into agents.
- Vault form: `read_only: true`, logging `driver: none`, core dumps off,
  `/run` tmpfs; known writable paths (HOME, `/srv/agents`, `/tmp`,
  `/var/tmp`, `/var/log/bots`) are all vault binds, and start/claude
  output lands in vault files, not Docker's on-disk log. Fresh vaults
  and pre-020 vaults get the five folders at unlock (`mount_vault`,
  test at server-vault.vitest.ts:899), old contents preserved.
- Upgrade with a rebuilt image: the `bots` service definition is
  byte-identical across this commit in both files (parsed comparison in
  `proof-compose-static.py`), so `up -d` does not recreate bots unless
  the image id changes; either way volumes stay put — no data-loss path
  found. (The hazards are the un-rebuilt transitions in P1-2.)
- `server-vault.sh` pipefail: on (line 19); failing `compose config`
  behind the new awk pipe is caught, duplicate images inspected once,
  two different images each inspected (proof-server-vault-pipe.sh).
- `start-agents.sh` mechanics: the `(cd; exec claude)` subshell keeps
  the pid (`$!` is claude's), TERM trap stops sleep + child and exits 0,
  a TERM-ignoring direct child is KILLed after ~5 s (proof-grandchild),
  instant-exit claude is spaced by the restart delay and its log rotated
  at restart, child stdin is `/dev/null`, cwd is `jobs/app`, and the
  direct child is waited on both paths (no direct-child zombie path
  found; orphans reparent to tini in the container).

## Unknown (not provable offline)

- Whether real `claude remote-control` cleans up its spawned sessions on
  TERM (P1-3 uses a stand-in; the fix is needed unless it provably does).
- Whether live claude/git/node write anywhere outside HOME, work, tmp
  and the `/run` tmpfs under the vault read-only root — no login exists
  on this host (spec.md:170), so the read-only root is verified only
  against the known paths above.
