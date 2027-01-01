---
title: "BOT-367 -- A server update proves itself or puts the old version back"
description: "This scenario runs a server update in a throwaway world with stand-in docker and systemctl commands, confirms it when the three proofs hold, and checks that a window that ends without the proofs puts the old version back in order and names the missing proof in the report."
version: 1.0.4.0
---

# BOT-367 -- A server update proves itself or puts the old version back

This document records the command, expected output and pass rule for `BOT-367`.

---

## 1. OVERVIEW

The operator runs `server-update.sh apply` in a throwaway world and types yes. The script tags the old image, arms the timer with its units and writes the pending record in `/var/lib/server-update` with the old image and the old checkout commits. Only then does it change a container. A check then runs with all three proofs holding and the update is confirmed. A second world runs the same update, but the version proof fails when the window of watch ends. The check puts the old version back in this order: it retags the recorded old image id, checks out the old commit, runs the two `npm ci` because a package-lock.json differs between the two commits, then runs `up -d --no-build` and restarts. The git and npm steps run in a one-shot container of the old image. It writes a report that names the missing proof. State data stays byte for byte.

### Why This Matters

An update that cannot prove itself must not stay on a host unattended. The timer is the only thing that puts the old version back, so the record must stand before the first container change and the rollback must walk its steps in order.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that `server-update.sh` records the old version before any container change, confirms an update whose three proofs hold, and rolls a failed update back when the window ends, in order, with a report that names the missing proof.
- Real user request: `Update the server and put the old version back by itself if the new one does not prove itself.`
- Prompt: `Update the server and put the old version back by itself if the new one does not prove itself.`
- Expected execution process: build two throwaway worlds with stand-in docker, systemctl and flock commands first on PATH, run apply with a typed yes in each, run one check with the proofs holding and one check that ends the window with the version proof failing, then read the record, the report, the unit files and the stand-in logs.
- Expected signals: apply exits 0 and the systemctl log shows `mark record=no` at the `enable` line while the docker log shows `mark record=yes` at the `merge` line, so the units and the timer stand first and the record stands before the first container change. The first check exits 0, removes the record and the units and writes a report with result `confirmed`. The second check exits 1 and writes a report with result `rolled-back` and failed proof `version`. The docker log shows the retag, the checkout of the old commit, the two `npm ci`, the `up -d --no-build` and the restart in that order. The state file is unchanged.
- Desired user-visible outcome: the new version stays only when it proves itself, and the old version comes back by itself when it does not.
- Pass/fail: PASS if every signal appears in both worlds. FAIL if the record is missing at the first container change, the confirmed report is missing, the rollback does not run in order, the report names no failed proof, or a state file changed.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Update the server and put the old version back by itself if the new one does not prove itself.`

> **Stand-ins and seams.** The world puts stand-in `docker`, `systemctl` and `flock` commands first on PATH, so no real container, unit or checkout is touched and no network is used. The stand-ins answer as the real programs do: `compose ps` without `-a` lists no exited container, `compose exec` and `compose run` without `-T` fail when no terminal reads them, and every exec the script makes carries `-T`. `SERVER_UPDATE_TEST_ROOT` points the script at the world folder, so it runs as a plain user and never asks for root. `SERVER_UPDATE_NOW` passes the clock in, so no step sleeps. `SERVER_UPDATE_ASK_STDIN=1` lets the yes be piped in. No model run happens anywhere in this scenario.

### Commands

Run from the repository root in a bash shell. The block works on macOS and Linux.

```bash
# 1. Locate the script and make one throwaway folder for both worlds.
SUT=".skilled/skills/system-skilled-bots/backend/scripts/server-update.sh"
[ -f "$SUT" ] || SUT="$(git rev-parse --show-toplevel 2>/dev/null)/$SUT"
test -f "$SUT" || { echo "script not found at $SUT" >&2; exit 1; }
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }

