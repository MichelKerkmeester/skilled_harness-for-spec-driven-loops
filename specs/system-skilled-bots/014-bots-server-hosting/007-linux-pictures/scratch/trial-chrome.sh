#!/bin/sh
set -u
B="bwrap --unshare-net --unshare-pid --unshare-ipc --unshare-uts --ro-bind /usr /usr --ro-bind /usr/local/bin/node /usr/local/bin/node --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/hosts /etc/hosts --ro-bind /etc/chromium.d /etc/chromium.d --symlink usr/lib /lib --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --tmpfs /dev/shm --tmpfs /tmp --die-with-parent --bind /tmp/trialbox /tmp/trialbox"
mkdir -p /tmp/trialbox
echo "--- chrome own sandbox screenshot retry ---"
HOME=/tmp/trialbox $B -- /usr/bin/chromium --headless --disable-gpu --hide-scrollbars --user-data-dir=/tmp/trialbox/profile --screenshot=/tmp/trialbox/shot.png --window-size=400,300 about:blank 2>/tmp/trialbox/log
echo "chrome-exit:$?"
head -5 /tmp/trialbox/log || true
ls -l /tmp/trialbox/shot.png || true
echo "--- platform font probe (no bwrap, plain chromium) ---"
timeout 60 /usr/local/bin/node /tmp/probe.mjs /usr/bin/chromium 2>&1 | head -20
echo "--- platform font probe inside lock ---"
HOME=/tmp/trialbox timeout 90 $B -- /usr/local/bin/node /tmp/trialbox/probe.mjs /usr/bin/chromium 2>&1 | head -30
