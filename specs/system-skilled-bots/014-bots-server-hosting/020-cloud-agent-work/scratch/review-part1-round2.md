# Review, second round: agents container (aa7210f + repair 6abe675)

Scope: `docker/compose.yaml`, `docker/compose.vault.yaml`, `docker/start-agents.sh`,
`docker/Dockerfile`, `docker/check-image.sh`, `backend/scripts/server-vault.sh` in
`.skilled/skills/system-skilled-bots`, with `docker-agents.vitest.ts` and
`server-vault.vitest.ts`, judged against spec 020 and its build contract.
No container, image, server or claude session was started (banned); every proof
below is my own stand-in script under `.git/review/` run against the shipped
scripts (host `dash` = the image's `/bin/sh` stand-in, as in round 1; host
`/bin/sh` = bash, for contrast). Outputs are kept as `proof-*.out` next to the
`probe-*.py` scripts.

**P0: none.** No path from an agents session to bots state/checkout/logins was
found in either form; the file/network walls from round 1 hold (see below).

## Round-1 findings: does the repair hold?

- **P1-1 network sharing — HOLDS.** `agents` alone is on `agents-net`, `bots`
  stays on the default network (`proof-static.out`); the wall check now also
  intersects the two containers' actual network lists (check-image.sh:193-223).
- **P1-2 image tag — HOLDS in compose, FAILS in the guide and the installed
  binary.** Both services now say `skilled-bots:1.1.0`, so a stale image fails
  the inspect guard loudly. But the guide's tag steps name the wrong image
  (new finding P1-2), and nothing ever updates the installed `server-vault`
  (P1-3).
- **P1-3 grandchildren — FAILS in the image shell.** The python3 `setpgrp`
  start works (leader=`pgid` in probes), and under bash the group kill works.
  Under dash — the Debian `/bin/sh` the image actually runs — every
  `kill ... -- "-$child_pid"` form is rejected, so grandchildren survive
  switch-off, TERM, and leader exit (new finding P1-1, the big one).
- **P2-4 log growth while running — mostly HOLDS, with a copy-truncate fault**
  (P2-1) and a live-symlink fault (P2-2). Periodic rotation does fire while the
  child runs (`proof-logsymlink-live.out`).
- **P2-5 idle spin / unvalidated delay — HOLDS.** ~3 sleeps in 3 s under dash
  (≈60/min), garbage delay falls back to 30 s spacing (`proof-repairs.out`).
- **P2-6 startup symlinks — HOLDS at startup.** Victim at `app.log` untouched,
  output lands in a real 0600 file; symlinked `app-on` starts nothing
  (`proof-repairs.out`). Live-swap residual is P2-2.
- **P2-7 vault folder owner/mode — HOLDS for real folders** (500 → 700 proven,
  `proof-mountvault.out` CASE1), but follows a planted symlink (P2-3).
- **P2-8 empty image list — HOLDS.** Guard at server-vault.sh:228; pipefail is
  on (line 19); failing-config and empty cases now have tests with a
  failable stub.
- **P2-9 wall blind spots — HOLDS for the plain form** (marker existence,
  user/privileged/env/network assertions, rebuild re-check, agents stop
  exit code). The vault branch is still never called live (P2-4).
- **P2-10 tests — largely HOLDS.** Compose tests now assert `read_only`,
  logging `driver: none`, core ulimit, tmpfs, entrypoint redirection, blanked
  env and networks. One hole remains: the start-script tests spawn `/bin/sh`,
  which is bash on the Mac and dash in the image — exactly where P1-1 hides.

## P1-1 Process-group kill does not work under dash (the image shell)

- Where: `docker/start-agents.sh:64,65,67,72` — all group forms are
  `kill -TERM -- "-$child_pid"` / `kill -KILL -- ...` / `kill -0 -- ...`.
  The child start through python3 (`:170-176`, `os.setpgrp()` + `execvp`)
  itself works: probes show `pgid == leader pid` for both leader and
  grandchild.
- What happens: dash's builtin `kill` rejects that argument form
  (`kill: Illegal number: -`, exit 2). Consequences, all proven:
  1. Switch-off / TERM with a TERM-ignoring or cooperative leader: the group
     TERM and group KILL never fire; only the direct-pid fallbacks run, so the
     leader dies but its spawned sessions (grandchildren) keep running and
     keep writing `jobs/app` — the exact round-1 P1-3 behaviour.
  2. Leader already ended, group lives (`:178-185` → `stop_child`): the
     entry condition `kill -0 -- "-$child_pid" || kill -0 "$child_pid"` is
     false for a dead leader, so `stop_child` skips signalling entirely.
     The next bridge starts over the same job copy while every previous
     grandchild accumulates.
- Proof: `probe2-dash-vs-sh.py` → under dash: leader-exits case leaves
  `grandchildren_alive=5` after 5 restarts in 8 s; TERM-ignoring switch-off
  and cooperative TERM both end with `gc_alive=True`. The identical cases
  under `/bin/sh` (bash) pass (`first_gc_dead_at=0.8`, both dead). Minimal
  kill-form probe: dash `kill -TERM -- -pgid` → rc=2 "Illegal number: -",
  while dash `kill -TERM -pgid` and `kill -s TERM -- -pgid` work
  (`proof-dash-vs-sh.out`). The shipped tests cannot see this because they
  spawn `/bin/sh` (`docker-agents.vitest.ts:132`), bash on the author's Mac.