# 2. One helper builds a world: stand-ins, a compose folder, a state root and the update folder.
mk_world() {
  d="$1"
  mkdir -p "$d/bin" "$d/ctl" "$d/logs" "$d/state" "$d/compose" "$d/etc" "$d/usr/local/sbin" "$d/run" "$d/var/lib/server-update"
  cat > "$d/bin/docker" <<'EOF'
#!/bin/sh
LOG="$SU_LOGDIR/docker.argv"
printf 'argv' >>"$LOG"
for _a in "$@"; do printf ' <%s>' "$_a" >>"$LOG"; done
printf '\n' >>"$LOG"
mark() {
  if [ -f "$SU_RECORD" ]; then
    _step=""; _tries=""
    while IFS= read -r _line; do
      case "$_line" in
        STEP=*) _step="${_line#STEP=}";;
        TRIES=*) _tries="${_line#TRIES=}";;
      esac
    done < "$SU_RECORD"
    printf 'mark record=yes step=%s tries=%s\n' "$_step" "$_tries" >>"$LOG"
  else
    printf 'mark record=no\n' >>"$LOG"
  fi
}
CTL="$SU_CTL"
gitdo() {
  case "${1:-}" in
    status) cat "$CTL/dirty" 2>/dev/null; exit 0;;
    symbolic-ref) exit 0;;
    rev-parse)
      case "${2:-}" in
        --abbrev-ref) printf 'origin/main\n'; exit 0;;
        HEAD) IFS= read -r _v < "$CTL/checkout-commit"; printf '%s\n' "$_v"; exit 0;;
        '@{upstream}') IFS= read -r _v < "$CTL/upstream-commit"; printf '%s\n' "$_v"; exit 0;;
      esac
      exit 1;;
    rev-list) IFS= read -r _v < "$CTL/unpushed"; printf '%s\n' "$_v"; exit 0;;
    merge-base) exit 0;;
    fetch) exit 0;;
    merge) mark; exit 0;;
    diff) cat "$CTL/lock-diff" 2>/dev/null; exit 0;;
    checkout) mark; exit 0;;
  esac
  exit 0
}
npmdo() {
  case "${1:-}" in
    ci) mark; exit 0;;
  esac
  exit 0
}
case "${1:-}" in
  info) exit 0;;
  image)
    [ "${2:-}" = "inspect" ] || exit 1
    case "${5:-${3:-}}" in
      sha256:*) exit 0;;
      '') exit 1;;
      *) if [ -f "$CTL/built" ]; then IFS= read -r _v < "$CTL/image-new"; else IFS= read -r _v < "$CTL/image-old"; fi; printf '%s\n' "$_v"; exit 0;;
    esac;;
  tag) mark; exit 0;;
  inspect)
    IFS= read -r _state < "$CTL/c-state"
    IFS= read -r _image < "$CTL/c-image"
    case "${3:-}" in
      *Health*) IFS= read -r _health < "$CTL/c-health"; printf '%s %s %s\n' "$_state" "$_image" "$_health";;
      *) printf '%s %s\n' "$_state" "$_image";;
    esac
    exit 0;;
  compose)
    shift
    while [ $# -gt 0 ]; do case "$1" in --env-file|-f) shift 2;; *) break;; esac; done
    case "${1:-}" in
      build) mark; touch "$CTL/built"; exit 0;;
      ps)
        shift
        all=0
        for _a in "$@"; do case "$_a" in -a|--all) all=1;; esac; done
        IFS= read -r _state < "$CTL/c-state"
        if [ "$all" = 0 ] && [ "$_state" = "exited" ]; then exit 0; fi
        IFS= read -r _v < "$CTL/c-id"
        printf '%s\n' "$_v"
        exit 0;;
      exec)
        shift
        hasT=0
        while [ $# -gt 0 ]; do
          case "$1" in
            -T) hasT=1; shift;;
            bots) shift; break;;
            *) shift;;
          esac
        done
        if [ "$hasT" = 0 ]; then printf 'the input device is not a TTY\n' >&2; exit 1; fi
        case "${1:-}" in
          git) shift; [ "${1:-}" = "-C" ] && shift 2; gitdo "$@";;
          npm) shift; npmdo "$@";;
          cat) IFS= read -r _v < "$CTL/serve-state"; printf '%s\n' "$_v"; exit 0;;
          node) IFS= read -r _v < "$CTL/host-status"; printf '%s\n' "$_v"; exit 0;;
        esac
        exit 0;;
      run)
        shift
        hasT=0
        prog=""
        while [ $# -gt 0 ]; do
          case "$1" in
            -T) hasT=1; shift;;
            --entrypoint) prog="${2:-}"; shift 2;;
            bots) shift; break;;
            *) shift;;
          esac
        done
        if [ "$hasT" = 0 ]; then printf 'the input device is not a TTY\n' >&2; exit 1; fi
        case "$prog" in
          git) [ "${1:-}" = "-C" ] && shift 2; gitdo "$@";;
          npm) npmdo "$@";;
        esac
        exit 0;;
      up) mark; exit 0;;
      restart) mark; exit 0;;
    esac
    exit 0;;
