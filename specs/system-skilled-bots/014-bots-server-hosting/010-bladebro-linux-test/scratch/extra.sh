#!/bin/bash
# Runs the three small questions side by side in throwaway containers with chroot allowed. usage: extra.sh
cd "$(dirname "$0")"
one() { local hide=(); [ "$1" = noxvfb ] && hide=(-v /dev/null:/usr/bin/Xvfb:ro -v /dev/null:/usr/bin/xvfb-run:ro)
  docker run --rm --name "sw-blade-x-$1" --init --user node --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$PWD/seccomp-chroot.json" \
    --memory 2g --shm-size 1g -e HOME=/home/node -e BLADE_NO_UPDATE_CHECK=1 ${hide[@]+"${hide[@]}"} -v "$PWD/extra-inside.sh:/x.sh:ro" -w /home/node sw-blade-arm64:local timeout 90 bash /x.sh "$1" >"extra-$1.txt" 2>"extra-$1.log"; }
one port & one pipe & one noxvfb & wait; cat extra-*.txt