- Smallest fix: drop the `--` in the four group forms
  (`kill -TERM "-$child_pid"`, `kill -0 "-$child_pid"`, `kill -KILL "-$child_pid"`),
  which works in dash and bash alike, and make the start-script tests spawn
  `dash` explicitly (that is what `/opt/bots/start-agents.sh` runs under in
  the image). Re-run the grandchild cases under dash in the built image.

## P1-2 Guide tags the new image as "before-upgrade" (repair-introduced)

- Where: `INSTALL-GUIDE.md:1239` (`docker tag skilled-bots:1.1.0
  skilled-bots:before-upgrade`, "keep the current image … before you rebuild")
  and `:1261` (rollback: `docker tag skilled-bots:before-upgrade
  skilled-bots:1.1.0`).
- What happens: the repair search-replaced the literal 1.0.0 → 1.1.0. For the
  upgrade this very commit ships (1.0.0 → 1.1.0), the current image before
  the rebuild is `skilled-bots:1.0.0`, so step 1239 fails ("No such image")
  before a safety copy exists. If the operator builds first and then tags,
  `before-upgrade` aliases the **new** image. On rollback to 1.0.0 code,
  step 1261 tags `before-upgrade` as `1.1.0` — a name the old compose file
  does not use (it names 1.0.0) — so if the 1.0.0 tag was removed after the
  upgrade (the point of keeping a second name), `up -d --no-build` has no
  image despite the safety copy existing under the wrong name.
- Proof: `probe-guide-tag.py` simulates both guide steps against a fake tag
  store: 1239 fails pre-build; post-build it aliases NEW-ID; rollback leaves
  the needed `skilled-bots:1.0.0` missing (`proof-guide-tag.out`).
- Smallest fix: make both steps reference the tag dynamically instead of a
  literal — at 1239 tag whatever the *current* checkout's compose names
  (e.g. `docker tag "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')" skilled-bots:before-upgrade`
  run before the pull), and at 1261 tag `before-upgrade` to the name in the
  *restored old* compose file (after `git checkout <old tag>`).

## P1-3 Installed server-vault is never updated (round-1 P1-2b, unfixed)

- Where: `server-vault.sh:244-249,418` — `install_door` (the only code that
  copies the script to `/usr/local/sbin/server-vault`) is called only from
  `do_setup`, which refuses to run when a vault already exists (line 385).
  Guide §6 upgrade steps (INSTALL-GUIDE.md:1242-1249) contain no reinstall.
- What happens: after an upgrade pull, `/usr/local/sbin/server-vault` is
  still the pre-agents binary. Against the new two-service compose it runs
  `image="$(compose config --images)"` (pre-aa7210f server-vault.sh:217),
  putting both image lines into one `docker image inspect` argument, which
  fails → exit 3 "the image … is not built yet" (with a newline in the
  name). After a reboot the bots simply do not start; building the image
  does not help, and the message points at the wrong cause. Vault and
  volumes are intact; this is fail-loud but misdiagnosed and needs a
  manual install nobody is told to do.
- Proof: line-by-line — grep shows the single `install_door "$key"` call
  site (setup only) and no `/usr/local/sbin` reinstall anywhere in guide §6
  or setup code (`proof-static.out`); the old capture/inspect lines are at
  669edcf `server-vault.sh:217-220`.
- Smallest fix: add one line to guide §6 (before the first unlock on the new
  compose): `sudo install -m 755 .skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh /usr/local/sbin/server-vault`.
  Better long-term: have `bots setup` on a vault host refresh the installed
  copy the same way.

## P2-1 Log rotation: copy-then-truncate fails exactly when space is gone

- Where: `docker/start-agents.sh:118-121` — `cp` to `.1`, and only on cp
  success `: > "$rot_path"`.
- What happens: (a) Rotation now needs free space equal to the log size
  beside the log. On a filling vault (the shared LUKS volume the app log
  lives in), cp fails ENOSPC, a partial `.1` is left, the original is never
  truncated, and every later round retries the same failing copy — the log
  grows until the vault is full and bots writes fail too. (b) Lines the
  child appends between cp's read and the truncate exist in neither file.
- Proof: `probe-log-rotate.py` runs the extracted `rotate_file` under dash:
  with cp made to fail (file-size limit as ENOSPC stand-in) the 11 MB
  original is untouched and `.1` is a 2 MB partial; with a live writer,
  sequence lines are lost from both copies (`proof-log-rotate.out`).
- Smallest fix: truncate regardless of cp's result (space safety over log
  completeness): attempt the copy, then always `: > "$rot_path"`; chmod
  `.1` only if it was produced. (Creating `.1` under a `umask 077` subshell
  also removes the brief 0644 window before the chmod.)

## P2-2 Live symlink swap at app.log: rotation unlinks it, output goes to a deleted inode

