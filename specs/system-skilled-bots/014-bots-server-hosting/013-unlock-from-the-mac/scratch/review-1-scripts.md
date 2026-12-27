# Security review rev1a — `server-vault.sh` and `mac-unlock.sh`

Scope read in full: `goal.md`, `spec.md`, `acceptance-criteria.md`, `scratch/contract.md`,
`scratch/lead-findings.md` in
`specs/system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac/`;
`.skilled/skills/system-skilled-bots/scripts/server-vault.sh` (519 lines) and
`scripts/mac-unlock.sh` (958 lines); and `runtime/tests/server-vault.vitest.ts` and
`runtime/tests/mac-unlock.vitest.ts`. The compose file, guide and workflow were left to the
second reviewer. No file in the repository was changed; no real `tailscale`, `osascript`,
`launchctl` or `ssh` was started; no Docker container was created.

Evidence run:

- Single test file `mac-unlock.vitest.ts`: **30 passed**.
- Single test file `server-vault.vitest.ts`: **26 passed, 1 skipped** (the real-cryptsetup
  case skips because this Mac is not Linux root).
- Probes (detail in the findings they settle): macOS `lockf` does **not** hand its lock to a
  background grandchild (a second `lockf` started immediately after the main command exited
  while its background `sleep 3` was still running); bash `<>` **creates a regular file** when
  the path is missing; direct invocation `mac-unlock.sh locked unlock` executed the unlock path
  with no lock; `add-address 999.999.999.999` and `add-address ::` were both accepted and stored;
  the extracted `parse_ping` keeps `direct=1` after a direct line followed by a DERP line; the
  quoted `$1` in `is_known_public` is literal in the pattern (no glob bypass — checked, no fault).

Lead repairs checked in code: Mac 1 (`ProxyCommand=/usr/bin/false` in the one `ssh_shared`
function, mac-unlock.sh:341), 2 (kernel `lockf`/`flock`, :368-371), 3 (pass sends only for
`locked`, :685 and :722), 4 (exit 3 logged/notified, :749-753 — see P1-1), 5 (server exit 4,
server-vault.sh:57 and callers; Mac :754-758), 6 (`ServerAliveInterval/CountMax`, :54-55),
7 (`ssh-keyscan -t ed25519`, grep `-v '^#'`, :509); server 9 (`luksKillSlot` 1 only after slot 0
present, :476-478 — see P2-3), 10 (format before mount, :379-395, recovery from `/dev/urandom`),
11 (`/bin/sh` door shell, :255-256), 12 (setup stays open, :403-404), 13 (real name only at :399,
after the typed-back loop :383-392), 14 (`unlocked` needs mapper **and** mount, :111; half-open
closed first, :435), 15 (place sealed before mount, :156-165 called at :375/:436), 16 (docker
wait :205-212, image inspect :218, `--no-build` :222), 17 (one `ssh-ed25519` line, :230),
18 (stored time zone used in every compose call, :200-201); Mac 22 (no `-M`, :309) and 19
(`add-address`, :599-616 — see P2-8). Crash/power-loss states walked step by step for setup,
pair, unlock, lock and remove-mac-key: every intermediate state I could construct is recoverable
with the recovery key (re-run setup discards a `.new` file; a named vault with only slot 0 can be
unlocked locally and re-paired; a half-open mapper is closed by the next unlock; a stale pipe is
not `pairing` because `pair_waits` also needs the shared lock to fail, server-vault.sh:99-102).
No irrecoverable state was confirmed.

## P0

None confirmed. In particular, on the main unlock paths the key was not found in any argument,
environment, log, notification or message on either side: the server feeds it to `cryptsetup`
only from a `printf` builtin on stdin (or a `/dev/fd` process-substitution path in
`luksAddKey`, server-vault.sh:299), and the Mac sends it only as stdin of the unlock call over
the verified master connection (mac-unlock.sh:355).

## P1

### P1-1. After exit 3 the Mac job never retries starting the bots, and the exit-3 test does not show this

- `scripts/mac-unlock.sh:680-683` and `:717-720`: a pass that hears `unlocked` returns silently
  and clears the situation.
- `scripts/mac-unlock.sh:749-753`: an exit 3 from the server is logged and notified once.
- `scripts/server-vault.sh:214-226`: exit 3 means the vault **is open** (mapper + mount) but the
  container did not start; the server test asserts status reads `unlocked` afterwards
  (`server-vault.vitest.ts:685-694`).

