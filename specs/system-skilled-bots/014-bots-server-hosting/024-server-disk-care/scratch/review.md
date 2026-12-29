# Reviews of phase 024

Round 1 on 2026-12-29 by deepseek-v4.1-flash#high through OpenCode Go, on the uncommitted copy. Its four findings are repaired in the copy since.

---

# Review of 024-server-disk-care

Proof scripts live in `/private/tmp/claude-501/s/739684842211/scratchpad/c24/.git/tmp/proof24/` and use stand-in `df`/`docker`/`dockerd`/`cp` with `SERVER_SPACE_TEST_ROOT`.

## P1: `check --short` reports a low disk with exit code 0

- **Severity:** P1
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:225-232` (return 0 at line 231)
- **Input:** Any low disk with `server-space.sh check --short`, e.g. `SERVER_FREE_GB=10`, free 5 GB on 100 GB:
  ```
  $ .git/tmp/proof24/proof1-short-exit.sh
  low server 5 10
  exit=0
  ```
- **What goes wrong:** The short branch always returns 0, even when `word` is `low`. `plan.md:58` says `check [--short]` compares and exits 0 or 3, and REQ-001/spec section 3 promise the check exits 3 when space is low so a scheduler or alert can use the status. The exact command the door runs (`server-space check --short`) therefore reports success over SSH on a low disk; any caller that uses the exit code (including `sudo -n ... check --short`) misses the warning. The long form exits 3 correctly.
- **Smallest repair:** In the `short` branch, after printing the line, return 3 when `word` is `low` and 0 otherwise (or fall through to the existing low-status return).

## P1: A configured bots limit is dropped when the bots path is on the server filesystem

- **Severity:** P1
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:199-200`
- **Input:** `SERVER_FREE_GB=10`, `BOTS_FREE_GB=50`, `BOTS_PATH=/srv/bots-data`, with `/var/lib/docker` and `/srv/bots-data` on `/dev/sda1`, 20 GB free of 100 GB:
  ```
  $ .git/tmp/proof24/proof2-samefs-bots-limit.sh
  ok server 20 10
  exit=0
  ```
- **What goes wrong:** `collect_disks` returns immediately when the bots `df` reports the same filesystem name as the server, before computing `BOTS_LIMIT_KB` or checking it. On a single-disk server (normal for REQ-007: no encrypted folder, `--bots-path` on the root disk; `--bots-path` and `--bots-gb` are documented options), 20 GB free is below the configured 50 GB bots limit, but `check` prints `ok` and exits 0. The bots limit is silently lost; the Mac shows no warning. (A test covers the line omission for a healthy disk, but no test checks the low case.)
- **Smallest repair:** Compute `BOTS_LIMIT_KB` before the same-filesystem check; when both paths are on one filesystem, set `SERVER_LIMIT_KB` to the stricter of the two limits (or evaluate both limits) before returning, so the shared disk warns at the higher configured limit.

## P2: `show` reports "no limit" for an active Docker 29 `defaultReservedSpace` cache limit

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:269-285`
- **Input:** `/etc/docker/daemon.json` containing `{"builder":{"gc":{"enabled":true,"defaultReservedSpace":"10GB"}}}`:
  ```
  $ .git/tmp/proof24/proof3-show-defaultReservedSpace.sh
  cache limit: no limit
  ```
- **What goes wrong:** Both the Python path and the grep fallback only read `defaultKeepStorage`. Docker 29 treats `defaultKeepStorage` as another name of `defaultReservedSpace`, so a daemon.json using the canonical key is actively capped at 10 GB while `server-space show` says `no limit`. (The setup merge correctly recognises `defaultReservedSpace` as a cache rule and refuses to overwrite it, so this configuration is expected to exist.)
- **Smallest repair:** Read `defaultReservedSpace` as well as `defaultKeepStorage` (prefer whichever is present, and include it in the fallback grep).

## P2: A setup that fails while copying the backup still installs itself and writes new limits

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:503-510`
- **Input:** Existing `/etc/docker/daemon.json` = `{"log-driver":"json-file"}`, a failing `cp` (e.g. full disk), and `setup --server-gb 20 --cache-gb 10`:
  ```
  $ .git/tmp/proof24/proof4-setup-cp-fail.sh
  exit=1
  conf: SERVER_FREE_GB=20 BOTS_FREE_GB= BOTS_PATH=
  installed server-space: yes
  daemon: {"log-driver":"json-file"}
  backup exists: no
  ```
