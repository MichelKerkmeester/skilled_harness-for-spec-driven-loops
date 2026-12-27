# Review round 3 — repairs 31–38 and fresh-eyes pass (strict, read-only)

Method: read `goal.md`, `spec.md`, `acceptance-criteria.md`, `scratch/contract.md`,
repairs 31–38 in `scratch/lead-findings.md`, then the code around each change and its
callers. For 36–38 used `git diff HEAD -- serve.ts serve.vitest.ts`. Re-read
`server-vault.sh`, `mac-unlock.sh`, `docker/compose.vault.yaml` and INSTALL-GUIDE §3.16
plus the upgrade way-back line. No repository file changed; no `sw-vt` container touched;
no cryptsetup probe with mapper `server-vault`; no real tailscale/osascript/launchctl/ssh
started; no Docker item created (none needed).

## Repairs 31–35: verified present at the cited places

- **31** — INSTALL-GUIDE.md:1219 now carries the vault form
  (`-f compose.yaml -f compose.vault.yaml up -d --no-build`) beside the plain line.
- **32** — server-vault.sh:305 checks pipe key length 32–512 before `luksKillSlot`/`luksAddKey`;
  test `stores no short key even when one stands in the pipe` (server-vault.vitest.ts:941) exercises it.
- **33** — server-vault.sh:218-221 returns 3 when the image is missing (no `up` is counted);
  mac-unlock.sh:776-784 sets `BOTS_DOWN=1` on rc 3 and retries the unlock each later pass
  (test at mac-unlock.vitest.ts:666). Rc 4 correctly does not set `BOTS_DOWN` (no rc-4 path
  leaves the vault open: mount failure closes it again, server-vault.sh:460-463).
- **34** — mac-unlock.sh:932 `remove-job` drains via `run_locked drain` after bootout+plist removal;
  `add-address` is routed through `run_locked` (mac-unlock.sh:956-959).
- **35** — `check_leaks` (swap refusal + `|/bin/false` core_pattern, server-vault.sh:140-152)
  runs before any key is read: setup :379, pair :435, unlock always :446 and again locked :456.

Fresh-eyes pass found no P0: keys travel only on stdin/fd/pipe (server-vault.sh:180, 279,
307-308; mac-unlock.sh:363), never argv/env/log/notification (suites search planted secrets);
door accepts exactly `status`/`unlock` as whole strings with sudoers limited to those two
(server-vault.sh:244-261, tests :801); `restrict,from=...` keeps shell/forwarding off;
compose.vault binds every kept folder (incl. tmp/var-tmp/logs) under sealed
`/srv/bots-vault`, `read_only`, Docker logging `none`, healthcheck output to `/dev/null`;
setup/pair/unlock/lock crash windows all leave either no vault file (pre-rename, trap undo)
or a recovery-key-openable vault with door+conf already written, so repair is always
`unlock` with the recovery key then `pair`. The accepted `locked`-verb bypass
(lead-findings, "Not repaired") was judged acceptable: it needs the key file's owner.

## P0

None found.

## P1

### P1-1. Old state file: a job that never ran is still forgotten on upgrade

- File: `.skilled/skills/system-skilled-bots/runtime/lib/serve.ts:838-852` (`loadPersisted`).
- What happens: anchors are `max(dueAfterAt, lastFireAt, lastStartAt)` (:844-848). A pre-36
  state file for a never-run job has `lastFireAt`/`lastStartAt` null and carries its only
  evidence in the runtime entry's `nextFireAt` (and top-level `updatedAt`), which the loader
  ignores. `schedule` then anchors at now (:990) and overwrites `dueAfterAt` with now,
  erasing the missed first fire — exactly repair 36's bug, surviving for crash-left state
  files from the old code (the power-loss case of repair 37).
- Probe (probe2.mts case A): hand-written old-style state, daily 09:00, `nextFireAt` 09:00,
  restart at 10:00 → 0 attempts, `dueAfterAt` rewritten to 10:00.
