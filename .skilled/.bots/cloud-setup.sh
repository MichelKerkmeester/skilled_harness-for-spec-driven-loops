#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: BOTS CLOUD SETUP
# ───────────────────────────────────────────────────────────────
# Gives a fresh copy of this repository on the server the packages, git
# hooks, plugins and extensions a checkout on the Mac has.
#
# `bots cloud start` runs it in the agents container, in the new copy and
# before the session begins. A part that fails is named, the other parts
# still run, and the exit code is 1.
#
# Usage: bash .skilled/.bots/cloud-setup.sh

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

BUN_VERSION=1.3.9
CODE_MODE=.skilled/skills/mcp-code-mode/mcp-server
failed=0

part() {
    local name="$1" started=$SECONDS
    shift
    # A child shell keeps errexit on, which a function called in a condition loses.
    set +e
    ( set -e; "$@" )
    local code=$?
    set -e
    if [ "$code" -eq 0 ]; then
        echo "ok $name ($((SECONDS - started))s)"
    else
        echo "FAILED $name"
        failed=1
    fi
}

# The home folder is shared by all jobs, so jobs that start together take turns there.
home_tools() {
    mkdir -p "$HOME/.local" "$HOME/.codex" "$HOME/.pi/agent"
    exec 9>"$HOME/.bots-cloud-setup.lock"
    # Gives up well before the time limit of the whole setup, so a job that waited too long names this part.
    flock -w 240 9
    home_tools_locked 9>&-
}

# Runs without the lock handle, so nothing it leaves running can hold the lock.
home_tools_locked() {
    if [ "$(bun --version 2>/dev/null)" != "$BUN_VERSION" ]; then
        npm install -g --no-audit --no-fund --prefix "$HOME/.local" "bun@$BUN_VERSION"
    fi
    local marketplaces
    marketplaces="$(claude plugin marketplace list 2>/dev/null || true)"
    if [[ $marketplaces != *claude-code-mods* ]]; then
        claude plugin marketplace add karanb192/claude-code-mods
    fi
    claude plugin install cache-tax@claude-code-mods --scope project
    # Codex and Pi skip the settings and extensions of a folder they do not trust.
    if ! grep -qsF "[projects.\"$PWD\"]" "$HOME/.codex/config.toml"; then
        printf '\n[projects."%s"]\ntrust_level = "trusted"\n' "$PWD" >> "$HOME/.codex/config.toml"
    fi
    node -e '
        const fs = require("node:fs");
        const file = `${process.env.HOME}/.pi/agent/trust.json`;
        const trust = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
        trust[process.cwd()] = true;
        fs.writeFileSync(`${file}.new`, `${JSON.stringify(trust, null, 2)}\n`);
        fs.renameSync(`${file}.new`, file);
    '
}

packages() {
    bash .skilled/skills/sk-git/scripts/worktree-naming.sh provision "$PWD"
}

git_hooks() {
    bash .skilled/scripts/install-git-hooks.sh > /dev/null
}

pi_extensions() {
    pi update --extensions --approve
}

code_mode() {
    cd "$CODE_MODE"
    npm ci --no-audit --no-fund
    npm run build
}

part "bun, Claude plugin and trust" home_tools
part "git hooks" git_hooks
part "packages" packages
part "Pi extensions" pi_extensions
part "Code Mode server" code_mode
exit "$failed"
