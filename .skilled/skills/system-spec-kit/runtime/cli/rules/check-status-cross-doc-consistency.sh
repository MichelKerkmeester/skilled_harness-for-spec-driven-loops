#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: CHECK-STATUS-CROSS-DOC-CONSISTENCY
# ───────────────────────────────────────────────────────────────
# Enforcing-by-default: flags spec.md and implementation-summary.md
# Status fields that classify to different buckets. Graduated to enforcing
# only after a real tree-wide census showed the tree was clean enough to
# trust by default: 128 real mismatches found and reconciled, leaving 2
# individually-explained residuals rather than a forced false zero. Set
# SPECKIT_STATUS_CROSS_DOC_ENFORCE=false to fall back to advisory-only.
#
# A summary with no Status row has nothing to compare, but it can still show
# finished work: completion_pct 100 and a task list with no open task. When
# spec.md is then still planned or in progress the rule warns. It never fails
# there, because some packets stay open on purpose. A phase parent whose own
# documents are finished stays open for its phases, so it is not warned about
# while one of them is not complete.

set -euo pipefail

_status_rule_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../lib/status-classifier.sh
source "${_status_rule_dir}/../lib/status-classifier.sh"
# shellcheck source=../lib/parse-bool-flag.sh
source "${_status_rule_dir}/../lib/parse-bool-flag.sh"

# Succeeds when the frontmatter of the summary records completion_pct 100. Blank
# lines and comments may stand above the frontmatter, as in older templates.
_status_rule_records_full_pct() {
    LC_ALL=C awk '
        { sub(/\r$/, "") }
        NR == 1 { sub(/^\357\273\277/, "") }
        !in_block {
            if (in_comment || $0 ~ /^<!--/) {
                in_comment = !index($0, "-->")
                if (!in_comment && $0 !~ /-->[ \t]*$/) exit
                next
            }
            if ($0 ~ /^[ \t]*$/) next
            if ($0 !~ /^---[ \t]*$/) exit
            in_block = 1
            next
        }
        /^---[ \t]*$/ { exit }
        /^[ \t]*completion_pct:[ \t]*["\047]?100["\047]?[ \t]*(#.*)?$/ { found = 1; exit }
        END { exit !found }
    ' "$1"
}

# Succeeds when the task list holds a ticked task and no open one. Any box that
# is not ticked, a blocked [B] one included, is open. Examples inside a fenced
# block or an HTML comment are not tasks. An unclosed fence or comment hides
# the rest of the file, so the list then counts as not finished.
_status_rule_tasks_finished() {
    awk '
        {
            sub(/\r$/, "")
            if (fence != "") {
                run = $0
                gsub(/^[ \t]+|[ \t]+$/, "", run)
                if (run ~ /^(```+|~~~+)$/ && substr(run, 1, 1) == substr(fence, 1, 1) && length(run) >= length(fence)) fence = ""
                next
            }
            if (in_comment) {
                end_at = index($0, "-->")
                if (!end_at) next
                $0 = substr($0, end_at + 3)
                in_comment = 0
            }
            if (match($0, /^[ \t]*(```+[^`]*|~~~+.*)$/)) {
                fence = $0
                sub(/^[ \t]+/, "", fence)
                match(fence, /^(```+|~~~+)/)
                fence = substr(fence, 1, RLENGTH)
                next
            }
            # Only a comment that starts its line can span lines. One opened
            # later and not closed on the line is plain text.
            while ((start_at = index($0, "<!--")) > 0) {
                end_at = index(substr($0, start_at + 4), "-->")
                if (!end_at) {
                    if (substr($0, 1, start_at - 1) ~ /^[ \t]*$/) { in_comment = 1; $0 = "" }
                    break
                }
                $0 = substr($0, 1, start_at - 1) substr($0, start_at + end_at + 6)
            }
            if ($0 !~ /^[ \t]*([-*+]|[0-9]+[.)])[ \t]+\[[^]]?\]([ \t]|$)/) next
            if ($0 ~ /^[ \t]*([-*+]|[0-9]+[.)])[ \t]+\[[xX]\]/) ticked = 1
            else open = 1
        }
        END { exit !(ticked && !open && fence == "" && !in_comment) }
    ' "$1"
}

