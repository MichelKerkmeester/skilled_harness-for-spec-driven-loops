#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER CANVAS CLICK
# ───────────────────────────────────────────────────────────────
# Clicks a button that is only drawn on a canvas, by its position. No
# snapshot can name such a button. The page is a file this script writes and
# it counts a hit itself. The position is known here. On a real page it is
# read from a screenshot, as references/eye-and-hand.md shows.
#
# MUTATION CLASS: browser-side only. The page lies in a temp folder that is
# removed at the end.
#
# Usage: canvas-click.sh
#
# Exit Codes:
#   0   - The page counted a miss beside the button and a hit on it
#   1   - A step failed or the page counted something else
#   2   - Invalid arguments
#   127 - agent-browser is not installed

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE
readonly START="${HERE}/../scripts/agent-browser.sh"
readonly SESSION="canvas-click-$$"
PAGE_DIR=""

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

err() {
    printf 'canvas-click.sh: %s\n' "$*" >&2
}

# shellcheck disable=SC2329
cleanup() {
    "$START" --session "$SESSION" close >/dev/null 2>&1 || true
    if [[ -n "$PAGE_DIR" ]]; then
        rm -f "${PAGE_DIR}/page.html"
        rmdir "$PAGE_DIR" 2>/dev/null || true
    fi
}

# Click at one position and fail when the page does not show the wanted title.
# Args: $1=x, $2=y, $3=wanted title
click_and_check() {
    local x="$1" y="$2" wanted="$3" title
    "$START" --session "$SESSION" batch --bail "mouse move ${x} ${y}" "mouse down" "mouse up" >/dev/null
    title="$("$START" --session "$SESSION" get title)"
    if [[ "$title" != "$wanted" ]]; then
        err "a click at ${x},${y} gave '${title}' and not '${wanted}'"
        exit 1
    fi
    printf 'PASS: a click at %s,%s gave "%s"\n' "$x" "$y" "$title"
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local result=0

    if [[ $# -gt 0 ]]; then
        err "takes no arguments"
        exit 2
    fi
    PAGE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/agent-browser-canvas.XXXXXX")"
    trap cleanup EXIT
    cat >"${PAGE_DIR}/page.html" <<'HTML'
<!doctype html><title>waiting</title><style>body{margin:0}</style>
<canvas id="c" width="600" height="400"></canvas>
<script>
const g = c.getContext('2d'); g.fillStyle = '#26c'; g.fillRect(200, 150, 160, 60);
g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('Send', 255, 187);
c.onclick = (e) => { document.title = e.offsetX >= 200 && e.offsetX < 360 && e.offsetY >= 150 && e.offsetY < 210 ? 'hit' : 'miss'; };
</script>
HTML

    "$START" --session "$SESSION" open "file://${PAGE_DIR}/page.html" || result=$?
    if [[ "$result" -ne 0 ]]; then
        err "the page did not open"
        [[ "$result" -eq 127 ]] && exit 127
        exit 1
    fi
    # The miss comes first, so a page that calls every click a hit fails here.
    click_and_check 50 50 miss
    click_and_check 280 180 hit
}

main "$@"
