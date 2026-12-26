#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: BLADEBRO AUTO UPDATE
# ───────────────────────────────────────────────────────────────
# Thin caller of the shared browser updater. All verbs, messages, exit
# codes, the state folder and the job of Bladebro stay as they were. The
# shared updater stands beside this file in the state folder of the job,
# or in shared/scripts of the checkout.
#
# Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job
#
# Exit Codes:
#   the codes of the shared updater, or
#   127 - The shared updater was not found beside this script or in the checkout

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE

usage() {
    printf 'Usage: auto-update.sh update [--check]|rollback|status|install-job|remove-job\n'
}

case "${1:-}" in
    -h | --help)
        usage
        exit 0
        ;;
esac

SHARED="${HERE}/browser-auto-update.sh"
if [[ ! -f "$SHARED" ]]; then
    SHARED="${HERE}/../../shared/scripts/browser-auto-update.sh"
fi
if [[ ! -f "$SHARED" ]]; then
    echo "auto-update.sh: the shared updater browser-auto-update.sh was not found" >&2
    exit 127
fi

export BROWSER_UPDATE_CALLER="${HERE}/auto-update.sh"
exec /bin/bash "$SHARED" bladebro "$@"
