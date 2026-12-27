# Review round 2 — repairs 23–30 of `013-unlock-from-the-mac`

Method: read `goal.md`, `spec.md`, `acceptance-criteria.md`, `scratch/contract.md` and
repairs 23–30 in `scratch/lead-findings.md`; `diff -r` between `w/int` and `w/next` for
`scripts`, `docker`, `runtime/tests` and `INSTALL-GUIDE.md`; read both changed scripts
whole, the code around every change and its callers, the changed tests, the relevant
guide/README sections and both compose files; settled doubts with the probes listed at
the end. No repository file was changed; tests ran in a copy under this out folder.

Tree facts first, because they shape two verdicts: only `scripts/server-vault.sh`,
`scripts/mac-unlock.sh` and the two vitest files differ between the trees. `docker/`
(including `compose.vault.yaml` and `docker/README.md`) and `INSTALL-GUIDE.md` are
byte-identical (md5 equal). Repairs 24 and 30 are therefore judged on the current text,
which already contains most of the claimed wording in both trees.

## Verdict on repairs 23–30

| No | Verdict |
|----|---------|
| 23 BOTS_DOWN retry | Holds for failures the Mac itself observes (probe run 1→2, named case passes). Blind spots remain — P2-1. |
| 24 both compose files everywhere | Holds in the vault sections (`INSTALL-GUIDE.md:923`, `docker/README.md:100,133,143`) but not in the guide rollback — P1-2, and `docker/README.md` Remove — P2-6. |
| 25 `BOTS_VAULT` gone | Holds. No `BOTS_VAULT` setting remains in scripts, docker or guide (only the unrelated test env `BOTS_VAULT_REAL`); `compose()` sets only `TZ` (`server-vault.sh:200`), devices are fixed in `compose.vault.yaml:64,70,76,82,88,94`. |
| 26 pair checks recovery first, under lock | Holds. `do_pair` verifies the vault, runs `check_leaks`, reads the key, then takes the lock and rechecks (`server-vault.sh:432-438`); `pair_with_mac` tests slot 0 before `write_door_key` (`:279-285`). Named case passes. One new hole on the pipe path — P1-1. |
| 27 remove-mac-key checks slot 0 first | Holds. Slot-0 grep precedes truncating the door, under the lock (`server-vault.sh:493-496`). Named case passes. A crash between truncate and `luksKillSlot` leaves the door closed but slot 0 intact, so `pair --ssh-key` (guide `INSTALL-GUIDE.md:950`) recovers. |
| 28 plain pipe file + dumps off before key read | Holds on the paths named: `hand_over` checks `-p` before writing the key (`server-vault.sh:320-324`), so the key never lands in a plain file; `do_pair`, locked `do_unlock` and `setup` run `check_leaks` before any key read. Residual on other paths — P2-3. |
| 29 relative compose-dir, impossible addresses, relay-after-direct, verb behind lock, two init | Four hold (probes below; named cases pass). The lock verb is spoofable — P2-2; address additions race outside the lock — P2-4; concurrent init works but has no named case — P2-7. |
| 30 seven guide places | Present in current text: log rotation honest limits (`docker/README.md:145`), `compose logs` shows nothing there, `cd` added at `INSTALL-GUIDE.md:926`, plain checkout warning `:885`, setup-stops `:913`, lost Mac with `pair --ssh-key` `:950`, backup-inside-vault warning `:984`. Residuals are P1-2/P2-6. |

The changed locking itself (repair 26/28) is sound: the pipe is made and opened while
the main lock is still held, the lock is released only after the pipe exists
(`server-vault.sh:287-295`), `lock`/`remove-mac-key` refuse while `pairing`
(`:473,491`), and a vault closed while the recovery key is typed is caught by the
second `need_open_vault` under the lock (`:436-437`, named case passes).

## P0 — none

