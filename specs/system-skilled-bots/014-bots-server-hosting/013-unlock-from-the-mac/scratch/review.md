# Closing review of phase 013

This check by the second model closes `review-1-scripts.md`, `review-1-guide.md`, `review-2.md`, `review-3.md` and `review-4.md`. It read only the repairs 43 to 45. Reviews 1 to 3 read the whole build.

## Review round 5 — repairs 43–45 (strict, read-only)

Method: read repairs 43–45 and the “Not repaired” paragraph in
`scratch/lead-findings.md:107-111`, rev4's `REVIEW.md`, the `enable` verb in
`runtime/lib/serve-seams.ts:326-334` with `markLoaded`/`isServeLabelLoaded`
(`:184-191`), its installer callers (`runtime/lib/installer.ts:2019-2027`,
`:2066-2075`), the changed case in `runtime/tests/serve.vitest.ts:347-376`,
step 4 under `An unlock you cannot explain` in `INSTALL-GUIDE.md:948-953`
against §3.14 (`INSTALL-GUIDE.md:786-803`) and `host-backup.ts:512-546,959-961`,
plus the anchor in `serve.ts:975-993` that the repairs answer to. Probed with
`out/rev5/probe.mts` (tsx) and one targeted vitest run; no repository file
changed (`git status` count unchanged), no whole suite run.

## Verdicts per repair

- **43 holds; no new fault found.** `enable` now stamps only when the label
  was in the held set *and* is loaded (`serve-seams.ts:331`:
  `held.delete(label) && isServeLabelLoaded(...)` → `markLoaded`,
  `:188-191`), then persists the held set (`:332`). That closes rev4 P1-1
  path 1: probe H replayed the installer leg (`installer.ts:2019-2027` —
  enable, `print` says loaded, bootstrap skipped) after a disable-only pause
  and the restart owed 0 attempts; probe F (seams disable+enable) likewise 0,
  against probe G's no-stamp control at 1 attempt. Checked for new faults:
  an idempotent enable does not restamp (probes B, E2 second enable
  unchanged), so owed catch-up after plain downtime is not stolen; a
  held-but-unloaded job gets no marker from `enable` alone and relies on the
  caller's bootstrap, which stamps (probe C; `installer.ts:2023-2024`, and
  the existing installer-leg test at `serve.vitest.ts:1120-1122`); stamping
  before persisting the held set is retry-safe — a crash or failure in
  between leaves the hold in place and the next enable restamps, while serve
  skips held labels (`serve.ts:901-904`) so no fire escapes in the window.
  Probe D (held+loaded, plist deleted by hand): no stamp, but with no plist
  the serve scan cannot run the job at all (`serve.ts:880-908`), and an
  installer reinstall bootstraps and stamps — that corner belongs to the
  hand-edit family below, not a separate fault.
- **44 holds; no new fault found.** The case now drives the seams verbs it
  names (`serve.vitest.ts:348-349`): full pause `disable, bootout, enable,
  bootstrap` in the installer's own order (`installer.ts:2067-2073` then
  `:2019-2024`), and a half pause `disable, enable` with no bootstrap. The
  half-pause row does catch a regression of 43: the marker starts as `{}`
  with no `loadedAt` (`writeServeJob`, `:178`), so the assertion at
  `:366-367` (`loadedAt >= before`) can only pass if `enable` stamped, and
  `enable` stamps only if `disable` really held the label. The hand-move of
  the marker onto the fake timeline (`:369`) before the restart assertion
  (`:373`) is the same piecewise technique rev4 accepted for repair 40: the
  stamp leg is proven in real time at `:367`, the serve-honours-`loadedAt`
  leg (`serve.ts:975`) at `:371-374`. Targeted run:
  `vitest run tests/serve.vitest.ts -t "owes nothing from before"` → 3 passed.
  One test-completeness gap remains (P2-1 below); it does not change today's
  verdict — the current conditional is correct by probe B/E2.
