# Review round 4 — repairs 39–42 (strict, read-only)

Method: read `goal.md`, `spec.md`, `acceptance-criteria.md`, `scratch/contract.md`,
repairs 39–42 in `scratch/lead-findings.md`, and rev3's `REVIEW.md` with its probes.
Read `git diff HEAD` for `runtime/lib` and `runtime/tests/serve.vitest.ts`, the code
around each change and its callers (`serve-seams.ts`, `installer.ts`), the
`An unlock you cannot explain` paragraph in `INSTALL-GUIDE.md:948-953` against the
`setup` verb of `server-vault.sh`, and `mac-unlock.sh init`/`pair` for step 3.
No repository file changed; no `sw-vt` container touched; no real
tailscale/osascript/launchctl/ssh started; no Docker item created (none needed).

## Verdicts per repair

- **39 holds.** `loadPersisted` (`serve.ts:839-861`) anchors a never-ran job at the
  file's `updatedAt` when fire/start/due are all absent and `nextFireAt` is present
  (`serve.ts:850`). The old writer only wrote `nextFireAt` for a waiting runtime,
  whose next fire is after `updatedAt`, so the anchor is ≤ the first missed fire.
  Rev3 probe A and probe2 A now fire once (see Probes).
- **40 holds for installer-mediated install/change/pause, not for enable.**
  `markLoaded` stamps `loadedAt` only in the seams `bootstrap` verb
  (`serve-seams.ts:188-191,346`). Installer install always bootstraps
  (`installer.ts:1831`), and a normal installer pause bootouts the marker
  (`installer.ts:2067-2071`), so installer enable bootstraps and stamps
  (`installer.ts:2023-2024`). Probes A, B, H pass. The gap is P1-1 below.
- **41 holds within its stated limit.** `schedule` keeps a stored due up to a day
  ahead and clamps beyond (`serve.ts:991`). Rev3 probe2 G now shows no duplicate;
  a >1-day step back still duplicates (rev4 probe G) — that is the repair's stated
  boundary ("up to a day ahead is kept"), not counted.
- **42 steps 1–3 work; step 4's order is wrong.** Step 2's delete satisfies setup's
  existing-vault refusal (`server-vault.sh:378`); after `lock` the sealed place is
  re-sealed by `seal_place` (`server-vault.sh:156-165,390`), the door and conf are
  overwritten (`server-vault.sh:411-412`), and the freed space passes the size check.
  Step 3 works: `init` regenerates a missing `vault.key` and reuses `ssh_key`
  (`mac-unlock.sh:417-449`), and `pair` overwrites `known_hosts`/`server.conf`
  (`mac-unlock.sh:556-566`). Step 4 is P2-2 below.

## P0

None found. No key reaches a disk, argument, environment, log or message in the
39–42 changes (marker and state carry only timestamps); no new door, vault or
container path is opened.

## P1

### P1-1. Repair 40: an enable that does not bootstrap inherits the old anchor; so does a direct edit while down

- Files: `serve-seams.ts:326-332` (`enable` only removes the hold; never stamps),
  `:188-206` (stamp only via `bootstrap` at `:346`); `installer.ts:2019-2027`
  (enable bootstraps only when `!isLoaded`). The comment at `serve-seams.ts:195`
  ("Each install, change and enable writes the marker anew") is false for enable.
- What happens: `known = max(persisted due, loadedAt)` (`serve.ts:975`) can only move
  forward when bootstrap stamps. Two change paths never bootstrap:
  1. **Enable while still loaded.** If a job is held-disabled with its marker still
     present — a crash/power loss between the installer's `disable` and `bootout`
     (`installer.ts:2067-2071`, likewise the install-hold pair at `:1809-1815`), or a
     seam-level `disable` — then `bots enable` removes the hold, sees the label
     loaded, skips bootstrap, and reports success with the old marker. On the next
     serve start the fires missed during the pause run once: a paused job runs.
  2. **Direct plist edit while serve is down.** Serve accepts the edited file at the
     next scan (it computes the signature at `serve.ts:914` and re-anchors edits made
     while up at `:930-943`), but no signature is persisted, so an edit made while
     down inherits the old due and the new schedule's already-passed fire today runs
     at restart, consuming the real one.
- Probes (rev4 `probe.mts`): C seams disable+enable while down → 1 spurious attempt;
  E installer-enable logic after disable-only → `isLoadedAtEnable:true`, 1 spurious
  attempt; D direct edit 9→8 while down → 1 spurious attempt at Jan 4 10:00.
  Controls A (installer bootout+bootstrap change), B (installer disable+bootout,
  enable+bootstrap), H (change, then a new-schedule fire missed) → 0, 0, 1 as owed.
  Rev3's probes B and C2 fail the same way on the second run for the same reason.
- Smallest repair: in the seams `enable` verb, when the label was in the held set,
  `markLoaded` after removing the hold (stamps only an actual unpause, so an
  idempotent enable keeps its catch-up). For the direct edit, persist each job's
  signature in `writeState` and drop the persisted due on first scan when it differs.

## P2

### P2-1. The "paused and enabled" test never pauses or enables

- File: `runtime/tests/serve.vitest.ts:347-372`. Both cases do exactly bootout +
  rewrite plist + bootstrap (`:358-361`); neither calls `disable`/`enable` (seams or
  installer), so the test proves the bootstrap stamp but not the pause→enable path
  its name claims — and cannot catch P1-1. Smallest repair: drive the case through
  `disableSchedule`/`enableSchedule` (or seams disable+enable), or rename it to the
  bootout+bootstrap path it exercises.

### P2-2. Guide step 4 orders new logins before the restore that §3.14 constrains

- Files: `INSTALL-GUIDE.md:953` ("Make new logins and restore the backup") against
  `INSTALL-GUIDE.md:786-789` and `host-backup.ts:959-961`.
- What happens: restore refuses a state root that already holds bot data and must run
  before jobs are installed; file-backed secrets come back inside the backup. Read as
  written, new logins/secrets are made first and the restore then either refuses
  (`restore-state-not-empty`, changes nothing — recoverable by clearing the root) or,
  where it runs, puts the replaced file-backed secrets back. Smallest repair: reorder
  step 4 — restore the backup first, then make new logins and replace every secret
  the backup brought back, before the first schedule.

## What was probed, with results

- Rev3 probes, second run (`out/rev3/probe.mts`, `probe2.mts` via tsx):
  A old-never-ran → 1 attempt (39 fixed); probe2 G clock-back → attempts stay 1
  (41 fixed); B changed-while-down and probe2 C2 pause+enable-while-down → still 1
  spurious attempt each via non-bootstrap paths (P1-1); E/F/J unchanged (accepted
  not-repaired items from rev3, outside 39–42).
- Rev4 probe (`out/rev4/probe.mts`): A installer change while down → 0 attempts;
  B installer pause+enable while down → 0; C seams disable+enable → 1 spurious;
  D direct edit → 1 spurious; E enable-when-loaded → 1 spurious; H change then
  new-schedule fire missed → 1 owed attempt. F: a hand-written old state with an
  unparseable `nextFireAt` string still anchors at `updatedAt` — probed, not counted:
  the old writer only wrote ISO `nextFireAt` or omitted it, so it needs a hand-corrupt
  file. G: >1-day clock-back duplicates, the stated 41 boundary.
- Tests: `tests/serve.vitest.ts -t "catch up"` → 8 passed. Full single file → 49
  passed, 1 failed (`three starters racing`, a pre-existing lock race untouched by
  39–42; it failed under concurrent machine load and passes alone in 2 s).
- `git status` unchanged by this review.

COUNTS p0=0 p1=1
