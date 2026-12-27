# Security review — compose vault, guide, Docker README, CI (rev1b)

Scope read: `goal.md`, `spec.md`, `acceptance-criteria.md`, `scratch/contract.md`,
`scratch/lead-findings.md` in
`specs/system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac/`;
`.skilled/skills/system-skilled-bots/docker/compose.vault.yaml` with
`compose.yaml`, `Dockerfile`, `start.sh`; the uncommitted diffs of
`INSTALL-GUIDE.md` (§3.16), `docker/README.md`, `scripts/README.md`,
`.github/workflows/bots-runtime.yml`. Guide commands were checked against the
verb/option interfaces of `scripts/server-vault.sh` and `scripts/mac-unlock.sh`
only; the interiors of both scripts and their tests belong to the second
reviewer and are not judged here. No repository file was changed.

## P0 — none confirmed in this scope

No confirmed path in the compose file, the guide, the READMEs or the CI job
leaks the Mac or recovery key to a disk, argument, environment, log or
message (the only key-shaped argument the guide uses is the *public* SSH key
line, `INSTALL-GUIDE.md:908,947`; the recovery key is only typed at prompts,
e.g. `cryptsetup resize` at line 974), sends the key to an unstored machine,
opens the narrow door beyond `status`/`unlock`, or lets the bots start/write
in place of a locked vault on the documented main path. The locked refusal,
the health-output suppression and the grow sequence were probed (below).

## P1

### P1-1 Plain `docker compose up` commands in the Docker README silently switch a vault container to open-disk volumes

- Where: `.skilled/skills/system-skilled-bots/docker/README.md:93-98`
  (Update → Tools first: plain `build` + `up -d`), reinforced by `:102`
  ("The volumes stay untouched, so logins … survive"). The new vault section
  at `:127-143` only tells the reader to add `-f compose.vault.yaml` to
  "each compose command from the ten steps above" (`:131`) and shows
  build/up/ps/exec/down examples; it never covers the Update (or Remove,
  `:174-186`) sections, which sit before/after it in plain form.
- What happens: A vault operator who later follows Update runs plain
  `docker compose up -d`. Both forms share project `skilled-bots` and
  service `bots`, so Compose *recreates* the running vault container on the
  plain `checkout`/`state`/`home` volumes — empty on a vault-first setup.
  The vault logins/schedules are stranded in the vault folders, the
  container starts against empty plain volumes on the open disk, and any
  fresh clone/login then lands outside the vault, readable on a copied
  locked disk — defeating REQ-001/REQ-003 for exactly the documented
  maintenance path. Probed on a replica (below), not assumed.
- Smallest repair: In the vault section, replace the ten-steps scope with
  "every compose command in this file" and add one warning line at Update:
  in vault form every `build`/`up`/`down` carries
  `-f compose.yaml -f compose.vault.yaml`; a plain `up -d` replaces the
  vault container with plain volumes. (Plain `exec`/`restart` target the
  existing container and are safe either way.)

### P1-2 The documented `BOTS_VAULT` alternate folder does not work through the unlock path, and the natural fix writes plaintext

- Where: `.skilled/skills/system-skilled-bots/docker/README.md:141` — "Set
  `BOTS_VAULT` before the first start to use another folder" — and
  `docker/compose.vault.yaml:4,63-93` (`device: ${BOTS_VAULT:-/srv/bots-vault}/…`).
  But every container start through the vault goes through
  `scripts/server-vault.sh:200`, which forces `BOTS_VAULT="$PLACE"` where
  `PLACE` is the fixed `/srv/bots-vault` (`:49`). That covers the Mac job's
  unlock and the manual recovery unlock the same README prescribes at
  `:143` (`sudo server-vault unlock`).
- What happens: Probed that Compose itself honours a shell `BOTS_VAULT`
  (rendered device paths change), so a reader who sets it gets a first
  `up` that fails with a missing-device mount error (probed: exit 127/1,
  Docker does not create the folder). The obvious remedy — `mkdir` the
  custom subfolders — makes the start succeed with those folders as plain
  directories on the open disk: logins and state then sit *outside* the
  encrypted file while the operator believes the README's vault form is in
  effect. The integrated unlock path silently ignores the custom folder
  either way.