# Succeeds when a direct phase of the folder has a Status that is not complete.
_status_rule_has_open_phase() {
    local phase_spec
    for phase_spec in "$1"/[0-9][0-9][0-9]-*/spec.md; do
        [[ -f "$phase_spec" ]] || continue
        [[ "$(classify_status "$(extract_status_table_value "$phase_spec")")" == "complete" ]] || return 0
    done
    return 1
}

run_check() {
    local folder="$1"
    local _level="${2:-}"
    : "$_level"

    RULE_NAME="STATUS_CROSS_DOC_CONSISTENCY"
    RULE_STATUS="pass"
    RULE_MESSAGE="spec.md and implementation-summary.md statuses classify consistently"
    RULE_DETAILS=()
    RULE_REMEDIATION=""

    local spec_file="$folder/spec.md"
    local implementation_file="$folder/implementation-summary.md"
    if [[ ! -f "$spec_file" || ! -f "$implementation_file" ]]; then
        RULE_MESSAGE="status cross-doc check not applicable; spec.md or implementation-summary.md is absent"
        return 0
    fi

    local spec_status implementation_status spec_bucket implementation_bucket
    spec_status="$(extract_status_table_value "$spec_file")"
    implementation_status="$(extract_status_table_value "$implementation_file")"
    spec_bucket="$(classify_status "$spec_status")"
    implementation_bucket="$(classify_status "$implementation_status")"

    if [[ -z "$implementation_status" ]] \
        && [[ "$spec_bucket" == "planned" || "$spec_bucket" == "in-progress" ]] \
        && [[ -f "$folder/tasks.md" ]] \
        && _status_rule_records_full_pct "$implementation_file" \
        && _status_rule_tasks_finished "$folder/tasks.md" \
        && ! _status_rule_has_open_phase "$folder"; then
        RULE_STATUS="warn"
        RULE_MESSAGE="spec.md Status is '$spec_status', but implementation-summary.md records completion_pct 100 and tasks.md has no open task"
        RULE_REMEDIATION="Set the Status in spec.md to Complete, or lower completion_pct when the packet is open on purpose."
        # The validation report prints details and drops the remediation text.
        RULE_DETAILS=("$RULE_REMEDIATION")
        return 0
    fi

    if [[ "$spec_bucket" == "unknown" || "$implementation_bucket" == "unknown" ]]; then
        RULE_MESSAGE="status cross-doc check not applicable; one status is missing or unclassified"
        RULE_DETAILS=("spec.md Status=${spec_status:-<missing>} classified=$spec_bucket" "implementation-summary.md Status=${implementation_status:-<missing>} classified=$implementation_bucket")
        return 0
    fi

    if [[ "$spec_bucket" == "$implementation_bucket" ]]; then
        RULE_MESSAGE="spec.md Status '$spec_status' and implementation-summary.md Status '$implementation_status' both classify as $spec_bucket"
        return 0
    fi

    RULE_DETAILS=("spec.md Status=$spec_status classified=$spec_bucket" "implementation-summary.md Status=$implementation_status classified=$implementation_bucket")
    if speckit_flag_enabled "${SPECKIT_STATUS_CROSS_DOC_ENFORCE:-true}"; then
        if [[ -n "$SPECKIT_FLAG_UNRECOGNIZED" ]]; then
            RULE_DETAILS+=("SPECKIT_STATUS_CROSS_DOC_ENFORCE value '$SPECKIT_FLAG_UNRECOGNIZED' is not recognized; enforcement stays on")
        fi
        RULE_STATUS="fail"
        RULE_MESSAGE="spec.md and implementation-summary.md statuses disagree"
        RULE_REMEDIATION="Update the stale status field so both documents describe the same delivery state."
    else
        RULE_STATUS="pass"
        RULE_MESSAGE="status cross-doc ADVISORY — spec.md is $spec_bucket but implementation-summary.md is $implementation_bucket (set SPECKIT_STATUS_CROSS_DOC_ENFORCE=true to re-enable enforcement)"
        RULE_REMEDIATION="Advisory only while enforcement is explicitly disabled."
    fi
}
