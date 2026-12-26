#!/bin/bash
# Runs the capture suite in the two settings that allow chroot, side by side.
# The lock runs without its hostname step, which the shipped filter refuses for a normal user.
# usage: run-capture.sh <checkout that holds the Linux capture lock>
set -uo pipefail
cd "$(dirname "$0")"; src=$1
trap 'docker rm -f sw-blade-prep sw-blade-c-chroot sw-blade-c-both >/dev/null 2>&1; docker rmi sw-blade-ready:local >/dev/null 2>&1' EXIT
docker run -d --name sw-blade-prep -v "$src:/src:ro" sw-blade-arm64:local sleep infinity >/dev/null || exit 1
docker exec sw-blade-prep bash -lc 'set -e; mkdir -p /work/skills; tar --exclude=node_modules --exclude=.git -C /src/.skilled/skills -cf - . | tar -xf - -C /work/skills
for p in system-skilled-bots/runtime system-deep-loop/runtime; do (cd /work/skills/$p && npm ci --no-audit --no-fund >/dev/null 2>&1) & done; wait
sed -i "s/args.push(.--hostname., .factory-capture., /args.push(/" /work/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts
! grep -q "push(.--hostname" /work/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts; chown -R node:node /work' || exit 1
docker commit sw-blade-prep sw-blade-ready:local >/dev/null; docker rm -f sw-blade-prep >/dev/null
row() { local n=$1; shift
  docker run --rm --name "sw-blade-c-$n" --init --user node --cap-drop ALL --security-opt no-new-privileges \
    --security-opt "seccomp=$PWD/seccomp-chroot.json" "$@" --memory 2g --shm-size 1g -e HOME=/home/node \
    -w /work/skills/system-skilled-bots/runtime sw-blade-ready:local npx vitest run tests/factory-capture.vitest.ts >"capture-$n.log" 2>&1
  local e=$?; echo "capture $n exit=$e $(sed 's/\x1b\[[0-9;]*m//g' "capture-$n.log" | grep -E '^ *Tests ')"; }
row chroot & row both --security-opt systempaths=unconfined & wait
