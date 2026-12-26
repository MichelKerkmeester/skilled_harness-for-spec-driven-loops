#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER START
# ───────────────────────────────────────────────────────────────
# Runs agent-browser so that no window ever opens on the screen of a person.
# It hands over headless-chrome.sh as the browser and a config file of its own,
# because a file agent-browser.json in the working folder can switch windows
# on. Arguments that would get around that browser are refused, and so is an
# update that skips the checks of the updater.
#
# This guards against a slip, not against a caller who runs agent-browser
# itself. The arguments inside an MCP tool call do not pass through here.
#
# Usage: agent-browser.sh <agent-browser command> [argument ...]
#   AGENT_BROWSER_BIN names another agent-browser program.
#
# Exit Codes:
#   the code of agent-browser, or
#   2   - An argument was refused; nothing ran
#   127 - agent-browser or a file beside this script is missing

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd -- "${BASH_SOURCE[0]%/*}/" 2>/dev/null && pwd)" || HERE="$PWD"
readonly HERE

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

# End with the reason when an argument leads around the browser of this mode.
refuse() {
    printf 'agent-browser.sh: %s\n' "$1" >&2
    exit 2
}

# End with the reason when a program or a file of this mode is not there.
missing() {
    printf 'agent-browser.sh: %s\n' "$1" >&2
    exit 127
}

# ───────────────────────────────────────────────────────────────
# 3. ARGUMENT CHECKS
# ───────────────────────────────────────────────────────────────

# One batch argument is a whole command line. agent-browser takes quotes and
# backslashes out of it, so they go out here before the words are checked.
check_batch_item() {
    local words=() item="$1"
    item="${item//[\"\'\\]/}"
    item="${item//[$'\n\r\t']/ }"
    IFS=' ' read -r -a words <<< "$item"
    if (( ${#words[@]} )); then
        check_arguments "${words[@]}"
    fi
}

# The command is the first word that no option stands before. A word after an
# option can be the value of that option or the command, so both are checked.
# That also refuses an option value that is named like a refused command.
check_arguments() {
    local argument before="" command="" batch=0 items=0 mcp=0
    for argument in "$@"; do
        case "$argument" in
            --)
                # Inside a batch the words after it still run as commands.
                (( batch )) || return 0 ;;
            --headed | --headed=*)
                refuse "${argument} is refused, this mode never shows a window" ;;
            --executable-path | --executable-path=* | --config | --config=* | \
                --engine | --engine=* | --provider | --provider=* | -p | \
                --auto-connect | --auto-connect=* | --cdp | --cdp=*)
                refuse "${argument} is refused, it leads to a browser that can have a window" ;;
            --namespace | --namespace=*)
                refuse "${argument} is refused, it can reach a session that has a window" ;;
        esac
        if (( mcp )); then
            [[ "$argument" != "call" ]] || refuse "'mcp call' is refused, it reaches the refused commands"
            if [[ "$before" == "--tools" ]]; then
                check_profiles "$argument"
            elif [[ "$argument" == --tools=* ]]; then
                check_profiles "${argument#--tools=}"
            fi
        fi
        if (( batch )); then
            [[ "$argument" == --* ]] || items=1
            check_batch_item "$argument"
        elif [[ -z "$command" && "$argument" != -* ]]; then
            case "$argument" in
                inspect | connect) refuse "'${argument}' is refused, it leads to a browser that can have a window" ;;
                upgrade) refuse "'upgrade' is refused, it skips the checks of the updater" ;;
                batch) batch=1 ;;
                mcp) mcp=1 ;;
            esac
            if [[ "$before" != -* ]]; then
                command="$argument"
            fi
        fi
        before="$argument"
    done
    if (( batch && ! items )); then
        refuse "give the commands of a batch as arguments, those from stdin cannot be checked"
    fi
}

# The profiles debug and all hold tools for inspect, connect and upgrade.
check_profiles() {
    local names="core|network|state|tabs|react|mobile"
    [[ "$1" =~ ^($names)(,($names))*$ ]] \
        || refuse "--tools ${1} is refused, use only ${names//|/, }"
}

# ───────────────────────────────────────────────────────────────
# 4. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local program
    check_arguments "$@"
    program="$(command -v "${AGENT_BROWSER_BIN:-agent-browser}")" && [[ ! -d "$program" ]] \
        || missing "agent-browser is not installed${AGENT_BROWSER_BIN:+ at ${AGENT_BROWSER_BIN}}, see INSTALL-GUIDE.md"
    [[ -x "${HERE}/headless-chrome.sh" && -f "${HERE}/agent-browser.json" ]] \
        || missing "headless-chrome.sh or agent-browser.json is not in ${HERE}, call this script by its real path"
    # Environment variables beat the config file, so these have to go as well.
    unset AGENT_BROWSER_HEADED AGENT_BROWSER_ENGINE AGENT_BROWSER_PROVIDER \
        AGENT_BROWSER_AUTO_CONNECT AGENT_BROWSER_CDP AGENT_BROWSER_PLUGINS
    export AGENT_BROWSER_EXECUTABLE_PATH="${HERE}/headless-chrome.sh"
    export AGENT_BROWSER_CONFIG="${HERE}/agent-browser.json"
    # The check asks a web address of Google at each start of a browser.
    export AGENT_BROWSER_NO_VERSION_CHECK=1
    # A session that somebody started by hand can have a window, so the
    # sessions of this mode never share a name with one of those.
    export AGENT_BROWSER_NAMESPACE=skilled
    exec "$program" "$@"
}

main "$@"