- **What goes wrong:** `install_self` and `write_space_conf` run before the backup `cp -p` and `mv`. When the backup copy fails, setup exits nonzero leaving the new limits on disk and the script installed, although the Docker settings never changed and no restart line was printed. On a real full disk `cp` can also leave a partial `daemon.json.before-server-space`; the next setup skips the backup because the guard only checks existence, losing the rollback copy. The existing test only checks the daemon file and directory listing, not the config/installed script.
- **Smallest repair:** Do the backup copy and the `mv` before `install_self`/`write_space_conf` (and create the backup through a temp file + rename so a failure leaves no partial backup), or roll back the config/script when the replacement fails.

OPEN: 0 P0, 2 P1, 2 P2

---

Round 2 on 2026-12-29 by the same model, on the copy with the four repairs. Its five findings are repaired in the copy since, each with a case. Round 3 is still to come.

## Review of 024-server-disk-care, round 2

Proofs: `/private/tmp/claude-501/s/739684842211/scratchpad/c24/.git/tmp/proof24r2/run-proofs.sh` (sections R1-R4 and F1-F5; all with stand-in programs under `SERVER_SPACE_TEST_ROOT` / `SERVER_VAULT_TEST_ROOT`, no real disk, Docker, SSH or keychain access). `bash -n` passes on all three scripts; `/bin/bash` here is 3.2.57.

## Round 1 repairs

1. **`check --short` low exit** — holds. `SERVER_FREE_GB=10`, 5 GB free: `low server 5 10`, exit 3. The Mac path also still notifies when the same answer arrives with exit 3 (the new tests only feed exit 0; the proof fed exit 3 and the first pass logged `server disk low`).
2. **Shared-filesystem bots limit** — holds. `SERVER_FREE_GB=10`, `BOTS_FREE_GB=50`, both paths on `/dev/sda1`, 20 GB free: `server: 20 GB free of 100 GB, limit 50 GB, low`, exit 3.
3. **`show` reads every Docker limit name** — holds on the Python path (`defaultReservedSpace` = 10GB, `defaultReservedSpace`+`defaultMaxUsedSpace` = 30GB, `policy` = own-rules message), but the no-Python fallback remains wrong (finding 4).
4. **Backup before install/write** — holds for a failed backup copy: failing `cp` gives exit 4 with no conf, no installed script, no backup and unchanged daemon.json. A later failure after the backup is finalized still leaves changes behind (finding 5).

---

## P1: A slow or hung `space` answer holds the unlock lock and delays or stops later unlocks

