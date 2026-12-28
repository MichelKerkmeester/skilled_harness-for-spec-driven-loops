# Review, third round: repair commit 301d75c (on 6abe675)

Scope: only `git show HEAD` (301d75c), judged finding-by-finding against the
round-2 report (`w/r1b/.git/review/report.md`). No tracked file changed; no
container, image, server, browser or claude session started. Proofs are
stand-in scripts under `.git/review/probes/` run against the shipped scripts
(host `dash` for `start-agents.sh`, host `bash` for `server-vault.sh`), kept
as `proof-*.out` beside this report. Per the brief, the lead's real-image
proofs (dash group kill on switch-off/stop, wall check vs six broken setups)
are not repeated.

**P0: none** in this commit. One P1 remains open, three P2s.

## Round-2 findings: does the repair hold?

- **P1-1 dash group kill — HOLDS** (lead-proven in the real image). The four
  group forms at `docker/start-agents.sh:64,65,67,72` now drop the `--`.
  Test-side protection is conditional on dash being installed (P2-3 below).
- **P1-2 guide image tags — PARTIAL.** Every docker-era compose in history
  extracts correctly (HEAD 1.1.0, aa7210f/669edcf/v4.2.2.3 1.0.0,
  `proof-guide-tag.out`): the intended 1.0.0↔1.1.0 upgrade and rollback now
  work. Pre-docker / no-line compose yields an empty tag argument (P2-2).
- **P1-3 installed server-vault never updated — PARTIAL, still open as P1.**
  Guide step 4 now names the reinstall, but too late and conditional (P1-1).
- **P2-1 log copy-truncate — PARTIAL.** The unbounded-growth loop is fixed
  (truncation now runs), at the price of silent log destruction on copy
  failure (P2-1 below).