- Smallest repair: in `loadPersisted`, when no due/fire/start anchor is finite but the entry
  has a parseable `nextFireAt` later than the file's `updatedAt`, anchor `dueAfterMs` at
  `updatedAt` (last tick ≤ first fire). Jobs with fire/start anchors keep current behaviour.

### P1-2. First-scan `dueAfterAt` inheritance is blind to changes made while serve is down

- Files: `serve.ts:910` (signature computed), `:926-935` (in-process change handled),
  `:942-946` (only a live scan advances due for non-active jobs), `:977` (first scan trusts
  persisted due), `:1137-1159` (`writeState` stores no signature and no last-scan status).
- What happens: the state file records neither the job document's signature nor whether the
  job was active at last write. Anything that happens entirely between serve processes is
  invisible at the next first scan:
  - **Changed/reinstalled while down:** reinstall with a new calendar time while down, restart
    later that day → the new schedule inherits the old anchor, the first fire of the *new*
    schedule that already passed today fires immediately at restart (wrong hour) and consumes
    today's real fire. Probe (probe.mts case B): 09:00→08:00 while down, restart Jan 4 10:00
    → 1 spurious attempt. The same hole covers a crash during the child-stale window
    (signature updated in memory at :928, never persisted).
  - **Paused and re-enabled entirely while down:** no scan ever sees the pause, so
    `dueAfterMs` stays at first-seen and missed fires run once on restart, contradicting
    repair 38's "a paused or unloaded job is owed nothing for that time". The new test
    (serve.vitest.ts:347) only pauses *while up* (tick advances due), then enables while down.
    Probe (probe2.mts case C2): disable+enable via serve seams entirely between processes →
    1 attempt at restart. (Pause-while-up, removal-while-up, change-while-up, and
    enable-while-down after pause-while-up all behave correctly; verified by reading +
    existing tests.)
- Smallest repair: persist each job's signature in `writeState`; on first scan, if the stored
  signature differs from the current document's, drop the persisted due (`null` → now). For
  the pause case, make serve-seams `disable`/`bootout` stamp `dueAfterAt=now` into an existing
  serve-state file (a live serve's next scan already advances it, so the stamp only matters
  while serve is down and is then loaded by the next start).

## P2

### P2-1. Refused-start handling contradicts itself between sync refusal, restart, and async spawn error

- Files: `serve.ts:1040` (`refuseStart` advances calendar `nextFireMs` past the owed fire),
  `:1119-1120` (due advanced at start, before any spawn error is known), `:1088-1094`
  (async spawn-error settle never restores it).
- What happens: (a) pre-spawn refusal (host settings file, :1046-1050): `dueAfterMs` is
  preserved on disk but `nextFireMs` skips to tomorrow in-process — fixing the file and
  ticking does not retry; a restart does. Probe E: fix+tick same process 0 attempts,
  restart 1 attempt. (b) Synchronous spawn throw behaves like (a). (c) Asynchronous spawn
  `error` (the realistic missing-binary case) consumes the catch-up durably: restart does
  not retry. Probe F: throw → attempts 1 then 2 after restart, due unchanged;
  async-error → attempts 1 then 1, due advanced to run time.
- Smallest repair: in the spawn-error settle for calendar jobs, restore the pre-start
  `dueAfterMs` and set a throttled retry (`nextFireMs = now + throttle`, honoured in `act`),
  matching the sync path; and have `refuseStart` leave `nextFireMs` at the owed fire with
  the same throttle hold instead of the next calendar fire.

### P2-2. Clock moved back across a restart runs the job twice

- File: `serve.ts:990` (`runtime.dueAfterMs = Math.min(dueAfterMs ?? nowMs, nowMs)`).
- What happens: job runs at 09:00 (`dueAfterMs`=09:00 persisted), clock steps back to 08:30,
  serve restarts, clock reaches 09:00 again → second run. The clamp trades this duplicate
  for not silencing the job when the persisted instant is ahead of a corrected clock.
  Probe G: attempts 1 → 2 after back-step + restart + 09:00 tick. (Back-step without
  restart does not duplicate: in-memory `nextFireMs` is already tomorrow.)
