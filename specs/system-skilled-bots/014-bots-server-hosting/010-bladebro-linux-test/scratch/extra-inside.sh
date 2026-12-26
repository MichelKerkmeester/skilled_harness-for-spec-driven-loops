#!/bin/bash
# Three small questions about Bladebro: can another process steer the browser, does the mode without a port work, and does it run without xvfb.
cd "$HOME"; mkdir -p site; echo '<title>T</title><p>Twelve open orders</p>' > site/index.html
python3 -m http.server 8080 --directory site >/dev/null 2>&1 & sleep 1
u=http://127.0.0.1:8080/
off() { tr '\0' '\n' </proc/$1/cmdline | grep -cE '^--(no-sandbox|disable-setuid-sandbox|disable-seccomp-filter-sandbox|disable-namespace-sandbox)'; }
browser() { local p; for p in $(pgrep chromium); do grep -qz -- --type= /proc/$p/cmdline || { echo $p; return; }; done; }
see() { bladebro nav $u >nav.txt 2>&1; echo "$1-open | exit $? | $(grep -oE 'outcome: [a-z]+' nav.txt | head -1)"
  echo "$1-read | $(bladebro see content 2>&1 | grep -oE 'Twelve open orders' | head -1)"
  local m=$(browser); echo "$1-sandbox-off-switches | $([ -n "$m" ] && off $m)"; echo "$1-control-flag | $(tr '\0' '\n' </proc/$m/cmdline | grep -E '^--(remote-debugging|headless)' | tr '\n' ' ')"; cat nav.txt >&2; }
case $1 in
port) see port
  port=$(tr '\0' '\n' </proc/$(browser)/cmdline | sed -n 's/^--remote-debugging-port=//p'); [ "$port" = 0 ] && port=$(head -1 $(find "$HOME" -name DevToolsActivePort | head -1))
  echo "steer-list | $(curl -s "http://127.0.0.1:$port/json/version" | grep -oE '"Browser": "[^"]+"')"
  echo "steer-new-tab | $(curl -s -X PUT "http://127.0.0.1:$port/json/new?file:///etc/hostname" | grep -oE '"url": "[^"]+"')";;
pipe) export BLADE_TRANSPORT=pipe; see pipe; echo "pipe-listening | $(awk '$4=="0A"' /proc/net/tcp | wc -l) ports, one is the test site";;
noxvfb) see noxvfb; pgrep -a Xvfb >&2; echo "noxvfb-xvfb-running | $(pgrep -c Xvfb)";;
esac
bladebro stop >/dev/null 2>&1
