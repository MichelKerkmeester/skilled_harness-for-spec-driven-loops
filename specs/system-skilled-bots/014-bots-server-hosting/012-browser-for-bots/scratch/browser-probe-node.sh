#!/bin/bash
set -u
printf 'uid=%s pid=%s\n' "$(id -u)" "$$"
FAKE_SECRET=canary-value node -e 'setInterval(()=>{},1000)' &
holder=$!
printf 'node holder pid=%s\n' "$holder"
sleep 0.5
check='p="$BOTS_BROWSER_RUNTIME_PID"; if [ -r "/proc/$p/environ" ]; then printf "test-r yes\n"; else printf "test-r no\n"; fi; if ( : < "/proc/$p/environ" ) 2>/dev/null; then printf "actual-open yes\n"; else printf "actual-open no\n"; fi; if ls "/proc/$p/root" >/dev/null 2>&1; then printf "root-list yes\n"; else printf "root-list no\n"; fi; printf "dumpable: "; grep Dumpable "/proc/$p/status" 2>/dev/null || printf "unreadable\n"'
BOTS_BROWSER_RUNTIME_PID="$holder" bwrap --unshare-user --unshare-pid --unshare-net --die-with-parent --uid "$(id -u)" --gid "$(id -g)" --ro-bind / / --bind /proc /proc --dev /dev --tmpfs /dev/shm -- /bin/bash -c "$check" || printf 'bind exit %s\n' "$?"
kill "$holder" 2>/dev/null || true
wait "$holder" 2>/dev/null || true
printf 'done\n'
