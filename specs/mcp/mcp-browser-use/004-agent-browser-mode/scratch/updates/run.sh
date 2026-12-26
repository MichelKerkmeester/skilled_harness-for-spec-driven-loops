#!/bin/bash
# Runs all update trials in one Linux container. Args: $1=folder for the results
# This folder holds the scripts and the call filter, the checkout is mounted read-only.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="${REPO:-$(git -C "$here" rev-parse --show-toplevel)}"
out="$(mkdir -p "$1" && cd "$1" && pwd)"
exec docker run --rm --name sw-ab-trials --init --user node --memory 3g --cpus 5 --shm-size 512m \
    --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$here/seccomp-chroot.json" \
    --tmpfs /work:exec,uid=1000,size=2500m -v "$here:/in:ro" -v "$out:/out" \
    -v "$repo/.skilled/skills/mcp-browser-use:/repo/.skilled/skills/mcp-browser-use:ro" \
    --entrypoint bash "${IMAGE:-sw-lead-base:local}" /in/inside.sh
