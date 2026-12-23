#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: CHECK-PHASE-MAP-STATUS-DRIFT
# ───────────────────────────────────────────────────────────────
# Flags a phase parent whose phase map gives a child a status that the child's
# own spec.md contradicts. The comparison is delegated to the phase-map sync,
# run with --dry-run, so this rule parses no map table of its own and the rule
# and the sync can never disagree about which rows differ. The rule writes
# nothing.
#
# The sync's raw list over-reports: it promotes a child whose spec.md is still
# a draft when its implementation-summary.md claims completion,
# and it treats two words for the same state as different. So a row counts as
# drift only when the map cell and the child's own spec.md Status classify to
# different buckets through the shared status classifier.
#
# Warn-only by default, because a tree-wide census found about a third of the
# real phase parents already drifting, and enforcing on that backlog would turn
# --strict red across the tree. SPECKIT_PHASE_MAP_STATUS_ENFORCE=true makes
# drift fail under --strict, =false reduces it to an advisory pass, and an
# unrecognized value keeps the default warning and names itself.
#
# A stale or missing sync build is reported as a warning naming the rebuild
# command, never as a clean pass, so an outdated comparison cannot hide drift.

set -euo pipefail

_phase_map_rule_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../lib/status-classifier.sh
source "${_phase_map_rule_dir}/../lib/status-classifier.sh"
# shellcheck source=../lib/parse-bool-flag.sh
source "${_phase_map_rule_dir}/../lib/parse-bool-flag.sh"