esac
exit 0
EOF
  cat > "$d/bin/systemctl" <<'EOF'
#!/bin/sh
LOG="$SU_LOGDIR/systemctl.argv"
printf 'argv' >>"$LOG"
for _a in "$@"; do printf ' <%s>' "$_a" >>"$LOG"; done
printf '\n' >>"$LOG"
mark() {
  if [ -f "$SU_RECORD" ]; then printf 'mark record=yes\n' >>"$LOG"; else printf 'mark record=no\n' >>"$LOG"; fi
}
case "${1:-}" in
  enable|disable) mark;;
esac
exit 0
EOF
  cat > "$d/bin/flock" <<'EOF'
#!/bin/sh
for _c in /usr/bin/flock /bin/flock /usr/local/bin/flock; do
  [ -x "$_c" ] && exec "$_c" "$@"
done
exit 0
EOF
  chmod 755 "$d/bin/docker" "$d/bin/systemctl" "$d/bin/flock"
  printf 'image: skilled-bots:1.1.0\n' > "$d/compose/compose.yaml"
  : > "$d/compose/versions.env"
  printf '{"name":"h","role":"active"}\n' > "$d/state/host.json"
  printf 'keep me\n' > "$d/state/note.txt"
  A=""; i=0; while [ $i -lt 64 ]; do A="${A}a"; i=$((i+1)); done
  B=""; i=0; while [ $i -lt 64 ]; do B="${B}b"; i=$((i+1)); done
  printf 'sha256:%s\n' "$A" > "$d/ctl/image-old"
  printf 'sha256:%s\n' "$B" > "$d/ctl/image-new"
  printf 'abcdef0123456789abcdef0123456789abcdef01\n' > "$d/ctl/checkout-commit"
  printf 'fedcba9876543210fedcba9876543210fedcba98\n' > "$d/ctl/upstream-commit"
  printf '0\n' > "$d/ctl/unpushed"
  printf 'container123\n' > "$d/ctl/c-id"
  printf 'running\n' > "$d/ctl/c-state"
  printf 'sha256:%s\n' "$A" > "$d/ctl/c-image"
  printf 'healthy\n' > "$d/ctl/c-health"
  printf '{"pid":1,"updatedAt":"2026-12-31T00:00:00.000Z"}\n' > "$d/ctl/serve-state"
  printf '{"version":1,"name":"h","role":"active"}\n' > "$d/ctl/host-status"
  : > "$d/ctl/dirty"
}

# 3. One helper runs the script inside a world with the clock passed in.
run_su() {
  d="$1"; shift
  env PATH="$d/bin:/usr/bin:/bin" SERVER_UPDATE_TEST_ROOT="$d" SU_CTL="$d/ctl" SU_LOGDIR="$d/logs" \
    SU_RECORD="$d/var/lib/server-update/host-update.lock" SERVER_UPDATE_NOW="$NOW" SERVER_UPDATE_ASK_STDIN=1 \
    bash "$SUT" "$@"
}

