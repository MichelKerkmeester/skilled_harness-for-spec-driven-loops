#!/usr/bin/env bash
# Rebuilds the Pi chat mock from the saved sources in a throwaway copy of the app's crate,
# so the shipped app stays untouched. Usage: rebuild-mock.sh <empty work folder outside the repository>
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(git -C "$here" rev-parse --show-toplevel)"
work="${1:?name a work folder outside the repository}"
mkdir -p "$work/crate"
rsync -a --exclude target "$root/.skilled/skills/system-skilled-bots/runtime/bots-tui/" "$work/crate/"
mkdir -p "$work/crate/examples"
cp -R "$here/pi-chat-mock" "$work/crate/examples/pi_chat"
cp -R "$here/pi-chat-ref" "$work/crate/ref"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$work/target}"
cd "$work/crate"
cargo build --locked --example pi_chat
cargo test --locked --example pi_chat
echo "mock: $CARGO_TARGET_DIR/debug/examples/pi_chat"
