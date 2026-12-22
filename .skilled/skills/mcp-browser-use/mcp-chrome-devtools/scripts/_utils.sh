#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: SHARED UTILITIES
# ───────────────────────────────────────────────────────────────
# Shared utility functions for MCP install scripts.
# Usage: source "${SCRIPT_DIR}/_utils.sh"

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. COLORS & FORMATTING
# ───────────────────────────────────────────────────────────────

# Check if stdout is a terminal (for color support)
if [[ -t 1 ]]; then
    RED='\033[0;31m'
    GREEN='\033[0;32m'
    YELLOW='\033[0;33m'
    BLUE='\033[0;34m'
    CYAN='\033[0;36m'
    DIM='\033[2m'
    NC='\033[0m' # No Color
else
    RED=''
    GREEN=''
    YELLOW=''
    BLUE=''
    CYAN=''
    DIM=''
    NC=''
fi
readonly RED GREEN YELLOW BLUE CYAN DIM NC

# ───────────────────────────────────────────────────────────────
# 2. LOGGING FUNCTIONS
# ───────────────────────────────────────────────────────────────

# Log file path (set by individual scripts if needed)
LOG_FILE="${LOG_FILE:-}"

_log() {
    local level="$1"
    local message="$2"
    local timestamp
    timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    # Log to file if LOG_FILE is set
    if [[ -n "$LOG_FILE" ]]; then
        echo "[$timestamp] [$level] $message" >> "$LOG_FILE"
    fi
}

log_info() {
    local message="$1"
    echo -e "${BLUE}[INFO]${NC} $message"
    _log "INFO" "$message"
}

log_success() {
    local message="$1"
    echo -e "${GREEN}[OK]${NC} $message"
    _log "SUCCESS" "$message"
}

log_warn() {
    local message="$1"
    echo -e "${YELLOW}[WARN]${NC} $message"
    _log "WARN" "$message"
}

log_error() {
    local message="$1"
    echo -e "${RED}[ERROR]${NC} $message" >&2
    _log "ERROR" "$message"
}

log_step() {
    local step="$1"
    local message="${2:-}"
    # If only one argument, treat it as the message
    if [[ -z "$message" ]]; then
        message="$step"
        echo -e "${CYAN}[STEP]${NC} $message"
        _log "STEP" "$message"
    else
        echo -e "${CYAN}[$step]${NC} $message"
        _log "STEP" "[$step] $message"
    fi
}

log_debug() {
    local message="$1"
    if [[ "${DEBUG:-}" == "1" ]]; then
        echo -e "${DIM}[DEBUG] $message${NC}"
        _log "DEBUG" "$message"
    fi
}

# ───────────────────────────────────────────────────────────────
# 3. PLATFORM DETECTION
# ───────────────────────────────────────────────────────────────

detect_platform() {
    local os
    os="$(uname -s)"
    
    case "$os" in
        Darwin)
            echo "macos"
            ;;
        Linux)
            echo "linux"
            ;;
        MINGW*|MSYS*|CYGWIN*)
            echo "windows"
            ;;
        *)
            echo "unknown"
            ;;
    esac
}

# ───────────────────────────────────────────────────────────────
# 4. PREREQUISITE CHECKS
# ───────────────────────────────────────────────────────────────

check_command() {
    local cmd="$1"
    local name="${2:-$cmd}"
    
    if command -v "$cmd" &> /dev/null; then
        log_debug "$name found: $(command -v "$cmd")"
        return 0
    else
        log_debug "$name not found"
        return 1
    fi
}

check_node_version() {
    local min_version="${1:-18}"

    if ! check_command "node" "Node.js"; then
        log_error "Node.js is not installed"
        log_info "Install Node.js ${min_version}+ from: https://nodejs.org/"
        return 1
    fi

    local actual
    actual="$(node --version | sed 's/^v//')"

    # Use a node-based semver comparison so dotted minimums like "20.11.0"
    # are handled correctly (integer-only arithmetic cannot parse them).
    if ! node -e '
const a = process.argv[1].split(".").map(Number);
const m = process.argv[2].split(".").map(Number);
for (let i = 0; i < 3; i++) {
  if ((a[i] || 0) > (m[i] || 0)) process.exit(0);
  if ((a[i] || 0) < (m[i] || 0)) process.exit(1);
}
process.exit(0);
' "$actual" "$min_version"; then
        log_error "Node.js version ${min_version}+ required (found: v${actual})"
        return 1
    fi

    log_success "Node.js v${actual} detected"
    return 0
}