# 4. World A: apply with a typed yes, then a check with all three proofs holding.
WA="$W/a"
mk_world "$WA"
NOW=1000000
printf 'yes\n' | run_su "$WA" apply --compose-dir "$WA/compose" --state-root "$WA/state"
echo "apply A exit=$?"
echo "--- record A (old image and old checkout commit, mode 600) ---"
cat "$WA/var/lib/server-update/host-update.lock"
stat -c '%a' "$WA/var/lib/server-update/host-update.lock" 2>/dev/null || stat -f '%Lp' "$WA/var/lib/server-update/host-update.lock"
echo "--- units A ---"
ls "$WA/etc/systemd/system"
grep -h 'OnBootSec\|OnUnitActiveSec\|WantedBy\|TimeoutStartSec' "$WA/etc/systemd/system/bots-update-check.timer" "$WA/etc/systemd/system/bots-update-check.service"
echo "--- systemctl log A: the units and the timer stand before the record ---"
grep -A1 '<enable>' "$WA/logs/systemctl.argv"
echo "--- docker log A: the record stands before the first container change ---"
grep -A1 '<merge>' "$WA/logs/docker.argv"
# The merge moved the checkout to the new commit and the heartbeat moves, so
# all three proofs hold at the first check. B still holds 64 b from mk_world.
printf 'fedcba9876543210fedcba9876543210fedcba98\n' > "$WA/ctl/checkout-commit"
printf 'sha256:%s\n' "$B" > "$WA/ctl/c-image"
printf '{"pid":1,"updatedAt":"2026-12-31T00:05:00.000Z"}\n' > "$WA/ctl/serve-state"
NOW=1000100
run_su "$WA" check
echo "check A exit=$?"
echo "--- report A ---"
cat "$WA/var/lib/server-update/host-update-report.json"
ls "$WA/var/lib/server-update" "$WA/etc/systemd/system" 2>&1

# 5. World B: the same update with a short window, but the version proof fails.
WB="$W/b"
mk_world "$WB"
# A package-lock.json differs between the two commits, so the two npm ci run.
printf '.skilled/skills/system-deep-loop/runtime/package-lock.json\n' > "$WB/ctl/lock-diff"
NOW=1000000
printf 'yes\n' | run_su "$WB" apply --compose-dir "$WB/compose" --state-root "$WB/state" --window 30
echo "apply B exit=$?"
# The container still runs the old image, so the version proof fails. The
# checkout reads the new commit and the heartbeat moves, so version is the
# only missing proof.
A=""; i=0; while [ $i -lt 64 ]; do A="${A}a"; i=$((i+1)); done
printf 'sha256:%s\n' "$A" > "$WB/ctl/c-image"
printf 'fedcba9876543210fedcba9876543210fedcba98\n' > "$WB/ctl/checkout-commit"
printf '{"pid":1,"updatedAt":"2026-12-31T00:05:00.000Z"}\n' > "$WB/ctl/serve-state"
cp "$WB/state/note.txt" "$W/note.before"
NOW=1000060
run_su "$WB" check
echo "check B exit=$?"
echo "--- report B ---"
cat "$WB/var/lib/server-update/host-update-report.json"
echo "--- docker log B: the way back in order ---"
grep -n '<tag>\|<run>\|<up>\|<restart>' "$WB/logs/docker.argv"
echo "--- state data B ---"
cmp "$W/note.before" "$WB/state/note.txt" && echo "state file unchanged"
ls "$WB/var/lib/server-update" "$WB/etc/systemd/system" 2>&1

