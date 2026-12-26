#!/bin/sh
set -u
B="bwrap --unshare-net --unshare-pid --unshare-ipc --unshare-uts --ro-bind /usr /usr --ro-bind /usr/local/bin/node /usr/local/bin/node --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/hosts /etc/hosts --symlink usr/lib /lib --symlink usr/bin /bin --symlink usr/sbin /sbin --proc /proc --dev /dev --tmpfs /dev/shm --tmpfs /tmp --die-with-parent"
echo "--- loopback and blocked outside ---"
$B -- /usr/local/bin/node -e 'const srv=require("http").createServer((q,r)=>r.end("hi")); srv.listen(54321,"127.0.0.1",async()=>{console.log("fetch:",await (await fetch("http://127.0.0.1:54321/")).text()); await fetch("http://192.0.2.1/",{signal:AbortSignal.timeout(2000)}).catch(e=>console.log("outside:",e.cause?e.cause.code:e.code)); console.log("home-exists:",require("fs").existsSync("/home/node")); console.log("pid:",process.pid); srv.close(); process.exit(0);})'
echo "loop-exit:$?"
echo "--- chrome own sandbox screenshot ---"
mkdir -p /tmp/chrome-home
HOME=/tmp/chrome-home $B -- /usr/bin/chromium --headless --disable-gpu --hide-scrollbars --user-data-dir=/tmp/chrome-home/profile --screenshot=/tmp/chrome-home/shot.png --window-size=400,300 about:blank 2>/tmp/chrome-home/log
echo "chrome-exit:$?"
grep -i -m3 "sandbox\|fatal" /tmp/chrome-home/log || true
ls -l /tmp/chrome-home/shot.png || true
echo "--- fonts ---"
fc-match Helvetica || true
echo "--- group kill test (pidns) ---"
$B -- /bin/sh -c 'sleep 300 & echo started:$!; sleep 300' &
WRAP=$!
sleep 2
ps -o pid,pgid,comm -g "$(ps -o pgid= -p $WRAP | tr -d ' ')" || true
kill -KILL -"$WRAP" 2>/dev/null || kill -KILL "$WRAP"
sleep 1
if pgrep -f "sleep 300" >/dev/null; then echo "LEFTOVER sleep still running"; pgrep -af "sleep 300"; else echo "no leftover sleep"; fi
wait $WRAP 2>/dev/null; echo "wrap-wait:$?"