run_check() {
    local folder="$1"
    local _level="${2:-}"
    : "$_level"

    RULE_NAME="PHASE_MAP_STATUS_DRIFT"
    RULE_STATUS="pass"
    RULE_MESSAGE="phase map statuses agree with each child's own spec.md"
    RULE_DETAILS=()
    RULE_REMEDIATION=""

    local not_applicable="phase map status check not applicable; not a phase parent with a phase map"
    if [[ ! -f "$folder/spec.md" ]]; then
        RULE_MESSAGE="$not_applicable"
        return 0
    fi

    # Cheap guard: a folder with no number-prefixed child cannot carry a phase
    # map worth checking, so a leaf skips the node process entirely.
    local has_child=0 entry
    for entry in "$folder"/[0-9][0-9][0-9]-*; do
        if [[ -d "$entry" ]]; then
            has_child=1
            break
        fi
    done
    if [[ "$has_child" -eq 0 ]]; then
        RULE_MESSAGE="$not_applicable"
        return 0
    fi

    local rebuild="cd .skilled/skills/system-spec-kit/runtime/cli && npm run build, then rerun validation."
    local freshness_checker="$_phase_map_rule_dir/../lib/dist-freshness.cjs"
    local freshness_output="" freshness_rc=0
    if [[ ! -f "$freshness_checker" ]]; then
        freshness_output="dist-freshness checker not found: $freshness_checker"
        freshness_rc=1
    else
        freshness_output=$(node "$freshness_checker" check --package system-spec-kit/runtime/cli --entry sync-phase-map-status 2>&1) || freshness_rc=$?
    fi
    if [[ "$freshness_rc" -ne 0 ]]; then
        RULE_STATUS="warn"
        RULE_MESSAGE="phase-map sync build is stale or unavailable (rc=$freshness_rc); phase map statuses are unverified"
        RULE_DETAILS=("$freshness_output")
        RULE_REMEDIATION="$rebuild"
        return 0
    fi

    local sync_script="$_phase_map_rule_dir/../dist/spec/sync-phase-map-status.js"
    local sync_output="" sync_rc=0
    sync_output=$(node "$sync_script" --dry-run "$folder" 2>&1) || sync_rc=$?
    if [[ "$sync_rc" -ne 0 ]]; then
        RULE_STATUS="warn"
        RULE_MESSAGE="phase-map sync could not run (rc=$sync_rc); phase map statuses are unverified"
        RULE_DETAILS=("$sync_output")
        RULE_REMEDIATION="$rebuild"
        return 0
    fi

    # The sync reports a missing table both when the heading is absent and when
    # the header row lacks a Folder or Status cell. Only the first is a parent
    # with no map; the second is a map nobody is checking, so it must not pass
    # as not applicable. The heading test reads no rows.
    if grep -q -- '- missing Phase Documentation Map table:' <<<"$sync_output" \
        && ! grep -qiE '^##[[:space:]]+phase documentation map[[:space:]]*$' "$folder/spec.md"; then
        RULE_MESSAGE="$not_applicable"
        return 0
    fi

    # Rows the sync could not read are unverified, never agreement.
    local unread_lines
    unread_lines="$(grep -E -- '^- (missing Phase Documentation Map table:|Phase Documentation Map table is missing Folder or Status column:|blank line at .* ends the Phase Documentation Map table)' <<<"$sync_output" || true)"

    # Each change line reads "- <parent spec> :: <child>: <map cell> -> <status> (<source>)".
    local line rest child map_cell child_status map_bucket child_bucket
    local in_changes=0 drift_count=0
    while IFS= read -r line; do
        if [[ "$line" == "phaseMapChanges:" ]]; then
            in_changes=1
            continue
        fi
        [[ "$in_changes" -eq 1 ]] || continue
        [[ "$line" == "- "* ]] || break
        rest="${line##* :: }"
        child="${rest%%: *}"
        rest="${rest#*: }"
        map_cell="${rest% -> *}"
        child_status="$(extract_status_table_value "$folder/$child/spec.md")"
        map_bucket="$(classify_status "$map_cell")"
        child_bucket="$(classify_status "$child_status")"
        if [[ "$map_bucket" == "unknown" || "$child_bucket" == "unknown" || "$map_bucket" == "$child_bucket" ]]; then
            continue
        fi
        drift_count=$((drift_count + 1))
        RULE_DETAILS+=("$child: phase map says '$map_cell' ($map_bucket) but its spec.md says '$child_status' ($child_bucket)")
    done <<<"$sync_output"

    if [[ -n "$unread_lines" ]]; then
        local unread_line
        while IFS= read -r unread_line; do
            RULE_DETAILS+=("unread: ${unread_line#- }")
        done <<<"$unread_lines"
    fi

    if [[ "$drift_count" -eq 0 ]]; then
        if [[ -n "$unread_lines" ]]; then
            RULE_STATUS="warn"
            RULE_MESSAGE="phase map could not be fully read; the rows the sync skipped are unverified"
            RULE_REMEDIATION="Repair the phase map table: no blank line inside it, and header cells named Folder and Status. Then rerun validation."
        fi
        return 0
    fi

    local flag_value="${SPECKIT_PHASE_MAP_STATUS_ENFORCE:-}"
    local enforce=false
    if [[ -n "$flag_value" ]]; then
        if ! speckit_flag_enabled "$flag_value"; then
            RULE_STATUS="pass"
            RULE_MESSAGE="phase map status drift ADVISORY — $drift_count row(s) disagree with the child's spec.md (SPECKIT_PHASE_MAP_STATUS_ENFORCE is off)"
            RULE_REMEDIATION="Advisory only while enforcement is explicitly disabled."
            return 0
        fi
        if [[ -n "$SPECKIT_FLAG_UNRECOGNIZED" ]]; then
            RULE_DETAILS+=("SPECKIT_PHASE_MAP_STATUS_ENFORCE value '$SPECKIT_FLAG_UNRECOGNIZED' is not recognized; the default warning stays")
        else
            enforce=true
        fi
    fi

    RULE_REMEDIATION="Run node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js $folder to rewrite the phase map and then node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder $folder --apply to refresh its derived metadata, or correct the child's spec.md Status if the map is right."
    # The validation report prints details and drops the remediation text.
    RULE_DETAILS+=("$RULE_REMEDIATION")
    if [[ "$enforce" == "true" && "${STRICT_MODE:-false}" == "true" ]]; then
        RULE_STATUS="fail"
        RULE_MESSAGE="phase map status drift: $drift_count row(s) disagree with the child's spec.md"
    else
        RULE_STATUS="warn"
        RULE_MESSAGE="phase map status drift: $drift_count row(s) disagree with the child's spec.md"
    fi
}
