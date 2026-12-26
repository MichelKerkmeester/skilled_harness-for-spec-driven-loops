#!/bin/bash
# Measure2: bash inside, builder-style bwrap args, two navigations.
set -u
W=/var/tmp/w2
export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:/usr/local/bin:/usr/bin:/bin HOME=$W/home
mkdir -p $W/home $W/prof $W/sock $W/pics $W/bin
npm i -g agent-browser@0.45.1 >/dev/null 2>&1; echo "npm=$?"
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > $W/bin/safe
chmod +x $W/bin/safe
cat > $W/bin/proxy.mjs <<'EOF'
import http from 'node:http';
import net from 'node:net';
const server = http.createServer();
server.on('connect', (req, client, head) => {
  const authority = req.url ?? '';
  const colon = authority.lastIndexOf(':');
  const host = authority.slice(0, colon);
  console.log('CONNECT', authority);
  const authHeader = req.headers['proxy-authorization'] ?? '';
  const decoded = /^Basic\s+/i.test(authHeader) ? Buffer.from(authHeader.replace(/^Basic\s+/i, ''), 'base64').toString('utf8') : '';
  if (decoded !== 'run-1:sekret-token') { client.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="t"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return; }
  if (host !== 'example.com') { client.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return; }
  const up = net.connect(Number(authority.slice(colon + 1)), host, () => {
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head.length > 0) up.write(head);
    client.pipe(up); up.pipe(client);
  });
  up.on('error', () => client.destroy());
  client.on('error', () => up.destroy());
});
server.listen(0, '127.0.0.1', () => console.log('PORT', server.address().port));
EOF
cat > $W/bin/fwd.mjs <<'EOF'
import net from 'node:net'; const [,,way,sock,port]=process.argv;
const pipe=(a,b)=>{a.pipe(b);b.pipe(a);a.on('error',()=>b.destroy());b.on('error',()=>a.destroy())};
if(way==='out') net.createServer(c=>pipe(c,net.connect(+port,'127.0.0.1'))).listen(sock);
else net.createServer(c=>pipe(c,net.connect(sock))).listen(+port,'127.0.0.1');
EOF
node $W/bin/proxy.mjs > $W/proxy.log 2>&1 &
sleep 1
PPORT=$(sed -n 's/PORT //p' $W/proxy.log | head -1); echo "proxy=$PPORT"
node $W/bin/fwd.mjs out $W/sock/proxy.sock "$PPORT" &
sleep 1
cat > $W/bin/inside.sh <<'EOS'
#!/bin/bash
export HOME=/var/tmp/w2/home AGENT_BROWSER_EXECUTABLE_PATH=/var/tmp/w2/bin/safe
export AGENT_BROWSER_SOCKET_DIR=/var/tmp/w2/sock AGENT_BROWSER_SCREENSHOT_DIR=/var/tmp/w2/pics
export AGENT_BROWSER_IDLE_TIMEOUT_MS=0 AGENT_BROWSER_PROXY_BYPASS='<-loopback>'
export AGENT_BROWSER_PROXY=http://127.0.0.1:18777
export AGENT_BROWSER_SESSION=meas TMPDIR=/tmp
export AGENT_BROWSER_PROXY_USERNAME=run-1 AGENT_BROWSER_PROXY_PASSWORD=sekret-token
export BOTS_BROWSER_PROXY_USERNAME=run-1 BOTS_BROWSER_PROXY_PASSWORD=sekret-token
export HTTPS_PROXY=http://run-1:sekret-token@127.0.0.1:18777 HTTP_PROXY=http://run-1:sekret-token@127.0.0.1:18777 NO_PROXY=''
node /var/tmp/w2/bin/fwdship.mjs in /var/tmp/w2/sock/proxy.sock 18777 &
/tmp/n/bin/agent-browser --session meas open https://example.com --profile /var/tmp/w2/prof
echo "launch_exit=$?"
sleep 600
EOS
chmod +x $W/bin/inside.sh
cp /repo/.skilled/skills/system-skilled-bots/runtime/browser/forward.mjs $W/bin/fwdship.mjs
bwrap --unshare-user --unshare-pid --unshare-net --die-with-parent --uid 1000 --gid 1000 --ro-bind / / --tmpfs /var/tmp/w2/home --tmpfs /tmp --bind /proc /proc --dev /dev --tmpfs /dev/shm --bind $W/prof $W/prof --bind $W/sock $W/sock --bind $W/pics $W/pics --bind $W/bin $W/bin --bind /tmp/n /tmp/n --clearenv --setenv PATH /tmp/n/bin:/usr/local/bin:/usr/bin:/bin bash $W/bin/inside.sh > $W/ns.log 2>&1 &
echo "bwrap=$!"
sleep 14
grep -vE 'dbus|DBus|bus.cc|object_proxy' $W/ns.log | head -8
AGENT_BROWSER_SOCKET_DIR=$W/sock timeout 40 agent-browser --session meas get title 2>&1 | head -3
echo "--- second navigation robots"
AGENT_BROWSER_SOCKET_DIR=$W/sock timeout 60 agent-browser --session meas open https://example.com/robots.txt 2>&1 | head -5
echo "--- title after"
AGENT_BROWSER_SOCKET_DIR=$W/sock timeout 40 agent-browser --session meas get title 2>&1 | head -3
echo "--- eval fetch"
AGENT_BROWSER_SOCKET_DIR=$W/sock timeout 40 agent-browser --session meas eval "fetch('https://example.com').then(r=>'status '+r.status,e=>'err '+e.message)" 2>&1 | head -3
echo "--- proxy log"; cat $W/proxy.log