- Where: `docker/start-agents.sh:106-108` (`rotate_file` rm's a symlink at
  the path) reached periodically from `check_logs` (`:136-146`), while the
  running child's stdout fd was opened at `:175`.
- What happens: a session that swaps `app.log` for a symlink mid-run gets
  the symlink unlinked by the next periodic rotation; the child's fd still
  points at the now-unlinked inode, so all further bridge output is
  silently lost until the child restarts (`prepare_log` runs only at
  start). The victim is not appended to in this path; impact is log
  availability, same-uid contained.
- Proof: `probe-logsymlink-live.py` — after swap + periodic rotation,
  `app.log` no longer exists, no file under the agents root receives new
  ticks, victim unchanged (`proof-logsymlink-live.out`).
- Smallest fix: in the periodic path, skip (don't unlink) a symlinked log;
  only `prepare_log` at child start should remove/replace it.

## P2-3 mount_vault follows a symlink at a vault folder path

- Where: `backend/scripts/server-vault.sh:195-197` — `[[ -d ]]` follows
  symlinks; `chown`/`chmod 700` then act on the target. No symlink guard
  (`proof-static.out`).
- What happens: if a vault-root folder (e.g. `agents-home`) is a symlink to
  a directory outside the vault, the root-run unlock chowns that outside
  directory to 10001 and chmods it 700. Planting the symlink needs write
  at the vault root (root/operator or an offline vault write), so this is
  hardening, not an agent-reachable hole — but the script otherwise fails
  closed on such shapes (regular-file folder → `mkdir` fails → exit 1,
  proven CASE3).
- Proof: `probe-mountvault.py` CASE2: outside dir mode 755 → 700 after the
  extracted `mount_vault` runs (`proof-mountvault.out`); CASE1 confirms the
  intended 500 → 700 repair for real folders.
- Smallest fix: `[[ -d "$path" && ! -L "$path" ]] || { [[ -e "$path" || -L "$path" ]] && return 1; mkdir "$path"; }`
  before the chown/chmod.

## P2-4 Vault wall branch is never exercised against a real container

- Where: `docker/check-image.sh:126-287` accepts `plain|vault`, but both
  live call sites pass `plain` (`:423,651`); no `vault` call exists
  (`proof-static.out`). The vault branch is covered only by stubbed
  `docker inspect` output in `docker-agents.vitest.ts`, whose mount lines
  (`project_agents-home-vault /srv/bots-vault/...`) do not match real
  bind-mount inspect output (bind mounts report an empty `Name`). The
  branch also finds the bots container via this project's `container_id`,
  so pointing it at a foreign agents container would compare networks
  against the wrong bots.
- What happens: a vault-form wall regression (wrong mount count, tmpfs
  entry, bind format) would pass CI and only fail — or silently pass —
  live. Fail direction is mostly safe (count mismatch fails closed), hence
  P2.
- Smallest fix: either run the vault branch live in check-image against a
  vault-form throwaway stack, or correct the stub fixtures to real bind
  output (empty name, source path only) and pass the bots container id in
  explicitly.

## Checked and found right

- Walls: no bots volume, socket, port or `cap_add` reaches `agents` in
  either form; the Dockerfile declares no `VOLUME`; workers/leaders inside
  agents share only uid 10001 with agents' own files. The wall check's
  marker, user, privileged, env, port, capability, memory, seccomp and
  network-intersection assertions are sound for the plain form, including
  at alternate mount paths (exact destination+count with agents names).
- Upgrade with a correctly built 1.1.0 image: `bots` keeps its volumes and
  default network; `agents` is recreated onto `agents-net`; no data-loss
  path found. Stale-image starts now fail at the inspect guard instead of
  crash-looping on a missing entrypoint.
- `server-vault.sh`: pipefail on; failing `compose config` behind the awk
  pipe returns 3; duplicate images inspected once, two images twice, empty
  list refused (line 228).
- `start-agents.sh` mechanics other than P1-1: python3 group start sets
  `pgid == pid`; dash reaps the leader (no zombie stall in the
  leader-exit branch); TERM trap, stdin `/dev/null`, cwd `jobs/app`,
  restart spacing and the <1 s delay path all behave; idle cost is
  ~1 sleep/s; container-log rotation hook is wired in the vault form.
- check-image cleanup removes the project network via `down -v` and names
  all five plain volumes explicitly; leftovers need a silenced failure or
  SIGKILL, as in round 1.

## Unknown (not provable offline / by the banned operations)

- Whether real `claude remote-control` session children stay in the
  leader's process group. A child that calls `setsid` itself escapes any
  pgid kill (stand-in proven in round-1 style, `proof-start-agents.out`);
  with no login on this host I cannot show real claude does or does not.
  P1-1's fix is necessary either way; sufficiency needs one live trial.
- The dash kill-form proof uses the host dash stand-in (round-1 method);
  the image's Debian dash should be re-checked with the same one-liner
  inside the built image, and the suite should spawn `dash` so the
  question cannot regress silently on macOS.
- Whether live claude/git/node write outside HOME, work, tmp and the `/run`
  tmpfs under the vault read-only root (unchanged since round 1).
