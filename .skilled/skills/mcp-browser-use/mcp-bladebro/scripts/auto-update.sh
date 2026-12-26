#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: BLADEBRO AUTO UPDATE
# ───────────────────────────────────────────────────────────────
# Keeps an existing npm install of Bladebro on the newest release. A new
# version is staged apart from the install, checked against the digest file of
# its release and the npm signatures, and walked on a local page. Only then it
# takes the place of the old one, which stays beside it. A version that fails
# after the move is taken out again and held until a newer one appears.
#
# The digest file and the program come from the same publisher. The checks
# prove an unchanged download and a working program, never a harmless one.
#
# Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job
#
# Exit Codes:
#   0 - Success, already current, or waiting for a Bladebro daemon to end
#   1 - Invalid arguments or an unsupported platform
#   2 - A check, download or proof failed, another run is busy, or nothing to
#       go back to; the version named in the message stays in place
#   3 - The new version failed after the move; the old one is back
#   4 - The old version could not be put back

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

readonly STATE_DIR="${BLADEBRO_UPDATE_HOME:-$HOME/.local/share/bladebro-auto-update}"
readonly RELEASE_URL="${BLADEBRO_UPDATE_RELEASE_URL:-https://github.com/dondai44423/bladebro/releases/download}"
readonly RECORD="${STATE_DIR}/installed"
readonly RECORD_PREVIOUS="${STATE_DIR}/installed.previous"
readonly HELD="${STATE_DIR}/held"
readonly LOG="${STATE_DIR}/update.log"
readonly JOB_SCRIPT="${STATE_DIR}/auto-update.sh"
readonly JOB_LABEL="com.skilled.bladebro-update"
readonly JOB_PLIST="$HOME/Library/LaunchAgents/${JOB_LABEL}.plist"
readonly JOB_SECONDS=21600
readonly LOCK_BUSY=75

# A profile or browser setting of the caller must not reach the test.
unset "${!BLADE_@}"
# The program asks its release registry on many calls unless told not to.
export BLADE_NO_UPDATE_CHECK=1
export BLADE_PLAIN=1

PLATFORM=""
PREFIX=""
MODULES=""
PACKAGE=""
PREVIOUS=""
OLDER=""
INCOMING=""
REJECTED=""
SWAPPING=""
WORK=""
GROUP=""
WALK_HOME=""
WALK_COMMAND=()

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

usage() {
    printf 'Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job\n'
}

# A full disk must never change what a run did or the code it ends with.
log() {
    local message="$1"
    mkdir -p "$STATE_DIR" 2>/dev/null || true
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$message" | tee -a "$LOG" || true
}

fail() {
    local message="$1"
    local code="$2"
    log "ERROR: ${message}" >&2
    exit "$code"
}

cleanup() {
    set +e
    trap '' HUP INT TERM
    end_group
    end_walk
    if [[ -n "$WORK" ]]; then
        rm -rf "$WORK"
    fi
}

platform_package() {
    case "$(uname -s)/$(uname -m)" in
        Darwin/arm64) echo "bladebro-darwin-arm64" ;;
        Darwin/x86_64) echo "bladebro-darwin-x64" ;;
        Linux/aarch64 | Linux/arm64) echo "bladebro-linux-arm64" ;;
        Linux/x86_64) echo "bladebro-linux-x64" ;;
        *) return 1 ;;
    esac
}

sha256_of() {
    local file="$1"
    if command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "$file" | awk '{print $1}'
    else
        sha256sum "$file" | awk '{print $1}'
    fi
}

