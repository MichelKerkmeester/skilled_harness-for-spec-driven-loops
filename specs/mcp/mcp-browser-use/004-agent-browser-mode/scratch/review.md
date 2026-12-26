# Review round 3 — browser-auto-update.sh, its two callers, install.sh, doctor.sh (004-agent-browser-mode)

Scope read in full: spec.md, plan.md, goal.md; `S/shared/scripts/browser-auto-update.sh` (1293 lines), `S/mcp-bladebro/scripts/auto-update.sh`, `S/mcp-agent-browser/scripts/auto-update.sh`, `S/mcp-agent-browser/scripts/install.sh`, `S/mcp-agent-browser/scripts/doctor.sh` (S = `.skilled/skills/mcp-browser-use`); round 2 (`round2.md`, findings N1–N5); all 42 round-6 transcripts plus `run.sh`, `inside.sh`, `trials.sh` in `/private/tmp/claude-501/s/388264829090/scratchpad/ab/`. No repo file changed by me; writes only in my scratchpad (`/private/tmp/claude-501/s/328115803033/scratchpad/rev3/`).

Method: waited for `run6.log` to end with `ALL-ENDED` before any container of my own. No browser on this Mac (host checks were `/bin/bash -n`, `shellcheck -S warning`, greps, and a ps/awk-only extraction of doctor's `test_processes` — no browser program run). One container probe `sw-rev3-updater-1` (`--rm --cap-drop ALL`, seccomp filter from my work copy, repo skill dir mounted read-only, `run.sh`/`inside.sh`/`trials.sh` copied to my work folder first) for finding R3-1 below. Provenance: transcript headers carry shared `751cbc2ee388af77`, agent caller `49f2ac50dbab77d5`, bladebro caller `b848b33bdd288988` — all match the full hashes I computed on the current files, so round 6 describes the current code.

## Findings

### R3-1 — P2 — N1 repair leaves the uninstall window: a session started at the `uninstall` call is still replaced underneath
- Files/lines: `browser-auto-update.sh:1026-1030` (stage, then daemon re-check), `:1032` (records removed), `:1033-1034` (`uninstall_first`), `:994-998` (`uninstall_first` runs `npm uninstall` under `bounded 120`). Between the re-check and the removal completing there is a seconds-wide window (record removal plus the npm uninstall process itself), unlike the update path's check-then-instant-renames at `:962-971`. Round 2's N1 hazard (new client talking to the old daemon, comment `:351-354`) is therefore narrowed from the stage duration to the uninstall duration, not closed: a session that opens in this window is running when the standing package is deleted and replaced.
- Showing run (container `sw-rev3-updater-1`, probe in `<work>/probe-inside.sh`, output in `<work>/out/probe-uninstall-window.txt`: hand-installed unrecorded `agent-browser@0.45.1`, fake `npm` that opens session `uninstallwin` through the standing bin when `uninstall` is called, then execs the real npm; `install.sh` then ran normally):
  ```
  hand exit=0 version=0.45.1 record=none
  2026-12-26T17:37:19Z removed 0.45.1, which had no record
  2026-12-26T17:37:21Z installed: 0.45.1
  install exit=0 version=0.45.1
  order.log:
  fake npm: uninstall called, starting session now
  [agent-browser] launched browser
  ✓ about:blank
  fake npm: session open attempt done, now the real uninstall
  agent processes after install:
      507 /work/uninstallwin/prefix/lib/node_modules/agent-browser/bin/agent-browser-linux-arm64
  ```
  The session was fully open before the real uninstall began, the install still removed and replaced the package under it and exited 0, and the old daemon (pid 507) was still running after the install. The installed version is proved and walked, so this is the held-back violation in the uninstall window only — same class and severity as round-2 N1, not an unproven version standing.
- Smallest repair: detach the standing copy atomically before deleting it, as the update path does with renames — after the `:1028` re-check, `mv "$PACKAGE" "${MODULES}/.${PKG_NAME}-standing"`, re-check `daemon_runs`, then `rm -rf` the aside copy and verify it is gone (fail 4 with a manual `rm -rf` command otherwise, replacing the `uninstall_first` call at `:1034`). During the window the bin link dangles, so a new session cannot launch the old client; a starter racing the single rename instant is the same millisecond race the update path already accepts. Applying the same rename-first inside `uninstall_first` covers its post-install call sites too.

### R3-2 — P2 — `install.sh` exit-4 header still omits the repair path that the shared header now covers
- Files/lines: `install.sh:21-22` defines 4 only as "A version without a record could not be removed". But `install.sh` execs the shared updater's `install` verb (`install.sh:57`), whose `main` runs `repair_swap` before dispatch (`browser-auto-update.sh:1265` before `:1272`), and `repair_swap` can exit 4 (`:866` install missing and PREVIOUS could not be put back; `:874` interrupted way back could not be finished). Those are the shared header's first clause (`:30`), reached by an `install.sh` invocation but not named in its header — a caller trusting `install.sh` would misread that 4. Behaviour is fail-safe; only the documented code is incomplete (the residual of round-2 N3).
- Showing run (host, read-only):
  ```
  $ grep -n 'fail .* 4' .skilled/skills/mcp-browser-use/shared/scripts/browser-auto-update.sh
  866: mv "$PREVIOUS" "$PACKAGE" || fail "the install is missing and ${PREVIOUS} could not be put back" 4
  874: go_back "$current" || fail "could not finish the way back from ${current}" 4
  906: fail "${version} failed and ${previous:-the old version} could not be put back; ..." 4
  989: go_back "$current" || fail "could not put ${previous} back; ..." 4
  997: fail "${PACKAGE} could not be removed; ..." 4
  $ sed -n '16,23p' .../mcp-agent-browser/scripts/install.sh
  #   4 - A version without a record could not be removed; the message names
  #       the command to run
  ```
  Sites 906/989 are unreachable from `install.sh` (prove/rollback verbs); 866/874 are reachable via `repair_swap` at `:1265` on every install run, and 997 is the clause `install.sh` names.
- Smallest repair: extend `install.sh:21-22` to match the shared header, e.g. add ", or (in the shared updater) an interrupted move could not be repaired" to the exit-4 line.

## Round-6 evidence notes (results that do not fully show what the case claims)

- `killed-rollback` (both browsers): the first sub-case is still a hand-built state — the transcript says so ("state set by hand: a rollback killed before its first rename", `trials.sh:171-173`), so the before-first-rename window (kill between the HELD/SWAPPING writes at `:987-988` and `go_back`'s first rename at `:890`) remains simulated, though honestly labelled and leaving exactly the state that point produces. The second sub-case is now a real kill at the second rename (exit 137, modules `.‹pkg›-previous .‹pkg›-rejected .‹pkg›-swapping`, package gone; next run restores and holds) — that closes round-2 N4's code-evidence gap for the after-first-rename window.
- `install-session`: at the refused exit the standing tree is `fc6098d720bb6482`, not the hand-install tree `d60e3e4a2487d4ca` seen in `install-cut-off` before any session ran. Consistent with the session's own first launcher run linking `bin/agent-browser` into the standing package (`:741-743`); the transcript does not say this. Version unchanged and the retry's "removed 0.45.1, which had no record" still show the case's claim (not replaced under the session).
- `doctor-ok` timing ("took 2 seconds", integer `SECONDS`) only bounds the old ~9 s cleanup floor coarsely; the mechanism is confirmed directly by the host probe below.
- `install-job` status WARNING line is the known Linux PlistBuddy artifact, labelled by the trial itself; the bare-environment state-copy `update` in the same transcripts is the must-hold-4 evidence and passes for both browsers.
- Round-5's `bladebro-good` flaw is fixed: round 6 ends `fixture version 4.11.0` with a completed good cycle.

## Checked and found right

- N5 repair (round-2 prescription implemented exactly): `browser-auto-update.sh:934-936` — agent-only record check after the SWAPPING branch (`:922-931`, which returns), before `npm view` (`:938`). Round 6 `unrecorded-older` (update and `update --check` both exit 2 "has no record", install.sh removes and re-proves, rollback then has no previous), `install-cut-off` (unrecorded newest, other-version record, broken package.json, and a real SIGKILL of install.sh — all exit 2, all repaired by install.sh), and `removed` all show the intended refusal. Bladebro is untouched by the guard and its round-6 cases pass unchanged. PREVIOUS creation is now gated at the swap (`:971` reachable only past `:934`); `rollback()` itself is unchanged, as round 2 prescribed — its target can only come from that gated lineage (or a hand-planted folder, outside the updater's own states).
- N1 stage window: `install-session` shows a session started during staging (`stage_agent` audit hook) now blocks the install with exit 2 and leaves the standing package for a retry; records are removed only after the re-check (`:1028` before `:1032`). Residual uninstall window is R3-1.
- N2 repair: `doctor.sh:37-38` captures `ps` output first, then awks over the here-string. Host probe (exact lines 34–43 extracted to `<work>/doctor-probe.sh`, ps/awk only, no browser): `test_processes` returned empty 5/5 and the cleanup loop broke at signal 0 in 0.40 s total. Round 6: `doctor-ok` 2 s, `doctor-hang` leaves 0 processes/daemons/folders.
- N3 shared header: `:30-31` covers all five fail-4 sites (866/874/906/989 clause 1; 997 clause 2, which is also the only 4 reachable inside `install_first` body). `install.sh` gap is R3-2. Doctor exits are only 0/1 as documented.
- N4 trials: `killed-between` is now a real kill at the INCOMING→PACKAGE rename for both browsers (exit 137; modules show `.‹pkg›-new .‹pkg›-older .‹pkg›-previous .‹pkg›-swapping` with the package gone; status shows `installed: none`, next `update --check` logs "restored the install that an interrupted run had moved away" and `update` completes). `killed-in-test`/`killed-in-bad-test` show exit 137 with no "simulated killed state" fallback line. The fake-`mv` PPID kill lands on the updater bash at exactly the named rename in both cases.
- Platform basics on the host: `/bin/bash -n` (bash 3.2.57) passes on all five scripts; `shellcheck -S warning` is clean on all five.
- Must-hold 5 non-race paths: daemon/session holds `update` and `rollback` for both browsers; an open MCP server (`mcp-server`) does not block and still answers after the swap.
- Proof-before-move / test-after-move transcripts (`digest`, `attestation`, `stage-walk`, `post-move-walk`, `chrome-weak` for both sandbox switches) all retain the old version and tree on failure in round 6.

COUNTS p0=0 p1=0 p2=2
