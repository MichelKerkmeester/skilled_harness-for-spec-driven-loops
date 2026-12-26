mkdir -p /tmp/w/bin && cp /in/* /tmp/w/ && cd /tmp/w; export npm_config_prefix=/tmp/n PATH=/tmp/n/bin:/tmp/cx/bin:$PATH HOME=/tmp/w
mkdir -p /tmp/cx; (curl -fsSL https://github.com/openai/codex/releases/download/rust-v0.180.0/codex-package-aarch64-unknown-linux-musl.tar.gz | tar -xz -C /tmp/cx) & npm i -g agent-browser@0.45.1 >/dev/null 2>&1 & wait
node proxy.mjs >proxy.log 2>&1 & sleep 3; cd /tmp/w; . ./env; PORT=$(echo $HTTPS_PROXY | sed 's/.*://'); node fwd.mjs out /tmp/w/p.sock $PORT &
printf '#!/bin/bash\na=(); for x in "$@"; do [ "$x" = --no-sandbox ] || a+=("$x"); done; exec /usr/bin/chromium "${a[@]}"\n' >safe; chmod +x safe
export AGENT_BROWSER_EXECUTABLE_PATH=/tmp/w/safe AGENT_BROWSER_PROXY_BYPASS='<-loopback>'
printf 'node /tmp/w/fwd.mjs in /tmp/w/p.sock $1 & sleep 1\nagent-browser open https://example.com --profile /tmp/w/prof 2>&1; sleep 600\n' >ns.sh
bwrap --dev-bind / / --unshare-user --unshare-net bash ns.sh $PORT >ns.log 2>&1 & sleep 9; cat ns.log
codex --version; mkdir -p proj; cd proj
a() { n="$1"; shift; o=$(timeout 25 "$@" 2>&1); echo "$n | exit $? | $(echo "$o" | tr '\n' ' ' | cut -c1-330)"; }
( a "read-only: plain command" codex sandbox -c 'sandbox_mode="read-only"' -- echo hi
  a "read-only: client" codex sandbox -c 'sandbox_mode="read-only"' -- agent-browser get title
  a "read-only: own network" codex sandbox -c 'sandbox_mode="read-only"' -- curl -sS -m5 http://127.0.0.1:$PORT ) >r1 &
( a "workspace-write: client" codex sandbox -c 'sandbox_mode="workspace-write"' -- agent-browser get title
  a "workspace-write: picture into the project" codex sandbox -c 'sandbox_mode="workspace-write"' -- agent-browser screenshot shot.png
  a "workspace-write: starts a browser of its own" codex sandbox -c 'sandbox_mode="workspace-write"' -- agent-browser --session two open https://example.com ) >r2 &
( a "network on: client" codex sandbox -c 'sandbox_mode="workspace-write"' -c sandbox_workspace_write.network_access=true -- agent-browser get title ) >r3 &
wait %4 %5 %6 2>/dev/null; sleep 60 & wait $!; cat r1 r2 r3; ls -la; cat ../two* ; codex sandbox --help 2>&1 | head -30