is_version() {
    [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

is_newer() {
    local candidate="$1"
    local base="$2"
    [[ "$candidate" != "$base" && "$(printf '%s\n%s\n' "$candidate" "$base" | sort -V | tail -1)" == "$candidate" ]]
}

# The version comes from the manifest, because asking the program runs it.
package_version() {
    local package_dir="$1"
    node -e 'const { version } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
        if (typeof version !== "string") process.exit(1);
        console.log(version);' "${package_dir}/package.json" 2>/dev/null
}

# npm nests the program in a global install and puts it beside in a local one.
native_program() {
    local package_dir="$1" candidate
    for candidate in "${package_dir}/node_modules/${PLATFORM}/bladebro" "${package_dir%/*}/${PLATFORM}/bladebro"; do
        if [[ -f "$candidate" ]]; then
            echo "$candidate"
            return 0
        fi
    done
    return 1
}

find_install() {
    local tool
    for tool in node npm curl; do
        command -v "$tool" >/dev/null 2>&1 ||
            fail "${tool} is not on the PATH; after a change of the node version run install-job again" 2
    done
    PREFIX="${BLADEBRO_UPDATE_PREFIX:-$(npm prefix -g)}" || fail "npm names no global folder" 2
    MODULES="$(cd "${PREFIX}/lib/node_modules" 2>/dev/null && pwd -P)" ||
        fail "no global npm folder under ${PREFIX}" 2
    PACKAGE="${MODULES}/bladebro"
    PREVIOUS="${MODULES}/.bladebro-previous"
    OLDER="${MODULES}/.bladebro-older"
    INCOMING="${MODULES}/.bladebro-new"
    REJECTED="${MODULES}/.bladebro-rejected"
    SWAPPING="${MODULES}/.bladebro-swapping"
}

# Run this script again under a kernel lock, which ends with its holder however
# that holder dies. Neither tool hands the lock on, or a daemon would keep it.
run_locked() {
    local self="$1" lock="${MODULES}/.bladebro-update.lock" result=0
    shift
    export BLADEBRO_UPDATE_LOCKED="$MODULES"
    if command -v lockf >/dev/null 2>&1; then
        lockf -k -s -t 0 "$lock" /bin/bash "$self" "$@" || result=$?
    elif command -v flock >/dev/null 2>&1; then
        flock -n -o -E "$LOCK_BUSY" "$lock" /bin/bash "$self" "$@" || result=$?
    else
        fail "neither lockf nor flock is here to keep two runs apart" 2
    fi
    if (( result == LOCK_BUSY )); then
        fail "another run is busy with ${MODULES}" 2
    fi
    exit "$result"
}

# A daemon keeps a browser open for a session, and the new client would talk
# to the old daemon. A `bladebro mcp` server keeps its file and is no reason.
daemon_runs() {
    local listing
    listing="$(ps -Aww -o args=)" || return 0
    awk -v nested="${PACKAGE}/" -v beside="${MODULES}/${PLATFORM}/" \
        '(index($0, nested) == 1 || index($0, beside) == 1) && / daemon( |$)/ { found = 1 } END { exit !found }' <<<"$listing"
}

# npm ends its output with the path of a log file, and the reason stands above it.
npm_reason() {
    local reason
    reason="$(grep '^npm error' "$1" | grep -v 'complete log' | awk 'NR <= 2' | tr '\n' ' ')" || true
    echo "${reason:-$(tail -1 "$1")}"
}

end_group() {
    [[ -n "$GROUP" ]] || return 0
    if kill -TERM -- "-${GROUP}" 2>/dev/null; then
        sleep 1
        kill -KILL -- "-${GROUP}" 2>/dev/null || true
    fi
    GROUP=""
}

# Run a command with a deadline. It gets a process group of its own, so what it
# started ends with it.
# Args: $1=seconds, then the command
bounded() {
    local ticks=$(( $1 * 5 )) result=0
    shift
    set -m
    "$@" </dev/null &
    GROUP=$!
    set +m
    while kill -0 "$GROUP" 2>/dev/null; do
        if (( ticks-- <= 0 )); then
            end_group
            printf 'no answer in time: %s\n' "$*" >&2
            return 124
        fi
        sleep 0.2
    done
    wait "$GROUP" 2>/dev/null || result=$?
    GROUP=""
    return "$result"
}

# ───────────────────────────────────────────────────────────────
# 3. PROOF
# ───────────────────────────────────────────────────────────────

# Bladebro opens a window by default, and a job that runs while a person works
# may never do that. The start script adds the headless switch to every start,
# so no version and no setting of Bladebro can leave it out.
# Args: $1=start script to write, $2=file that proves it was used
write_headless_browser() {
    local script="$1"
    local mark="$2"
    local browser="" candidate
    for candidate in "${CHROME_PATH:-}" \
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
        "/Applications/Chromium.app/Contents/MacOS/Chromium" \
        "$(command -v google-chrome || true)" \
        "$(command -v chromium || true)" \
        "$(command -v chromium-browser || true)"; do
        if [[ -f "$candidate" && -x "$candidate" ]]; then
            browser="$candidate"
            break
        fi
    done
    [[ -n "$browser" ]] || return 1
    printf '#!/bin/bash\necho headless >>%q\nexec %q --headless=new "$@"\n' "$mark" "$browser" >"$script"
    chmod 700 "$script"
}

# Args: $1=seconds, then the arguments for the Bladebro to prove
walk_step() {
    local seconds="$1"
    shift
    bounded "$seconds" env CHROME_PATH="${WALK_HOME}/browser" BLADE_HOME="${WALK_HOME}/home" \
        BLADE_LANE=agent BLADE_CMD_TIMEOUT=60 "${WALK_COMMAND[@]}" "$@"
}

# The daemon does not name the walk folder, its browser does.
walk_processes() {
    local listing daemon
    listing="$(ps -Aww -o pid=,args=)" || return 0
    daemon="$(cat "${WALK_HOME}/home/cli.pid" 2>/dev/null || true)"
    awk -v daemon="${daemon//[^0-9]/}" -v folder="${WALK_HOME##*/}" \
        '($1 == daemon && / daemon$/) || index($0, folder) { print $1 }' <<<"$listing"
}

# Stop what a walk started and delete its folder, also after a failed walk.
end_walk() {
    local signal pid tries
    [[ -n "$WALK_HOME" ]] || return 0
    if [[ -d "${WALK_HOME}/home" && ${#WALK_COMMAND[@]} -gt 0 ]]; then
        walk_step 20 stop >/dev/null 2>&1 || true
    fi
    for signal in 0 TERM KILL; do
        for pid in $(walk_processes); do
            kill -s "$signal" "$pid" 2>/dev/null || true
        done
        for (( tries = 0; tries < 15; tries++ )); do
            [[ -n "$(walk_processes)" ]] || break 2
            sleep 0.2
        done
    done
    rm -rf "$WALK_HOME"
    WALK_HOME=""
    WALK_COMMAND=()
}

# A run that was killed outright could not end its walk.
end_lost_walks() {
    local folder
    for folder in /tmp/bladebro-walk.*; do
        if [[ -d "$folder" && -O "$folder" && "$(cat "${folder}/install" 2>/dev/null)" == "$MODULES" ]]; then
            WALK_HOME="$folder"
            end_walk
        fi
    done
}

walk_page() {
    walk_step 90 nav "file://${WALK_HOME}/page.html" --json &&
        [[ -s "${WALK_HOME}/headless" ]] &&
        walk_step 90 act click "Press here" --json &&
        walk_step 90 act eval "document.title" --json >"${WALK_HOME}/title" &&
        grep -qF 'result: \"pressed\"' "${WALK_HOME}/title" &&
        walk_step 90 vision --json &&
        [[ -n "$(find "${WALK_HOME}/home/artifacts" -name '*.png' -size +0 2>/dev/null)" ]]
}

# Open a local page, press its button and read the changed title and a picture.
# Args: the command that starts the Bladebro to prove
walk() {
    local result=0
    WALK_HOME="$(mktemp -d "/tmp/bladebro-walk.XXXXXX")" || return 1
    WALK_COMMAND=("$@")
    echo "$MODULES" >"${WALK_HOME}/install"
    printf '%s\n' '<!doctype html><title>waiting</title>' \
        '<button onclick="document.title=&quot;pressed&quot;">Press here</button>' >"${WALK_HOME}/page.html"
    if write_headless_browser "${WALK_HOME}/browser" "${WALK_HOME}/headless"; then
        walk_page >"${WALK_HOME}/walk.log" 2>&1 || result=1
    else
        echo "no Chrome or Chromium to run without a window" >"${WALK_HOME}/walk.log"
        result=1
    fi
    if (( result )); then
        tail -5 "${WALK_HOME}/walk.log" >&2
    fi
    end_walk
    return "$result"
}

# Put a version into the work folder and prove it there.
# Args: $1=version
stage() {
    local version="$1"
    local expected actual native entry package="${WORK}/node_modules/bladebro"

    echo '{"private":true}' >"${WORK}/package.json"
    bounded 300 npm install --prefix "$WORK" --ignore-scripts --no-fund --no-audit "bladebro@${version}" >"${WORK}/npm.log" 2>&1 ||
        fail "npm could not fetch ${version}: $(npm_reason "${WORK}/npm.log")" 2
    [[ "$(package_version "$package")" == "$version" ]] || fail "npm delivered another version than ${version}" 2
    native="$(native_program "$package")" || fail "${version} came without ${PLATFORM}" 2

    expected="$(curl -fsSL -m 60 "${RELEASE_URL}/v${version}/${PLATFORM}.sha256" | awk 'NR == 1 {print $1}')" ||
        fail "the release has no digest file for ${PLATFORM} ${version}" 2
    actual="$(sha256_of "$native")" || fail "${native} cannot be read" 2
    [[ "$expected" =~ ^[0-9a-f]{64}$ && "$actual" == "$expected" ]] ||
        fail "digest of ${PLATFORM} ${version} is ${actual}, the release says ${expected:-nothing}" 2
    # shellcheck disable=SC2016
    bounded 120 /bin/bash -c 'cd "$1" && exec npm audit signatures' bash "$WORK" >"${WORK}/audit.log" 2>&1 ||
        fail "npm signatures of ${version} do not hold: $(npm_reason "${WORK}/audit.log")" 2

    mkdir -p "${package}/node_modules"
    for entry in "${WORK}/node_modules"/*; do
        if [[ "$entry" != "$package" && ! -e "${package}/node_modules/${entry##*/}" ]]; then
            mv "$entry" "${package}/node_modules/" || fail "${version} could not be put together" 2
        fi
    done
    walk node "${package}/bin.js" || fail "${version} failed on the local page before the move" 2
}

# ───────────────────────────────────────────────────────────────
# 4. SWAP
# ───────────────────────────────────────────────────────────────

# The mark stands from before the first rename until the new version has passed
# its test and is recorded, so a kill in between is never taken for a finished
# update. It lies beside the install, on the disk that the renames happen on.

record_version() {
    sed -n 's/^version=//p' "$1" 2>/dev/null || true
}

# Write what stands in the install now. doctor.sh reads these lines.
write_record() {
    local version="$1" native bin_js binary_cjs
    native="$(native_program "$PACKAGE")" && native="$(sha256_of "$native")" || return 1
    bin_js="$(sha256_of "${PACKAGE}/bin.js")" || return 1
    binary_cjs="$(sha256_of "${PACKAGE}/binary.cjs")" || return 1
    [[ -n "$native" && -n "$bin_js" && -n "$binary_cjs" ]] || return 1
    printf 'version=%s\nnative=%s\nbin_js=%s\nbinary_cjs=%s\nupdated_at=%s\n' \
        "$version" "$native" "$bin_js" "$binary_cjs" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"${RECORD}.new" || return 1
    if [[ ! -f "$RECORD" ]]; then
        rm -f "$RECORD_PREVIOUS"
    elif [[ "$(record_version "$RECORD")" != "$version" ]]; then
        # A copy, so a kill in between never leaves the install without a record.
        cp "$RECORD" "${RECORD_PREVIOUS}.new" && mv "${RECORD_PREVIOUS}.new" "$RECORD_PREVIOUS" || return 1
    fi
    mv "${RECORD}.new" "$RECORD"
}

# After a way back the record of the version that left must not stay.
turn_record() {
    local version="$1"
    [[ "$(record_version "$RECORD")" != "$version" ]] || return 0
    rm -f "$RECORD"
    if [[ "$(record_version "$RECORD_PREVIOUS")" == "$version" ]]; then
        mv "$RECORD_PREVIOUS" "$RECORD"
    fi
}

# Delete what an earlier run left, and keep the last copy to go back to.
tidy() {
    if [[ ! -e "$PREVIOUS" && -d "$OLDER" ]]; then
        mv "$OLDER" "$PREVIOUS"
    fi
    rm -rf "$OLDER" "$INCOMING" "$REJECTED"
    rm -f "$SWAPPING"
}

# Mend what a killed run left. Without the mark a missing install was removed by
# a person and stays away. A version that stands untested keeps its mark. One
# that stands and is held was on its way out, because no update moves it in.
repair_swap() {
    local current
    if [[ -f "$SWAPPING" && ! -e "$PACKAGE" && -d "$PREVIOUS" ]]; then
        mv "$PREVIOUS" "$PACKAGE" || fail "the install is missing and ${PREVIOUS} could not be put back" 4
        turn_record "$(package_version "$PACKAGE" || true)"
        log "restored the install that an interrupted run had moved away"
    elif [[ -f "$SWAPPING" && -e "$PACKAGE" ]]; then
        current="$(package_version "$PACKAGE")" || return 0
        if [[ "$(cat "$SWAPPING")" != "$current" ]]; then
            turn_record "$current"
        elif [[ "$(cat "$HELD" 2>/dev/null || true)" == "$current" && -d "$PREVIOUS" ]] && ! daemon_runs; then
            go_back "$current" || fail "could not finish the way back from ${current}" 4
            log "finished an interrupted way back: ${current} is held, $(package_version "$PACKAGE" || true) is back"
            return 0
        else
            return 0
        fi
    fi
    tidy
}

# Put the previous version back and hold the one that leaves.
go_back() {
    local rejected="$1"
    [[ -d "$PREVIOUS" ]] || return 1
    echo "$rejected" >"$HELD" || return 1
    rm -rf "$REJECTED"
    mv "$PACKAGE" "$REJECTED" || return 1
    mv "$PREVIOUS" "$PACKAGE" || return 1
    turn_record "$(package_version "$PACKAGE" || true)"
    tidy
}

# Test the version that stands in the install and keep it or go back.
prove() {
    local version="$1" previous
    if ! walk "${PREFIX}/bin/bladebro"; then
        previous="$(package_version "$PREVIOUS" || true)"
        go_back "$version" ||
            fail "${version} failed and ${previous:-the old version} could not be put back; run: npm install -g --ignore-scripts bladebro@${previous:-4.8.2}" 4
        fail "${version} failed after the move, ${previous} is back and ${version} is held" 3
    fi
    write_record "$version" || fail "${version} works but its record could not be written, the next run tries again" 2
    rm -rf "$OLDER"
    rm -f "$HELD"
    rm -f "$SWAPPING"
    log "updated to ${version}, the old one stays for a rollback"
}

update() {
    local check_only="$1"
    local current newest

    current="$(package_version "$PACKAGE")" || fail "no Bladebro in ${MODULES}; install it with install.sh" 2
    is_version "$current" || fail "the installed version is no plain one: ${current}" 2
    if [[ -f "$SWAPPING" ]]; then
        if [[ "$check_only" == "--check" ]]; then
            log "untested: an interrupted run left ${current}, the next update tests it"
        elif daemon_runs; then
            log "waiting: a Bladebro daemon is in use, ${current} is not tested yet"
        else
            prove "$current"
        fi
        return 0
    fi

    bounded 60 npm view bladebro version >"${WORK}/newest" 2>/dev/null || fail "npm gave no newest version, staying on ${current}" 2
    newest="$(cat "${WORK}/newest")"
    is_version "$newest" || fail "npm names no plain version: ${newest}" 2

    if ! is_newer "$newest" "$current"; then
        log "current: ${current}"
        return 0
    fi
    if [[ "$(cat "$HELD" 2>/dev/null || true)" == "$newest" ]]; then
        log "held: ${newest} was taken out before, staying on ${current}"
        return 0
    fi
    if [[ "$check_only" == "--check" ]]; then
        log "available: ${newest}, installed is ${current}"
        return 0
    fi
    if daemon_runs; then
        log "waiting: a Bladebro daemon is in use, staying on ${current}"
        return 0
    fi

    stage "$newest"
    # The copy into the target folder can take a while, the renames cannot.
    mv "${WORK}/node_modules/bladebro" "$INCOMING" || fail "${newest} could not be copied beside the install, staying on ${current}" 2
    if daemon_runs; then
        rm -rf "$INCOMING"
        log "waiting: a Bladebro daemon started meanwhile, staying on ${current}"
        return 0
    fi
    echo "$newest" >"$SWAPPING" || fail "no mark could be written in ${MODULES}, staying on ${current}" 2
    if [[ -d "$PREVIOUS" ]]; then
        mv "$PREVIOUS" "$OLDER" || fail "${PREVIOUS} could not be moved, staying on ${current}" 2
    fi
    mv "$PACKAGE" "$PREVIOUS" || fail "${PACKAGE} could not be moved, staying on ${current}" 2
    if ! mv "$INCOMING" "$PACKAGE"; then
        repair_swap
        fail "${newest} could not be moved in, ${current} is back" 3
    fi
    prove "$newest"
}

rollback() {
    local current previous
    current="$(package_version "$PACKAGE")" || fail "the installed version cannot be read" 2
    previous="$(package_version "$PREVIOUS")" || fail "no previous version to go back to" 2
    if daemon_runs; then
        fail "a Bladebro daemon is in use; run bladebro stop first" 2
    fi
    # Held first, because a mark without it reads as an update to finish.
    echo "$current" >"$HELD" || fail "${HELD} could not be written, staying on ${current}" 2
    echo "$current" >"$SWAPPING" || fail "no mark could be written in ${MODULES}, staying on ${current}" 2
    go_back "$current" || fail "could not put ${previous} back; run: npm install -g --ignore-scripts bladebro@${previous}" 4
    log "rolled back: ${current} to ${previous}, ${current} is held until a newer one appears"
}

# ───────────────────────────────────────────────────────────────
# 5. STATUS AND JOB
# ───────────────────────────────────────────────────────────────

# The job asks npm for its folder at each run, so a new node version can leave
# it behind on another folder than the one a person uses.
job_state() {
    local path prefix
    if [[ ! -f "$JOB_PLIST" ]]; then
        echo none
        return 0
    fi
    prefix="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:BLADEBRO_UPDATE_PREFIX' "$JOB_PLIST" 2>/dev/null || true)"
    path="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:PATH' "$JOB_PLIST" 2>/dev/null || true)"
    [[ -n "$prefix" ]] || prefix="$(PATH="$path" npm prefix -g 2>/dev/null || true)"
    if [[ "$prefix" == "$PREFIX" ]]; then
        echo "$JOB_PLIST"
    else
        echo "${JOB_PLIST} WARNING: it updates ${prefix:-nothing}, not ${PREFIX}; run install-job again"
    fi
}

show_status() {
    printf 'installed: %s\n' "$(package_version "$PACKAGE" || echo none)"
    printf 'previous:  %s\n' "$(package_version "$PREVIOUS" || echo none)"
    printf 'held:      %s\n' "$(cat "$HELD" 2>/dev/null || echo none)"
    printf 'job:       %s\n' "$(job_state)"
    printf 'last run:  %s\n' "$(tail -1 "$LOG" 2>/dev/null || echo none)"
    if [[ -f "$SWAPPING" ]]; then
        printf 'unfinished: the move to or from %s, a run is busy or the next update repairs it\n' "$(cat "$SWAPPING")"
    fi
}

install_job() {
    local self="$1" node_dir="" candidate value prefix_entry="" tries
    [[ "$(uname -s)" == "Darwin" ]] || fail "install-job is for macOS; elsewhere let the scheduler of the host run 'auto-update.sh update'" 1
    [[ -d "$PACKAGE" ]] || fail "no Bladebro in ${MODULES}; install it with install.sh" 2
    # A link to node follows a change of the node version, the folder of one
    # version does not, so a link for the same node wins over the first match.
    while IFS= read -r candidate; do
        if [[ -L "$candidate" && "$candidate" -ef "$(command -v node)" && -x "${candidate%/*}/npm" ]]; then
            node_dir="${candidate%/*}"
            break
        fi
    done < <(type -aP node)
    if [[ -z "$node_dir" ]]; then
        node_dir="$(dirname "$(command -v node)")"
        log "note: the job is tied to ${node_dir}; after a change of the node version run install-job again"
    fi
    for value in "$HOME" "$STATE_DIR" "$PREFIX" "$node_dir"; do
        [[ "$value" != *[\<\>\&]* ]] || fail "a path holds a sign that a job file cannot: ${value}" 2
    done
    [[ -x "${node_dir}/npm" ]] || fail "npm does not lie beside node in ${node_dir}, so the job would not find it" 2
    if [[ -n "${BLADEBRO_UPDATE_PREFIX:-}" ]]; then
        prefix_entry="<key>BLADEBRO_UPDATE_PREFIX</key><string>${PREFIX}</string>"
    fi

    # A copy, so another branch in the checkout never changes what the job runs.
    mkdir -p "$STATE_DIR" "$(dirname "$JOB_PLIST")"
    if [[ "$self" != "$JOB_SCRIPT" ]]; then
        install -m 755 "$self" "${JOB_SCRIPT}.new" || fail "the script could not be copied to ${STATE_DIR}" 2
        mv "${JOB_SCRIPT}.new" "$JOB_SCRIPT" || fail "${JOB_SCRIPT} could not be replaced" 2
    fi
    cat >"${STATE_DIR}/job.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${JOB_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>${JOB_SCRIPT}</string>
        <string>update</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>${node_dir}:/usr/bin:/bin:/usr/sbin:/sbin</string>
        <key>BLADEBRO_UPDATE_HOME</key>
        <string>${STATE_DIR}</string>
        ${prefix_entry}
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>StartInterval</key>
    <integer>${JOB_SECONDS}</integer>
    <key>StandardErrorPath</key>
    <string>${STATE_DIR}/job.err</string>
</dict>
</plist>
EOF
    plutil -lint -s "${STATE_DIR}/job.plist" || fail "the job file is not valid" 2
    launchctl bootout "gui/$(id -u)/${JOB_LABEL}" 2>/dev/null || true
    mv "${STATE_DIR}/job.plist" "$JOB_PLIST" || fail "${JOB_PLIST} could not be written" 2
    # An old job can take a moment to leave after bootout has answered.
    for (( tries = 0; tries < 10; tries++ )); do
        if launchctl bootstrap "gui/$(id -u)" "$JOB_PLIST" 2>/dev/null; then
            log "job installed: ${JOB_PLIST}, at login and every six hours"
            return 0
        fi
        sleep 1
    done
    rm -f "$JOB_PLIST"
    fail "launchd refused the job, none is installed" 2
}

remove_job() {
    launchctl bootout "gui/$(id -u)/${JOB_LABEL}" 2>/dev/null || true
    rm -f "$JOB_PLIST"
    log "job removed; Bladebro itself stays"
}

# ───────────────────────────────────────────────────────────────
# 6. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local verb="${1:-}"
    local option="${2:-}"
    local self
    case "$verb" in
        -h | --help) usage; exit 0 ;;
        update) [[ $# -eq 1 || ( $# -eq 2 && "$option" == "--check" ) ]] || { usage >&2; exit 1; } ;;
        rollback | status | install-job | remove-job) [[ $# -eq 1 ]] || { usage >&2; exit 1; } ;;
        *) usage >&2; exit 1 ;;
    esac
    PLATFORM="$(platform_package)" || fail "no Bladebro build for this platform" 1
    if [[ "$verb" == "remove-job" ]]; then
        remove_job
        return 0
    fi
    find_install
    self="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
    case "$verb" in
        status) show_status; return 0 ;;
        # Without the lock, because the first run of the job starts at once.
        install-job) install_job "$self"; return 0 ;;
    esac
    [[ "${BLADEBRO_UPDATE_LOCKED:-}" == "$MODULES" ]] || run_locked "$self" "$@"
    unset BLADEBRO_UPDATE_LOCKED

    trap cleanup EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM
    end_lost_walks
    repair_swap
    mkdir -p "$STATE_DIR" || fail "${STATE_DIR} cannot be made" 2
    rm -rf "$STATE_DIR"/work.*
    WORK="$(mktemp -d "${STATE_DIR}/work.XXXXXX")" || fail "no work folder in ${STATE_DIR}" 2
    case "$verb" in
        update) update "$option" ;;
        rollback) rollback ;;
    esac
}

main "$@"
