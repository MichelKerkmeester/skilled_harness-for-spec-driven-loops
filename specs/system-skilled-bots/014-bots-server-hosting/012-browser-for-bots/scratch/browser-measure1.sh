#!/bin/bash
# Measurement: agent-browser daemon inside bwrap pid namespace with old proc bound.
set -u
export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:/usr/local/bin:/usr/bin:/bin HOME=/tmp/w/home
mkdir -p /tmp/w/home /tmp/w/prof /tmp/w/sock /tmp/w/pics /tmp/w/bin
npm i -g agent-browser@0.45.1 >/dev/null 2>&1; echo "npm=$?"
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > /tmp/w/bin/safe
chmod +x /tmp/w/bin/safe
cat > /tmp/w/proxy.mjs <<'EOF'
import net from 'node:net';
const srv = net.createServer((c) => {
  let buf = '';
  c.once('data', (d) => {
    buf += d.toString();
    const m = /^CONNECT ([^ :]+):(\d+)/.exec(buf.split('\r\n')[0] || '');
    if (!m) { c.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return; }
    const [host, port] = [m[1], +m[2]];
    if (host !== 'example.com') { console.log('REFUSED', host, port); c.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return; }
    console.log('ALLOWED', host, port);
    const up = net.connect(port, host, () => {
      c.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      const rest = buf.slice(buf.indexOf('\r\n\r\n') + 4);
      if (rest) up.write(rest);
      c.pipe(up); up.pipe(c);
    });
    up.on('error', () => c.destroy());
  });
});
srv.listen(0, '127.0.0.1', () => console.log('PORT', srv.address().port));
EOF
cat > /tmp/w/bin/fwd.mjs <<'EOF'
import net from 'node:net'; const [,,way,sock,port]=process.argv;
const pipe=(a,b)=>{a.pipe(b);b.pipe(a);a.on('error',()=>b.destroy());b.on('error',()=>a.destroy())};
if(way==='out') net.createServer(c=>pipe(c,net.connect(+port,'127.0.0.1'))).listen(sock);
else net.createServer(c=>pipe(c,net.connect(sock))).listen(+port,'127.0.0.1');
EOF
node /tmp/w/proxy.mjs > /tmp/w/proxy.log 2>&1 &
sleep 1
PPORT=$(sed -n 's/PORT //p' /tmp/w/proxy.log | head -1)
echo "proxyport=$PPORT"
node /tmp/w/bin/fwd.mjs out /tmp/w/sock/proxy.sock "$PPORT" &
sleep 1
node -e 'require("http").createServer((q,r)=>{console.log("LOCAL HIT",q.url);r.end("secret")}).listen(8099,"127.0.0.1")' > /tmp/w/hits.log 2>&1 &
mkdir -p /tmp/w/bin
cat > /tmp/w/bin/inside.sh <<'EOS'
#!/bin/bash
export HOME=/tmp/w/home AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/bin/safe
export AGENT_BROWSER_SOCKET_DIR=/tmp/w/sock AGENT_BROWSER_SCREENSHOT_DIR=/tmp/w/pics
export AGENT_BROWSER_IDLE_TIMEOUT_MS=0 AGENT_BROWSER_PROXY_BYPASS='<-loopback>'
export HTTPS_PROXY=http://127.0.0.1:18777 HTTP_PROXY=http://127.0.0.1:18777 NO_PROXY=''
node /tmp/w/bin/fwd.mjs in /tmp/w/sock/proxy.sock 18777 &
echo "fwdpid=$!"
/tmp/n/bin/agent-browser --session meas open https://example.com --profile /tmp/w/prof
echo "open_exit=$?"
echo "ps-inside:"; ps aux 2>&1 | head -6
echo "pidfile:"; cat /tmp/w/sock/meas.pid 2>/dev/null; cat /tmp/w/sock/*.pid 2>/dev/null
sleep 600
EOS
chmod +x /tmp/w/bin/inside.sh
VARIANT=${1:-pidold}
case "$VARIANT" in
  pidold) B=(bwrap --unshare-user --unshare-pid --unshare-net --die-with-parent --uid 1000 --gid 1000 --ro-bind / / --bind /proc /proc --dev /dev --tmpfs /tmp --bind /tmp/w/prof /tmp/w/prof --bind /tmp/w/sock /tmp/w/sock --bind /tmp/w/pics /tmp/w/pics --bind /tmp/w/bin /tmp/w/bin --bind /tmp/n /tmp/n --clearenv --setenv PATH /tmp/n/bin:/usr/local/bin:/usr/bin:/bin bash /tmp/w/bin/inside.sh);;
  nopid) B=(bwrap --unshare-user --unshare-net --die-with-parent --uid 1000 --gid 1000 --ro-bind / / --bind /proc /proc --dev /dev --tmpfs /tmp --bind /tmp/w/prof /tmp/w/prof --bind /tmp/w/sock /tmp/w/sock --bind /tmp/w/pics /tmp/w/pics --bind /tmp/w/bin /tmp/w/bin --bind /tmp/n /tmp/n --clearenv --setenv PATH /tmp/n/bin:/usr/local/bin:/usr/bin:/bin bash /tmp/w/bin/inside.sh);;
esac
# tmpfs over /tmp then binds under /tmp/w need parents: bwrap creates dest dirs; /tmp/w itself is on tmpfs-hidden path - bind sources are outside mounts, dest created by bwrap.
"${B[@]}" > /tmp/w/ns.log 2>&1 &
BWRAP_PID=$!
echo "bwrap_host_pid=$BWRAP_PID variant=$VARIANT"
sleep 14
echo "--- ns.log"; grep -vE 'dbus|DBus' /tmp/w/ns.log | head -20
echo "--- ls sock"; ls -la /tmp/w/sock/
echo "--- outside title"
AGENT_BROWSER_SOCKET_DIR=/tmp/w/sock timeout 30 agent-browser --session meas get title 2>&1 | head -3
echo "--- outside screenshot"
AGENT_BROWSER_SOCKET_DIR=/tmp/w/sock AGENT_BROWSER_SCREENSHOT_DIR=/tmp/w/pics timeout 30 agent-browser --session meas screenshot 2>&1 | head -3
ls -la /tmp/w/pics/ 2>&1 | head -5
echo "--- page asks local"
AGENT_BROWSER_SOCKET_DIR=/tmp/w/sock timeout 30 agent-browser --session meas eval "fetch('http://127.0.0.1:8099/x',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)" 2>&1 | head -3
echo "hits: $(cat /tmp/w/hits.log)"
echo "--- page asks refused"
AGENT_BROWSER_SOCKET_DIR=/tmp/w/sock timeout 30 agent-browser --session meas eval "fetch('https://www.iana.org/',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)" 2>&1 | head -3
echo "--- proxy log"; cat /tmp/w/proxy.log
echo "--- host ps chromium/agent"; ps -eo pid,ppid,comm | grep -E 'chromium|agent' | head -8
echo "--- token-in-argv check (chrome flags)"; cat /proc/$(pgrep -f 'type=browser' | head -1)/cmdline 2>/dev/null | tr '\0' ' ' | cut -c1-300; echo
echo "--- KILL bwrap host pid $BWRAP_PID with SIGKILL, wait, count leftovers"
kill -9 "$BWRAP_PID" 2>/dev/null; sleep 3
echo "left chromium: $(pgrep -c chromium || true) agent: $(pgrep -c -f agent-browser-linux || true) sock exists: $(test -S /tmp/w/sock/meas.sock && echo yes || echo no)"
ps -eo pid,ppid,comm | grep -E 'chromium|agent|fwd' | head -8
