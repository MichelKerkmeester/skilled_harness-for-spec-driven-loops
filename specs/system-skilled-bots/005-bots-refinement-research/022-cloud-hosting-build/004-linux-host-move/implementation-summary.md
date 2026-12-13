---
title: "Implementation Summary: Phase 4: linux-host-move"
description: "Bots now runs unchanged on one always-on Linux VM: a desktop target goes to the linked chat or records local-only, a tunnel:intake job lets GitHub events reach intake with no inbound port, and the setup walk checks the host."
trigger_phrases:
  - "linux host move summary"
  - "tunnel intake host check summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/004-linux-host-move"
    last_updated_at: "2026-12-13T12:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed review finding F-01 and the small P2 findings after the independent review"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/delivery.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/installer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts"
      - ".skilled/skills/system-skilled-bots/INSTALL-GUIDE.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-linux-host-move |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Four pieces let bots run on one always-on Linux VM with no change to a bot definition. Nothing here is provider-specific: any systemd Ubuntu LTS VPS fits, the OVHcloud one the operator chose included.

### Desktop delivery off macOS

`deliverRecord` takes a `platform`, defaulting to the process's own. On any platform but `darwin`, each queued `desktop` entry is rewritten before anything is sent. It goes to the chat linked to the host first (by `linkedAt`), with the record naming that chat as `<channel>:<chat id>`, and then takes the normal chat queue path. With no chat linked it becomes `local-only`, `not-attempted`, with the evidence `desktop unavailable on linux`. A links file that does not read adds its reason to that evidence. macOS keeps the `osascript` sender untouched.

### The `tunnel:intake` job

`tunnel:intake` is a new id beside `tunnel:whatsapp` (the label grammar gains `intake` as a tunnel listener). A plain install runs `cloudflared tunnel --url http://127.0.0.1:<port> run skilled-bots-intake`, kept alive like the WhatsApp tunnel. The port is `--port`, else the `tunnel:intake` record, else an installed intake's port, else 47800, and one exported `resolveIntakePort` answers it for the named install and for `--tunnel own` alike. It runs its own named tunnel, because two connectors of one named tunnel split its traffic between two listeners, and `skilled-bots`, the WhatsApp tunnel's name, is refused for it. A quick tunnel is refused `tunnel-kind-invalid`, because its hostname changes on every start. A service port such as 8787 is refused `intake-port-taken`, because the tunnel would publish that service. A missing `cloudflared` is refused `tool-path-invalid` naming `install cloudflared`. The CLI takes `--port` and `--tunnel named|own` on `schedule install tunnel:intake`. `--tunnel own` installs nothing and prints the loopback address an own TLS reverse proxy forwards to, which is the port that same helper resolves, so it names the port the intake binds and refuses a service port with the named path's line. The renderer refuses an origin port outside 1024 to 65535 as `tunnel-origin-invalid`. The systemd unit comes from the same property list, so `systemd-render.ts` needed no change. Its golden is `tests/fixtures/systemd/tunnel-intake.service`.

### The host check group

`setup-steps.ts` adds `hostCheckSteps`, four rows that change nothing on the host:

- **`host:linger`:** `loginctl show-user <user> --property=Linger` must print `Linger=yes`. Fix: `sudo loginctl enable-linger '<user>'`, with the name quoted and a name outside `[A-Za-z_][A-Za-z0-9_.-]*` falling back to `"$USER"`, so the line stays one command a shell reads as intended.
- **`host:state-root`:** the deepest mount holding the state root's real path must not be a network or memory filesystem (nfs, cifs, sshfs, tmpfs and the like). Fix: set `stateRoot` to a folder on the host's own disk. No verb writes that setting, so the row shows the edit and offers no command.
- **`host:loopback`:** no port a bots listener uses (the service ports and each installed intake port, else 47800) may listen outside loopback in `/proc/net/tcp` or `tcp6`, whoever holds it. Each address word is decoded in the host's own byte order, so a big-endian host is not read as a published port.
- **`host:unit-env`:** the user manager's environment must hold no metered key unless a bot sets `metered: true`, and only key names are ever printed. Fix: `systemctl --user unset-environment <keys>`, with removing the key from `~/.config/environment.d` named in the row's detail rather than in the command.

