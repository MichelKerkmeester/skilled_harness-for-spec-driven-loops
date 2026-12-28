#!/bin/bash
# Lets bubblewrap open user namespaces on Ubuntu 24.04, then runs the picture suites as the user bots.
# Run it as root on the rented server, after the 24 hour count. The limit stays on for every other program.
# Undo: apparmor_parser -R /etc/apparmor.d/bwrap && rm /etc/apparmor.d/bwrap
set -u
cat > /etc/apparmor.d/bwrap <<'P'
abi <abi/4.0>,
include <tunables/global>

profile bwrap /usr/bin/bwrap flags=(unconfined) {
  userns,
}
P
apparmor_parser -r /etc/apparmor.d/bwrap; echo "load $?"
sysctl kernel.apparmor_restrict_unprivileged_userns
LOCK='bwrap --unshare-net --unshare-pid --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin --proc /proc --dev /dev --die-with-parent -- /usr/bin/id'
su - bots -c "$LOCK; echo lock-exit \$?; unshare -Ur true; echo other-program-exit \$?" </dev/null 2>&1
# Older checkouts keep the code in runtime, newer ones in backend.
su - bots -c 'cd ~/skilled/.skilled/skills/system-skilled-bots && { cd backend 2>/dev/null || cd runtime; } && git log --oneline -1 && timeout 900 npx vitest run --no-coverage tests/factory-capture.vitest.ts tests/factory-host-check.vitest.ts tests/start-chromium.vitest.ts --reporter=verbose' </dev/null > /root/pictures.log 2>&1
echo "pictures exit $?"
sed 's/\x1b\[[0-9;]*m//g' /root/pictures.log | grep -E '×|↓|FAIL|Tests |Test Files|Error' | head -40
date