# Last. Remove the throwaway world.
rm -rf "$W" && unset -f mk_world run_su
```

### Expected

- `apply A exit=0` and `apply B exit=0`.
- The record of world A prints `OLD_IMAGE_ID=sha256:aaaa...` (64 a), `NEW_IMAGE_ID=sha256:bbbb...` (64 b), `OLD_CHECKOUT_COMMIT=abcdef0123456789abcdef0123456789abcdef01`, `NEW_CHECKOUT_COMMIT=fedcba9876543210fedcba9876543210fedcba98`, `WATCHED_S=0`, `STEP=armed` and `TRIES=0`. The mode line prints `600`.
- The units of world A list `bots-update-check.service` and `bots-update-check.timer`. The grep prints `OnBootSec=30`, `OnUnitActiveSec=30`, `WantedBy=timers.target` and `TimeoutStartSec=900`.
- The systemctl log of world A shows the `enable` line followed by `mark record=no`, so the units and the timer stood before the record. The docker log shows the `merge` line followed by `mark record=yes step=armed tries=0`, so the record stood on disk before the first container change.
- `check A exit=0`. Report A prints `"result": "confirmed"`. The `ls` after it shows no `host-update.lock` in `/var/lib/server-update` of the world and no files in the unit folder.
- `check B exit=1`. Report B prints `"result": "rolled-back"` and `"failedProofs": ["version"]`. Its `restore` object reads `retag`, `checkout`, `npm`, `up` and `restart` all `ok`.
- The docker log of world B prints the apply lines first and then the way back as the last matched lines, in this order: the `tag` of the recorded old image id back to `skilled-bots:1.1.0`, the `run` with `--entrypoint git` and the `checkout` of `abcdef0123456789abcdef0123456789abcdef01`, the two `run` lines with `--entrypoint npm` and `ci`, the `up` with `-d` and `--no-build`, and the `restart` of `bots`.
- `state file unchanged` prints. The last `ls` shows only `host-update-report.json` in `/var/lib/server-update` of world B and no unit files left. The state root of world B still holds only `host.json` and `note.txt`.

### Evidence

Every command's output with its exit, the record of world A with its mode line, the unit listing and timer lines, the two `mark` lines, both reports, the ordered docker log lines of world B and the `state file unchanged` line.

### Pass / Fail

- **Pass**: both applies exit 0. The units and the timer stand before the record and the record stands before the first container change. Check A confirms and removes the record and the units. Check B exits 1 with a report that names `version` and shows the five restore steps in order. The state file is byte for byte unchanged.
- **Fail**: any exit differs, the record is missing or stands after the first container change, report A is not `confirmed`, report B does not name `version` or the restore steps stand out of order, the units or the record are left behind, or the state file changed.
- **Skip**: only when bash is unavailable, naming that blocker.

### Failure Triage

1. `apply` exits 4 with `update-not-confirmed`: the yes did not reach the script. Check that `SERVER_UPDATE_ASK_STDIN=1` stands in `run_su` and that `yes` is piped in.
2. `apply` exits 4 naming a missing program: a stand-in is not first on PATH. Check the `PATH` line of `run_su`.
3. No `mark record=yes` after the `merge` line: the record was written too late. Read the apply order in `backend/scripts/server-update.sh`.
4. `check B` exits 0 and no report stands: the window did not end. Check that `NOW=1000060` adds enough watched seconds against `WINDOW=30` in the record (the delta clamps at two check intervals, so 60 seconds pass).
5. Report B names more proofs than `version`: another proof failed too. Check the `c-health` and `serve-state` control files of world B.
6. The restore steps stand out of order or a step is missing: read the rollback loop in `backend/scripts/server-update.sh`. The order is retag, checkout, the two `npm ci` by the lock rule, `up -d --no-build` and restart.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Scenario index (the lead adds the row) |
| `schedule-lifecycle/host-backup-restore.md` | The neighbor scenario for host state |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` | The apply, check, rollback and status verbs this scenario runs |
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | Automated coverage of every path in this scenario |
| `.skilled/skills/system-skilled-bots/docker/README.md` | The Update section that documents the flow |
| `INSTALL-GUIDE.md` section 6 | The manual way back |
| `skilled-bot-scheduling/references/feature-catalog/features--schedules.md#self-undoing-update` | The catalog page of the feature |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-367
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/self-undoing-update.md`
