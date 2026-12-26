#!/bin/bash
set -u
printf 'uid=%s pid=%s\n' "$(id -u)" "$$"
command -v bwrap chromium node unshare chroot || true
FAKE_SECRET=canary-value sleep 300 &
holder=$!
printf 'holder pid=%s\n' "$holder"
sleep 0.3
printf 'outside environ readable: '
if [ -r "/proc/$holder/environ" ]; then printf 'yes\n'; else printf 'no\n'; fi
printf 'outside root listable: '
if ls "/proc/$holder/root" >/dev/null 2>&1; then printf 'yes\n'; else printf 'no\n'; fi
check='p="$BOTS_BROWSER_RUNTIME_PID"; printf "inner pid=%s uid=%s target=%s\n" "$$" "$(id -u)" "$p"; if [ -r "/proc/$p/environ" ]; then printf "environ readable\n"; else printf "environ refused\n"; fi; if ls "/proc/$p/root" >/dev/null 2>&1; then printf "root listable\n"; else printf "root refused\n"; fi; printf "cmdline: "; tr "\0" " " < "/proc/$p/cmdline" 2>/dev/null || printf "refused\n"; printf "\n"; ls /proc | head -5'
printf '%s\n' '--- bind form ---'
BOTS_BROWSER_RUNTIME_PID="$holder" bwrap --unshare-user --unshare-pid --unshare-net --die-with-parent --uid "$(id -u)" --gid "$(id -g)" --ro-bind / / --bind /proc /proc --dev /dev --tmpfs /dev/shm -- /bin/bash -c "$check" || printf 'bind exit %s\n' "$?"
printf '%s\n' '--- fresh form ---'
BOTS_BROWSER_RUNTIME_PID="$holder" bwrap --unshare-user --unshare-pid --unshare-net --die-with-parent --uid "$(id -u)" --gid "$(id -g)" --ro-bind / / --proc /proc --dev /dev --tmpfs /dev/shm -- /bin/bash -c "$check" || printf 'fresh exit %s\n' "$?"
kill "$holder" 2>/dev/null || true
wait "$holder" 2>/dev/null || true
printf 'done\n'