check_npx() {
    if ! check_command "npx"; then
        log_error "npx is not available"
        log_info "npx should be included with Node.js/npm"
        return 1
    fi
    
    log_success "npx is available"
    return 0
}

check_npm() {
    if ! check_command "npm"; then
        log_error "npm is not installed"
        return 1
    fi
    
    log_success "npm v$(npm --version) detected"
    return 0
}

check_jq() {
    if check_command "jq"; then
        log_debug "jq is available"
        return 0
    fi
    return 1
}

# ───────────────────────────────────────────────────────────────
# 5. JSON MANIPULATION
# ───────────────────────────────────────────────────────────────

# Check if a JSON file is valid
json_validate() {
    local file="$1"
    
    if [[ ! -f "$file" ]]; then
        log_error "File not found: $file"
        return 1
    fi
    
    if check_jq; then
        if jq empty "$file" 2>/dev/null; then
            return 0
        fi
    else
        # Fallback to Python
        if python3 -c 'import json, sys; json.load(open(sys.argv[1]))' "$file" 2>/dev/null; then
            return 0
        fi
    fi
    
    log_error "Invalid JSON in: $file"
    return 1
}

# Add/update an entry in a JSON file
# Usage: json_set_value "file.json" ".key.subkey" "value"
json_set_value() {
    local file="$1"
    local path="$2"
    local value="$3"
    
    if check_jq; then
        local tmp
        tmp=$(mktemp)
        if jq "$path = $value" "$file" > "$tmp" 2>/dev/null; then
            mv "$tmp" "$file"
            return 0
        fi
        rm -f "$tmp"
    fi
    
    # Fallback to Python
    # Values travel as argv, never as source text, so quotes in them stay data.
    python3 - "$file" "$path" "$value" << 'PYEOF'
import json
import sys

file_path = sys.argv[1]
json_path = sys.argv[2].lstrip('.')
value = json.loads(sys.argv[3])

with open(file_path, 'r') as f:
    data = json.load(f)

# Navigate and set the value
keys = json_path.split('.')
current = data
for key in keys[:-1]:
    if key not in current:
        current[key] = {}
    current = current[key]
current[keys[-1]] = value

with open(file_path, 'w') as f:
    json.dump(data, f, indent=2)
PYEOF
}

# Check if a key exists in JSON
# Usage: json_has_key "file.json" ".key.subkey"
json_has_key() {
    local file="$1"
    local path="$2"
    
    if check_jq; then
        if jq -e "$path" "$file" &>/dev/null; then
            return 0
        fi
        return 1
    fi
    
    # Fallback to Python
    python3 - "$file" "$path" << 'PYEOF'
import json
import sys

file_path = sys.argv[1]
json_path = sys.argv[2].lstrip('.')

try:
    with open(file_path, 'r') as f:
        data = json.load(f)
    
    keys = json_path.split('.')
    current = data
    for key in keys:
        current = current[key]
    sys.exit(0)
except (KeyError, TypeError):
    sys.exit(1)
PYEOF
}

# ───────────────────────────────────────────────────────────────
# 6. FILE OPERATIONS
# ───────────────────────────────────────────────────────────────

# Backup a file before modification
backup_file() {
    local file="$1"
    local backup
    backup="${file}.bak.$(date +%Y%m%d_%H%M%S)"
    
    if [[ -f "$file" ]]; then
        cp "$file" "$backup"
        log_debug "Backed up $file to $backup"
        echo "$backup"
    fi
}

# Find project root (directory containing opencode.json)
find_project_root() {
    local dir="$PWD"
    
    while [[ "$dir" != "/" ]]; do
        if [[ -f "$dir/opencode.json" ]]; then
            echo "$dir"
            return 0
        fi
        dir="$(dirname "$dir")"
    done
    
    log_error "Could not find project root (no opencode.json found)"
    return 1
}