- **Severity:** P1
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh:387` (and lock held through `run_locked` at lines 420-422), with unbounded `docker info`/`df` in `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:125,141`.
- **Input:** An unlocked pass whose `ssh_shared space` takes longer than a later pass's wait: proof `F1` makes `space` sleep 4 s and return `low server 1 99` with exit 3, then starts a locked pass while the first is in `space`. The real trigger is `server-space check --short` blocking in `docker info` or `df` (no timeout), or a slow remote answer.
- **What goes wrong:** The first pass holds the run lock while waiting for `space` (and later `osascript`); the second pass, which must send the key, cannot start until the first exits. Proof: `second_wait_s=5` and events are `space-start`, `space-end`, ..., `ssh:unlock` — the key goes out only after the check finishes. If the check hangs forever (the script even comments that a hanging server is expected), every later launchd pass waits 90 s and exits busy, so the vault is never unlocked again. This violates rule 2 and NFR-R01 ("A failed check never stops or delays an unlock").
- **Smallest repair:** Bound the daily query. Wrap the server's `docker info` and `df` calls in a short `timeout` (Debian/Ubuntu have coreutils), and/or run `ssh_shared space` under a Mac-side watchdog that kills only its own child PID after a few seconds. The query must not hold the unlock lock past a fixed deadline.

## P1: `update-door` can overwrite the live installed `server-vault` with a partial file and break the door

- **Severity:** P1
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh:255` (and `:261` for `server-space`), called by `update-door` at `:546`.
- **Input:** Existing server with a working `/usr/local/sbin/server-vault`, door and sudoers rule; run checkout `server-vault.sh update-door` while disk is full (proof `F3`: stand-in `install` writes a partial target and exits 1, modeling ENOSPC during copy).
- **What goes wrong:** `install_door` writes directly over `/usr/local/sbin/server-vault` before the door script and sudoers rule are installed or validated. Proof: `exit=1 installed_valid=no key_unchanged=yes`; the old door still points at `/usr/local/sbin/server-vault`, which is now `#!/bin/bash\nif` and fails to parse, so `status` and `unlock` through the SSH door stop working. The key file is untouched (rule 3 holds), but the existing unlock path is broken by a failed update. The same direct install also truncates the live file while an old process may still be executing it.
- **Smallest repair:** Install both programs to temporary names in `${SBIN}`, stage and validate the door and sudoers rule, and only then `mv` the staged files into place. On any failure remove the temporary files and leave the live programs/door/rule unchanged.

## P1: A failed Docker-root discovery on a custom `data-root` is reported as enough space on `/`

- **Severity:** P1
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:131-134`.
- **Input:** `/etc/docker/daemon.json` with `{"data-root":"/mnt/docker"}`, `/var/lib/docker` absent, `docker info` failing, `/` has 50 GB free on 100 GB while `/mnt/docker` has 1 GB free (proof `F5`).
- **What goes wrong:** `docker_root_dir` ignores the stored `data-root` and falls back to `/` when `docker info` fails. Proof: `ok server 50 15`, exit 0, with `df_paths=/`; `/mnt/docker` is never measured. A scheduler/check therefore reports enough space while the disk that actually holds Docker data is nearly full, violating rule 6 ("A failed measurement is never reported as enough space") and REQ-001/007 for any server that puts Docker data on a separate disk. This is a normal Docker setting (and setup preserves it).
- **Smallest repair:** When `docker info` gives no usable `DockerRootDir`, read `data-root` from `/etc/docker/daemon.json` before falling back to `/var/lib/docker` or `/`; if neither a configured path nor the fallback can be measured, exit 4 rather than reporting `ok`.

## P2: `show` without python3 still misreads Docker's other limit names and `enabled: false`

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:299-305`.
- **Input:** No `python3` on PATH (supported branch). daemon.json `{"builder":{"gc":{"enabled":true,"defaultMaxUsedSpace":"30GB"}}}` and `{"builder":{"gc":{"enabled":false,"defaultKeepStorage":"10GB"}}}` (proof `R3`).
- **What goes wrong:** The fallback grep only matches `defaultKeepStorage`/`defaultReservedSpace` and ignores `enabled:false`, `defaultMaxUsedSpace`, `defaultMinFreeSpace`, `policy` and case variants. Proof: active `defaultMaxUsedSpace` prints `cache limit: no limit`; disabled `defaultKeepStorage` prints `cache limit: 10GB`. Repair 3 made the Python path complete, but the no-Python path still gives a wrong answer.
- **Smallest repair:** In the no-Python fallback, cover all Docker limit names and `enabled:false`/policy rules (or print that the limit cannot be determined without python3 instead of a false value).