A read that does not answer fails its row. Each failed row's detail ends with `fix: <what fixes it>`, and a row offers a command only when one command answers the failure, so the plan `bots setup` prints never carries an instruction. `apply` returns `manual` for every row, so setup never runs a fix. `first-run-setup.ts` puts the group just before `executor-login` (the probes from the headless-logins phase) on Linux only. The macOS walk is unchanged.

### The runbook

`INSTALL-GUIDE.md` section 3.11 "Hosting on one Linux VM" covers zero inbound ports for bots (SSH the one port kept), an encrypted disk and the steps to a passing host check, each with its check. It also covers the intake tunnel, the 7-day soak, the reboot drill and the Mac-at-console fallback with its power-cut and FileVault caveat. The prerequisites row that said desktop delivery needs macOS now says what happens off macOS.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `735-r022-004` after a fast-forward to the integration head `3dde91c9091`. The baseline ran the 18 targeted files before the first test edit. The first run overlapped the first source edits and failed only the golden case, on a help line this phase adds. So `cli-golden-output` and `command-assets` were rerun on the pristine CLI and command assets, which were put back afterwards: 11 passed. Every probe used fakes: fake `loginctl`, mount and socket text, a fake `systemctl`, and the delivery platform passed as a stub. No unit was installed or started on this Mac, and no real host, account or paid service was touched.

### After the independent review

`review/review.md` raised one P1 and seven P2s. F-01 was the P1: `--tunnel own` printed the typed port or 47800, never read the port the installed intake binds and never ran the reserved-port refusal, so it named a port nothing listened on and endorsed 8787 for a public proxy. The two CLI cases were written first and both failed on the pre-fix CLI: the recorded case printed 47800, and `--port 8787` exited 0 with the address printed. Both paths now call one exported `resolveIntakePort` in `installer.ts`, which owns the record order and both refusals, so they cannot drift.

