#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER PAGE READ
# ───────────────────────────────────────────────────────────────
# Opens one page without a window, prints its title and its snapshot and
# saves a picture that is proved to be a PNG.
#
# MUTATION CLASS: browser-side only, plus one PNG in the output folder.
#
# Usage: page-read.sh [url] [output folder]
#   url            defaults to https://example.com
#   output folder  defaults to agent-browser-read in the temp folder
#
# Exit Codes:
#   0   - The page was read and the picture is a PNG
#   1   - A step failed or the picture is not a PNG
#   2   - Invalid arguments
#   127 - agent-browser is not installed

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE
readonly START="${HERE}/../scripts/agent-browser.sh"
readonly SESSION="page-read-$$"

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

err() {
    printf 'page-read.sh: %s\n' "$*" >&2
}

# The session name holds the process number, so only the browser of this run ends.
# shellcheck disable=SC2329
close_session() {
    "$START" --session "$SESSION" close >/dev/null 2>&1 || true
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local url="${1:-https://example.com}"
    local out_dir="${2:-${TMPDIR:-/tmp}/agent-browser-read}"
    local picture="${out_dir}/page.png" result=0

    if [[ $# -gt 2 || ! "$url" =~ ^https?:// ]]; then
        err "usage: page-read.sh [http(s) url] [output folder]"
        exit 2
    fi
    mkdir -p "$out_dir"
    trap close_session EXIT

    "$START" --session "$SESSION" open "$url" || result=$?
    if [[ "$result" -ne 0 ]]; then
        err "the page did not open"
        [[ "$result" -eq 127 ]] && exit 127
        exit 1
    fi
    printf 'Title: '
    "$START" --session "$SESSION" get title
    "$START" --session "$SESSION" snapshot -i
    "$START" --session "$SESSION" screenshot "$picture" >/dev/null

    # An exit code of 0 does not prove a file, so its first bytes are read.
    if [[ "$(head -c 8 "$picture" | od -An -tx1 | tr -d ' \n')" != "89504e470d0a1a0a" ]]; then
        err "${picture} is not a PNG"
        exit 1
    fi
    printf 'PASS: picture %s\n' "$picture"
}

main "$@"