## P2: A failure after the backup step leaves a backup and a half-written installed script

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:529-535` and `:336`.
- **Input:** Existing daemon.json `{"log-driver":"json-file"}`; run `setup --server-gb 20 --cache-gb 10` while the `install` step fails partway (proof `F4`: stand-in `install` writes a partial target and exits 1, modeling a full disk).
- **What goes wrong:** Moving the backup before install fixed the round-1 copy-failure case, but a later failure still changes things: proof gives `exit=1 conf=no backup=yes installed=#!/bin/bash PARTIAL` with daemon.json unchanged. The `.before-server-space` file is left without any daemon change, and the live installed `/usr/local/sbin/server-space` can be left partial (real `install` writes the destination directly). This breaks "a refusal/failure changes nothing" for setup and can break the next scheduled check.
- **Smallest repair:** Stage the installed script and `server-space.conf` through temporary files, finalize/keep the backup only if the following commits succeed, and remove any staged or backup file on failure (or roll back the script/config if the final daemon rename fails). Use an atomic temp+`mv` for the installed script as well.

OPEN: 0 P0, 3 P1, 2 P2

---

# Round 3

On 2026-12-29 by `deepseek-v4.1-flash#high`, on the repairs of round 2. Findings 2, 3 and 4 are repaired after this round, each with a test case. Finding 1 stays open on purpose: the question goes out once a day, only after the server reported an open vault, and it ends after 20 seconds. launchd never runs the job twice at once, so only an unlock typed by hand in that moment waits.


Proofs: `/private/tmp/claude-501/s/739684842211/scratchpad/c24/.git/tmp/review24r3/run-proofs.sh` (sections R1, R3, R4, R5, N1, N2), `r2.sh` (R2 and N3), `r5-success.sh` (successful staged setup and `bash -n` on all three scripts). All use stand-ins under `SERVER_SPACE_TEST_ROOT` or `SERVER_VAULT_TEST_ROOT`, except the update-door checks which run the real script with stand-in `flock`, `visudo`, `useradd`, `usermod`, `id`, `install` and `mv`. `/bin/bash` is 3.2.57. No real disk, Docker, SSH, keychain or vault was touched.

## Round 2 repairs

1. **Slow/hung space question — time limit holds, lock hold does not.** Proof R1: a hung `space` stand-in (40 s) is ended by the watchdog, first pass exits 0, `space-answer` is removed, and exit 0 is unchanged. But while it waits, `run_locked` still holds `unlock.lock`: the second locked pass waits 22 s and its `ssh:unlock` event lands 22 s after `space-start`. See finding 1.
2. **update-door staging — holds for staging failures; final move failure uncovered.** `r2.sh` R2: `visudo` refusal exits 4, hashes of all live programs, door, rule and key are unchanged, no `.new` leftovers; a partial `install` failure exits 1 with the same unchanged tree and no leftovers. A failure of the last rename after the programs/door moved is finding 4.
3. **Docker data-root fallback — holds.** Proof R3: with `docker info` failing and `data-root: /mnt/docker`, `check --short` measures only `/mnt/docker` and returns `low server 1 15` with exit 3; when `df` fails for that path it exits 4 with `df cannot read /mnt/docker`.
4. **show without python3 — holds.** Proof R4: `cache limit: unknown without python3, read builder in /etc/docker/daemon.json` instead of a wrong limit.
5. **Setup staging — holds before commit, not inside commit.** Proof R5: failing `install` or `cp` exits 4 with no conf, no installed script, no backup, hidden temp or changed `daemon.json`. `r5-success.sh` confirms a successful setup keeps mode 600 on `daemon.json` and its backup, mode 755/644 on the script/conf, preserves all other settings and leaves no hidden temp files. A failure of the final daemon rename after the earlier renames is finding 3.

---

