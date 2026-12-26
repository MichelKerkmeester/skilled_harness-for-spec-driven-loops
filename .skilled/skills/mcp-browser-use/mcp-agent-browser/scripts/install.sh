#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: AGENT BROWSER INSTALL
# ───────────────────────────────────────────────────────────────
# Operator-invoked first install of agent-browser at the newest release on
# npm. The work stands in the install verb of auto-update.sh (which calls
# the shared browser updater), so this script and the updater cannot drift
# apart. The verb refuses when a proved version is already there and
# replaces one without a record, which nobody proved. It stages the newest
# version, proves its npm signatures and attestations, installs exactly
# that version with lifecycle scripts off, compares the digest of the
# package folder, tests the installed program on a local page and
# writes the record. On a failure after the install it removes the
# program again. Workflows must never call this implicitly.
#
# Usage: install.sh [-h|--help]
#
# Exit Codes:
#   0 - Installed, proved and tested
#   1 - Invalid option or a missing prerequisite
#   2 - Already installed, or a staged proof, install, digest, test or
#       record step failed (see auto-update.sh)
#   4 - A version without a record could not be removed, or what an
#       interrupted run left could not be repaired; the message says what

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly HERE

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

err() {
    printf 'install.sh: %s\n' "$*" >&2
}

usage() {
    printf 'Usage: install.sh [-h|--help]\n'
    printf 'Installs the newest agent-browser from npm and writes its record.\n'
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN
# ───────────────────────────────────────────────────────────────

main() {
    local tool

    case "${1:-}" in
        "") ;;
        -h | --help)
            usage
            exit 0
            ;;
        *)
            err "unknown option: $1"
            usage >&2
            exit 1
            ;;
    esac

    for tool in node npm; do
        command -v "$tool" >/dev/null 2>&1 || {
            err "${tool} not found"
            exit 1
        }
    done

    exec /bin/bash "${HERE}/auto-update.sh" install
}

main "$@"
