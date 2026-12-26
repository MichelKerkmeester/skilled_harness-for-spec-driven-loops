#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: HEADLESS CHROME START
# ───────────────────────────────────────────────────────────────
# Stands in for Chrome when agent-browser starts a browser. Every start runs
# without a window and with the sandbox on, whatever the caller, a project file
# or a new version of agent-browser asks for. agent-browser adds --no-sandbox
# by itself in a container, so the flag has to go here, at the last step.
#
# Usage: headless-chrome.sh [chrome argument ...]
#   CHROME_PATH names another Chrome or Chromium program.
#
# Exit Codes:
#   the code of the browser, or
#   127 - No Chrome or Chromium was found

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. BROWSER
# ───────────────────────────────────────────────────────────────

# Print the path of the browser to run: the one of CHROME_PATH, else the first
# one this host has. Returns 1 when there is none.
find_browser() {
    local candidate
    if [[ -n "${CHROME_PATH:-}" ]]; then
        candidate="$(command -v "$CHROME_PATH")" || return 1
        [[ -f "$candidate" && -x "$candidate" ]] || return 1
        # This script as its own browser would start itself without an end.
        [[ ! "$candidate" -ef "${BASH_SOURCE[0]}" ]] || return 1
        printf '%s\n' "$candidate"
        return 0
    fi
    for candidate in \
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
        "/Applications/Chromium.app/Contents/MacOS/Chromium" \
        "$(command -v google-chrome || true)" \
        "$(command -v google-chrome-stable || true)" \
        "$(command -v chromium || true)" \
        "$(command -v chromium-browser || true)"; do
        if [[ -f "$candidate" && -x "$candidate" ]]; then
            printf '%s\n' "$candidate"
            return 0
        fi
    done
    return 1
}

# ───────────────────────────────────────────────────────────────
# 2. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local browser argument name
    # Chrome takes the last of two equal switches, so the caller's own headless
    # switch goes out and ours stands alone. The switches that weaken the sandbox
    # or put the page into the main process go out too.
    local arguments=(--headless=new)
    # On a Mac Chrome asks the person for the keychain when the home folder of the
    # task holds none. This switch keeps every start away from it.
    [[ "$(uname -s)" != "Darwin" ]] || arguments+=(--use-mock-keychain)
    browser="$(find_browser)" || {
        printf 'headless-chrome: no Chrome or Chromium found%s\n' "${CHROME_PATH:+ at ${CHROME_PATH}}" >&2
        exit 127
    }
    for argument in "$@"; do
        # Chrome reads a switch with one or two dashes and with or without a value.
        name="${argument%%=*}"
        case "$name" in
            --*) name="${name#--}" ;;
            -*) name="${name#-}" ;;
            *) name="" ;;
        esac
        case "$name" in
            headless) ;;
            no-sandbox | disable-setuid-sandbox | disable-namespace-sandbox | \
                disable-seccomp-filter-sandbox | disable-gpu-sandbox | \
                no-zygote | single-process | in-process-gpu) ;;
            *) arguments+=("$argument") ;;
        esac
    done
    exec "$browser" "${arguments[@]}"
}

main "$@"
