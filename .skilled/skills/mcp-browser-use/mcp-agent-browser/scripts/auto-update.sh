#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER AUTO UPDATE
# ───────────────────────────────────────────────────────────────
# Thin caller of the shared browser updater. It keeps an existing install
# of agent-browser on the newest release. The shared updater stands beside
# this file in the state folder of the job, or in shared/scripts of the
# checkout. The install verb makes the first install. It refuses when a
# proved version is already there.
#
# Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job|install
#
# Exit Codes:
#   the codes of the shared updater, or
#   127 - The shared updater was not found beside this script or in the checkout

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

usage() {
    printf 'Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job|install\n'
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local shared="${HERE}/browser-auto-update.sh"

    case "${1:-}" in
        -h | --help)
            usage
            exit 0
            ;;
    esac

    if [[ ! -f "$shared" ]]; then
        shared="${HERE}/../../shared/scripts/browser-auto-update.sh"
    fi
    if [[ ! -f "$shared" ]]; then
        printf 'auto-update.sh: the shared updater browser-auto-update.sh was not found\n' >&2
        exit 127
    fi

    export BROWSER_UPDATE_CALLER="${HERE}/auto-update.sh"
    exec /bin/bash "$shared" agent-browser "$@"
}

main "$@"