## P2: Hung space answer still holds the unlock lock for ~22 s and delays the next key

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/mac-unlock.sh:383` (watchdog inside `run_locked`, called at `:773` and `:811`)
- **Input:** An unlocked pass whose `space` answer sleeps 40 s; while it runs, a second pass needs the lock and the vault is locked: `run-proofs.sh` section R1.
- **What goes wrong:** The 20 s watchdog ends the hung SSH child and removes the answer file, but `ssh_control_space` runs inside the locked process. Proof output: `first_exit=0 second_exit=0 second_wait_s=22 space_file_left=no`, events `space-start 1798544202 ... ssh:unlock 1798544224`. The second pass's key is sent 22 s late, which still breaks rule 2 ("no delay before a key is sent"). It is a bounded delay, not a permanent stop, and normal launchd passes are 60 s apart, so a P2.
- **Smallest repair:** Keep the 20 s timeout, but take the space question out of the unlock lock: use a separate lock for the query, or run it after the locked pass has released the unlock lock, so a locked pass never waits on it.

## P2: setup with a lowercase/mixed-case `defaultkeepstorage` leaves two conflicting cache limits

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:416`
- **Input:** `/etc/docker/daemon.json` = `{"builder":{"gc":{"defaultkeepstorage":"20GB"}}}`; `server-space.sh setup --cache-gb 10` (`run-proofs.sh` section N1).
- **What goes wrong:** Output: `exit=0 daemon={"builder":{"gc":{"defaultkeepstorage":"20GB","enabled":true,"defaultKeepStorage":"10GB"}}}`. The `own` check and the show reader treat Docker names case-insensitively, but the merge only assigns the canonical `defaultKeepStorage` key and never removes the existing case variant. The new daemon.json holds both 20GB and 10GB for the same case-insensitive Docker rule, so the requested limit is not the single value and the old setting stays beside it.
- **Smallest repair:** Before setting `gc["defaultKeepStorage"]`, delete any key in `gc` whose `key.lower() == "defaultkeepstorage"`, then set the canonical key (keep refusing the other own rules as now).

## P2: A failed final daemon rename after staging leaves new script, new conf and a stray backup

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-space.sh:346`
- **Input:** Existing `daemon.json` = `{"log-driver":"json-file"}`; `setup --server-gb 20 --cache-gb 10` with `mv` failing only for the final `.../etc/docker/daemon.json` target (stand-in in `run-proofs.sh` section N2, modeling an immutable target or failed rename).
- **What goes wrong:** Output: `exit=1 conf=yes installed=yes backup=yes daemon={"log-driver":"json-file"} files_docker=daemon.json,daemon.json.before-server-space`. `commit_setup` moves the installed script, the settings file and the backup before the daemon file. When the last rename fails, setup exits nonzero with no message yet leaves all three changes plus a backup for a daemon that never changed. This breaks "a refusal changes nothing" and the round 2 repair for any failure after staging.
- **Smallest repair:** Do not finalize the script/conf before the daemon rename: keep them staged until `mv "$CANDIDATE" "$DAEMON_FILE"` succeeds, remove the finalized backup if that move fails, and either move the script/conf last or roll them back on failure, returning 4 with the refusal message.

## P2: A failed final sudoers rename in update-door leaves new programs and door with the old rule

- **Severity:** P2
- **File:line:** `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh:291`
- **Input:** Existing live programs, door and rule; `update-door` with valid `visudo` and `mv` failing only for the final `.../etc/sudoers.d/server-vault` target (`r2.sh` section N3).
- **What goes wrong:** Output: `exit=1 unchanged=no rule=old-rule`, with `server-vault`, `server-space` and `server-vault-door` all replaced by the new versions. The staging repair holds only until the move loop starts. On a pre-change server the old rule still allows `status` and `unlock` (so unlock is not broken), but the new door's `space` word is refused by the old rule, so the disk warning silently never works after an update that reported failure. Rule "leave live programs/door/rule unchanged on any failure" is not kept.
- **Smallest repair:** Keep the old destinations (or copies) until every rename has succeeded and restore the moved ones on failure, or move the rule and programs under a rollback guard; on any failed `mv` restore and exit 4.

OPEN: 0 P0, 0 P1, 4 P2

After the repairs: 0 open P0, 0 open P1, 1 open P2 left on purpose.