What happens: if the first start fails transiently — Docker not answering within the 60-second
wait (:205-212), or `compose up` failing once — the server stays `unlocked` with no bots running.
Every later one-minute pass hears `unlocked`, goes silent, and never calls the server `unlock`
verb that would re-run `start_bots`. The bots stay down until a reboot or a manual unlock, which
breaks REQ-002 (bots run within two minutes, nothing typed) for that boot. The same silent path
also covers the no-image return-0 case (server-vault.sh:218-221) if the job is installed before
the image is built.

The case that should catch this does not: `mac-unlock.vitest.ts:628-642` runs exit 3 twice and
expects two unlock calls, but its stub only sets the server state to `unlocked` on a *successful*
unlock (`mac-unlock.vitest.ts:120` and `:136`), so after a stub exit 3 the state is still
`locked` and the script retries. Against the real server the second pass goes silent. The test
therefore proves a retry that the composed system does not perform.

Smallest repair: in `do_unlock`, when status 1 is `unlocked` **and** the persisted situation is
`container-down`, do not return silent — continue through the direct/public check, status 2 and
the unlock send (the server unlock verb on an open vault re-runs `start_bots` without needing the
key to match, server-vault.sh:444), and clear the situation on success. Fix the stub/test so a
stub exit 3 leaves the state `unlocked` (as the real server does) and assert the retry.

## P2

### P2-1. Pair kills the old Mac key before the new one is stored, contrary to its own comment

`server-vault.sh:273-274` says "An older key stays until the new one is here", but :298 runs
`luksKillSlot 1` **before** `luksAddKey` at :299. If the add then fails (power loss or a disk
fault in between), neither the old nor the new Mac key opens the vault; only the recovery key
does, after which a re-pair is possible — so no data is lost, but the comment's promise is false
and the failure window is untested. Smallest repair: add the new key to a free slot, test it,
then kill the old slot (renumbering is not needed if the slot choice is recorded), or correct the
comment and add a case that forces `luksAddKey` to fail after the kill.

### P2-2. `do_pair` runs outside the main lock, and rotates the door key before the recovery key is checked

`server-vault.sh:407-421` takes no `flock` (compare `do_lock` :450, `do_remove_mac_key` :468);
the pair lock is only taken inside `pair_with_mac` at :284, after the recovery key is typed.
While the operator types, a concurrent `lock` can close the vault and the pair then proceeds to
add slot 1 to the **locked** file, although the contract says pair works on an open vault only; a
concurrent `remove-mac-key` can truncate the door key between the check and the pipe. Separately,
:419 `write_door_key` runs **before** the slot-0 test in `pair_with_mac` (:277): typing the wrong
recovery key with `--ssh-key` still replaces the authorized door key, locking out the old Mac's
SSH key while slot 1 is unchanged. No case covers `pair --ssh-key` at all. Smallest repair: hold
the main lock from the state check until the pipe exists, then release it before waiting (the
door hand-over needs that lock, :426 — holding it across the wait would deadlock pairing); move
`write_door_key` to after the slot-0 passphrase test succeeds; add cases for the wrong-recovery
rotation and for lock-during-pairing-input.

### P2-3. `remove-mac-key` clears the door key before it checks that the recovery slot exists

`server-vault.sh:474-476`: the authorized_keys file is truncated first, then slot 0 is looked for
and the command refuses if it is missing. The refusal message says the Mac key "stays", yet the
door key is already gone; slot 1 survives but is unreachable through the door. This only bites in
the already-abnormal state where slot 0 is missing (data still opens locally with slot 1), hence
P2. Smallest repair: `luksDump` and the slot-0 check first, then truncate the door file, then kill
slot 1.

### P2-4. A race in `hand_over` can write the Mac key into a regular file in `/run`

`server-vault.sh:311-313` opens the pair pipe with `exec 6<>"$PIPE"`. Bash `<>` creates the path
if it is missing (probed), so if the waiting pair exits and removes the pipe (timeout at :296, or
the `finish` trap at :486) between the `state` check at :427 and this open, the key is written
with `printf '%s\n'` into a **regular file** at `/run/server-vault/pair.key` instead of a FIFO.
On Ubuntu `/run` is tmpfs and the directory is mode 0700 root, which bounds the impact, but the
key then persists as a file until reboot or the next pair instead of vanishing with the pipe.
Smallest repair: after opening fd 6 and before printing, require `[[ -p "$PIPE" ]]`; if it is a
regular file, close, unlink it and refuse.

### P2-5. The key is read before swap/core-dump protection on the unlock path, and not checked at all in `pair`

