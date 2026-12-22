#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: State Sweep
# ───────────────────────────────────────────────────────────────
# Remove old entries from the .state folders whose writers never clean up after
# themselves. Dry run by default: it lists what --apply would remove.
#
# Only the folders in SWEEP_DIRS are swept. The rest of .state is left out on purpose:
# decision-capture holds answers nobody saved yet, session-handover holds handoff notes,
# and an active spec-gate file still answers for its session. Only its archive ages out.
#
# An entry is one file or folder directly inside a swept folder. A folder counts as old
# only when nothing in it changed within the limit. README.md files, symbolic links and
# anything that cannot be read stay.
#
# Flags:
#   --apply      Delete the listed entries. They are not in git and cannot be brought back.
#   --days <n>   Age limit in days (default 30, at least 1).
#
# Environment:
#   STATE_SWEEP_ROOT   Another .state folder, for tests.

set -euo pipefail

SWEEP_DIRS=(vibe-runs vibe-compaction retry-loop-stall spec-gate/.archive)

APPLY=0
DAYS=30
while [ "$#" -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1 ;;
    --days)
      if [ "$#" -lt 2 ]; then echo "--days needs a number of days" >&2; exit 2; fi
      DAYS="$2"
      shift
      ;;
    *) echo "unknown flag: $1" >&2; exit 2 ;;
  esac
  shift
done
if ! [[ "$DAYS" =~ ^[1-9][0-9]{0,4}$ ]]; then
  echo "--days must be a whole number of days, 1 or more (got: $DAYS)" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
STATE_ROOT="${STATE_SWEEP_ROOT:-$SCRIPT_DIR/../skills/.state}"
if [ ! -d "$STATE_ROOT" ]; then echo "no state folder: $STATE_ROOT"; exit 0; fi
STATE_ROOT="$(cd "$STATE_ROOT" && pwd -P)"

# Whether nothing in the entry changed within the limit. A failed walk is no proof of age.
_is_old() {
  local recent
  recent="$(find "$1" -mtime "-$DAYS" -print -quit 2>/dev/null)" || return 1
  [ -z "$recent" ]
}

count=0
total_kb=0
failed=0
for name in "${SWEEP_DIRS[@]}"; do
  dir="$STATE_ROOT/$name"
  [ -d "$dir" ] && [ ! -L "$dir" ] || continue
  while IFS= read -r -d '' entry; do
    _is_old "$entry" || continue
    size_kb="$(du -sk "$entry" 2>/dev/null | cut -f1)" || size_kb=0
    if [ "$APPLY" = "1" ]; then
      if ! rm -rf -- "$entry"; then
        echo "could not remove: $name/$(basename "$entry")" >&2
        failed=1
        continue
      fi
      verb="removed"
    else
      verb="would remove"
    fi
    printf '%s: %s/%s (%s KB)\n' "$verb" "$name" "$(basename "$entry")" "${size_kb:-0}"
    count=$((count + 1))
    total_kb=$((total_kb + ${size_kb:-0}))
  done < <(find "$dir" -mindepth 1 -maxdepth 1 ! -name README.md ! -type l -print0)
done

if [ "$APPLY" = "1" ]; then verb="removed"; else verb="would remove"; fi
echo "state sweep: $verb $count entries older than $DAYS days, $total_kb KB"
exit "$failed"