No confirmed lost data, leaked key or login, weaker door rule, key to a wrong machine,
or unrecoverable crash state. The key paths are clean on both machines: stdin pipes and
one process-substitution fd on the server (`server-vault.sh:180,305-306`), file redirect
into ssh on the Mac (`mac-unlock.sh:363`), nothing in argv, environment, log or
notification text. The door is `restrict,from=…,command=…` with whole-word
`status`/`unlock` and an exact-args sudoers rule (`server-vault.sh:247-257,266`).
Crash/power states at setup, pair, unlock and lock all recover through slot 0: setup
keeps the real name until the recovery key is typed back (`:410-413`), a pair dying
between `luksKillSlot` and `luksAddKey` leaves slot 0 (`:274-276,304`), half-open
vaults are closed before reopening (`:455`), and a half-unmounted or unmounted vault
reports `locked`, not `unlocked` (`:106-116`).

## P1

### P1-1. The pairing pipe accepts a key of any length — a 1-character slot-1 passphrase can be stored

- Where: `.skilled/skills/system-skilled-bots/scripts/server-vault.sh:301-305`;
  rule at `specs/…/013-unlock-from-the-mac/scratch/contract.md:34`.
- What happens: `pair_with_mac` reads the Mac key from the pipe with an unbounded
  `read -r` and never applies the 32–512 length refusal that `read_key` enforces
  (`:134-135`). It then kills slot 1 and installs whatever arrived. Probe (below)
  confirms real `cryptsetup` accepts a 1-character passphrase in slot 1 and opens
  with it. So a buggy or malicious writer through the door (holder of the Mac SSH
  private key, or a manual root `unlock` during pairing) can replace slot 1 with a
  trivially guessable passphrase; anyone holding a copy of the locked disk can then
  brute-force slot 1 offline. The unbounded read also lets that writer exhaust the
  server process memory with one huge line. The legitimate Mac never sends a short
  key (it checks hex64 first, `mac-unlock.sh:493`), so today this needs a door
  writer — but the contract rule exists precisely for this boundary.
- Smallest repair: in `pair_with_mac`, after the read and before `luksKillSlot`,
  strip spaces/tabs/CR/dashes and refuse outside 32–512 (mirror `read_key`), and
  bound the read with `-n 600`.

### P1-2. The guide rollback still starts the bots with plain `docker compose up -d` on a vault host