`do_unlock` reads the key at `server-vault.sh:425`, then takes the lock (:426, which can block up
to 180 s at :96) and only then calls `check_leaks` (:434, swap refusal and
`core_pattern=|/bin/false` at :140-152). `do_pair` (:407-421) never calls `check_leaks`, yet
`pair_with_mac` holds the recovery key and then the Mac key in shell variables across a
cryptsetup test and a wait of up to 15 minutes (:276, :295). Conditional on a crash dump or a
swap-out in those windows, key material can reach the open disk — the two outcomes the
`check_leaks` comment exists to prevent; in the same boot the pattern is normally already set by
the unlock that opened the vault, which is why this is P2 and not higher. Smallest repair: in
`do_unlock`, take the lock and check the state first and run `check_leaks` before `read_key` on
the locked path; call `check_leaks` at the start of `do_pair` before reading the recovery key.

### P2-6. A relative `--compose-dir` is stored verbatim and breaks later door unlocks

`server-vault.sh:340` keeps the argument as given; only the default branch canonicalizes it
(:358-360). `compose()` (:200-201) then `cd`s into that relative path from whatever the process
cwd is — for a door unlock that is the door user's home, not the operator's setup directory — so
compose calls fail and the unlock degrades to exit 3. Smallest repair: resolve an explicit
`--compose-dir` to an absolute path at setup (as the default branch does, stripping the test-root
prefix when `SERVER_VAULT_TEST_ROOT` is set) before writing the conf.

### P2-7. `parse_ping` does not clear the direct flag on a later relay line

`mac-unlock.sh:267-300`: on a `via DERP(...)` line the code does nothing (:285-286), so a pongs
sequence of direct-then-DERP still ends with `PARSED_DIRECT=1` and the earlier public address
(probed with the extracted function). `--until-direct` normally ends on the direct line, so this
needs an unusual daemon output order; when it happens the Mac treats a relayed final path as
direct-verified. Smallest repair: reset `PARSED_DIRECT`/`PARSED_PUBLIC` at the start of handling
each `pong from` line, so the last pong wins.

### P2-8. `add-address` accepts addresses that cannot exist

`mac-unlock.sh:601-605` checks only digit/colon shape: `999.999.999.999` and `::` were both
accepted and stored (probed). Bogus entries never match a real ping endpoint, so the impact is
false confidence and a cluttered list, but the one manual bypass of the public-address check
should validate what it stores. Smallest repair: range-check IPv4 octets (≤255, as
`is_tailscale_addr` does) and validate IPv6 segments (1–4 hex digits, at most one `::`).

### P2-9. Two-run gaps: the hidden `locked` verb bypasses the Mac lock, and `init` can clobber the vault key

`mac-unlock.sh:923-929` dispatches the internal `locked` verb with no lock of its own; running
`mac-unlock.sh locked unlock` directly executes the unlock path (probed: it wrote `unlock.log`
in a fresh home, no `lockf` involved), so the "only `run_locked` calls this" assumption at :923
is unenforced and two passes can overlap through that door. Also, `init` re-checks
`[[ -e "$VAULT_KEY" ]]` at :424 and then `mv`s over it at :428 — two simultaneous first `init`
runs can both pass the check and the second `mv` silently replaces the vault key the first run
(and possibly a pairing in between) used. Both need the same local user already, hence P2.
Smallest repair: gate the `locked` verb on a marker that only `run_locked` sets (and route
`init` through `run_locked` too), or install the vault key with a no-clobber hard link
(`ln "$tmp" "$VAULT_KEY"`, which fails if the destination exists) instead of `mv`.

### P2-10. Test gaps: stub hooks exist that no case uses, and two server behaviours are unasserted

- Mac: the stub supports a different second status (`status2`, `mac-unlock.vitest.ts:116-119`)
  and custom keyscan output (`keyscan-stdout`, :189-193), but no case writes either file; so the
  locked→pairing/unlocked transition between the two status questions and the
  `ssh-keyscan` comment-filter/`-t ed25519` repair (lead #7) are not actually asserted.
- Server: the docker stub can never fail `docker info` (`server-vault.vitest.ts:140-153`
  falls through to exit 0), so the 60-second `wait_for_docker` loop is untested, and no case
  asserts `--no-build` in the recorded docker argv.
- Server: no case covers `pair --ssh-key` (see P2-2).

Smallest repair: add one case per hook — keyscan stdout beginning with a `#` comment line plus an
argv assertion for `-t ed25519`; `status2` returning `pairing` after a `locked` first status
(expect no key sent); `docker info` failing a few times then succeeding, and asserting
`<--no-build>` in the `up` argv.

COUNTS p0=0 p1=1
