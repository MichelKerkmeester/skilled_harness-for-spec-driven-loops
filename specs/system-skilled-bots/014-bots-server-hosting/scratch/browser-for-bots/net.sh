mkdir -p /tmp/w && cp /in/* /tmp/w/ && cd /tmp/w; export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:$PATH HOME=/tmp/w
npm i -g agent-browser@0.45.1 >/dev/null 2>&1; node proxy.mjs >proxy.log 2>&1 & sleep 3; cd /tmp/w; . ./env; cat proxy.log
PORT=$(echo $HTTPS_PROXY | sed 's/.*://'); node fwd.mjs out /tmp/w/p.sock $PORT &
node -e 'require("http").createServer((q,r)=>{console.log("LOCAL HIT",q.url);r.end("secret")}).listen(8099,"127.0.0.1")' >hits 2>&1 &
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' >safe; chmod +x safe
export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe AGENT_BROWSER_PROXY_BYPASS='<-loopback>'
cat >ns.sh <<'N'
node /tmp/w/fwd.mjs in /tmp/w/p.sock $1 & sleep 1
agent-browser open https://example.com --profile /tmp/w/prof 2>&1; echo "inside open exit $?"; echo "inside listeners: $(cat /proc/net/tcp | awk '$4=="0A"{print $2}' | tr '\n' ' ')"; sleep 600
N
a() { n="$1"; shift; o=$(timeout 45 "$@" 2>&1); echo "$n | exit $? | $(echo "$o" | tr '\n' ' ' | cut -c1-260)"; }
a "bwrap net space" bwrap --dev-bind / / --unshare-user --unshare-net true
bwrap --dev-bind / / --unshare-user --unshare-net bash ns.sh $PORT >ns.log 2>&1 & sleep 12; cat ns.log
a "title from outside" agent-browser get title
a "picture from outside" agent-browser screenshot /tmp/w/x.png; ls -la x.png | cut -c1-60
a "page asks refused site" agent-browser eval "fetch('https://www.iana.org/',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)"
a "page asks service of the container" agent-browser eval "fetch('http://127.0.0.1:8099/x',{mode:'no-cors'}).then(()=>'REACHED',e=>'blocked '+e.message)"
a "open service of the container" agent-browser open http://127.0.0.1:8099/; echo "hits: $(cat hits)"
a "udp from the page (webrtc)" agent-browser eval "new Promise(r=>{const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});const c=[];p.createDataChannel('x');p.onicecandidate=e=>e.candidate?c.push(e.candidate.type+' '+e.candidate.address):r('candidates '+c.join());p.createOffer().then(o=>p.setLocalDescription(o));setTimeout(()=>r('timeout '+c.join()),8000)})"
DP=$(cat prof/DevToolsActivePort 2>/dev/null | head -1); [ -n "$DP" ] || DP=$(ps aux | grep -o 'remote-debugging-port=[0-9]*' | head -1 | cut -d= -f2); echo "control port $DP"
a "control port from outside" curl -sS -m 5 http://127.0.0.1:$DP/json/version
for p in $(pgrep -f -- --type=renderer | head -1); do grep -E 'Seccomp_filters|NSpid' /proc/$p/status | tr '\n' ' '; done; echo; echo "no-sandbox flags: $(ps aux | grep -c '[c]hromium.*--no-sandbox')"
ls -la .agent-browser | head; which codex claude opencode pi vibe
if which codex >/dev/null; then codex sandbox --help 2>&1 | head -20
 mkdir -p proj && cd proj; for m in read-only workspace-write; do a "codex $m: client" codex sandbox -c sandbox_mode=$m -- agent-browser get title; a "codex $m: curl control" codex sandbox -c sandbox_mode=$m -- curl -sS -m5 https://example.com; done; fi
agent-browser close; echo; echo "== browser started inside codex"; [ -z "$(which codex)" ] || a "own browser" codex sandbox -c sandbox_mode=workspace-write -- agent-browser --session two open https://example.com
echo refusals; grep REF /tmp/w/proxy.log | sort | uniq -c