- Where: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:1219` ("The way back"):
  `docker compose --env-file versions.env up -d --no-build` with no `-f` options, no
  vault warning and no `cd` into the docker folder.
- What happens: on a vault host this recreates the container on the plain named
  volumes (`compose.yaml:50-53`) instead of the vault binds — the bots run without
  their logins and any new login lands readable on the open disk. This is the same
  fault as round-1 #24; the guide states the rule at `:923` ("also at a later
  update") and `docker/README.md:143` explains the damage, but the rollback path
  itself was missed. Running it from the checkout root also fails on the missing
  `versions.env`.
- Smallest repair: in that sentence give the two-file form with a preceding
  `cd …/docker` (or an explicit "on a vault host use … from section 3.16 step 4"
  pointer), matching `:925-930`.

## P2

### P2-1. BOTS_DOWN only remembers failures the Mac observed; image-missing and manual unlocks end silent with bots down

- Where: `mac-unlock.sh:707,744` (early silent return when `unlocked` and
  `BOTS_DOWN=0`), `:763,776-779` (flag set only from the Mac's own unlock result);
  `server-vault.sh:218-221` (image missing returns 0).
- What happens: if the vault was unlocked by anyone else and the bots did not start
  (manual `server-vault unlock` ending 3 at the server terminal), or the image is
  not built yet (server answers 0/`unlocked`), every later pass returns 0 silently
  and never sends the unlock that would start the bots. Probe run 3 reproduces the
  manual case exactly: no unlock call, no new log line. Repair 23's "until the bots
  start" therefore covers only the Mac-driven restart path. The guide order (build
  image before `install-job`) keeps the documented setup path safe.
- Smallest repair: return 3 instead of 0 when the image is missing, so the Mac
  keeps retrying (a manual operator still reads "image not built yet"); note in the
  guide that after a manual unlock that reports the bots did not start, re-run it
  until it prints `unlocked` with exit 0, or the job will not know.

### P2-2. The verb behind the lock is gated by a spoofable environment variable

- Where: `mac-unlock.sh:377-379` (sets `BOTS_UNLOCK_LOCK_HELD=1` for the lockf/flock
  child) and `:957` (accepts `locked` when the variable equals 1).
- What happens: anyone who can run the script can run
  `BOTS_UNLOCK_LOCK_HELD=1 mac-unlock.sh locked unlock` and enter `do_unlock`
  without the kernel lock — probe confirms exit 2 with state written, where the
  plain invocation is refused with exit 1. Two deliberate runs can then race the
  control socket and state file. No privilege is gained (the same user can read
  `vault.key`), and launchd never sets the variable, so this is accidental-proof
  but not proof against a deliberate env — the test name "refused without the lock"
  (`mac-unlock.vitest.ts:694`) overclaims.
- Smallest repair: in the `locked` verb, test the kernel lock itself (try
  `flock -n` on the lock file: success means nobody holds it, refuse) instead of, or
  in addition to, the environment marker.

### P2-3. `do_unlock` reads the key before `check_leaks` on the pairing and already-unlocked paths

- Where: `server-vault.sh:444-445` (check only when `locked`), pairing branch
  `:449-452`, unlocked retry falling through to `start_bots` at `:464`.
- What happens: for `pairing` (hand_over) and `unlocked` (BOTS_DOWN retry) the key
  is read into memory without re-verifying swap and `core_pattern` in this process.
  In practice an earlier unlock/pair/setup in the same boot already switched dumps
  off, so the window needs an external reset of `core_pattern` — defence in depth,
  not an open leak. Repair 28's claim is nonetheless only complete for the
  locked/pair/setup paths.
- Smallest repair: call `check_leaks` unconditionally before `read_key` in
  `do_unlock` (a readable-swap refusal then exits 4, which the Mac already logs and
  notifies once).

### P2-4. `add-address` writes the shared server config outside the kernel lock

- Where: `mac-unlock.sh:951-954` (`add-address` calls `do_add_address` directly,
  unlike `init`/`pair`/`unlock` under `run_locked`); writers at `:400-406,637-639`.
- What happens: an `add-address` running beside a `pair` can lose its appended
  public address when the pair's `write_server_conf` overwrites the file, or race
  a pass's first `load_config`. Effect is fail-closed (the job later refuses the
  other address, logs and notifies once; re-adding fixes it), but the two-runs
  guarantee of repairs 2/29 does not cover this verb.
- Smallest repair: route `add-address` through `run_locked` like the other
  state-writing verbs (add a `locked` case for it).

### P2-5. `remove-job` does not drain an in-flight pass, so the vault can reopen after a server `lock`

- Where: `mac-unlock.sh:926-933`; requirement `spec.md` REQ-009 ("stops the unlock
  at once"), guide `INSTALL-GUIDE.md:948`.
- What happens: `remove-job` unloads future passes, but a pass already holding the
  lock (worst case: tailscale ping retries plus ssh timeouts, well under a minute)
  finishes and can deliver the key after the operator has run `server-vault lock`
  believing the unlock stopped. The server-side `remove-mac-key` still closes the
  door for good; the reopen needs only the job removal to have raced a pass.
- Smallest repair: after bootout, briefly take the same kernel lock (drain) before
  reporting "job removed", so no pass is in flight when the command returns.

### P2-6. `docker/README.md` Remove (and Update layout) contradicts its own both-files rule

- Where: `docker/README.md:183-189` (plain `down` / `down -v`) against `:133`
  ("Every compose command in this file needs both `-f` options on such a host, also
  the ones under Update and Remove"); Update's warning sits below its commands at
  `:96-100`.
- What happens: on a vault host the plain `down -v` removes the plain volumes and
  leaves the vault bind folders untouched, so an operator following Remove to
  delete logins/schedules deletes the wrong volumes and keeps the data. Plain
  `down` itself still stops the same-named container, so nothing is lost — the
  deletion silently does not happen.
- Smallest repair: repeat the two-file `down` lines (and the `down -v` caveat for
  bind volumes) in Remove, or state at the top of Update/Remove that vault hosts
  substitute the section's lines, before the plain commands.

### P2-7. Evidence gaps: no concurrent-init case; the relative-path case proves only the refusal path

- Where: `mac-unlock.vitest.ts` (no case runs two `init` at once; the new
  `run_locked` wrapping at `mac-unlock.sh:945` is exercised concurrently only for
  `unlock`, `:817`); `server-vault.vitest.ts:940-947` ("keeps a compose folder
  given as a relative path" asserts only that the refusal message contains the
  absolutised path, not that a later start runs from it — the code at
  `server-vault.sh:373` does reuse the same variable, so behaviour is right).
- What happens: repair 29's "two init at once … each closed with a case" has no
  case. My probe (below) shows concurrent and repeated init behave correctly, so
  this is missing evidence, not a behaviour fault.
- Smallest repair: add a case spawning two `init` runs in parallel (assert both
  exit 0, one hex64 `vault.key`, stable across a third run); rename the
  relative-path case to what it asserts, or extend it with a world whose compose
  folder exists under the cwd.

## Probes (all writes under `out/rev2/`; containers removed)

- `diff -rq`/`md5`: only the two scripts and two test files differ; docker and guide identical.
- `bash -n` on both scripts: syntax ok. Both scripts are executable as the guide invokes them.
- Targeted vitest in an out-of-tree copy (no whole suite, repo untouched):
  mac-unlock — 7 passed (BOTS_DOWN retry, relay-after-direct, locked verb, state-change,
  pair ed25519/comment, two-passes, add-address); server-vault — 7 passed (door only for
  right recovery, pair-after-close, door-alone-when-recovery-missing, relative path,
  slow Docker, two unlocks, old-key-kept).
- Stubbed Mac scenario (real `lockf`, stub ssh/tailscale/osascript): run 1 unlock-exit 3 →
  rc 2, `BOTS_DOWN=1`; run 2 → retry sent, rc 0, flag cleared; run 3 with the flag removed
  (manual-unlock blind spot) → rc 0, no unlock call, no new log line. Confirms P2-1.
- Lock-gate probe: plain `locked unlock` rc 1 refused; with
  `BOTS_UNLOCK_LOCK_HELD=1` rc 2 and state/log written. Confirms P2-2.
- Concurrent init probe: two parallel `init` both rc 0, single 64-hex `vault.key`;
  third run leaves its sha256 unchanged. Behaviour holds; no named case (P2-7).
- Extracted `is_public_shape`: rejects `999.1.1.1`, `256.1.1.1`, `::`, `1::2::3`,
  `12345::1`, 9-group, `:1::2`; accepts valid but unusual forms (`::1`, `1::`,
  `01.2.3.4`) which then simply never match a parsed address — fail-closed.
- Extracted `parse_ping`: direct ✓, DERP-only refused ✓, relay-after-direct counts as
  no direct way ✓, direct-after-relay accepted, bracketed IPv6 ✓.
- Docker `sw-rev2-cryptprobe` (debian:bookworm, `--privileged`, removed after): cryptsetup
  2.6.1 accepted a 1-character slot-1 passphrase (`addkey_1char_rc=0`, `test_1char_rc=0`,
  slots 0 and 1 present). Confirms P1-1.
- `docker compose config` on the merged files (copied out-of-tree): rc 0; `read_only: true`,
  `logging.driver: none`, core ulimit 0, healthcheck test present, all six bind devices
  under `/srv/bots-vault/`. The vault compose form holds as written.

Checked and clean: key never in argv/environment/log/notification on either side
(code + existing secrecy cases); copied-disk defence (pinned host key, pinned
Tailscale address, direct-only public-address check through the one open connection,
second status, `ProxyCommand=/usr/bin/false`); door width (`restrict`+`from`+exact
sudoers args); one log line/notification per situation change on the Mac; nothing
written in the vault's place while locked (sealed 0000+immutable mount folder, Docker
refuses missing bind folders); container writes stay in the vault while open
(read-only rootfs, `logging: none`, stdout to the vault log, healthcheck output to
`/dev/null`, core dumps off in container and host).

COUNTS p0=0 p1=2