- **P2-2 live symlink at app.log — HOLDS.** Periodic `rotate_file` now
  returns without unlinking (`start-agents.sh:108-110`); probe case E:
  symlink left in place, victim intact, and `prepare_log` (`:131-133`)
  replaces it with a private real file at the next start. Output written
  through the child's old fd after a swapper unlinked the original inode is
  lost exactly as in round 2 (the swapper's `rm`, not rotation) — no new break.
- **P2-3 mount_vault symlink — HOLDS.** Probe (`proof-mountvault.out`):
  symlink-to-dir, dangling symlink and regular file at `agents-home` all
  return 1 before any chown/chmod on that path; the outside target keeps
  mode 755 and its contents; missing folders are created (rc 0); all-real
  folders rc 0. Caller cleanup exists both ways: unlock closes the vault
  (`server-vault.sh:473-475`), setup aborts via the `finish` trap to
  `undo_setup` (`:522,:350-355`). Earlier folders in the loop are already
  chown/chmodded when a later one refuses — that is their intended end
  state inside the vault, and probe shows no call touches the target.
  Minor residual, not counted: the refusal prints no folder name
  (`:195-199` returns silently; `:423,:475` messages are generic).
- **P2-4 vault wall branch — HOLDS in stub form.** Fixtures now use the real
  bind-mount shape (empty Name, `docker-agents.vitest.ts:683-689`), the
  bots container id is explicit and empty is refused
  (`check-image.sh:130-138`, call sites `:424-425,:653-654`, test `:771`).
  Live call sites still pass `plain` only, as round 2's either/or allowed.
- **P2-5 idle spin, P2-6 startup symlinks, P2-7 real-folder owner/mode,
  P2-8 empty image list, P2-9 plain wall — HOLD** (unchanged by this commit;
  P2-6/P2-7 re-proven by probes E and mountvault above). **P2-10 tests**
  mostly hold; the dash hole remains in a new form (P2-3).

## P1-1 Upgrade step 4 installs the new vault script too late, and only conditionally

- Where: `INSTALL-GUIDE.md:1244-1247` — step 1 pull, step 2 both `npm ci`,
  step 3 `bots setup`, only then step 4: replace
  `/usr/local/sbin/server-vault` “when the update changed it, before the
  container starts on the new compose files”.
- What happens: step 1 already rewrites the host checkout's compose files
  (two `image:` lines at HEAD). The installed binary reads that compose dir
  from `/etc/server-vault.conf` (`server-vault.sh:73,208`). Between the pull
  and step 4, the Mac minute job (guide `:964` asks each minute; the door
  sudoers line `:270` execs the *installed* binary's `unlock`) or a reboot
  can run the old binary against the new compose. Old logic (669edcf
  `server-vault.sh:217-220`: one `docker image inspect` over a two-line
  capture) exits 3 with a newline-split “image … is not built yet” — the
  round-2 P1-3 failure, misdiagnosed. Two aggravators in the same step: the
  “when the update changed it” condition gives the operator no way to tell
  (no `cmp`/check command), so skipping it reproduces P1-3 in full after the
  next reboot; and “from the checkout root” does not say *on the server/host
  clone* (cf. guide §3.16 step 2, `:932`, where setup runs from the host
  clone) — run inside the container as step 3 is, it rewrites only the
  container's ephemeral `/usr/local/sbin`. Note `bots setup` itself starts
  no container (no docker invocation in `setup-steps.ts`/
  `setup-bootstrap.cjs`); the actors are the minute job/reboot and the long
  steps 2–3 window, plus any abort after step 3.
- Proof: `proof-upgrade-order.out` — old-logic simulation against the new
  two-line `--images` output captures both lines in one variable and returns
  rc 3 (“image skilled-bots:1.1.0↵skilled-bots:1.1.0 is not built yet”);
  new-logic control (`:226-234` dedup) rc 0. Step order and actors quoted
  from the lines above.
- Smallest fix: move the install to immediately after the pull (new step 2,
  before both `npm ci` runs), unconditional, and say “on the server, from
  the root of the host checkout”: delete “when the update changed it” — the
  install is idempotent.

## P2-1 Log rotation now empties the log whenever the copy fails, silently

- Where: `docker/start-agents.sh:120-124` — truncate runs regardless of the
  copy result; stderr of the copy is dropped (`2>/dev/null`).
- What happens: the round-2 unbounded-growth loop is fixed, but any copy
  failure — not just ENOSPC — destroys the only copy with no warning:
  (a) cp fails outright: 11 MB log → 0 bytes, no `.1`, no stderr.
  (b) ENOSPC-style partial copy: a truncated 2 MB `.1` is left looking like
  a rotation copy while the remainder is gone. (c) A mid-copy symlink swap
  (path replaced between the `:108` check and the truncate) makes `: >`
  follow the new symlink and empty its target. (d) `.1` as a directory:
  `rm -f` fails, cp copies into it, `chmod 600` lands on the directory, the
  log is emptied and the copy sits unreachable inside. The shipped test
  (`docker-agents.vitest.ts:319-335`) codifies (a) without requiring any
  warning. Space safety is bought correctly; silence, the partial `.1` and
  the missing re-check before truncating are the new breakage. Log-only
  impact, hence P2.
- Proof: `proof-log-rotate.out` under host dash running the verbatim
  extracted `rotate_file`: case A (cp stub exit 1) size 11000025→0, `.1`
  absent, stderr empty; case B partial-copy stub `.1`=2000000 bytes, log 0;
  case D swap-during-copy stub leaves the victim file at 0 bytes; case F
  `.1`-directory empties the log and chmods the directory; case C real-cp
  control rotates correctly (`.1` complete, mode 600).
- Smallest fix: on copy failure, remove the partial `.1` and warn on stderr
  naming the loss, and re-validate `[ -f "$rot_path" ] && [ ! -L "$rot_path" ]`
  immediately before `: > "$rot_path"`; if `.1` is still a non-file after
  the `rm` attempt, skip this round instead of truncating into it.

## P2-2 Guide tag commands pass an empty image name when compose has no such line

- Where: `INSTALL-GUIDE.md:1239` (forward) and `:1267` (rollback), both
  `docker tag … "$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')"`.
- What happens: when `compose.yaml` is absent or has no matching line, grep
  yields nothing and `docker tag` receives an empty source/target — a cryptic
  docker error instead of a named cause, and no safety copy. Reachable in
  the guide's own rollback flow: `:1267` says `git checkout <old tag>` first;
  for an old tag from before the docker folder existed (v4.2.2.2: the path
  `docker/compose.yaml` is not in that tree at all — docker arrived in
  v4.2.2.3), the checkout removes `compose.yaml`, so the tag and the
  following `up -d --no-build` in the same sentence cannot run. Every
  docker-era compose (34daf3a→HEAD) extracts correctly, so this is the
  pre-docker/no-line edge, hence P2 rather than a reopened P1-2.
- Proof: `proof-guide-tag.out` (stub docker recording argv): HEAD, aa7210f,
  669edcf, v4.2.2.3 all extract `skilled-bots:1.1.0`/`1.0.0` correctly in
  both directions; v4.2.2.2 (extraction fatal: path not in tree), a
  synthetic no-line compose, and a variable-form image line all produce
  `docker tag <> <skilled-bots:before-upgrade>` / `<…> <>`, rc 1.
- Smallest fix: capture the name first and refuse loudly when empty, e.g.
  `name="$(grep -m1 'image: skilled-bots:' compose.yaml | awk '{print $2}')"; test -n "$name" || { echo "compose.yaml names no skilled-bots image (missing file or pre-docker tag) — tag the running image by hand"; exit 1; }`,
  and bound the Docker rollback sentence to old tags that contain a compose
  file (first docker tag onward).

## P2-3 Start-script tests skip green when dash is missing

- Where: `backend/tests/docker-agents.vitest.ts:36-40,223` —
  `DASH` from `/bin/dash`|`/usr/bin/dash`; `describe.skipIf(DASH === undefined)`
  wraps the whole `docker/start-agents.sh` describe (`:223-~605`, 17 `it`
  blocks incl. the grandchild cases); `START_SHELL` fallback `'/bin/sh'`
  (`:37`) is then dead code (all spawn sites `:138,549,562` are inside the
  skipped describe).
- What happens: exactly the round-2 P2-10 hole in a new shape. On a host
  without dash, every start-script case skips, the suite still exits 0, and
  the `console.warn` (`:39`) does not appear in the default reporter output
  (`proof-dash-skip.out`: forced-undefined replica, “1 passed | 1 skipped”,
  exit 0, no warning line) — so the dash-specific kill-form regressions the
  repair exists to prevent can return unnoticed on such a host. Where dash
  is present the tests do run under dash: that part holds.
- Proof: line-by-line above plus the replica run. Replica forced
  `DASH=undefined` as a stand-in for a dashless host (this host has
  `/bin/dash`, so the shipped file itself runs its cases here).
- Smallest fix: keep the skip for the script cases but add one unskipped
  guard outside the describe — `it('dash is installed for the start script cases', () => expect(DASH).toBeDefined())` — so a dashless run goes red instead of green-silent.

## Checked and found right

- Dash kill forms (`start-agents.sh:64-72`, `--` dropped) and the wall
  check's explicit bots-id refusal (`check-image.sh:135-138`) — lead-proven /
  by construction above, not repeated.
- Log privacy under the new subshell umask: partial and complete `.1` are
  mode 600 (`proof-log-rotate.out` cases B/C); successful rotation and the
  live-symlink/`prepare_log` pair behave (cases C/E).
- `server-vault.sh` empty-image refusal and dedup (`:226,234`), pipefail —
  unchanged, control case in `proof-upgrade-order.out` rc 0.
- No new path from an agents session to bots state/checkout/logins in
  either compose form was introduced by this commit (diff touches no mount,
  network, user or capability lines).

## Unknown

- Whether real `claude remote-control` children stay in the leader's
  process group (unchanged since round 2; sufficiency of the group kill
  needs the live trial the lead ran for the switch/stop cases).
- Whether the author's Mac lacks `/usr/bin/dash` — round 2 recorded
  `/bin/sh`=bash there; this host has `/bin/dash`, so P2-3 is proven for
  dashless hosts generally, not for that machine specifically.

OPEN: 0 P0, 1 P1, 3 P2