The P2s that were small and safe were fixed. F-02 keeps the plan to commands: `host:state-root` shows its edit and offers no command, and `host:unit-env`'s fix is the `systemctl --user unset-environment` line with the environment.d advice in the detail, and the guide's `fix: <command>` promise now says what it does. F-03 quotes the linger user and falls back to `"$USER"` for a name a shell cannot carry. F-04 adds the two cases that hold `botsPorts`: the six ports a ready host lists, and a recorded `intake:github` port replacing 47800. F-05 refuses `skilled-bots`, the WhatsApp tunnel's name, for `tunnel:intake`, with `TUNNEL_NAME` moved beside `TUNNEL_NAME_PATTERN` in `plist-render.ts` so both modules read one constant. F-06 decodes address words in the host's own byte order, with a big-endian case beside the little-endian one. The `schedule install` help line now says the tunnel also takes the port an installed intake holds and that `--tunnel own` prints that address, with its golden following it. F-07's flag stays inferred, since no cloudflared and no network are allowed here, and its runbook step now asks for `systemctl --user status 'com.skilled.bots.*.tunnel-intake.service'` after the first start.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Desktop resolves inside `deliverRecord`, not when the entries are first built | The platform is a fact of the host that sends, and the record still says what the definition declared until a pass rewrites it |
| The first-linked chat takes a desktop target | It is stable as more chats are linked, and every chat channel already queues through the same path |
| `tunnel:intake` uses `--url` on its own named tunnel | It needs no ingress file, and it cannot take a share of the WhatsApp tunnel's traffic |
| `own` lives in the CLI and installs nothing | An own TLS reverse proxy is the operator's process, so there is no job to write |
| The intake port resolves in one exported helper for both paths | The named install and `--tunnel own` name the same address by construction, and a service port is refused once rather than twice |
| Host rows fail closed and never apply a fix | Linger and unit environment changes need the operator's own hands, sometimes root, and a read that did not answer proves nothing |
| The host group is Linux-only | A Mac's launchd walk, desktop and keychain need none of it, and the macOS check output stays as it was |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 18 targeted files at `3dde91c9091` | 738 passed, 0 failed (727 plus the golden and `command-assets` 11 on the pristine CLI) |
| After, 19 files (the 18 plus `host-check`) | 756 passed, 1 failed of 757 before the golden rewrite: the golden `help all` block, from the new help lines. Delta: plus 18 tests (host-check 10, delivery 3, installer 3, systemd-backend 2) |
| `BOTS_GOLDEN_UPDATE=1 npx vitest run tests/cli-golden-output.vitest.ts` | 1 passed. The golden diff is 4 added lines and 1 changed line, all in the `schedule install` help block |
| `tests/systemd-backend.vitest.ts` alone | 18 passed |
| `tests/host-check.vitest.ts` alone | 10 passed, under 5 s with fakes |
| `npm run typecheck` | exit 0 |
| CHK-011 ephemeral labels, CHK-013 bypass flags, CHK-030 secrets over `git diff` | no output |
| Comment hygiene checker on every changed code file | exit 0 each |
| Whole suite | Not run, per the builder brief; the coordinator runs it on the integration branch |
| After the review: the two new CLI cases on the pre-fix CLI | 2 failed, as expected: the recorded case printed 47800 and `--port 8787` exited 0 with the address printed |
| After the review: `tests/installer.vitest.ts` alone | 135 passed, 0 failed, exit 0, with the 2 own-tunnel cases and the WhatsApp-name refusal added |
| After the review: `delivery`, `event-intake`, `systemd-backend`, `channel-setup`, `cli-setup`, `status`, `command-assets`, `cli-golden-output` | 231 passed over 8 files, 0 failed, exit 0 |
| After the review: `tests/host-check.vitest.ts` alone | 12 passed, 0 failed, exit 0, with the port-list and big-endian cases added |
| After the review: the `schedule install` help line and its golden | `cli-golden-output` and `command-assets`: 11 passed, 0 failed, exit 0. The help gains one line naming the intake-record step and the address `--tunnel own` prints |
| After the review: the final tree rechecked | `installer` and `host-check` filtered to the touched cases on the last edit: 19 passed, 0 failed, exit 0 |
| After the review: `npm run typecheck` | exit 0, twice (after the port fix and after the last edits) |
| After the review: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <spec-folder> --strict` | `RESULT: PASSED`, 0 errors, 0 warnings, after `repair-derived.cjs` re-derived `graph-metadata.json` for this edit |
| Every run | A throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`, deleted after. Nothing was installed, started or enabled on this Mac |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The live systemd path is still unproven.** The goldens and the CI `systemd-analyze` job cover the render. The soak and the reboot drill wait for the operator's VM.
2. **The `--url` form is inferred.** `cloudflared tunnel --url <origin> run <name>` reuses the tunnel-level `--url` flag the quick tunnel already passes. The first live start on the VM confirms it. A `~/.cloudflared/config.yml` that names the WhatsApp tunnel's credentials file could also get in its way, so the runbook asks for `cloudflared tunnel info skilled-bots-intake` after the first start, and for `systemctl --user status 'com.skilled.bots.*.tunnel-intake.service'` so a rejected flag shows as a restart loop.
3. **On a Linux developer machine the walk gains four rows.** `cli-setup.vitest.ts` FS-09 lists the macOS step ids, and the whole suite runs on macOS in CI, so it passes there. Run on a Linux box, that case would see the host rows.
4. **Docs not touched:** `ARCHITECTURE.md`'s job table, `feature-catalog/scheduling/launchd-installer.md` and `runtime/lib/README.md` still describe `tunnel:whatsapp` as the only tunnel job. They are outside this phase's file list.
5. **The loopback read follows the host's byte order,** through `os.endianness`, so a big-endian host decodes its own address words. The cases cover both orders on this little-endian machine; no big-endian host has run it.

### Seams for the merge

- None stubbed. The host group reuses the executor-login step and `METERED_KEYS` already on the integration branch.
- Likely conflicts with siblings: `bots.cjs` (the `schedule` option table, its parse block and help text), `cli-plain-output.txt` (regenerate after merge, do not hand-merge), `installer.ts` (`installSchedule` port and tunnel block, record fields), `first-run-setup.ts` (`firstRunSteps` table and `FirstRunOptions`), `setup-steps.ts` (appended section 6), `INSTALL-GUIDE.md` (version and section 3.11; the host deploy phase will likely add beside it) and `tests/README.md`.

### Screenshots

None retaken: nothing the terminal screen draws changed. `rg -n "desktop unavailable|tunnel:intake|host:linger" runtime/bots-tui/src` finds nothing.
<!-- /ANCHOR:limitations -->