- Smallest repair: clamp only implausible futures (e.g. dueAfter more than a day ahead of
  now, i.e. corrupt/forward-jumped state) and honour the stored due otherwise.

### P2-3. Unreadable job: owed fires preserved across a restart but forgotten in-process; exemption key mismatch

- Files: `serve.ts:945` (unreadable exempt from due advance), `:977-979` (reappearance after
  first scan re-anchors to now and clears `lastFireMs`), `:888/:893` (read/parse failures keyed
  by filename stem) vs `:907` (interpret failures keyed by real label).
- What happens: a job that becomes unreadable while serve is up, then is fixed while serve
  stays up, loses fires missed during the gap; the identical gap straddling a restart catches
  up once (probe H: corrupt while down → restart → fix while down → restart = 1 attempt).
  Also, for read/parse failures the note key is the filename stem, so if it differs from the
  persisted label the :945 exemption misses and due advances anyway.
- Smallest repair: treat reappearance after an `unreadable` note like a first scan for due
  (subject to P1-2's signature check), and key read/parse notes by the persisted label when
  one exists for that file stem.

### P2-4. Guide incident steps never rotate a possibly compromised Mac key

- Files: INSTALL-GUIDE.md:946-948 (unexpected-unlock steps end at "install the job again"),
  mac-unlock.sh:13/:417-436 (`init` never overwrites `vault.key`; no rotate verb).
- What happens: if the unexpected unlock really was a started copy that received the key,
  the copied slot-1 passphrase stays valid for that snapshot (rotation cannot fix the
  snapshot, but stops future copies of the vault file from opening with the same key).
  The guide's checks read clean on the real server either way, and with same-key reinstall
  nothing ever changes slot 1.
- Smallest repair: add one paragraph — when an unlock cannot be explained, rotate: stop the
  job, write a fresh 64-hex `vault.key` (0600) on the Mac, `sudo server-vault pair` on the
  server, then `mac-unlock.sh pair` (door SSH key unchanged, so no `--ssh-key` needed).

## Health check after a clean stop (repair 37) — judged sound

`checkServe` (serve.ts:1248-1263) still fails closed on the retained state file: pid must be
alive, start token must match (lock-file fallback at :1235-1247 finds no lock after a clean
stop), and state must be fresh. Probe J: after `stop()`, state file exists and
`checkServe` with a dead pid returns `ok:false` kind `process`. No fault; no new test in
36–38 asserts this directly (existing reused-pid test at serve.vitest.ts:789 covers the
token half).

## What was probed, with results

- Existing suites: `tests/serve.vitest.ts -t "catch up"` → 5 passed. Full
  `server-vault.vitest.ts` + `mac-unlock.vitest.ts` → 69 passed, 1 skipped
  (real-cryptsetup describe needs root-on-Linux env).
- `out/rev3/probe.mts`, `probe2.mts` (fake spawner/clock over `lib/serve.ts`, jobs in temp
  dirs): A old-never-ran 0 attempts (P1-1); B changed-while-down 1 spurious attempt (P1-2);
  C paused-while-up→enabled-while-down 0 attempts (correct, matches new test);
  C2 pause+enable entirely while down 1 attempt (P1-2); E refused host-env: fix+tick 0,
  restart 1 (P2-1); F sync-throw retries after restart, async-error does not (P2-1);
  G clock-back across restart duplicates the 09:00 run (P2-2); H unreadable-while-down then
  fixed = 1 attempt across restart (P2-3); J health-after-clean-stop fails as `process`.
- lockf order probe (`out/rev3/lockprobe/`): a waiter queued before `remove-job`'s drain
  acquires first on this Mac, so no queued-waiter bypass of the drain was confirmed.
- `git diff HEAD` for serve.ts/tests read in full; `git status` unchanged by this review.

COUNTS p0=0 p1=2