- **45 holds; no new fault found.** Step 4 now reads: start again at step 1
  of the setup part, “restore the backup inside the container before any
  login. Then make each login new and replace every secret the backup
  brought back, before the first schedule” (`INSTALL-GUIDE.md:953`) — exactly
  rev4 P2-2's prescribed order. It satisfies §3.14's constraints: restore
  refuses a non-empty state root (`host-backup.ts:959-961`; folders, the
  index, `host.json` and setup files do not count, `:512-546`), must precede
  installed jobs (§3.14, `INSTALL-GUIDE.md:788`), and file-backed secrets
  come back inside the backup while keychain secrets and executor logins
  must be made again (`:786,801-802`) — all now after the restore and before
  the first schedule. The insertion point exists in the setup flow: the
  container is started and the checkout cloned before the login table
  (`INSTALL-GUIDE.md:923-932`). The replaced-logins sentence at `:948` is the
  statement of what must be replaced; step 4's explicit order governs when.

## The “Not repaired” paragraph (`lead-findings.md:111`)

**True in substance, and not counted.** The behaviour stands: no signature
is persisted (`serve.ts:851-856` persists only due/fire/start/exit), so a
plist edited by hand while serve is down keeps the old persisted due and can
fire once for a time already past under the new schedule (probe I: 1 attempt;
`serve.ts:975-993`). No command makes that edit: the only writers of a job
file are the installer transaction (`installer.ts:1824` move, then `:1831`
bootstrap, which stamps) and the enable leg (`:2019-2024`); a held or
unloaded result is skipped by the serve scan (`serve.ts:901-908`) until a
stamping bootstrap. Hand-writing a plist is an unsupported way of use — the
scheduling rules forbid it outright: “Never write a plist or call launchctl
by hand. Only the installer does” (`skilled-bot-scheduling/SKILL.md:66`, same
at `skilled-bot-scheduling/README.md:49`). The systemd clause also holds on
the repo's own rendering: calendar timers are `Persistent=true`
(`systemd-render.ts:276`), so an elapsed trigger under an edited calendar
fires on start there too. Because the path is unsupported, this is neither
P0 nor P1 for a supported way of use, and it is not counted below.

## P0

None found. The 43–45 changes move only a `loadedAt` timestamp
(`serve-seams.ts:190`); no key reaches a disk, argument, environment or log,
and no new door, vault or container path is opened.

## P1

None found. Repair 43 closes rev4's P1-1 enable path including the installer
leg (probes F, H); the remaining direct-edit path is the unsupported
hand-edit above, not a P1 for a supported way of use.

## P2

### P2-1. The “owes nothing” case has no negative row for an unheld enable

- File: `runtime/tests/serve.vitest.ts:347-376`. Every row ends with a verb
  that legitimately stamps (bootstrap, or enable-of-held), so nothing would
  catch a regression that dropped the `held.delete` condition at
  `serve-seams.ts:331` and stamped on every enable — which would swallow a
  legitimately owed catch-up fire after plain downtime (probe G shows that
  fire is owed). Current code is correct (probes B, E2), so this is a test
  gap, not a live fault. Smallest repair: add a row that enables an unheld,
  loaded job with a sentinel `loadedAt` and asserts the marker is unchanged
  (then hand-move it as `:369` does).

## What was probed, with results

- Rev5 probe (`out/rev5/probe.mts` via tsx): A held+loaded enable stamps and
  clears the hold; B unheld+loaded enable leaves the sentinel marker; C
  held+unloaded enable creates no marker, caller's bootstrap stamps; D
  plist-gone enable does not stamp (job cannot run without a plist); E2
  double enable stamps once only; F half-pause enable → restart 0 attempts,
  next fire next day 09:00; G no-stamp control (held file cleared by hand)
  → 1 attempt, marker still `{}`; H installer-leg replay after disable-only
  (`isLoadedAtEnable:true`, bootstrap skipped) → stamp from enable, 0
  attempts; I hand edit while down → 1 attempt (the not-repaired behaviour).
  F/H hand-move the marker to the fake timeline after asserting the real-time
  stamp, mirroring `serve.vitest.ts:367-369`.
- Tests: targeted `serve.vitest.ts -t "owes nothing from before"` → 3 passed,
  48 skipped. No whole suite run, per instructions.
- `git status` unchanged by this review (21 entries before and after probes).

COUNTS p0=0 p1=0
