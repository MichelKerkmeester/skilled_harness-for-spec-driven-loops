#!/bin/bash
# Starts Chromium with its own sandbox in four container settings, side by side.
# usage: run-matrix.sh <arm64|amd64>
set -uo pipefail
cd "$(dirname "$0")"; arch=$1
SHIPPED=$(git rev-parse --show-toplevel)/.skilled/skills/system-skilled-bots/docker/seccomp.json
trap 'docker rm -f $(docker ps -aq --filter name=sw-blade-m-'$arch'-) >/dev/null 2>&1' EXIT
row() { local n=$1 filter=$2; shift 2
  timeout 60 docker run --rm --name "sw-blade-m-$arch-$n" --platform "linux/$arch" --init --user node \
    --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$filter" "$@" \
    --memory 2g --shm-size 1g -e HOME=/home/node "sw-blade-$arch:local" \
    timeout 45 chromium --headless=new --disable-gpu --dump-dom 'data:text/html,<p>hello from the page</p>' >"matrix-$arch-$n.log" 2>&1
  local e=$?; local page=no; grep -q 'hello from the page' "matrix-$arch-$n.log" && page=yes
  echo "$arch $n exit=$e page=$page first=$(grep -m1 -E 'FATAL|Check failed|No usable sandbox|Operation not permitted' "matrix-$arch-$n.log" | cut -c1-200)"; }
row shipped "$SHIPPED" & row chroot "$PWD/seccomp-chroot.json" &
row openproc "$SHIPPED" --security-opt systempaths=unconfined &
row both "$PWD/seccomp-chroot.json" --security-opt systempaths=unconfined & wait
