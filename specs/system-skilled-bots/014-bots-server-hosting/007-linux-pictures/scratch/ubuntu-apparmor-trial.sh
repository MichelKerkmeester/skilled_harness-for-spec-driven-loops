#!/bin/sh
# Ready to run on a real Ubuntu LTS host. It was not tried there.
# It checks the setting that can stop a normal user from opening the lock.
set -u
echo "host: $(uname -srm)"
echo "bubblewrap: $(bwrap --version 2>&1)"
echo "--- user namespace settings ---"
sysctl kernel.unprivileged_userns_clone 2>&1 || true
sysctl kernel.apparmor_restrict_unprivileged_userns 2>&1 || true
echo "--- the lock as a normal user ---"
TEST_USER="${1:-ubuntu}"
if id "$TEST_USER" >/dev/null 2>&1
then
  su - "$TEST_USER" -c 'bwrap --unshare-net --unshare-pid --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --tmpfs /dev/shm --die-with-parent -- /usr/bin/id'
  echo "lock-exit:$?"
  su - "$TEST_USER" -c 'bwrap --unshare-net --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --die-with-parent -- /bin/sh -c "ls /home"' 2>&1 || true
else
  echo "no user $TEST_USER on this host"
fi
echo "--- browser program ---"
command -v chromium chromium-browser google-chrome 2>&1 || echo "no browser program found"
echo "note: the chromium program of Ubuntu is a snap wrapper and does not go inside the lock"
