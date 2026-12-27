#!/bin/bash
# The whole system of the host lies in one raw file, so a search of that file also sees deleted blocks.
set -eu
D=/raw/disk.img
if [ ! -f $D ]; then
  truncate -s 26G $D; mkfs.ext4 -q $D; mkdir -p /host; mount -o loop $D /host
  tar -C / --one-file-system --exclude=./host --exclude=./raw --exclude=./repo --exclude=./proc --exclude=./sys --exclude=./dev -cf - . | tar -C /host -xf -
  mkdir -p /host/{proc,sys,dev,repo,run,tmp,old}; chmod 1777 /host/tmp
  echo 0123456789abcdef0123456789abcdef > /host/etc/machine-id
else mkdir -p /host; mount -o loop $D /host; fi
for m in proc sys dev repo; do mount --rbind /$m /host/$m; done
mount -t tmpfs tmpfs /host/run
for f in hosts hostname; do cat /etc/$f > /host/etc/$f; done
echo nameserver 1.1.1.1 > /host/etc/resolv.conf
cd /host; pivot_root . old; umount -l /old
# The swap file belongs to the machine under all containers. The trial shows the refusal first and hides it after.
[ ! -f /etc/no-swap ] || mount --bind /etc/no-swap /proc/swaps
# Containers inside need the root control group free of processes, as in the nested image of Docker.
mkdir -p /sys/fs/cgroup/init
for try in $(seq 100); do
  for p in $(cat /sys/fs/cgroup/cgroup.procs); do echo "$p" > /sys/fs/cgroup/init/cgroup.procs 2>/dev/null || true; done
  (sed -e 's/ / +/g' -e 's/^/+/' < /sys/fs/cgroup/cgroup.controllers > /sys/fs/cgroup/cgroup.subtree_control) 2>/dev/null && break
  sleep 0.1
done
mkdir -p /run/sshd /ts; /usr/sbin/sshd
tailscaled --statedir=/ts --socket=/run/ts.sock >/dev/null 2>&1 &
dockerd >/var/log/dockerd.log 2>&1 &
exec sleep infinity
