#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER FILL FORM
# ───────────────────────────────────────────────────────────────
# Fills a field, presses a button and waits for the text that proves it. The
# page is a file this script writes, so no site is touched.
#
# MUTATION CLASS: browser-side only. The page lies in a temp folder that is
# removed at the end.
#
# Usage: fill-form.sh [name]
#   name  defaults to Ada, letters and digits only
#
# Exit Codes:
#   0   - The page greeted the name
#   1   - A step failed or the page showed another text
#   2   - Invalid arguments
#   127 - agent-browser is not installed

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE
readonly START="${HERE}/../scripts/agent-browser.sh"
readonly SESSION="fill-form-$$"
PAGE_DIR=""

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

err() {
    printf 'fill-form.sh: %s\n' "$*" >&2
}

# shellcheck disable=SC2329
cleanup() {
    "$START" --session "$SESSION" close >/dev/null 2>&1 || true
    if [[ -n "$PAGE_DIR" ]]; then
        rm -f "${PAGE_DIR}/page.html"
        rmdir "$PAGE_DIR" 2>/dev/null || true
    fi
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local name="${1:-Ada}" shown result=0

    if [[ $# -gt 1 || ! "$name" =~ ^[A-Za-z0-9]+$ ]]; then
        err "usage: fill-form.sh [name], letters and digits only"
        exit 2
    fi
    PAGE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/agent-browser-form.XXXXXX")"
    trap cleanup EXIT
    cat >"${PAGE_DIR}/page.html" <<'HTML'
<!doctype html><title>Form</title>
<label>Name <input id="name"></label>
<button onclick="setTimeout(() => { out.textContent = 'Hello ' + document.getElementById('name').value }, 300)">Greet</button>
<p id="out"></p>
HTML

    "$START" --session "$SESSION" open "file://${PAGE_DIR}/page.html" || result=$?
    if [[ "$result" -ne 0 ]]; then
        err "the page did not open"
        [[ "$result" -eq 127 ]] && exit 127
        exit 1
    fi
    "$START" --session "$SESSION" fill "#name" "$name"
    "$START" --session "$SESSION" find role button click --name Greet
    # The answer comes a moment later, so the wait names the text and no time.
    "$START" --session "$SESSION" wait --text "Hello ${name}"
    shown="$("$START" --session "$SESSION" get text "#out")"
    if [[ "$shown" != "Hello ${name}" ]]; then
        err "the page shows '${shown}'"
        exit 1
    fi
    printf 'PASS: the page shows "%s"\n' "$shown"
}

main "$@"