- Smallest repair: Delete the custom-folder sentence and the
  `${BOTS_VAULT:-…}` configurability claim (fix `/srv/bots-vault` in the
  compose file and README), or make `server-vault.sh` take the mount place
  from its config instead of forcing `BOTS_VAULT="$PLACE"`. The first is
  the one-line fix.

## P2

### P2-1 Vault container log rotates only at a start; while running it grows without bound

- Where: `docker/compose.vault.yaml:37-48` (rotation check runs once,
  before `exec start.sh`). `docker/README.md:197` still promises "container
  logs stop at 10 MiB per file".
- What happens: Probed: a log appended past 11 MB while the container ran
  was not rotated; only the next start rotated it (and replaced `.1`).
  A long-running host can fill the fixed-size vault with log output
  between restarts; the 512 MiB free-space check in `start.sh` only runs
  at a start. No leak (the log is inside the vault), availability/doc bug.
- Smallest repair: State the at-start rotation in `docker/README.md`
  next to line 197 and in the vault section, or add a copy-truncate
  size watcher for `container.log` while running.

### P2-2 `docker compose logs` returns nothing in vault form, breaking the first-run check command

- Where: `docker/README.md:41-46` (step 8 check: `ps` + `logs bots`),
  made a vault command by `:131`; logging driver is `none`
  (`compose.vault.yaml:31-32`).
- What happens: Probed on the replica: `docker compose logs bots` exits 0
  with only `Can't retrieve logs … configured logging driver does not
  support reading`; `docker logs` exits 1. An operator troubleshooting an
  unhealthy first start with the step-8 command sees no log at all. The
  vault section's `exec … cat /var/log/bots/container.log` (`:137,141`)
  only works while the container is running.
- Smallest repair: In the vault section, say the `logs` command carries
  no output in this form and to read
  `/srv/bots-vault/logs/container.log` on the host (or the `exec` form)
  when the container is not healthy.

### P2-3 Guide step 4 snippet does not work from step 2's directory and drops the AppArmor lines

- Where: `INSTALL-GUIDE.md:921-927`. Step 2 (`:905`) puts the operator in
  the checkout root; the snippet uses `--env-file versions.env -f
  compose.yaml …` with no `cd`, and the standalone build/up form omits
  the AppArmor load that `docker/README.md:23-31` requires before `up`
  on Ubuntu.
- What happens: Probed from the checkout root: `couldn't find env file:
  …/versions.env`, exit 1. The paragraph's first sentence ("Follow
  docker/README.md") rescues a sequential reader, but the snippet as
  written is not runnable where step 2 left the operator.
- Smallest repair: Prefix the snippet with the `cd …/docker` line and
  either include the two AppArmor lines or say "from the docker folder,
  after README steps 2–5".

### P2-4 The full host checkout (with `.git`) stays plain on the locked disk and is not carved out of the promise

