#!/bin/bash
# Runs the walk in throwaway containers. usage: walk.sh <arm64|amd64> <chroot|shipped|both|lock>
set -uo pipefail
cd "$(dirname "$0")"; arch=$1 mode=$2; id=$arch-$mode
filter=$PWD/seccomp-chroot.json; extra=()
[ "$mode" = shipped ] && filter=$(git rev-parse --show-toplevel)/.skilled/skills/system-skilled-bots/docker/seccomp.json
case $mode in both|lock) extra=(--security-opt systempaths=unconfined);; esac
trap 'docker rm -f sw-blade-w-$id sw-blade-n-$id >/dev/null 2>&1; docker network rm sw-blade-net-$id >/dev/null 2>&1' EXIT
docker network create "sw-blade-net-$id" >/dev/null
docker run -d --name "sw-blade-n-$id" --network "sw-blade-net-$id" --platform "linux/$arch" "sw-blade-$arch:local" \
  sh -c 'mkdir /s; echo neighbour-page > /s/index.html; exec python3 -m http.server 7070 --directory /s' >/dev/null
run=(bash /walk-inside.sh)
# The same walls as the capture lock: own process list and empty network, system folders to read, one folder to write.
[ "$mode" = lock ] && run=(bash -c 'mkdir -p /home/node/box; exec bwrap --unshare-user --unshare-net --unshare-pid --unshare-ipc --unshare-uts --die-with-parent --proc /proc --dev /dev --tmpfs /dev/shm --tmpfs /tmp --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/sbin /sbin --ro-bind-try /lib64 /lib64 --ro-bind /usr /usr --ro-bind /etc /etc --ro-bind /walk-inside.sh /walk-inside.sh --bind /home/node/box /home/node/box --clearenv --setenv PATH /usr/local/bin:/usr/bin:/bin --setenv HOME /home/node/box --chdir /home/node/box -- bash /walk-inside.sh')
docker run --rm --name "sw-blade-w-$id" --network "sw-blade-net-$id" --platform "linux/$arch" --init --user node \
  --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$filter" ${extra[@]+"${extra[@]}"} \
  --memory 2g --shm-size 1g -e HOME=/home/node -e BLADE_NO_UPDATE_CHECK=1 -e "NEIGHBOUR=sw-blade-n-$id" \
  -v "$PWD/walk-inside.sh:/walk-inside.sh:ro" -w /home/node "sw-blade-$arch:local" timeout 240 "${run[@]}" >"walk-$id.txt" 2>"walk-$id.log"
echo "walk $id exit=$?"
