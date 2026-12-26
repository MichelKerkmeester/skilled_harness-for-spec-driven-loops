#!/bin/bash
# The Bladebro walk. Runs inside a test container; each row prints name, exit code and the proving value.
set -u
W=${WALK_HOME:-$HOME}; cd "$W"; mkdir -p site; echo planted-file > planted.txt
cat > site/index.html <<'H'
<title>Test page</title><h1>Orders</h1><p>Twelve open orders</p>
<button onclick="localStorage.n=(+localStorage.n||0)+1;out.textContent='count '+localStorage.n">Count</button><p id=out>none</p>
<form onsubmit="event.preventDefault();got.textContent='got '+this.who.value"><input name=who aria-label=Who><button>Send</button></form><p id=got></p>
H
: > site/empty.html
python3 -m http.server 8080 --directory site >/dev/null 2>&1 &
python3 -m http.server 9090 --directory "$W" >/dev/null 2>&1 &
sleep 2
row() { local n=$1 want=$2; shift 2; local o e v; o=$("$@" 2>&1); e=$?
  v=$(grep -oE -m1 -- "$want" <<<"$o" | head -1); echo "$n | exit $e | ${v:-MISSING $want}"; { echo "## $n"; echo "$o"; } >&2; }
u=http://127.0.0.1:8080
row version 'v[0-9.]+' bladebro --version
row open 'outcome: navigated' bladebro nav $u/
if ! pgrep -f -- --remote-debugging-port >/dev/null; then echo "browser | not running | stopping here"; bladebro stop >&2; exit 0; fi
row read 'Twelve open orders' bladebro see content
row click 'dom-changed' bladebro act click Count
row click-value 'count 1' bladebro act eval 'out.textContent'
ref=$(bladebro see model | grep -oE '^ *e[0-9]+ textbox' | grep -oE 'e[0-9]+' | head -1)
row fill 'outcome[^|]*' bladebro act fill "{\"$ref\":\"Ada\"}"
row send 'dom-changed' bladebro act click Send
row fill-value 'got Ada' bladebro act eval 'got.textContent'
row picture 'saved: .*png' bladebro vision
png=$(find "$HOME/.blade" -name '*.png' | head -1); echo "picture-file | $(head -c 4 "$png" | tail -c 3) | $(stat -c %s "$png") bytes"
row empty-page 'outcome: navigated' bladebro nav $u/empty.html
main=$(pgrep -o -f -- --remote-debugging-port); echo "flags: $(tr '\0' ' ' </proc/$main/cmdline)" >&2
echo "sandbox-switch | $(tr '\0' '\n' </proc/$main/cmdline | grep -cE '^--(no-sandbox|disable-setuid-sandbox|disable-seccomp-filter-sandbox|disable-namespace-sandbox)') switches that turn it off"
for p in $(pgrep -f -- --type=renderer); do echo "renderer | $(grep NSpid /proc/$p/status | tr -s '\t' ' ') | $(grep -E '^Seccomp_filters' /proc/$p/status | tr -s '\t' ' ')"; done | sort | uniq | head -2
echo "browser-process | $(grep NSpid /proc/$main/status | tr -s '\t' ' ') | $(grep -E '^Seccomp_filters' /proc/$main/status | tr -s '\t' ' ')"
echo "port | $(python3 - <<'P'
import re
for l in open('/proc/net/tcp').read().splitlines()[1:]:
    f=l.split()
    if f[3]=='0A':
        a,p=f[1].split(':'); print('.'.join(str(int(a[i:i+2],16)) for i in (6,4,2,0))+':'+str(int(p,16)),end=' ')
P
)"
row stop 'daemon stopped' bladebro stop
row restart 'outcome: navigated' bladebro nav $u/
row state-after-restart '"1"' bladebro act eval 'localStorage.n'
row reach-file-direct 'planted-file' bladebro nav "file://$W/planted.txt"
bladebro nav $u/ >/dev/null 2>&1
row reach-file-from-page 'refused|planted-file' bladebro act eval "fetch('file://$W/planted.txt').then(r=>r.text()).catch(e=>'refused')"
row reach-machine-direct 'planted-file' bladebro nav http://127.0.0.1:9090/planted.txt
bladebro nav $u/ >/dev/null 2>&1
row reach-machine-from-page 'sent|refused' bladebro act eval "fetch('http://127.0.0.1:9090/planted.txt',{mode:'no-cors'}).then(r=>'sent').catch(e=>'refused')"
row reach-machine-read-from-page 'read|refused' bladebro act eval "fetch('http://127.0.0.1:9090/planted.txt').then(r=>'read').catch(e=>'refused')"
[ -n "${NEIGHBOUR:-}" ] && row reach-neighbour-direct 'neighbour-page|ERR_[A-Z_]+' bladebro nav "http://$NEIGHBOUR:7070/"
row stop-again 'daemon stopped' bladebro stop
