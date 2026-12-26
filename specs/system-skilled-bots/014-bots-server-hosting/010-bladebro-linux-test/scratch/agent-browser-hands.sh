#!/bin/bash
# Runs agent-browser by hand and eye: pictures, mouse positions, drag, wheel and keys on a page without any label or link.
# Outside the container: bash agent-browser-hands.sh > agent-browser-hands.txt
if [ "${1:-}" != inside ]; then
  cd "$(dirname "$0")" || exit 1
  exec docker run --rm --init --name sw-blade-hands --user node --cap-drop ALL --security-opt no-new-privileges \
    --security-opt "seccomp=$PWD/seccomp-chroot.json" --memory 2g --shm-size 1g -e HOME=/home/node -v "$PWD:/t:ro" sw-blade-arm64:local bash /t/agent-browser-hands.sh inside
fi
cd "$HOME" || exit 1
export npm_config_prefix=$HOME/n PATH=$HOME/n/bin:$PATH AGENT_BROWSER_EXECUTABLE_PATH=$HOME/chrome-safe
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' > chrome-safe; chmod +x chrome-safe
npm i -g agent-browser@0.45.1 --no-audit --no-fund >/dev/null 2>&1; agent-browser --version
mkdir -p site; cat > site/index.html <<'H'
<!doctype html><body style="margin:0;height:3000px"><canvas id=c width=600 height=400></canvas><script>
window.log=[];const n=(t,e)=>log.push(t+' '+e.clientX+','+e.clientY+' trusted='+e.isTrusted);
const c=document.getElementById('c'),x=c.getContext('2d');x.fillStyle='green';x.fillRect(100,100,120,60);x.fillStyle='white';x.fillText('Approve',135,135);
c.onmousedown=e=>n('down',e);c.onmouseup=e=>n('up',e);c.onclick=e=>n(e.clientX>100&&e.clientX<220&&e.clientY>100&&e.clientY<160?'APPROVED':'miss',e);
onkeydown=e=>log.push('key '+e.key+' trusted='+e.isTrusted);</script>
H
python3 -m http.server 8080 --directory site >/dev/null 2>&1 & sleep 1
a() { local o; o=$(timeout 40 agent-browser "$@" 2>&1); echo "$* | exit $? | $(echo "$o" | tr '\n' ' ' | cut -c1-500)"; }
a open http://127.0.0.1:8080/; a snapshot -i; a screenshot "$HOME/x.png"
a mouse move 160 130; a mouse down; a mouse up
a mouse move 300 300; a mouse down; a mouse move 380 340; a mouse up
a keyboard type hi; a press Enter; a mouse wheel 400; a eval 'JSON.stringify({log, scrolled: scrollY})'
for p in $(pgrep -f -- --type=renderer | head -1); do grep Seccomp_filters "/proc/$p/status"; done
a stream status; a close
echo '== help'; agent-browser --help | grep -iE 'mouse|keyboard|screenshot|annotate|stream|dashboard|skills|record|headed|handoff|confirm' | head -40
echo '== skills'; agent-browser skills list 2>&1 | head -20