- Where: `INSTALL-GUIDE.md:911` ("Keep this checkout where it is, because
  the server starts the container from its docker folder") against the
  absolute claim at `:885` ("a copy of the server disk holds no readable
  login. It holds no bot data.").
- What happens: The kept host checkout is a full repository clone outside
  the vault. Under the instructed flow it holds code and `.git` (clone
  URL, history) rather than vault logins, so this is a promise/carve-out
  fault, not a confirmed credential leak: if the clone was made with a
  token-bearing URL or a server-held deploy key, or bot definitions are
  later pulled into the host clone to rebuild, those copies stay readable
  while locked (REQ-001's "any disk" wording). Only the docker folder
  plus `versions.env`/`seccomp.json` is needed at unlock time.
- Smallest repair: After the image build, prune the host checkout to the
  compose folder (server-vault accepts `--compose-dir`) or add one
  sentence at `:885`/`:911` naming the host clone and any clone
  credential as remaining outside the vault.

### P2-5 Interrupted setup has no assembled recovery sequence in the guide

- Where: `INSTALL-GUIDE.md:911` (step 2: leave the terminal open, wait up
  to 15 minutes). No paragraph covers the wait ending or power loss.
- What happens: The states are reparable — before the vault file gets its
  real name a re-run of setup cleans up and starts over; after that point
  the vault is named/open (or locked after a reboot) and `sudo
  server-vault pair` / recovery `unlock` repair it, and the script's own
  timeout message names `pair`. But the guide never assembles this: the
  pieces sit in the network paragraph (`:951`), the Docker README
  (`docker/README.md:143`) and the lost-Mac paragraph (`:947`, which
  adds an unneeded `remove-mac-key` for a first pairing).
- Smallest repair: Add two sentences after step 2: if the wait ends or
  the terminal dies before pairing, nothing is lost — after the file is
  named, unlock with the recovery key (`sudo server-vault unlock`) and
  run `sudo server-vault pair`; before that point, run setup again.

### P2-6 Lost-Mac paragraph contradicts itself on the old key

- Where: `INSTALL-GUIDE.md:947`: it instructs `sudo server-vault
  remove-mac-key` first, then states "The old one stays until the new one
  is there."
- What happens: After the instructed removal there is no old key left to
  stay; an operator who believes the last sentence may skip the removal
  believing the old Mac key remains valid-but-harmless until the new
  pairing completes. (The paragraph also omits that `pair` on the server
  asks for the recovery key at its prompt; the screen shows it.)
- Smallest repair: Delete the last sentence, or move it before the
  removal instruction as the reason removal can wait until the new Mac
  is ready.

### P2-7 "Go back to plain" can strand the backup inside the locked vault

- Where: `INSTALL-GUIDE.md:981-988`: back up (per §3.14), remove job and
  Mac key, `lock`, start plain, restore. The backup example the crossref
  leads to writes inside the container (`docker/README.md:119`,
  `/home/bots/backup.age` — a vault folder in this form).
- What happens: As sequenced, the backup file is still inside the vault
  when `lock` closes it and the plain container starts; the plain
  container cannot see it. §3.14 (`:774`) says keep the backup off the
  host, but the go-back paragraph never says to copy the file out before
  locking. Recoverable by unlocking with the recovery key, but not as
  written.
- Smallest repair: Insert "copy the backup file off the container/host
  while the vault is open" before the `remove-mac-key`/`lock` steps.

### P2-8 "Encrypted backup is the second way back" is unqualified

- Where: `INSTALL-GUIDE.md:941` ("Lose both the Mac and the password
  manager entry and the encrypted backup of section 3.14 is the second
  way back").
- What happens: Per §3.14 itself the backup packs only the state root
  (`:770`), restore needs an empty state root on a host (`:788`) and
  every executor must be logged in again and schedules reinstalled
  (`:802-803`). It cannot be restored into the still-locked vault; that
  vault must be abandoned for a new one. The sentence promises a fuller
  recovery than the crossref delivers.
- Smallest repair: Qualify the sentence: the backup restores the state
  root (secrets store, schedules records, open questions) into a *new*
  vault/host; logins and checkout changes since the backup are not in it.

## Lead findings re-checked (compose/guide items)

- #8 (healthcheck `NONE`): **holds.** Real-file `docker compose config`
  shows the vault test replacing the base test while interval/timeout/
  retries/start_period are retained; on the replica, `docker inspect`
  health log entries carried `Output: ""` with only times and exit codes.
- #19 (`add-address`): **holds as a guide/interface item.** The verb
  exists, takes a bare IP address, and the stored form it must match is
  the bare parsed address (IPv6 parsed without brackets) — consistent
  with the guide's `<address from the panel>` example at
  `INSTALL-GUIDE.md:953-957`.
- #20 (grow with `truncate`): **holds.** The guide now uses
  `fallocate -o <old size> -l 10G` (`INSTALL-GUIDE.md:972`); probed:
  offset+length extends by exactly the added size, ENOSPC leaves the
  file unchanged, and a full LUKS grow sequence works (probe 8).
- #21 (`lock` vs running Mac job): **holds in the guide** —
  `INSTALL-GUIDE.md:945` says to stop the job before `server-vault lock`.

## Probes run and results

All Docker items used the `sw-rev1b-` prefix and were removed afterwards
(verified: no `sw-rev1b` containers or volumes remain). No whole test
suite was run; the real `tailscale`, `osascript`, `launchctl` and `ssh`
were never started.

1. **Real compose render** — `docker compose --env-file versions.env -f
   compose.yaml -f compose.vault.yaml config` in the docker folder:
   exit 0. Service volumes resolve to the six `-vault`/`tmp`/`var-tmp`/
   `logs` bind volumes only (plain `checkout`/`state`/`home` replaced
   per target, not duplicated); healthcheck test replaced with the
   `/dev/null` redirect, timing fields retained; `read_only: true`,
   `logging: {driver: none}`, entrypoint with `$$` preserved.
2. **Vault mechanics replica** — a copy of `compose.vault.yaml` (project
   renamed `sw-rev1bprobe` only) over a replica base mirroring the real
   volumes/logging/healthcheck fields, with a fake `start.sh`:
   11,000,000-byte pre-seeded `container.log` rotated to
   `container.log.1` at start (entrypoint `$$` escaping and GNU `stat`
   work); markers written to all six vault mounts; writes to `/opt/bots`,
   `/srv/bots`, `/etc`, `/usr/local` denied (read-only); `/dev/shm`
   writable (memory only), `/run` denied for the bots user (root-owned
   0755 tmpfs); `docker logs` → "configured logging driver does not
   support reading"; health `Output: ""` on every entry; `docker stop`
   TERM reached `start.sh` via tini+`exec` (`got-term`, exit 0).
3. **Locked refusal replica** — with `vault/state` renamed away,
  `up -d` failed at mount (`no such file or directory`, exit 1) and the
  folder was **not** recreated; after restoring it, `up -d` succeeded.
  (Matches the spec's measured missing-folder refusal.)
4. **Plain-up-over-vault replica** — plain `docker compose up -d`
  recreated `sw-rev1bprobe-bots-1` on plain volumes; the vault checkout
  marker was stranded in the vault folder, invisible to the container.
  (Mechanics behind P1-1.)
5. **Log growth replica** — appended past 11 MB in `container.log` while
  running: no rotation; a restart rotated it. (P2-1/P2-2 evidence;
  `docker compose logs` on the vault container: exit 0, warning only,
  no content.)
6. **`fallocate` semantics** (container, `sw-rev1b-falloc*`, auto-removed):
   `-o 1048576 -l 2097152` on a 1 MiB file → 3 MiB file; on a 5 MiB tmpfs
   a 100 MiB request failed ENOSPC with the file size unchanged.
7. **Real LUKS grow** (privileged probe container `sw-rev1b-grow`,
   auto-removed): formatted a 100 MiB LUKS2 file, mounted it, wrote a
   marker, ran the guide's sequence — `fallocate -o <size> -l 50M` →
   150 MiB file; `cryptsetup resize` grew the crypt device
   88,080,384 → 140,509,184 bytes (loop capacity refreshed by
   cryptsetup itself); online `resize2fs` → 120M filesystem; marker
   intact after unmount. The §3.16 grow commands work as written.
8. **CI skip-grep** — a one-file vitest run (1 pass, 1 skip) produced
   the summary line `Tests  1 passed | 1 skipped (2)`, which the
   workflow's grep pattern (`bots-runtime.yml:257`) matches; and
   `runtime/vitest.config.ts:88` includes `tests/**/*.vitest.ts` in the
   process project, so `server-vault.vitest.ts` is collected by the CI
   command at `bots-runtime.yml:256`. No CI fault confirmed.
9. **Guide snippet from checkout root** — `docker compose --env-file
   versions.env -f compose.yaml -f compose.vault.yaml build` from the
   repository root: `couldn't find env file`, exit 1. (P2-3.)
10. **`BOTS_VAULT` render** — with `BOTS_VAULT=/tmp/sw-rev1b-custom`,
    `docker compose config` rendered device paths under the custom
    folder (Compose honours it); `scripts/server-vault.sh:200` forces
    `BOTS_VAULT="$PLACE"` for every unlock-started container. (P1-2.)

Residual surfaces probed and *not* counted as faults: `/dev/shm` (1 GiB,
memory) and the `/run` tmpfs are volatile, and the script-side swap
refusal (other reviewer) is what keeps swapped pages off readable swap;
Docker daemon inspect/health metadata on the open disk carries times,
exit codes and empty output only (probe 2), as the contract states;
container stdout/stderr before the entrypoint redirect are discarded by
the `none` log driver rather than written beside the vault.

COUNTS p0=0 p1=2
